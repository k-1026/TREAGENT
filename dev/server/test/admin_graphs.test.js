import test from 'node:test';
import assert from 'node:assert/strict';
import { GRAPHS } from '../src/admin/agent_graphs.js';

test('에이전트 구조도 9개가 있다 (미션 3종, 장소 DB 갱신 2종)', () => {
  assert.deepEqual(Object.keys(GRAPHS).sort(), ['card', 'chat', 'course', 'diary', 'mission_photo', 'mission_quiz', 'mission_receipt', 'place_db', 'place_db_update']);
});

test('모든 화살표와 되돌이가 같은 그래프의 노드를 가리킨다', () => {
  for (const [key, g] of Object.entries(GRAPHS)) {
    const ids = new Set(g.nodes.map((node) => node.id));
    assert.equal(ids.size, g.nodes.length, `${key}: 노드 id 중복`);
    for (const e of g.edges) assert.ok(ids.has(e.from) && ids.has(e.to), `${key}: 화살표 ${e.from}→${e.to}`);
    for (const l of g.loops) {
      assert.ok(ids.has(l.from) && ids.has(l.to) && ids.has(l.exhaustTo), `${key}: 되돌이 ${l.from}→${l.to}`);
    }
  }
});

test('노드 종류는 llm, code, human 중 하나다', () => {
  for (const g of Object.values(GRAPHS)) {
    for (const node of g.nodes) assert.ok(['llm', 'code', 'human'].includes(node.kind), node.id);
  }
});

test('코스 설계는 준비 → 테마 AI 3개(하나만 실행) → 순서 → 확인이고, 거부되면 그 테마 AI로 돌아간다', () => {
  const g = GRAPHS.course;
  assert.deepEqual(g.nodes.map((x) => x.id), ['prepare', 'history', 'culture', 'nature', 'order', 'checker', 'substitute']);
  for (const t of ['history', 'culture', 'nature']) {
    assert.ok(g.edges.some((e) => e.from === 'prepare' && e.to === t), t);
    assert.ok(g.edges.some((e) => e.from === t && e.to === 'order'), t);
    assert.ok(g.loops.some((l) => l.from === 'checker' && l.to === t), t);
  }
  assert.ok(!g.nodes.some((x) => ['judge', 'researcher', 'writer'].includes(x.id))); // 평가자·연구자·작성자 없음
  assert.ok(g.loops.every((l) => l.exhaustTo === 'substitute'));
});

test('되돌이의 from은 항상 되돌아갈 to보다 뒤에 있는 노드다 (앞으로 돌아간다)', () => {
  for (const [key, g] of Object.entries(GRAPHS)) {
    const order = g.nodes.map((node) => node.id);
    for (const l of g.loops) {
      assert.ok(order.indexOf(l.to) < order.indexOf(l.from), `${key}: ${l.from}→${l.to}`);
    }
  }
});

test('모든 노드는 화살표로 이어지거나, 되돌이의 소진 노드이거나, 도움말(optional)이다', () => {
  for (const [key, g] of Object.entries(GRAPHS)) {
    const reachable = new Set([g.nodes[0].id, ...g.edges.map((e) => e.to), ...g.loops.map((l) => l.exhaustTo)]);
    for (const node of g.nodes) assert.ok(reachable.has(node.id) || node.optional, `${key}: ${node.id}`);
  }
});

const MISSION = ['mission_quiz', 'mission_photo', 'mission_receipt'];

test('미션 3종은 도착 확인·종류 고르기(코드)로 시작하고, 퀴즈만 근거 조회·출제(AI)가 있으며, LLM 검토 노드가 없다', () => {
  for (const k of MISSION) {
    assert.deepEqual(GRAPHS[k].nodes.slice(0, 2).map((n) => [n.id, n.kind]), [['arrive', 'code'], ['pick_kind', 'code']], k);
    assert.ok(!GRAPHS[k].nodes.some((n) => /review|explain|generate/.test(n.id)), k);
  }
  assert.deepEqual(GRAPHS.mission_quiz.nodes.slice(2, 5).map((n) => [n.id, n.kind]), [['lookup', 'code'], ['quiz_make', 'llm'], ['task', 'code']]);
  assert.equal(GRAPHS.mission_photo.nodes[2].id, 'task');
});

test('하랑이 카드는 이미지 생성 하나만 LLM이다 (프롬프트는 코드 틀, 검토·검증 없음)', () => {
  const llm = GRAPHS.card.nodes.filter((x) => x.kind === 'llm').map((x) => x.id);
  assert.deepEqual(llm, ['image']);
});

test('미션 3종은 한 묶음(미션)이고, 다른 에이전트는 묶음이 없다', () => {
  for (const k of MISSION) assert.equal(GRAPHS[k].group, '미션', k);
  for (const k of ['course', 'chat', 'diary', 'card', 'place_db']) assert.equal(GRAPHS[k].group, undefined, k);
});

test('도움말: 퀴즈는 힌트, 인증샷·영수증은 다시 보기이고 모두 코드(LLM 호출 없음)이며 흐름 화살표에는 없다', () => {
  const helpOf = (k) => GRAPHS[k].nodes.filter((n) => n.optional);
  assert.deepEqual(helpOf('mission_quiz').map((n) => [n.id, n.kind]), [['hint', 'code']]);
  for (const k of ['mission_photo', 'mission_receipt']) assert.deepEqual(helpOf(k).map((n) => [n.id, n.kind]), [['replay', 'code']], k);
  for (const k of MISSION) {
    const [help] = helpOf(k);
    assert.ok(GRAPHS[k].edges.every((e) => e.from !== help.id && e.to !== help.id), k);
  }
});

test('종류마다 과제 확인이 다르다: 퀴즈는 코드 채점, 인증샷은 Gemini 사진 판정, 영수증은 Gemini 글자 읽기', () => {
  const node = (k, id) => GRAPHS[k].nodes.find((n) => n.id === id);
  assert.match(node('mission_photo', 'submit_check').note, /EXIF/);
  assert.match(node('mission_receipt', 'submit_check').note, /결제 정보/);
  assert.deepEqual([node('mission_quiz', 'grade').kind, node('mission_photo', 'judge').kind, node('mission_receipt', 'read').kind], ['code', 'llm', 'llm']);
  assert.match(node('mission_photo', 'judge').note, /포즈/);
  assert.match(node('mission_receipt', 'read').note, /글자/);
});

test('미션의 되돌이는 모두 폴백으로 소진되고, 판정 확인 불통과는 다시 제출로 돌아간다', () => {
  for (const k of MISSION) {
    assert.ok(GRAPHS[k].loops.every((l) => l.exhaustTo === 'fallback'), k);
    const jc = GRAPHS[k].loops.find((l) => l.from === 'judge_check');
    assert.equal(jc.to, 'submit', k);
  }
});
