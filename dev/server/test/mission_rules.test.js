import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POSES, quizFor, gradeQuiz, quizHint, checkMadeQuiz, kindsFor, pickKind, photoTask, receiptTask, matchStoreName, receiptDateIs,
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
  for (const a of ['6시', '17시', '오전 6시', '모름', '']) assert.equal(gradeQuiz(q, a), false, a);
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

test('종류: 인증샷은 늘, 퀴즈는 문제를 만들 수 있을 때, 영수증은 receiptOk인 장소만', () => {
  assert.deepEqual(kindsFor(P()), ['quiz', 'photo']);
  assert.deepEqual(kindsFor(P({ receiptOk: true })), ['quiz', 'photo', 'receipt']);
  assert.deepEqual(kindsFor(P({ openHour: null, closeHour: null, closedWeekdays: [] })), ['photo']);
  assert.deepEqual(kindsFor(P({ receiptOk: true }), ['receipt', 'quiz']), ['quiz', 'receipt']); // 요청한 종류와 겹치는 것만
});

test('종류 고르기는 무작위(코드)이다', () => {
  assert.equal(pickKind(['quiz', 'photo', 'receipt'], () => 0), 'quiz');
  assert.equal(pickKind(['quiz', 'photo', 'receipt'], () => 0.99), 'receipt');
  assert.equal(pickKind([], () => 0), null);
});

test('인증샷과 영수증 과제는 대사로 나간다 (포즈는 무작위)', () => {
  const t = photoTask(P(), () => 0);
  assert.equal(t.pose, POSES[0]);
  assert.ok(t.task.includes(POSES[0]) && t.task.includes('약령시한의약박물관'));
  assert.ok(receiptTask(P()).includes('영수증'));
});

test('영수증 가게 이름: 띄어쓰기·괄호·지점 표기가 달라도 같은 곳이면 맞다', () => {
  const place = P({ name: '대구약령시한의약박물관' });
  for (const s of ['대구약령시 한의약박물관', '(재)대구약령시한의약박물관', '약령시한의약박물관 매점']) assert.equal(matchStoreName(s, place), true, s);
  for (const s of ['스타벅스 반월당점', '', '박물']) assert.equal(matchStoreName(s, place), false, s);
});

test('영수증 날짜: 오늘(한국 시간)과 같아야 하고, 읽지 못하면 아니다', () => {
  const today = '2026-11-30';
  for (const s of ['2026-11-30', '2026.11.30', '26/11/30', '2026년 11월 30일 14:02']) assert.equal(receiptDateIs(s, today), true, s);
  for (const s of ['2026-11-29', '2025-11-30', '', '모름']) assert.equal(receiptDateIs(s, today), false, s);
});
