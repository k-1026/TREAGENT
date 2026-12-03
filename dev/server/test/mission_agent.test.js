import test from 'node:test';
import assert from 'node:assert/strict';
import { createMissionAgent } from '../src/agents/mission/agent.js';
import { MISSION_LIMITS, gradeQuiz } from '../src/agents/mission/rules.js';
import { createFakeLlm } from '../src/agents/common/testing/fake_llm.js';

// 2026-12-04 점검 루프에서 나온 지적을 재현하는 시험 (미션 레인).

const LIMITS = { maxLlmCalls: 12, deadlineMs: 5000, llmTimeoutMs: 500, maxLoopAttempts: 2 };
const PLACE = { id: 'p1', name: '약령시', type: 'indoor', lat: 35.8701, lng: 128.6001, openHour: 9, closeHour: 18, closedWeekdays: [], hoursText: '09:00~18:00' };
const HERE = { latitude: 35.8701, longitude: 128.6001 };

function setup({ mlimits = MISSION_LIMITS, place = PLACE } = {}) {
  const stamps = [];
  const store = {
    hasStamp: async () => false,
    hasDuplicate: async () => false,
    addStamp: async (s) => { stamps.push(s); return { stampId: `s${stamps.length}` }; },
  };
  let n = 0;
  const agent = createMissionAgent({
    llms: { quiz_make: createFakeLlm([{}]), photo_check: createFakeLlm([{ placeVisible: true, poseMatch: true, inappropriate: false }]) },
    store, limits: LIMITS, mlimits, random: () => 0, newId: () => `t${++n}`,
  });
  return { agent, stamps, place };
}

test('제출 횟수 상한: 한 티켓에 동시에 여러 답을 내도 하나씩만 채점한다', async () => {
  const { agent, stamps } = setup();
  const s = await agent.start({ place: PLACE, position: HERE, allowedKinds: ['quiz'], userKey: 'u1' });
  assert.equal(s.mission.kind, 'quiz'); // 닫는 시각(18시) 문제
  const answers = Array.from({ length: 23 }, (_, i) => `${i + 1}시`);
  const rs = await Promise.all(answers.map((answer) => agent.submit({ ticketId: s.mission.ticketId, submission: { answer }, userKey: 'u1' })));
  const graded = rs.filter((r) => r.ok);
  assert.equal(graded.length, 1); // 나머지는 SUBMIT_IN_PROGRESS로 거절된다
  assert.ok(rs.filter((r) => !r.ok).every((r) => r.reason === 'SUBMIT_IN_PROGRESS'));
  assert.ok(stamps.length <= 1);
});

test('제출 횟수 상한: 상한을 다 쓰면 더 채점하지 않는다', async () => {
  const { agent } = setup();
  const s = await agent.start({ place: PLACE, position: HERE, allowedKinds: ['quiz'], userKey: 'u1' });
  const id = s.mission.ticketId;
  for (const a of ['1시', '2시']) assert.equal((await agent.submit({ ticketId: id, submission: { answer: a }, userKey: 'u1' })).status, 'retry');
  assert.equal((await agent.submit({ ticketId: id, submission: { answer: '3시' }, userKey: 'u1' })).status, 'held');
  assert.equal((await agent.submit({ ticketId: id, submission: { answer: '18시' }, userKey: 'u1' })).reason, 'ALREADY_DONE');
});

test('티켓 저장소: 한 계정이 많이 받아도 다른 이용자의 티켓은 지워지지 않는다', async () => {
  const { agent } = setup({ mlimits: { ...MISSION_LIMITS, ticketMax: 10, ticketMaxPerUser: 3 } });
  const victim = await agent.start({ place: PLACE, position: HERE, allowedKinds: ['photo'], userKey: 'victim' });
  for (let i = 0; i < 50; i += 1) await agent.start({ place: PLACE, position: HERE, allowedKinds: ['photo'], userKey: 'attacker' });
  assert.equal((await agent.replay({ ticketId: victim.mission.ticketId, userKey: 'victim' })).ok, true);
  assert.ok(agent.size() <= 4);
});

test('티켓 저장소: 전체가 꽉 차면 남의 티켓을 지우지 않고 새 미션을 거절한다', async () => {
  const { agent } = setup({ mlimits: { ...MISSION_LIMITS, ticketMax: 2, ticketMaxPerUser: 3 } });
  const a = await agent.start({ place: PLACE, position: HERE, allowedKinds: ['photo'], userKey: 'a' });
  await agent.start({ place: PLACE, position: HERE, allowedKinds: ['photo'], userKey: 'b' });
  const c = await agent.start({ place: PLACE, position: HERE, allowedKinds: ['photo'], userKey: 'c' });
  assert.deepEqual([c.ok, c.reason], [false, 'TICKETS_FULL']);
  assert.equal((await agent.replay({ ticketId: a.mission.ticketId, userKey: 'a' })).ok, true);
});

test('AI 퀴즈 채점: 후보 여러 개를 이어 붙인 답은 정답이 아니다', () => {
  const q = { type: 'made', answer: '1920' };
  const many = Array.from({ length: 25 }, (_, i) => String(1900 + i)).join('');
  assert.ok(many.length <= MISSION_LIMITS.answerMaxChars);
  assert.equal(gradeQuiz(q, many), false);
  assert.equal(gradeQuiz(q, '19191920'), false);
  assert.equal(gradeQuiz(q, '1920'), true);
  assert.equal(gradeQuiz(q, '1920년'), false); // 단위가 붙은 다른 표기는 [확인 필요] — 지금은 받지 않는다
  const w = { type: 'made', answer: '한약재' };
  for (const a of ['한약재요', '정답은 한약재입니다', '한약재이에요', '답은 한약재']) assert.equal(gradeQuiz(w, a), true, a);
  for (const a of ['인삼한약재', '한약재인삼', '한약재 인삼 녹용']) assert.equal(gradeQuiz(w, a), false, a);
});

test('요일 퀴즈 채점: 휴무일·휴일·일걸요의 "일"을 요일로 읽지 않는다', () => {
  const d = { type: 'closed_day', answer: 2 };
  for (const a of ['화요일 휴무일', '화요일일걸요', '화요일 휴일', '화 휴무일', '화요일이요']) assert.equal(gradeQuiz(d, a), true, a);
  for (const a of ['월요일', '화요일 수요일', '월화']) assert.equal(gradeQuiz(d, a), false, a);
  assert.equal(gradeQuiz({ type: 'closed_day', answer: 0 }, '일요일'), true);
  assert.equal(gradeQuiz({ type: 'closed_day', answer: 0 }, '일'), true);
});

test('시각 퀴즈 채점: 오전·오후 없는 12시간제 답("6시")도 오후 시각으로 맞게 본다', () => {
  const q = { type: 'close', answer: 18 };
  for (const a of ['6시', '6', '오후 6시', '18시']) assert.equal(gradeQuiz(q, a), true, a);
  for (const a of ['오전 6시', '아침 6시', '5시']) assert.equal(gradeQuiz(q, a), false, a);
  assert.equal(gradeQuiz({ type: 'open', answer: 9 }, '9시'), true);
  assert.equal(gradeQuiz({ type: 'open', answer: 9 }, '오후 9시'), false);
});
