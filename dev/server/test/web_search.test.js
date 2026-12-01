import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaceWebSearch, createAreaWebSearch, OFFICIAL_DOMAINS } from '../src/search/tavily.js';

const PLACE = { id: 'J10', name: '계산성당', lat: 35.86, lng: 128.58 };
const okFetch = (results, calls = []) => async (url, init) => {
  calls.push({ url, init });
  return { ok: true, json: async () => ({ results }) };
};
const R = (url, content) => ({ title: 't', url, content, score: 0.9 });

test('키가 없으면 검색하지 않고 빈 결과', async () => {
  const calls = [];
  const search = createPlaceWebSearch({ apiKey: '', fetchImpl: okFetch([], calls) });
  assert.deepEqual(await search(PLACE), []);
  assert.equal(calls.length, 0);
});

test('공식 사이트로만 좁혀 장소 이름으로 찾고, 키는 헤더로만 보낸다 (좌표는 보내지 않는다)', async () => {
  const calls = [];
  const search = createPlaceWebSearch({ apiKey: 'tvly-test', fetchImpl: okFetch([R('https://tour.daegu.go.kr/a', '계산성당은 1902년에 지었다.')], calls) });
  const out = await search(PLACE);
  assert.deepEqual(out, [{ url: 'https://tour.daegu.go.kr/a', text: '계산성당은 1902년에 지었다.' }]);
  const body = JSON.parse(calls[0].init.body);
  assert.equal(calls[0].url, 'https://api.tavily.com/search');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer tvly-test');
  assert.ok(body.query.includes('계산성당'));
  assert.deepEqual(body.include_domains, [...OFFICIAL_DOMAINS]);
  assert.equal(body.search_depth, 'basic');
  assert.ok(!JSON.stringify(body).includes('35.86') && !JSON.stringify(body).includes('tvly-test'));
});

test('허용 사이트가 아닌 주소와 빈 내용은 버리고, 내용은 한 줄로 줄인다', async () => {
  const search = createPlaceWebSearch({
    apiKey: 'k',
    fetchImpl: okFetch([R('https://evil.example.com/x', '나쁜 글'), R('https://encykorea.aks.ac.kr/Article/1', '첫 줄\n\n둘째 줄'), R('https://jung.daegu.kr/b', '  ')]),
  });
  assert.deepEqual(await search(PLACE), [{ url: 'https://encykorea.aks.ac.kr/Article/1', text: '첫 줄 둘째 줄' }]);
});

test('같은 장소는 기억해 둔 결과를 쓰고(크레딧 절약), 기간이 지나면 다시 찾는다', async () => {
  const calls = [];
  let t = 0;
  const search = createPlaceWebSearch({ apiKey: 'k', fetchImpl: okFetch([R('https://tour.daegu.go.kr/a', '글')], calls), now: () => t, ttlMs: 1000 });
  await search(PLACE);
  await search(PLACE);
  assert.equal(calls.length, 1);
  t = 1000;
  await search(PLACE);
  assert.equal(calls.length, 2);
});

test('실패하면 빈 결과이고 코스를 막지 않는다 (실패는 기억하지 않는다)', async () => {
  let n = 0;
  const search = createPlaceWebSearch({ apiKey: 'k', fetchImpl: async () => { n += 1; throw new Error('network tvly-k'); } });
  assert.deepEqual(await search(PLACE), []);
  assert.deepEqual(await search(PLACE), []);
  assert.equal(n, 2);
  const bad = createPlaceWebSearch({ apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) }) });
  assert.deepEqual(await bad(PLACE), []);
});

test('지역 검색(새 장소 찾기): "대구 중구 + 지역"으로 관광·구청 사이트만 찾고 제목·주소·요약을 돌려준다', async () => {
  const calls = [];
  const search = createAreaWebSearch({ apiKey: 'k', fetchImpl: okFetch([{ title: '새 전시관', url: 'https://tour.daegu.go.kr/n', content: '대구 중구에 새로 연 전시관' }, R('https://encykorea.aks.ac.kr/a', '백과')], calls) });
  const out = await search('동성로');
  const body = JSON.parse(calls[0].init.body);
  assert.ok(body.query.includes('대구 중구') && body.query.includes('동성로'));
  assert.deepEqual(body.include_domains, ['tour.daegu.go.kr', 'jung.daegu.kr']);
  assert.deepEqual(out, [{ title: '새 전시관', url: 'https://tour.daegu.go.kr/n', snippet: '대구 중구에 새로 연 전시관' }]);
  assert.deepEqual(await createAreaWebSearch({ apiKey: '' })('동성로'), []);
});
