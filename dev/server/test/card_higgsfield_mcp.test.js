import test from 'node:test';
import assert from 'node:assert/strict';
import { createHiggsfieldMcpGen, createHiggsfieldMcpGenFromEnv, findFirst, readResult } from '../src/agents/card/higgsfield_mcp_gen.js';
import { CHARACTER_STYLE } from '../src/agents/card/image_gen.js';

// 가짜 MCP 클라이언트: 실제 Higgsfield에 접속하지 않는다. 응답 모양은 실제 확인 전이라 두 가지 모양(structuredContent, text JSON)을 다 시험한다.
const JOB = '11111111-2222-4333-8444-555555555555';
const REF = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
function fakeMcp(replies) {
  const calls = [];
  return { calls, connectFn: async () => ({ callTool: async (req) => { calls.push(req); const r = replies[req.name].shift(); if (r instanceof Error) throw r; return r; } }) };
}
const text = (obj) => ({ content: [{ type: 'text', text: JSON.stringify(obj) }] });
const png = { ok: true, headers: new Headers({ 'content-type': 'image/png' }), arrayBuffer: async () => new TextEncoder().encode('PNG').buffer };

test('Higgsfield MCP: 작업을 하나 맡기고(use_unlim) 끝날 때까지 기다린 뒤 그림을 내려받는다', async () => {
  const m = fakeMcp({
    generate_image_batch: [text({ jobs: [{ index: 0, job_id: JOB }] })],
    jobs_wait: [{ structuredContent: { all_terminal: false, jobs: [{ index: 0, status: 'in_progress' }] } }, text({ all_terminal: true, jobs: [{ index: 0, status: 'completed', result_url: 'https://cdn.example/x.png' }] })],
  });
  const fetched = [];
  const gen = createHiggsfieldMcpGen({ saved: { client: {}, tokens: {} }, refMediaIds: [REF], connectFn: m.connectFn, pollGapMs: 0, fetchFn: async (u) => (fetched.push(u), png) });
  const r = await gen({ system: 's', user: 'Harangi at the alley' });
  assert.deepEqual(r.value, { base64: Buffer.from('PNG').toString('base64'), mime: 'image/png' });
  const sub = m.calls[0];
  assert.equal(sub.name, 'generate_image_batch');
  const params = sub.arguments.requests[0].params;
  assert.equal(params.use_unlim, true); // 크레딧으로 바꾸지 않는다
  assert.equal(params.model, 'nano_banana_pro');
  assert.ok(params.prompt.startsWith(CHARACTER_STYLE));
  assert.deepEqual(params.medias, [{ value: REF, role: 'image_references' }]);
  assert.equal(m.calls.filter((c) => c.name === 'jobs_wait').length, 2);
  assert.deepEqual(fetched, ['https://cdn.example/x.png']);
});

test('Higgsfield MCP: 작업 번호가 없거나(무제한 거절 등) 실패 상태면 에러로 끝난다 (카드 에이전트가 고정 카드로 내려간다)', async () => {
  const noJob = fakeMcp({ generate_image_batch: [text({ message: 'unlim not available' })], jobs_wait: [] });
  await assert.rejects(createHiggsfieldMcpGen({ saved: {}, connectFn: noJob.connectFn })({ user: 'u' }), { code: 'HF_NO_JOB' });
  const nsfw = fakeMcp({ generate_image_batch: [text({ jobs: [{ index: 0, job_id: JOB }] })], jobs_wait: [text({ jobs: [{ status: 'nsfw' }] })] });
  await assert.rejects(createHiggsfieldMcpGen({ saved: {}, connectFn: nsfw.connectFn })({ user: 'u' }), { code: 'IMAGE_NSFW' });
  const toolErr = fakeMcp({ generate_image_batch: [{ isError: true, content: [{ type: 'text', text: 'account detail' }] }], jobs_wait: [] });
  await assert.rejects(createHiggsfieldMcpGen({ saved: {}, connectFn: toolErr.connectFn })({ user: 'u' }), (e) => e.code === 'HF_TOOL_ERROR' && !e.message.includes('account'));
});

test('Higgsfield MCP: 환경변수가 없거나 깨져 있으면 만들지 않는다 (Gemini 또는 고정 카드로)', () => {
  assert.equal(createHiggsfieldMcpGenFromEnv({}), null);
  assert.equal(createHiggsfieldMcpGenFromEnv({ HF_MCP_AUTH: 'not-base64-json' }), null);
  const auth = Buffer.from(JSON.stringify({ client: { client_id: 'c' }, tokens: { access_token: 'a' } })).toString('base64');
  const gen = createHiggsfieldMcpGenFromEnv({ HF_MCP_AUTH: auth, HF_MCP_MODEL: 'gpt_image_2_6', HF_MCP_REF_MEDIA_IDS: `${REF}, not-a-uuid` });
  assert.equal(gen.model, 'higgsfield-mcp:gpt_image_2_6');
});

test('Higgsfield MCP 읽기 도우미: 어느 깊이에 있든 첫 값을 찾고, 실패 결과는 내용을 버린다', () => {
  assert.equal(findFirst({ a: { b: [{ job_id: 'x' }] } }, (k, v) => (k === 'job_id' ? v : undefined)), 'x');
  assert.deepEqual(readResult(text({ a: 1 })), { a: 1 });
  assert.deepEqual(readResult({ content: [{ type: 'text', text: 'plain' }] }), { text: 'plain' });
  assert.throws(() => readResult({ isError: true }), { code: 'HF_TOOL_ERROR' });
});

test('Higgsfield MCP: 끝났는데 주소를 못 찾거나 모르는 상태면 되풀이하지 않고 멈추고, 주소 키에 url이 없어도 https 값을 쓴다', async () => {
  const sub = () => [text({ jobs: [{ index: 0, job_id: JOB }] })];
  const noUrl = fakeMcp({ generate_image_batch: sub(), jobs_wait: [text({ jobs: [{ status: 'completed', result: 'not-a-link' }] })] });
  await assert.rejects(createHiggsfieldMcpGen({ saved: {}, connectFn: noUrl.connectFn, pollGapMs: 0 })({ user: 'u' }), { code: 'IMAGE_NO_URL' });
  assert.equal(noUrl.calls.filter((c) => c.name === 'jobs_wait').length, 1);
  const odd = fakeMcp({ generate_image_batch: sub(), jobs_wait: [text({ jobs: [{ status: 'mystery' }] })] });
  await assert.rejects(createHiggsfieldMcpGen({ saved: {}, connectFn: odd.connectFn, pollGapMs: 0 })({ user: 'u' }), { code: 'IMAGE_UNKNOWN_STATUS' });
  const err = fakeMcp({ generate_image_batch: sub(), jobs_wait: [text({ jobs: [{ status: 'error' }] })] });
  await assert.rejects(createHiggsfieldMcpGen({ saved: {}, connectFn: err.connectFn, pollGapMs: 0 })({ user: 'u' }), { code: 'IMAGE_ERROR' });
  const other = fakeMcp({ generate_image_batch: sub(), jobs_wait: [text({ jobs: [{ status: 'completed', image: 'https://cdn.example/y.png' }] })] });
  const fetched = [];
  await createHiggsfieldMcpGen({ saved: {}, connectFn: other.connectFn, pollGapMs: 0, fetchFn: async (u) => (fetched.push(u), png) })({ user: 'u' });
  assert.deepEqual(fetched, ['https://cdn.example/y.png']);
});

test('Higgsfield MCP: 진행 중이면 정해진 간격을 두고 다시 묻고, 상한에서 멈춘다', async () => {
  const waits = Array.from({ length: 40 }, () => text({ jobs: [{ status: 'in_progress' }] }));
  const m = fakeMcp({ generate_image_batch: [text({ jobs: [{ index: 0, job_id: JOB }] })], jobs_wait: waits });
  await assert.rejects(createHiggsfieldMcpGen({ saved: {}, connectFn: m.connectFn, pollGapMs: 0 })({ user: 'u' }), { code: 'IMAGE_TIMEOUT' });
  assert.equal(m.calls.filter((c) => c.name === 'jobs_wait').length, 30);
});
