import { distanceKm } from '../../ai/order_places.js';
import { FORBIDDEN_WORDS } from '../../ai/ai_config.js';

// 미션의 코드 문(규칙). 구조 변경 2026-11-30 (사용자 결정):
//   - 종류(퀴즈·포즈 촬영·게임)는 코드가 무작위로 고른다. 장소 설명은 미션이 아니라 이야기하기 도구가 맡는다.
//     2026-12-03 변경 (사용자 결정, 팀 확인 전): 영수증 미션을 없애고 게임 미션을 넣었다.
//   - 퀴즈는 DB 값으로 코드가 내고 코드가 채점한다. 포즈 촬영 과제는 고정 대사이고, 확인만 AI(Gemini)를 쓴다.
//   - 게임은 순위표 기록을 보지 않고, [미션 완료]를 내면 과제를 한 것으로 본다 (2026-12-04 사용자 결정, 팀 확인 전). 도착 위치는 그대로 확인한다.
//   - LLM 검토(설명 검토·출제 검토)는 없다. 도착·판정 확인·도장은 코드가 한다 (거부권).
// 사용자 좌표(position)는 여기서 거리 계산에만 쓰고 저장·기록하지 않는다 (절대 규칙 1).

export const MISSION_KINDS = Object.freeze(['quiz', 'photo', 'game']);

// 게임 미션 후보: 장소 순위표가 있고 끝(깼는지)이 있는 게임만 넣는다 (games/board_rules.js의 이름·모드).
// 어떤 게임을 넣을지는 [결정 필요]. 지금은 짝맞추기 쉬운 판 하나.
export const MISSION_GAMES = Object.freeze([Object.freeze({ id: 'card_flip', mode: '4x3', name: '짝맞추기' })]);

// 미션 설정표. 숫자는 임시값이다. [결정 필요]
export const MISSION_LIMITS = Object.freeze({
  arriveRadiusM: 100, // 도착으로 보는 반경(m)
  maxSubmits: 3, // 제출 횟수 상한 (다 쓰면 도장을 보류한다)
  maxHints: 2, // 퀴즈 힌트 횟수 상한
  imageMaxChars: 6_000_000, // base64 문자열 길이 상한 (약 4.5MB)
  answerMaxChars: 100,
  ticketTtlMs: 30 * 60 * 1000,
  ticketMax: 500, // 전체 티켓 상한. 꽉 차면 남의 티켓을 지우지 않고 새 미션을 받지 않는다
  ticketMaxPerUser: 5, // 한 이용자가 들고 있을 수 있는 티켓 수. 넘으면 그 이용자의 가장 오래된 티켓을 지운다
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

// 시각 답 읽기: "18", "18시", "오후 6시", "18:00" → { hour: 18, marked }. 모르면 null.
//   marked: 오전·오후 같은 말이 붙었는가. 없으면 12시간제 답("6시")일 수 있어 채점에서 h와 h+12를 둘 다 본다 (2026-12-04 점검 루프).
function readHour(text) {
  const s = String(text ?? '').replace(/\s+/g, '');
  const m = s.match(/(\d{1,2})(?::\d{2})?/);
  if (!m) return null;
  let h = Number(m[1]);
  const pm = /(오후|저녁|밤)/.test(s);
  const am = /(오전|아침|새벽)/.test(s);
  if (pm && h < 12) h += 12;
  if (am && h === 12) h = 0;
  return { hour: h, marked: pm || am };
}

function hourMatches(text, want) {
  const r = readHour(text);
  if (!r) return false;
  if (r.hour === want) return true;
  return !r.marked && r.hour >= 1 && r.hour <= 11 && r.hour + 12 === want;
}

// 요일 답 읽기: "월", "월요일", "월요일이요", "화요일 휴무일", "화요일일걸요" → 요일 번호. 요일이 둘 이상이거나 없으면 null.
//   "X요일"이 있으면 그것만 본다. 없으면 '일'이 든 흔한 말(휴무일·휴일 등)을 지운 뒤 요일 글자가 하나일 때만 인정한다.
const DAY_WORDS = /(휴무일|휴관일|휴업일|정기휴일|공휴일|휴일|쉬는날|일걸요|일거예요|일껄요|일거에요|일까요|일듯)/g;
function readWeekday(text) {
  const s = String(text ?? '').replace(/\s+/g, '');
  const named = new Set([...s.matchAll(/([일월화수목금토])요일/g)].map((m) => m[1]));
  if (named.size > 0) return named.size === 1 ? WEEKDAYS.indexOf([...named][0]) : null;
  const rest = s.replace(DAY_WORDS, '');
  const found = [...rest].filter((ch) => WEEKDAYS.includes(ch));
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

// 정답 앞뒤에 붙어도 되는 말 (plain을 거친 뒤라 띄어쓰기·문장부호는 없다)
const ANSWER_PREFIXES = ['', '정답은', '정답', '답은', '답'];
const ANSWER_SUFFIXES = ['', '이요', '요', '입니다', '이에요', '예요', '이다', '다', '임', '이죠', '죠', '인가요', '일까요', '같아요', '인것같아요', '아닐까요', '이지요', '지요'];
const wrapsAnswer = (got, want) => ANSWER_PREFIXES.some((pre) => got.startsWith(pre) && ANSWER_SUFFIXES.some((suf) => got.slice(pre.length) === want + suf));

export function gradeQuiz(quiz, answer) {
  if (quiz.type === 'made') {
    const want = plain(quiz.answer);
    const got = plain(answer);
    if (got.length === 0) return false;
    if (got === want) return true;
    // "한약재요", "정답은 한약재입니다"처럼 앞뒤 말만 붙은 것은 맞다. 후보 여러 개를 이어 붙인 답은 맞지 않다 (2026-12-04 점검 루프).
    if (want.length < 2) return false;
    return wrapsAnswer(got, want);
  }
  if (quiz.type === 'closed_day') return readWeekday(answer) === quiz.answer;
  return hourMatches(answer, quiz.answer);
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

// 이 장소에서 낼 수 있는 종류. 포즈 촬영·게임은 늘, 퀴즈는 낼 문제가 있을 때.
// requested가 있으면 그 안에서만 고른다.
export function kindsFor(place, requested = null) {
  const can = { quiz: quizCandidates(place).length > 0, photo: true, game: MISSION_GAMES.length > 0 };
  return MISSION_KINDS.filter((k) => can[k] && (!requested || requested.includes(k)));
}

export const pickKind = (kinds, random = Math.random) => (kinds.length === 0 ? null : pickOne(kinds, random));

// ---------------- 포즈 촬영·게임 과제 대사 (창작 임시값, 팀 확정 전) ----------------

export function photoTask(place, random = Math.random) {
  const pose = pickOne(POSES, random);
  return { pose, task: `${pose} 포즈로 ${nameOf(place)}이(가) 함께 보이게 사진을 찍어 주세요! 얼굴은 안 나와도 괜찮아요.` };
}

export function gameTask(place, random = Math.random) {
  const game = pickOne(MISSION_GAMES, random);
  return { game, task: `${nameOf(place)}에서 ${game.name} 게임을 한 판 깨 주세요! 다 깨면 도장을 찍어 드려요.` };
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
  if (kind === 'game') return { ok: true }; // 게임은 낼 것이 없다. 순위표 기록도 보지 않는다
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
  if (kind === 'photo' && imageHash && (await store.hasDuplicate(userKey, place.id, imageHash))) return { ok: false, code: 'DUPLICATE' };
  return { ok: true };
}
