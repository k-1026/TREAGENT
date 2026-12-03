// 대화 중 웹 검색 (사용자 결정 2026-12-02): 주제 검색 함수, 검색 실행기, 지휘자의 긴 답, 생각 과정 설명
import test from 'node:test';
import assert from 'node:assert/strict';
import { AIMessage } from '@langchain/core/messages';
import { createTopicWebSearch, scrubQuery } from '../src/search/tavily.js';
import { createRunners } from '../src/agents/orchestrator/runners.js';
import { createOrchestrator, unwrapParens, isFormal, toHaeyo, isChitChat } from '../src/agents/orchestrator/agent.js';
import { withProgress, cleanDetail } from '../src/agents/common/progress.js';
import { createMemoryGameStores } from '../src/agents/stores/game_stores.js';

const call = (name, args = {}, id = name) => ({ name, args, id, type: 'tool_call' });
const asks = (...calls) => new AIMessage({ content: '', tool_calls: calls });
const says = (text) => new AIMessage({ content: text });
const fakeModel = (replies) => {
  let n = 0;
  return () => async () => replies[Math.min(n++, replies.length - 1)];
};
const request = (over = {}) => ({ text: '이상화가 누구야?', context: { step: 'travel', placeIds: [] }, places: [], userKey: 'user-1', ...over });

// 가짜 Tavily: 공식 사이트로 좁혔을 때와 넓혔을 때 다른 결과를 준다. 보낸 본문을 남긴다.
function fakeTavily({ official = [], general = [] } = {}) {
  const sent = [];
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    sent.push(body);
    const results = body.include_domains ? official : general;
    return { ok: true, json: async () => ({ results }) };
  };
  return { sent, fetchImpl };
}
const ENC = { url: 'https://encykorea.aks.ac.kr/Article/E0045393', content: '이상화는 대구 출신의 시인이다.' };
const BLOG = { url: 'https://example.com/a', content: '빼앗긴 들에도 봄은 오는가를 썼다.' };

test('검색어: 4자리 이상 숫자와 메일 주소를 지우고, 길이는 자르지 않는다', () => {
  assert.equal(scrubQuery('010 1234 5678 이상화 시인'), '010 이상화 시인');
  assert.equal(scrubQuery('a@b.com 삼성 창업'), '삼성 창업');
  assert.equal(scrubQuery('가'.repeat(50)).length, 50);
});

test('주제 검색: 공식 사이트에서 2건 이상이면 넓히지 않는다', async () => {
  const t = fakeTavily({ official: [ENC, { ...ENC, url: 'https://heritage.go.kr/x' }] });
  const r = await createTopicWebSearch({ apiKey: 'k', fetchImpl: t.fetchImpl })('이상화 시인');
  assert.equal(t.sent.length, 1);
  assert.ok(Array.isArray(t.sent[0].include_domains));
  assert.equal(r.results.length, 2);
  assert.equal(r.results[0].official, true);
});

test('주제 검색: 공식 사이트 결과가 모자라면 일반 웹까지 넓히고, 같은 검색어는 기억한다', async () => {
  const t = fakeTavily({ official: [ENC], general: [ENC, BLOG] });
  const search = createTopicWebSearch({ apiKey: 'k', fetchImpl: t.fetchImpl });
  const r = await search('이상화 시인');
  assert.equal(t.sent.length, 2);
  assert.equal(t.sent[1].include_domains, undefined);
  assert.deepEqual(r.results.map((x) => [x.url, x.official]), [[ENC.url, true], [BLOG.url, false]]);
  await search('이상화 시인');
  assert.equal(t.sent.length, 2); // 기억한 결과를 쓴다
});

test('주제 검색: 기억하는 검색어 수에 상한이 있고, 넘으면 가장 오래된 것부터 잊는다', async () => {
  const t = fakeTavily({ official: [ENC, { ...ENC, url: 'https://heritage.go.kr/x' }] });
  const search = createTopicWebSearch({ apiKey: 'k', fetchImpl: t.fetchImpl, maxEntries: 2 });
  await search('검색어 가');
  await search('검색어 나');
  await search('검색어 가'); // 기억함 → 다시 찾지 않는다
  assert.equal(t.sent.length, 2);
  await search('검색어 다'); // 상한 2개를 넘어서 가장 오래된 '검색어 가'를 잊는다
  assert.equal(t.sent.length, 3);
  await search('검색어 나'); // 아직 기억함
  assert.equal(t.sent.length, 3);
  await search('검색어 가'); // 잊었으니 다시 찾는다
  assert.equal(t.sent.length, 4);
});

test('주제 검색: 키가 없거나 실패하면 빈 결과 (원본 에러는 버린다)', async () => {
  assert.deepEqual((await createTopicWebSearch({ apiKey: '' })('삼성')).results, []);
  const boom = createTopicWebSearch({ apiKey: 'k', fetchImpl: async () => { throw new Error('secret-key-in-message'); } });
  assert.deepEqual((await boom('삼성 창업')).results, []);
});

test('검색 실행기: 결과에 번호를 붙이고, 생각 과정 설명(검색어·건수·출처)을 만든다', async () => {
  const topicSearch = async () => ({ query: '이상화 시인', results: [{ url: ENC.url, text: ENC.content, official: true }, { url: BLOG.url, text: BLOG.content, official: false }] });
  const runners = createRunners({ agents: {}, stores: createMemoryGameStores(), weatherService: null, topicSearch });
  const out = await runners.search({ query: '이상화 시인' });
  assert.equal(out.ok, true);
  assert.equal(out.data.found, 2);
  assert.equal(out.data.results[0].id, 'W1');
  assert.equal(out.detail, "'이상화 시인' · 2건 · encykorea.aks.ac.kr 외");
  const off = await createRunners({ agents: {}, stores: createMemoryGameStores(), weatherService: null }).search({ query: 'x' });
  assert.deepEqual(off, { ok: false, error: 'AGENT_OFF' });
});

const searchRunners = (results) => ({ search: async ({ query }) => ({ ok: true, data: { query, found: results.length, results }, detail: `'${query}' · ${results.length}건` }) });
const W = [{ id: 'W1', official: true, text: '이상화는 1901년 대구에서 태어난 시인이다. 빼앗긴 들에도 봄은 오는가를 썼다.', url: ENC.url }];

test('지휘자: 웹 검색 뒤의 긴 설명을 자르지 않고 그대로 쓴다 (괄호는 쉼표로 푼다)', async () => {
  const long = `이상화는 대구에서 태어난 시인이에요(1901년). ${'빼앗긴 들에도 봄은 오는가를 쓴 시인으로 알려져 있어요. '.repeat(40)}`.trim();
  assert.ok(long.length > 1000);
  const r = await createOrchestrator({ model: fakeModel([asks(call('web_search', { query: '이상화 시인' })), says(long)]), runners: searchRunners(W) })(request());
  assert.equal(r.kind, 'answer');
  assert.deepEqual(r.toolsCalled, ['web_search']);
  assert.ok(r.reply.includes('시인이에요, 1901년.'));
  assert.equal(r.reply.length, unwrapParens(long).length);
  assert.ok(!/[()]/.test(r.reply));
});

test('지휘자: 웹 검색 결과에 없는 숫자를 말하면 틀 문장으로 바꾼다', async () => {
  const r = await createOrchestrator({ model: fakeModel([asks(call('web_search', { query: '이상화 시인' })), says('이상화는 1850년에 태어났어요.')]), runners: searchRunners(W) })(request());
  assert.equal(r.kind, 'fixed');
  assert.ok(r.reply.includes('찾아보긴 했는데'));
});

test('지휘자: 검색하지 않은 답도 길이로 막지 않는다', async () => {
  const r = await createOrchestrator({ model: fakeModel([says('반가워요. '.repeat(100).trim())]), runners: searchRunners(W) })(request({ text: '안녕' }));
  assert.equal(r.kind, 'answer');
});

test('생각 과정: 검색 단계 끝 알림에 설명이 붙고, 좌표·긴 숫자는 지운다', async () => {
  const lines = [];
  await withProgress((l) => lines.push(l), () =>
    createOrchestrator({ model: fakeModel([asks(call('web_search', { query: '이상화 시인' })), says('이상화는 시인이에요.')]), runners: searchRunners(W) })(request()));
  const end = lines.find((l) => l.node === 'tool:web_search' && l.phase === 'end');
  assert.equal(end.detail, "'이상화 시인' · 1건");
  assert.equal(cleanDetail('위치 35.871234 · 전화 01012345678 · 3건'), '위치 · 전화 · 3건');
  assert.equal(cleanDetail(''), null);
  assert.equal(unwrapParens('삼성상회(1938년)에서'), '삼성상회, 1938년에서');
});

// ---- 해요체 (2026-12-02) ----
test('해요체: 문장 끝 합니다체를 찾고, "그러니까" 같은 이음말은 잡지 않는다', () => {
  assert.equal(isFormal('이상화는 시인입니다.'), true);
  assert.equal(isFormal('태어났습니다'), true);
  assert.equal(isFormal('무엇입니까?'), true);
  assert.equal(isFormal('추우니까 따뜻하게 입어요.'), false);
  assert.equal(isFormal('이상화는 시인이에요.'), false);
});

test('해요체: 코드 바꾸기는 자주 쓰는 끝맺음을 바꾼다', () => {
  assert.equal(toHaeyo('이상화는 시인입니다. 1901년에 태어났습니다.'), '이상화는 시인이에요. 1901년에 태어났어요.');
  assert.equal(toHaeyo('여기는 학교입니다. 삼성상회에서 시작되었습니다.'), '여기는 학교예요. 삼성상회에서 시작되었어요.');
  assert.equal(toHaeyo('시비가 있습니다. 운동을 합니다.'), '시비가 있어요. 운동을 해요.');
  assert.equal(toHaeyo('구금된 적도 있답니다. 시인이랍니다. 유명했답니다.'), '구금된 적도 있대요. 시인이래요. 유명했대요.');
  assert.equal(isFormal(toHaeyo('구금된 적도 있답니다.')), false);
});

test('지휘자: 답이 합니다체면 AI에게 해요체로 다듬게 하고, 생각 과정에 "말투 다듬기"가 나온다', async () => {
  const lines = [];
  const model = fakeModel([asks(call('web_search', { query: '이상화 시인' })), says('이상화는 1901년에 태어난 시인입니다.'), says('이상화는 1901년에 태어난 시인이에요.')]);
  const r = await withProgress((l) => lines.push(l), () => createOrchestrator({ model, runners: searchRunners(W) })(request()));
  assert.equal(r.reply, '이상화는 1901년에 태어난 시인이에요.');
  assert.ok(lines.some((l) => l.node === 'polish' && l.phase === 'end' && l.ok === true));
});

test('지휘자: 다듬기도 합니다체면 코드로 끝맺음을 바꾼다', async () => {
  const model = fakeModel([asks(call('web_search', { query: '이상화 시인' })), says('이상화는 1901년에 태어난 시인입니다.')]);
  const r = await createOrchestrator({ model, runners: searchRunners(W) })(request());
  assert.equal(r.reply, '이상화는 1901년에 태어난 시인이에요.');
});

// ---- 도구를 고르지 않으면 바로 웹 검색 (2026-12-02) ----
test('지휘자: AI가 도구를 고르지 않으면 그 답을 버리고 이용자 말로 웹 검색한 뒤 다시 답한다', async () => {
  const asked = [];
  const runners = { search: async ({ query }) => (asked.push(query), { ok: true, data: { query, found: W.length, results: W }, detail: 'x' }) };
  const model = fakeModel([says('그건 잘 모르겠어요.'), says('찾아보니 이상화는 시인이에요.')]);
  const r = await createOrchestrator({ model, runners })(request({ text: '이상화가 누구야?' }));
  assert.deepEqual(asked, ['이상화가 누구야']);
  assert.deepEqual(r.toolsCalled, ['web_search']);
  assert.equal(r.reply, '찾아보니 이상화는 시인이에요.');
});

test('잡담 판정: 인물을 묻는 "누구야"는 검색하고, 하랑이에게 묻는 "너 누구야"는 잡담', () => {
  assert.equal(isChitChat('이상화가 누구야'), false);
  assert.equal(isChitChat('서상돈은 누구'), false);
  assert.equal(isChitChat('너 누구야'), true);
  assert.equal(isChitChat('넌 누구니'), true);
  assert.equal(isChitChat('하랑이는 누구야'), true);
  assert.equal(isChitChat('안녕'), true);
});

test('지휘자: 검색 실행기가 없으면 예전처럼 도구 없이 답한다', async () => {
  const r = await createOrchestrator({ model: fakeModel([says('반가워요.')]), runners: {} })(request({ text: '안녕' }));
  assert.equal(r.reply, '반가워요.');
  assert.deepEqual(r.toolsCalled, []);
});

test('지휘자: 다듬은 글이 원래보다 많이 짧으면 버리고 코드로 끝맺음만 바꾼다', async () => {
  const long = '이상화는 1901년에 태어난 시인입니다. 빼앗긴 들에도 봄은 오는가를 썼습니다.';
  const model = fakeModel([asks(call('web_search', { query: '이상화 시인' })), says(long), says('이상화는 시인이에요.')]);
  const r = await createOrchestrator({ model, runners: searchRunners(W) })(request());
  assert.equal(r.reply, '이상화는 1901년에 태어난 시인이에요. 빼앗긴 들에도 봄은 오는가를 썼어요.');
});

// ---- 멈춘 AI 넘기기 (2026-12-02) ----
test('지휘자 모델: 한 짝이 시간 안에 답하지 않으면 다음 짝으로 넘어간다', async () => {
  const { createOrchestratorModel } = await import('../src/agents/orchestrator/model.js');
  const { createFailoverPool } = await import('../src/agents/common/failover.js');
  const pool = createFailoverPool({ entries: [{ apiKey: 'a', model: 'slow', keyNo: 1 }, { apiKey: 'b', model: 'fast', keyNo: 1 }] });
  const makeChat = (e) => ({ bindTools: () => ({ invoke: (_m, { signal }) => (e.model === 'slow' ? new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('aborted')))) : Promise.resolve(says('빨라요'))) }) });
  const call = createOrchestratorModel(pool, { attemptMs: 50, makeChat })([]);
  const t0 = Date.now();
  const out = await call([], { signal: AbortSignal.timeout(5000) });
  assert.equal(out.content, '빨라요');
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(pool.status()[0].lastCode, 'ATTEMPT_TIMEOUT');
});

// ---- 점검 루프 지적 (2026-12-04) ----
test('주제 검색: 일반 웹 검색이 실패해도 이미 찾은 공식 결과는 돌려주고, 기억하지 않는다', async () => {
  const sent = [];
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    sent.push(body);
    if (!body.include_domains) throw Object.assign(new Error('timeout'), { name: 'AbortError' });
    return { ok: true, json: async () => ({ results: [ENC] }) };
  };
  const search = createTopicWebSearch({ apiKey: 'k', fetchImpl });
  const r = await search('이상화 시인');
  assert.deepEqual(r.results.map((x) => x.url), [ENC.url]);
  await search('이상화 시인');
  assert.equal(sent.length, 4); // 일부 실패한 결과는 기억하지 않아 다시 찾는다
});

test('주제 검색: Tavily가 오류 응답을 주면 빈 결과를 기억하지 않는다', async () => {
  let n = 0;
  const fetchImpl = async () => (n++, { ok: false, json: async () => ({}) });
  const search = createTopicWebSearch({ apiKey: 'k', fetchImpl });
  assert.deepEqual((await search('삼성 창업')).results, []);
  const before = n;
  await search('삼성 창업');
  assert.ok(n > before); // 실패는 기억하지 않는다
});

test('주제 검색: 너무 긴 검색어는 보내지 않고 기억하지도 않는다', async () => {
  const t = fakeTavily({ official: [ENC] });
  const search = createTopicWebSearch({ apiKey: 'k', fetchImpl: t.fetchImpl });
  const r = await search('가'.repeat(5000));
  assert.deepEqual(r.results, []);
  assert.equal(t.sent.length, 0);
});

test('칩 명령: web_search 검색어 길이에 상한이 있다', async () => {
  const asked = [];
  const runners = { search: async ({ query }) => (asked.push(query), { ok: true, data: { query, found: 0, results: [] } }) };
  const r = await createOrchestrator({ model: null, runners })(request({ text: undefined, command: { tool: 'web_search', args: { query: '가'.repeat(5000) } } }));
  assert.equal(r.error, 'INVALID_COMMAND');
  assert.deepEqual(asked, []);
});

test('지휘자: 길 짜기 부탁이나 인사·감사에는 도구가 없어도 웹 검색을 하지 않고 AI 답을 쓴다', async () => {
  for (const text of ['오늘 걸을 만한 길 하나 짜줘', '고마워 하랑아 오늘 정말 즐거웠어']) {
    const asked = [];
    const runners = { search: async ({ query }) => (asked.push(query), { ok: true, data: { query, found: 0, results: [] } }) };
    const r = await createOrchestrator({ model: fakeModel([says('어떤 길이 좋아요? 역사, 문화, 자연 중에 골라 주세요.')]), runners })(request({ text }));
    assert.deepEqual(asked, [], text);
    assert.equal(r.kind, 'answer');
    assert.equal(r.reply, '어떤 길이 좋아요? 역사, 문화, 자연 중에 골라 주세요.');
  }
});

test('지휘자: 이야기하기가 고정 문장(실패)을 돌려주면 kind도 fixed다', async () => {
  const runners = { talk: async () => ({ ok: true, data: { reply: '앗, 지금은 제대로 대답을 못 했어요. 잠시 뒤에 다시 물어봐 주세요!', kind: 'fixed', sources: [] } }) };
  const r = await createOrchestrator({ model: fakeModel([asks(call('talk', { question: '안녕' }))]), runners })(request({ text: '안녕' }));
  assert.equal(r.kind, 'fixed');
});

const RP = [{ id: 'A1', name: '계산성당' }, { id: 'A2', name: '약전골목' }, { id: 'A3', name: '청라언덕' }];
const chatSpy = () => {
  const seen = [];
  const chat = async (a) => (seen.push(a), { ok: true, reply: '답', kind: 'chat', sources: [] });
  return { seen, runners: createRunners({ agents: { chat }, stores: createMemoryGameStores(), weatherService: null }) };
};

test('이야기하기 실행기: 미션 중에는 앱이 보낸 장소만 이름 찾기에 쓴다 (퀴즈 장소 근거가 새지 않게)', async () => {
  const { seen, runners } = chatSpy();
  const req = { context: { step: 'mission', placeIds: ['A2', 'A3'], ticketId: 't1' }, places: [RP[1], RP[2]], allPlaces: RP };
  await runners.talk({ question: '계산성당 언제 지어졌어?' }, req);
  assert.deepEqual(seen[0].allPlaces.map((p) => p.id), ['A2', 'A3']);
  // 미션이 없으면 전체 장소에서 이름을 찾는다
  await runners.talk({ question: '계산성당 언제 지어졌어?' }, { ...req, context: { step: 'travel', placeIds: ['A2', 'A3'] } });
  assert.deepEqual(seen[1].allPlaces.map((p) => p.id), ['A1', 'A2', 'A3']);
});

test('이야기하기 실행기: 장소를 정하지 않았고 길에 장소가 여럿이면 "여기"를 첫 장소로 정하지 않는다', async () => {
  const { findPlaces } = await import('../src/agents/chat/agent.js');
  const { seen, runners } = chatSpy();
  const req = { context: { step: 'travel', placeIds: ['A1', 'A2', 'A3'] }, places: RP, allPlaces: RP };
  await runners.talk({ question: '여기 몇 시까지 해?' }, req);
  assert.deepEqual(findPlaces('여기 몇 시까지 해?', seen[0].places, seen[0].allPlaces), []);
  // 이름을 말하면 길 안 장소는 그대로 찾는다
  assert.deepEqual(findPlaces('청라언덕 몇 시까지 해?', seen[0].places, seen[0].allPlaces).map((p) => p.id), ['A3']);
  // 장소를 정해 부르면 그 장소
  await runners.talk({ question: '여기 몇 시까지 해?', placeId: 'A3' }, req);
  assert.deepEqual(findPlaces('여기 몇 시까지 해?', seen[1].places, seen[1].allPlaces).map((p) => p.id), ['A3']);
  // 길에 장소가 하나면 그 장소
  await runners.talk({ question: '여기 몇 시까지 해?' }, { ...req, places: [RP[1]] });
  assert.deepEqual(findPlaces('여기 몇 시까지 해?', seen[2].places, seen[2].allPlaces).map((p) => p.id), ['A2']);
});
