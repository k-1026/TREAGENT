import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POSES, quizFor, gradeQuiz, quizHint, checkMadeQuiz, kindsFor, pickKind, photoTask, gameTask, MISSION_GAMES,
} from '../src/agents/mission/rules.js';

const P = (o) => ({ id: 'p1', name: '약령시한의약박물관', type: 'exhibit', openHour: 9, closeHour: 18, closedWeekdays: [1], lat: 1, lng: 1, ...o });

test('포즈 후보는 20개이고 겹치지 않는다', () => {
  assert.equal(POSES.length, 20);
  assert.equal(new Set(POSES).size, 20);
});

test('퀴즈: DB의 운영 시간·휴관 요일로 문제를 만들고, 값이 없으면 만들지 않는다', () => {
  const close = quizFor(P(), () => 0);
  assert.ok(close.task.includes('약령시한의약박물관'));
  assert.ok(['open', 'close', 'closed_day'].includes(close.type));
  assert.equal(quizFor(P({ openHour: null, closeHour: null, closedWeekdays: [] }), () => 0), null);
  assert.equal(quizFor(P({ openHour: 0, closeHour: 24, closedWeekdays: [] }), () => 0), null); // 24시간 = 시각 문제 없음
});

test('퀴즈 채점(코드): 표기가 달라도 같은 값이면 맞다', () => {
  const q = { type: 'close', answer: 18 };
  for (const a of ['18', '18시', '18 시', '오후 6시', '오후6시', '저녁 6시', '18:00']) assert.equal(gradeQuiz(q, a), true, a);
  for (const a of ['17시', '오전 6시', '모름', '']) assert.equal(gradeQuiz(q, a), false, a);
  assert.equal(gradeQuiz(q, '6시'), true); // 오전·오후 없는 12시간제 답 (2026-12-04 점검 루프)
  const o = { type: 'open', answer: 9 };
  for (const a of ['9시', '오전 9시', '09:00', '아홉 시']) assert.equal(gradeQuiz(o, a), a !== '아홉 시', a);
  const d = { type: 'closed_day', answer: 1 };
  for (const a of ['월', '월요일', '월요일이요', ' 월요일 ']) assert.equal(gradeQuiz(d, a), true, a);
  for (const a of ['화요일', '일요일', '월화']) assert.equal(gradeQuiz(d, a), false, a);
});

test('AI 퀴즈: 정답은 근거 글에 있어야 하고 문제에 드러나면 안 된다, 채점은 띄어쓰기 무시·포함 허용', () => {
  const ev = [{ id: 'E2', placeId: 'p1', text: '약령시는 한약재를 사고파는 시장이다.' }];
  assert.deepEqual(checkMadeQuiz({ question: '무엇을 사고팔까요?', answer: '한약재', evidenceId: 'E2' }, ev), { ok: true, quiz: { type: 'made', answer: '한약재', task: '무엇을 사고팔까요?' } });
  assert.equal(checkMadeQuiz({ question: '무엇을?', answer: '인삼', evidenceId: 'E2' }, ev).code, 'ANSWER_NOT_IN_EVIDENCE');
  assert.equal(checkMadeQuiz({ question: '한약재?', answer: '한약재', evidenceId: 'E2' }, ev).code, 'ANSWER_EXPOSED');
  assert.equal(checkMadeQuiz({ question: '무엇을?', answer: '한약재', evidenceId: 'E9' }, ev).code, 'NO_EVIDENCE');
  assert.equal(checkMadeQuiz('글', ev).code, 'NOT_OBJECT');
  // 장소 이름은 정답이 될 수 없다 (띄어쓰기가 달라도 같다)
  const evName = [{ id: 'E1', text: '붉은벽돌 옛 성당은 종탑이 있어요.' }];
  assert.equal(checkMadeQuiz({ question: '이 장소는 어디인가요?', answer: '붉은벽돌옛성당', evidenceId: 'E1' }, evName, { placeName: '붉은벽돌 옛 성당' }).code, 'ANSWER_IS_PLACE');
  assert.equal(checkMadeQuiz({ question: '무엇이 있나요?', answer: '종탑', evidenceId: 'E1' }, evName, { placeName: '붉은벽돌 옛 성당' }).ok, true);
  assert.equal(checkMadeQuiz({ question: '무엇으로 지었나요?', answer: '벽돌', evidenceId: 'E1' }, evName, { placeName: '붉은벽돌 옛 성당' }).ok, true);
  const q = { type: 'made', answer: '한약재' };
  for (const a of ['한약재', '한 약재', '한약재요', '한약재!']) assert.equal(gradeQuiz(q, a), true, a);
  for (const a of ['약재', '인삼', '']) assert.equal(gradeQuiz(q, a), false, a);
  assert.equal(quizHint(q, 1), '세 글자예요.');
  assert.equal(quizHint(q, 2), "첫 글자는 '한'이에요.");
});

test('퀴즈 힌트는 코드가 만들고 정답을 그대로 말하지 않는다', () => {
  assert.equal(quizHint({ type: 'close', answer: 18 }), '오후에 문을 닫아요.');
  assert.equal(quizHint({ type: 'open', answer: 9 }), '오전에 문을 열어요.');
  assert.equal(quizHint({ type: 'closed_day', answer: 1 }), '주말이 아니라 평일이에요.');
  assert.equal(quizHint({ type: 'closed_day', answer: 0 }), '주말이에요.');
});

test('종류: 포즈 촬영·게임은 늘, 퀴즈는 문제를 만들 수 있을 때. 영수증은 없다 (2026-12-03)', () => {
  assert.deepEqual(kindsFor(P()), ['quiz', 'photo', 'game']);
  assert.deepEqual(kindsFor(P({ receiptOk: true })), ['quiz', 'photo', 'game']); // receiptOk는 더 쓰지 않는다
  assert.deepEqual(kindsFor(P({ openHour: null, closeHour: null, closedWeekdays: [] })), ['photo', 'game']);
  assert.deepEqual(kindsFor(P(), ['game', 'quiz']), ['quiz', 'game']); // 요청한 종류와 겹치는 것만
  assert.deepEqual(kindsFor(P(), ['receipt']), []);
});

test('종류 고르기는 무작위(코드)이다', () => {
  assert.equal(pickKind(['quiz', 'photo', 'game'], () => 0), 'quiz');
  assert.equal(pickKind(['quiz', 'photo', 'game'], () => 0.99), 'game');
  assert.equal(pickKind([], () => 0), null);
});

test('포즈 촬영과 게임 과제는 대사로 나간다 (포즈·게임은 무작위)', () => {
  const t = photoTask(P(), () => 0);
  assert.equal(t.pose, POSES[0]);
  assert.ok(t.task.includes(POSES[0]) && t.task.includes('약령시한의약박물관'));
  const g = gameTask(P(), () => 0);
  assert.equal(g.game, MISSION_GAMES[0]);
  assert.ok(g.task.includes(MISSION_GAMES[0].name) && g.task.includes('약령시한의약박물관'));
});

