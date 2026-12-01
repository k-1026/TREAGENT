import { distanceKm } from '../../ai/order_places.js';
import { FORBIDDEN_WORDS } from '../../ai/ai_config.js';

// 미션의 코드 문(규칙). 구조 변경 2026-11-30 (사용자 결정):
//   - 종류(퀴즈·인증샷·영수증)는 코드가 무작위로 고른다. 장소 설명은 미션이 아니라 이야기하기 도구가 맡는다.
//   - 퀴즈는 DB 값으로 코드가 내고 코드가 채점한다. 인증샷·영수증 과제는 고정 대사이고, 확인만 AI(Gemini)를 쓴다.
//   - LLM 검토(설명 검토·출제 검토)는 없다. 도착·판정 확인·도장은 코드가 한다 (거부권).
// 사용자 좌표(position)는 여기서 거리 계산에만 쓰고 저장·기록하지 않는다 (절대 규칙 1).

export const MISSION_KINDS = Object.freeze(['quiz', 'photo', 'receipt']);

// 미션 설정표. 숫자는 임시값이다. [결정 필요]
export const MISSION_LIMITS = Object.freeze({
  arriveRadiusM: 100, // 도착으로 보는 반경(m)
  maxSubmits: 3, // 제출 횟수 상한 (다 쓰면 도장을 보류한다)
  maxHints: 2, // 퀴즈 힌트 횟수 상한
  imageMaxChars: 6_000_000, // base64 문자열 길이 상한 (약 4.5MB)
  answerMaxChars: 100,
  ticketTtlMs: 30 * 60 * 1000,
  ticketMax: 500,
});

// 인증샷 포즈 후보 20개 (창작, 팀 확정 전 [결정 필요]). 얼굴이 나오지 않게 손·물건·그림자 위주로 골랐다.
// 사진은 Gemini로 가고 무료 등급은 사람이 검토할 수 있어서, 얼굴을 찍게 하지 않는다.
export const POSES = Object.freeze([
  '손 하트', '엄지 척', '브이', '손바닥으로 건물 받치기', '손가락 액자',
  '두 손 동그라미', '손 망원경', '손가락으로 이름판 가리키기', '하늘로 손 뻗기', '파이팅 주먹',
  'OK 손', '인사하는 손바닥', '꽃받침 손', '손가락으로 건물 높이 재기', '신발 앞코와 바닥 길',
  '내 그림자와 장소', '손에 든 물건과 장소', '손가락 세 개', '새끼손가락 약속', '손으로 지붕 모양 만들기',
]);

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']; // 0=일요일 (DB closed_weekdays와 같다)
const nameOf = (place) => String(place.name ?? '').replace(/\s+/g, ' ').trim();
const pickOne = (list, random) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];

// ---------------- 퀴즈 (코드 출제·코드 채점) ----------------

// 장소의 DB 값으로 낼 수 있는 퀴즈 문제들. 운영 시각(1~23시)과 쉬는 요일(하나뿐일 때)만 쓴다.
function quizCandidates(place) {
  const name = nameOf(place);
  const out = [];
  const hourOk = (h) => Number.isInteger(h) && h >= 1 && h <= 23;
  if (hourOk(place.closeHour)) out.push({ type: 'close', answer: place.closeHour, task: `${name}은(는) 몇 시에 문을 닫을까요?` });
  if (hourOk(place.openHour)) out.push({ type: 'open', answer: place.openHour, task: `${name}은(는) 몇 시에 문을 열까요?` });
  const days = Array.isArray(place.closedWeekdays) ? place.closedWeekdays : [];
  if (days.length === 1 && Number.isInteger(days[0]) && days[0] >= 0 && days[0] <= 6) {
    out.push({ type: 'closed_day', answer: days[0], task: `${name}은(는) 무슨 요일에 쉴까요?` });
  }
  return out;
}

// 퀴즈 하나를 무작위로 고른다. 낼 문제가 없으면 null (그 장소는 퀴즈를 뽑지 않는다).
export function quizFor(place, random = Math.random) {
  const list = quizCandidates(place);
  return list.length === 0 ? null : pickOne(list, random);
}

// 시각 답 읽기: "18", "18시", "오후 6시", "18:00" → 18. 모르면 null.
function readHour(text) {
  const s = String(text ?? '').replace(/\s+/g, '');
  const m = s.match(/(\d{1,2})(?::\d{2})?/);
  if (!m) return null;
  let h = Number(m[1]);
  if (/(오후|저녁|밤)/.test(s) && h < 12) h += 12;
  if (/(오전|아침|새벽)/.test(s) && h === 12) h = 0;
  return h;
}

// 요일 답 읽기: "월", "월요일", "월요일이요" → 1. 요일이 둘 이상이거나 없으면 null.
function readWeekday(text) {
  const s = String(text ?? '').replace(/\s+/g, '').replace(/요일/g, '');
  const found = [...s].filter((ch) => WEEKDAYS.includes(ch));
  return found.length === 1 ? WEEKDAYS.indexOf(found[0]) : null;
}

// ---------------- AI가 낸 퀴즈 (근거로 출제, 코드가 확인·채점) ----------------

const plain = (s) => String(s ?? '').replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase();
export const QUIZ_LIMITS = Object.freeze({ questionMax: 150, answerMax: 20 });

// 출제 확인(코드): 문제·정답 길이, 금칙어, 정답이 고른 근거 글에 실제로 있는지, 문제에 정답이 드러나지 않는지.
//   draft: { question, answer, evidenceId }, evidence: 공통 근거 조회 결과 (그 장소의 것)
//   placeName: 그 장소 이름. 이용자는 이미 그 장소에 와 있으므로 장소 이름을 정답으로 내지 않는다 (2026-12-01, 시험 결과).
export function checkMadeQuiz(draft, evidence, { placeName = '' } = {}) {
  if (draft === null || typeof draft !== 'object') return { ok: false, code: 'NOT_OBJECT' };
  const question = typeof draft.question === 'string' ? draft.question.trim() : '';
  const answer = typeof draft.answer === 'string' ? draft.answer.trim() : '';
  if (!question || question.length > QUIZ_LIMITS.questionMax || !answer || answer.length > QUIZ_LIMITS.answerMax) return { ok: false, code: 'LENGTH' };
  if (FORBIDDEN_WORDS.some((w) => question.includes(w))) return { ok: false, code: 'FORBIDDEN' };
  const name = plain(placeName);
  // 정답이 장소 이름을 품거나, 장소 이름의 대부분(60% 이상)이면 거부한다. "벽돌"처럼 이름 속 짧은 말은 허용한다.
  const ans = plain(answer);
  if (name && (ans.includes(name) || (name.includes(ans) && ans.length >= name.length * 0.6))) return { ok: false, code: 'ANSWER_IS_PLACE' };
  const ev = evidence.find((e) => e.id === draft.evidenceId);
  if (!ev) return { ok: false, code: 'NO_EVIDENCE' };
  if (!plain(ev.text).includes(plain(answer))) return { ok: false, code: 'ANSWER_NOT_IN_EVIDENCE' };
  if (plain(question).includes(plain(answer))) return { ok: false, code: 'ANSWER_EXPOSED' };
  return { ok: true, quiz: { type: 'made', answer, task: question } };
}

export function gradeQuiz(quiz, answer) {
  if (quiz.type === 'made') {
    const want = plain(quiz.answer);
    const got = plain(answer);
    return got.length > 0 && (got === want || (want.length >= 2 && got.includes(want))); // "한약재요"처럼 말끝이 붙어도 맞다
  }
  if (quiz.type === 'closed_day') return readWeekday(answer) === quiz.answer;
  return readHour(answer) === quiz.answer;
}

const COUNT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];

// 힌트(코드): 정답을 그대로 말하지 않는다. n: 몇 번째 힌트인지 (AI 퀴즈는 1번째 글자 수, 2번째 첫 글자)
export function quizHint(quiz, n = 1) {
  if (quiz.type === 'made') {
    const a = String(quiz.answer).replace(/\s+/g, '');
    if (n <= 1) return `${COUNT[a.length] ?? a.length} 글자예요.`;
    const first = a[0];
    const hasBatchim = /[가-힣]/.test(first) && (first.charCodeAt(0) - 0xac00) % 28 > 0;
    return `첫 글자는 '${first}'${hasBatchim ? '이에요' : '예요'}.`;
  }
  if (quiz.type === 'close') return quiz.answer >= 12 ? '오후에 문을 닫아요.' : '오전에 문을 닫아요.';
  if (quiz.type === 'open') return quiz.answer >= 12 ? '오후에 문을 열어요.' : '오전에 문을 열어요.';
  return quiz.answer === 0 || quiz.answer === 6 ? '주말이에요.' : '주말이 아니라 평일이에요.';
}

// ---------------- 종류 고르기 (코드, 무작위) ----------------

// 이 장소에서 낼 수 있는 종류. 인증샷은 늘, 퀴즈는 낼 문제가 있을 때, 영수증은 receiptOk인 장소만.
// requested가 있으면 그 안에서만 고른다.
export function kindsFor(place, requested = null) {
  const can = { quiz: quizCandidates(place).length > 0, photo: true, receipt: place.receiptOk === true };
  return MISSION_KINDS.filter((k) => can[k] && (!requested || requested.includes(k)));
}

export const pickKind = (kinds, random = Math.random) => (kinds.length === 0 ? null : pickOne(kinds, random));

// ---------------- 인증샷·영수증 과제 대사 (창작 임시값, 팀 확정 전) ----------------

export function photoTask(place, random = Math.random) {
  const pose = pickOne(POSES, random);
  return { pose, task: `${pose} 포즈로 ${nameOf(place)}이(가) 함께 보이게 사진을 찍어 주세요! 얼굴은 안 나와도 괜찮아요.` };
}

export const receiptTask = (place) => `${nameOf(place)}에서 산 것의 영수증을 찍어 주세요. 카드 번호 같은 결제 정보는 가려 주세요.`;

// ---------------- 영수증 확인 (Gemini가 읽고 코드가 판정) ----------------

const normName = (s) => String(s ?? '').replace(/\(.*?\)/g, '').replace(/[^0-9A-Za-z가-힣]/g, '');

// 영수증의 가게 이름이 장소 이름과 같은 곳인지. 띄어쓰기·괄호·"대구" 앞말·지점 표기 차이는 허용한다.
export function matchStoreName(read, place) {
  const got = normName(read);
  const core = normName(place.name).replace(/^대구/, '');
  if (core.length < 2 || got.length < Math.min(4, core.length)) return false; // 너무 짧은 글자(예: "박물")는 인정하지 않는다
  return got.includes(core) || core.includes(got);
}

// 영수증 날짜가 오늘(today: 'YYYY-MM-DD', 한국 시간)인지. 읽지 못하면 false (다시 찍게 한다).
export function receiptDateIs(text, today) {
  const m = String(text ?? '').match(/(\d{2,4})\D+(\d{1,2})\D+(\d{1,2})/);
  if (!m) return false;
  const y = m[1].length === 2 ? 2000 + Number(m[1]) : Number(m[1]);
  const iso = `${y}-${String(Number(m[2])).padStart(2, '0')}-${String(Number(m[3])).padStart(2, '0')}`;
  return iso === today;
}

// ---------------- 도착·제출·도장 확인 ----------------

const hasPos = (p) => Number.isFinite(p?.latitude) && Number.isFinite(p?.longitude);
const hasCoord = (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng);

// 도착 확인: 서버가 GPS 반경 안인지 계산한다. 위치를 모르면 도착으로 보지 않는다.
export function checkArrival({ position, place, radiusM = MISSION_LIMITS.arriveRadiusM }) {
  if (!hasPos(position) || !hasCoord(place)) return { ok: false, code: 'NO_POSITION' };
  const m = distanceKm({ lat: position.latitude, lng: position.longitude }, place) * 1000;
  return m <= radiusM ? { ok: true } : { ok: false, code: 'GPS_OUT' };
}

// 제출 점검(코드): 형식과 크기. 이미지는 prepareImage가 EXIF를 지운 뒤의 값만 쓴다.
export async function checkSubmission({ kind, submission, prepareImage, limits = MISSION_LIMITS }) {
  if (submission === null || typeof submission !== 'object') return { ok: false, code: 'NOT_OBJECT' };
  if (kind === 'quiz') {
    const a = typeof submission.answer === 'string' ? submission.answer.trim() : '';
    if (a.length === 0 || a.length > limits.answerMaxChars) return { ok: false, code: 'ANSWER_FORMAT' };
    return { ok: true, answer: a };
  }
  const raw = submission.imageBase64;
  if (typeof raw !== 'string' || raw.length === 0) return { ok: false, code: 'NO_IMAGE' };
  if (raw.length > limits.imageMaxChars) return { ok: false, code: 'IMAGE_TOO_LARGE' };
  const prepared = await prepareImage(raw, { kind });
  if (!prepared?.ok) return { ok: false, code: prepared?.code ?? 'IMAGE_PREP_FAILED' };
  return { ok: true, imageBase64: prepared.base64, imageHash: prepared.hash, imageMime: prepared.mime ?? 'image/jpeg' };
}

// 도장 전 확인(코드, 거부권): 과제를 통과했어도 GPS 반경, 한 장소 한 번만 도장, 같은 사진 중복을 다시 본다.
//   store: { hasStamp(userKey, placeId), hasDuplicate(userKey, placeId, hash) }
export async function confirmStamp({ kind, position, place, userKey, imageHash, store, radiusM = MISSION_LIMITS.arriveRadiusM }) {
  const gps = checkArrival({ position, place, radiusM });
  if (!gps.ok) return gps;
  if (await store.hasStamp(userKey, place.id)) return { ok: false, code: 'ALREADY_STAMPED' };
  if (kind !== 'quiz' && imageHash && (await store.hasDuplicate(userKey, place.id, imageHash))) return { ok: false, code: 'DUPLICATE' };
  return { ok: true };
}
