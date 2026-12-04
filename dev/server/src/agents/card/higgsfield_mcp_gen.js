import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { CHARACTER_STYLE } from './image_gen.js';

// 여행 카드 그림 (Higgsfield 공식 MCP, OAuth). 서버가 MCP 클라이언트로 직접 부른다. Claude는 도구를 고르지 않는다.
//   generate_image_batch(1건, use_unlim: true) → jobs_wait(15초씩) → 결과 주소를 내려받아 base64로 돌려준다.
//   use_unlim: true면 무제한을 쓸 수 없을 때 크레딧으로 바꾸지 않고 거절된다 (도구 설명, 2026-12-02 확인) → 고정 카드로 내려간다.
//   카드 에이전트의 image 노드 약속을 따른다: async ({ user }, { signal }) => ({ value: { base64, mime }, usage })
// 환경변수
//   HF_MCP_AUTH           scripts/higgsfield_login.mjs가 만든 .higgsfield_auth.json 내용(base64). 개인 계정 OAuth [결정 필요: 팀 확인]
//   HF_MCP_MODEL          기본 nano_banana_pro (참고 그림 최대 14장) [결정 필요]
//   HF_MCP_REF_MEDIA_IDS  하랑이 참고 그림 media_id (쉼표) [결정 필요: 어떤 그림]
// 응답 모양(job_id, 결과 주소 위치)은 실제 호출로 아직 확인하지 않았다 [확인 필요] → 아래 읽기 함수는 넓게 찾는다.
// SDK: @modelcontextprotocol/client v2 (Client, StreamableHTTPClientTransport, authProvider)
export const HF_MCP_URL = 'https://mcp.higgsfield.ai/mcp';
export const CALLBACK = 'http://127.0.0.1:8090/callback';
export const CLIENT_METADATA = {
  client_name: 'treagent-card',
  redirect_uris: [CALLBACK],
  grant_types: ['authorization_code', 'refresh_token'],
  response_types: ['code'],
  token_endpoint_auth_method: 'client_secret_post', // 공식 SDK 예시 값. Higgsfield가 받는 방식 [확인 필요]
};
export const DEFAULT_HF_MCP_MODEL = 'nano_banana_pro';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (code) => Object.assign(new Error(code), { code });

// 저장한 로그인 정보로 동작하는 provider. 다시 로그인해야 하면(갱신 토큰 만료) 서버에서는 할 수 없으니 실패로 끝낸다.
export function storedProvider(saved) {
  let tokens = saved.tokens;
  return {
    get redirectUrl() { return CALLBACK; },
    get clientMetadata() { return CLIENT_METADATA; },
    clientInformation: () => saved.client,
    tokens: () => tokens,
    // 갱신된 토큰은 메모리에만 둔다. 서버를 다시 켜면 처음 값으로 돌아간다 [확인 필요: 갱신 토큰이 바뀌는지]
    saveTokens: (t) => { tokens = t; },
    redirectToAuthorization: () => { throw fail('HF_LOGIN_REQUIRED'); },
    saveCodeVerifier: () => {},
    codeVerifier: () => { throw fail('HF_LOGIN_REQUIRED'); },
  };
}

// 결과 읽기: structuredContent가 있으면 그것, 없으면 text 블록의 JSON. 실패 내용(계정 정보가 섞일 수 있음)은 버린다.
export function readResult(r) {
  if (!r || r.isError) throw fail('HF_TOOL_ERROR');
  if (r.structuredContent) return r.structuredContent;
  const text = (r.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  try { return JSON.parse(text); } catch { return { text }; }
}

// 객체 안 어디에 있든 test가 값을 돌려주는 첫 항목 (응답 모양 미확인 대비, 앞에서부터 너비 우선)
export function findFirst(obj, test) {
  const queue = [obj];
  while (queue.length) {
    const v = queue.shift();
    if (!v || typeof v !== 'object') continue;
    for (const [k, x] of Object.entries(v)) {
      const hit = test(k, x);
      if (hit !== undefined) return hit;
      queue.push(x);
    }
  }
  return undefined;
}

const TERMINAL_FAIL = ['failed', 'nsfw', 'ip_detected', 'canceled', 'cancelled', 'error', 'rejected', 'timeout', 'expired'];
const TERMINAL_DONE = ['completed', 'complete', 'succeeded', 'success', 'done', 'finished'];
// 진행 중으로 보는 상태. 이 밖의 상태(모르는 값)는 끝난 것으로 보고 멈춘다. 상태가 없으면 진행 중으로 본다.
const RUNNING = ['queued', 'pending', 'in_progress', 'processing', 'running', 'waiting', 'starting', 'submitted'];
const POLL_GAP_MS = 2000; // jobs_wait가 바로 돌아와도 MCP를 쉬지 않고 부르지 않게 한다
const POLL_MAX = 30; // 되돌이 상한 (signal이 없을 때도 끝나게 한다)

const pause = (ms, signal) => new Promise((resolve) => {
  if (signal?.aborted) return resolve();
  const t = setTimeout(resolve, ms);
  signal?.addEventListener?.('abort', () => { clearTimeout(t); resolve(); }, { once: true });
});

export function createHiggsfieldMcpGen({ saved, model = DEFAULT_HF_MCP_MODEL, refMediaIds = [], fetchFn = fetch, connectFn = null, pollGapMs = POLL_GAP_MS }) {
  const provider = storedProvider(saved);
  let mcp = null;
  const connect = async () => {
    if (mcp) return mcp;
    if (connectFn) { mcp = await connectFn(); return mcp; } // 시험용
    const c = new Client({ name: 'treagent-card', version: '1.0.0' });
    await c.connect(new StreamableHTTPClientTransport(new URL(HF_MCP_URL), { authProvider: provider }));
    mcp = c;
    return c;
  };
  const call = async (name, args) => {
    try {
      return readResult(await (await connect()).callTool({ name, arguments: args }));
    } catch (e) {
      mcp = null; // 다음 호출에서 다시 연결한다
      throw e?.code ? e : fail('HF_MCP_FAILED');
    }
  };

  const fn = async (input, { signal } = {}) => {
    const params = {
      model,
      prompt: `${CHARACTER_STYLE}\n${input.user}`,
      aspect_ratio: '9:16',
      use_unlim: true,
      ...(refMediaIds.length ? { medias: refMediaIds.map((value) => ({ value, role: 'image_references' })) } : {}),
    };
    const sub = await call('generate_image_batch', { requests: [{ index: 0, params }], context: 'Illustration for a finished walking-trip card.' });
    const jobId = findFirst(sub, (k, v) => (k === 'job_id' && typeof v === 'string' ? v : undefined));
    if (!jobId || !UUID.test(jobId)) throw fail('HF_NO_JOB'); // 무제한 거절, 요청 거절은 여기서 끝난다

    let url = null;
    for (let i = 0; !url; i += 1) {
      if (signal?.aborted || i >= POLL_MAX) throw fail('IMAGE_TIMEOUT');
      if (i > 0) await pause(pollGapMs, signal);
      if (signal?.aborted) throw fail('IMAGE_TIMEOUT');
      const w = await call('jobs_wait', { jobs: [{ index: 0, job_id: jobId }], timeout_seconds: 15 });
      const status = findFirst(w, (k, v) => (k === 'status' && typeof v === 'string' ? v.toLowerCase() : undefined));
      if (TERMINAL_FAIL.includes(status)) throw fail(`IMAGE_${status.toUpperCase()}`);
      url = findFirst(w, (k, v) => (typeof v === 'string' && /^https:\/\//.test(v) && /url/i.test(k) ? v : undefined)) ?? null;
      // 응답 모양은 미확인이다 [확인 필요]. 'url'이 없는 키에 주소가 있으면 https 값을 하나 더 찾아본다.
      if (!url && TERMINAL_DONE.includes(status)) {
        url = findFirst(w, (_k, v) => (typeof v === 'string' && /^https:\/\//.test(v) ? v : undefined)) ?? null;
        if (!url) throw fail('IMAGE_NO_URL');
      }
      if (!url && status && !TERMINAL_DONE.includes(status) && !RUNNING.includes(status)) throw fail('IMAGE_UNKNOWN_STATUS');
    }
    const img = await fetchFn(url, { signal });
    if (!img.ok) throw fail('IMAGE_DOWNLOAD');
    const mime = (img.headers.get('content-type') ?? 'image/png').split(';')[0].trim();
    return { value: { base64: Buffer.from(await img.arrayBuffer()).toString('base64'), mime }, usage: null };
  };
  fn.model = `higgsfield-mcp:${model}`;
  return fn;
}

// 설정이 없거나 읽을 수 없으면 null (그러면 지금처럼 Gemini 이미지 생성 또는 고정 카드)
export function createHiggsfieldMcpGenFromEnv(env = process.env) {
  if (!env.HF_MCP_AUTH) return null;
  let saved;
  try { saved = JSON.parse(Buffer.from(env.HF_MCP_AUTH, 'base64').toString('utf8')); } catch { return null; }
  if (!saved?.client || !saved?.tokens) return null;
  const refMediaIds = String(env.HF_MCP_REF_MEDIA_IDS ?? '').split(',').map((s) => s.trim()).filter((s) => UUID.test(s));
  return createHiggsfieldMcpGen({ saved, model: env.HF_MCP_MODEL || DEFAULT_HF_MCP_MODEL, refMediaIds });
}
