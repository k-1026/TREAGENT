// Higgsfield MCP 로그인 (한 번만, 내 PC에서): 브라우저로 로그인하면 연결 정보와 토큰을 .higgsfield_auth.json에 쓴다.
//   실행 (dev/server에서): node scripts/higgsfield_login.mjs
//   그다음 파일 내용을 base64로 바꿔 HF_MCP_AUTH에 넣는다 (로컬 .env, Railway Variables).
//     PowerShell: [Convert]::ToBase64String([IO.File]::ReadAllBytes('.higgsfield_auth.json'))
//   토큰은 화면에 찍지 않는다. 파일은 .gitignore에 있어 커밋되지 않는다. Unlimited가 있는 계정으로 로그인한다.
// 근거: MCP TypeScript SDK examples/oauth/simpleOAuthClient.ts (브라우저 로그인 → 127.0.0.1:8090/callback → finishAuth)
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { Client, StreamableHTTPClientTransport, UnauthorizedError } from '@modelcontextprotocol/client';
import { HF_MCP_URL, CLIENT_METADATA, CALLBACK } from '../src/agents/card/higgsfield_mcp_gen.js';

let client;
let tokens;
let verifier;
const state = randomBytes(16).toString('hex');
const provider = {
  get redirectUrl() { return CALLBACK; },
  get clientMetadata() { return CLIENT_METADATA; },
  clientInformation: () => client,
  saveClientInformation: (c) => { client = c; }, // 처음 연결할 때 Higgsfield가 앱 등록 정보를 준다 (동적 등록)
  tokens: () => tokens,
  saveTokens: (t) => { tokens = t; },
  redirectToAuthorization: (url) => console.log(`\n브라우저에서 아래 주소를 열어 Higgsfield에 로그인하세요:\n${url}\n`),
  saveCodeVerifier: (v) => { verifier = v; },
  codeVerifier: () => verifier,
  state: () => state,
};

// 로그인이 끝나면 Higgsfield가 127.0.0.1:8090/callback으로 돌려보낸다. state는 SDK가 검사하지 않아서 여기서 본다.
const waitCallback = () => new Promise((resolve, reject) => {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, CALLBACK);
    if (u.pathname !== '/callback') { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end('로그인 완료. 이 창은 닫아도 됩니다.');
    srv.close();
    if (u.searchParams.get('state') !== state) reject(new Error('STATE_MISMATCH'));
    else resolve(u.searchParams);
  }).listen(8090, '127.0.0.1');
});

const url = new URL(HF_MCP_URL);
const mcp = new Client({ name: 'treagent-card-login', version: '1.0.0' });
try {
  await mcp.connect(new StreamableHTTPClientTransport(url, { authProvider: provider }));
} catch (e) {
  if (!(e instanceof UnauthorizedError)) throw e;
  const params = await waitCallback();
  await new StreamableHTTPClientTransport(url, { authProvider: provider }).finishAuth(params);
  await mcp.connect(new StreamableHTTPClientTransport(url, { authProvider: provider }));
}
const { tools } = await mcp.listTools();
if (!tools.some((t) => t.name === 'generate_image_batch')) throw new Error('NO_IMAGE_TOOL');
await writeFile('.higgsfield_auth.json', JSON.stringify({ client, tokens }), { mode: 0o600 });
console.log('저장했습니다: dev/server/.higgsfield_auth.json (커밋하지 마세요)');
await mcp.close();
