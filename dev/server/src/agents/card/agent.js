import { createBudget } from '../common/budget.js';
import { AGENT_LIMITS } from '../common/config.js';
import { runPipeline, NOOP_RUN, finishFor, errorCode } from '../common/pipeline.js';
import { clean } from '../course/tools.js';

// 하랑이 카드 에이전트
//   사실 묶음(코드) → 장면 묘사(Claude, 없으면 코드 틀) → 묘사 검사(코드) → 이미지 생성(1번) → 카드 조립(코드) → 카드 저장(코드)
//   폴백은 고정 카드 틀. 그림에 글자가 들어가거나 캐릭터 모습이 달라져도 거르지 못한다 [확인 필요].
//   캐릭터 고정 문구는 이미지 생성기(image_gen.js / higgsfield_mcp_gen.js)가 앞에 붙인다.
//   장면 틀·Claude 지시문은 brand/character/prompts.md에 기록한다 (창작, 팀 확정 전).
// 두 가지로 부른다
//   여행 카드 (2026-12-02 사용자 결정): 완주했을 때 여행 하나에 한 장. { courseTitle, courseTheme, date, places: [{ name, caution? }] }
//   장소 카드 (대화의 make_card): 장소 하나에 한 장. { courseTheme, date, result: { placeName, kind, passed, caution? } }
// 이용자 사진·영수증·좌표는 재료로 쓰지 않는다. 카드 문구, 레이아웃, 도장은 코드(템플릿)가 채운다.

export const PROMPT_VERSION = 'card-v4';
export const CARD_SCHEMAS = {
  image: null, // 호출하는 쪽이 이미지 생성 함수를 넣는다 ({ value: { base64, mime } }). 아래 createCardAgent 설명 참고
};

// Claude에게 주는 지시문 (창작 임시값 후보 A, 팀 확정 전 [결정 필요]). 기록: brand/character/prompts.md "여행 카드 장면 묘사 지시문".
export const PROMPT_SYSTEM = [
  'You write one image-generation prompt for a travel card.',
  'The mascot is Harangi, a chibi red squirrel with an apple on its head. Describe only the scene: pose, mood, background.',
  'Use the given places only as atmosphere. Never put text, letters, signs, logos, real people or real shop names in the picture.',
  'Answer in English, one paragraph, under 80 words, prompt text only.',
].join(' ');

// 장면 틀 (창작 임시값, 팀 확정 전 [결정 필요]). 기록: brand/character/prompts.md "하랑이 카드 장면 틀". Claude 키가 없을 때 쓴다.
const KIND_SCENE = { quiz: '퀴즈를 풀고 기뻐하는', photo: '포즈를 잡고 사진을 찍는', game: '게임을 깨고 기뻐하는' };
const THEME_SCENE = { history: '옛 골목과 근대 건물', culture: '전시와 공연', nature: '초록 나무와 공원' };
export function cardPrompt(facts) {
  const theme = THEME_SCENE[facts.theme] ?? '대구 골목';
  const place = facts.placeNames[0] ?? '대구';
  const scene = facts.trip ? '하루 길을 다 걷고 뿌듯해하는' : (KIND_SCENE[facts.kind] ?? '산책하는');
  return [
    `하랑이가 ${place}에서 ${scene} 장면.`,
    `배경 분위기: ${theme}. 밝고 따뜻한 일러스트, 카드 한 장 크기.`,
    '그림 안에 글자, 간판 글씨, 실존 인물, 실제 가게 이름을 넣지 않는다.',
  ].join(' ');
}

export const CARD_LIMITS = Object.freeze({ promptMaxChars: 600, imageMaxChars: 8_000_000, mimes: ['image/png', 'image/jpeg', 'image/webp'] });

// 카드 소재로 쓰지 않는 주의 소재 (CLAUDE.md 민감한 소재). 걸리면 고정 카드 틀로 보낸다. [확인 필요] 목록은 팀이 보강한다.
const SENSITIVE = /식민|전쟁|참사|학살|폭염\s*경보|한파\s*경보/;

// 사실 묶음. 여행 카드면 trip: true. 좌표·사진·영수증은 넣지 않는다.
export function buildCardFacts({ courseTitle, courseTheme, date, places, result }) {
  const list = result ? [{ name: result.placeName, caution: result.caution }] : (places ?? []);
  return {
    trip: !result,
    title: clean(courseTitle ?? ''),
    theme: clean(courseTheme ?? ''),
    date: typeof date === 'string' ? date : '',
    placeNames: list.map((p) => clean(p?.name ?? '')).filter(Boolean).slice(0, 7),
    kind: result?.kind ?? null,
    passed: result?.passed === true,
    sensitive: list.some((p) => SENSITIVE.test(`${p?.name ?? ''} ${p?.caution ?? ''}`)),
  };
}

// Claude가 쓴 장면 묘사 검사 (코드): 길이, 금칙어, 그림에 글자·간판·로고를 넣으라는 말.
// "no text", "without letters" 같은 금지 문장은 허용한다.
const BANNED_WORDS = /유일|최초|최고/;
const TEXT_ASK = /\b(text|letters?|captions?|signs?|signboards?|logos?|watermarks?|typography)\b/i;
const TEXT_TERM = String.raw`(?:text|letters?|captions?|signs?|signboards?|logos?|watermarks?|typography)`;
const TEXT_MOD = String.raw`(?:[a-z-]+\s+){0,2}`; // 'readable text', 'shop sign' 같은 꾸밈말 2개까지
const TEXT_NEGATED = new RegExp(
  String.raw`\b(?:no|without|never|free of|avoid(?:ing)?)\s+(?:any\s+)?${TEXT_MOD}${TEXT_TERM}` +
  String.raw`(?:\s*(?:,\s*(?:(?:or|and|nor)\s+)?|\s+(?:or|and|nor)\s+)${TEXT_MOD}${TEXT_TERM})*`,
  'gi',
);
export function checkScenePrompt(text, limits = CARD_LIMITS) {
  if (typeof text !== 'string') return { ok: false, code: 'NOT_TEXT' };
  const t = text.trim();
  if (t.length < 20 || t.length > limits.promptMaxChars) return { ok: false, code: 'BAD_LENGTH' };
  if (BANNED_WORDS.test(t)) return { ok: false, code: 'BANNED_WORD' };
  if (TEXT_ASK.test(t.replace(TEXT_NEGATED, ''))) return { ok: false, code: 'ASKS_TEXT' };
  return { ok: true, text: t };
}

// 그림 값 형식·크기 (카드를 그릴 수 있는 값인지만 본다. 검증 단계가 아니라 받은 값을 쓸지 고르는 데만 쓴다)
export function checkImage(value, limits = CARD_LIMITS) {
  if (value === null || typeof value !== 'object') return { ok: false, code: 'NOT_OBJECT' };
  if (!limits.mimes.includes(value.mime)) return { ok: false, code: 'BAD_MIME' };
  if (typeof value.base64 !== 'string' || value.base64.length === 0) return { ok: false, code: 'NO_IMAGE' };
  if (value.base64.length > limits.imageMaxChars) return { ok: false, code: 'TOO_LARGE' };
  return { ok: true };
}

// llms: { image, prompt? }
//   image: async ({ system, user, image? }, { signal }) => ({ value: { base64, mime }, usage })
//   prompt: async ({ system, user }, { signal }) => ({ value: 묘사 글, usage })  없으면 코드 틀(cardPrompt)
// saveCard: async (card) => 저장된 카드  (추가만 하는 저장. 호출하는 쪽이 DB에 연결한다)
// fixedCard: { base64, mime }  미리 만든 고정 카드 틀 이미지 (폴백)
export function createCardAgent({ llms, saveCard = async (c) => c, fixedCard = null, recorder = null, limits = AGENT_LIMITS, climits = CARD_LIMITS, makeBudget = () => createBudget({ maxCalls: limits.maxLlmCalls, deadlineMs: limits.deadlineMs }) }) {
  return async function makeCard(input, { actorKey = null } = {}) {
    const run = recorder ? recorder.startRun({ agent: 'card', actorKey }) : NOOP_RUN;
    const facts = buildCardFacts(input ?? {});

    // 템플릿이 채우는 문구 (LLM이 정하지 않는다). 창작 임시값, 팀 확정 전.
    const caption = facts.trip
      ? `${facts.title || '오늘 길'}을 끝까지 걸었어요.`
      : facts.passed ? `${facts.placeNames[0]}에서 도장을 받았어요.` : `${facts.placeNames[0]}에 다녀왔어요.`;
    const assembleCard = (image, source) => ({
      placeName: facts.trip ? null : facts.placeNames[0],
      title: facts.trip ? facts.title : null,
      stamp: facts.passed,
      date: facts.date,
      caption,
      image,
      source,
    });

    const nodes = [
      {
        id: 'facts',
        kind: 'code',
        summary: () => ({ trip: facts.trip, places: facts.placeNames.length, kind: facts.kind, passed: facts.passed }),
        run: () => (facts.sensitive ? { ok: true, code: 'SENSITIVE', patch: { sensitive: true } } : { ok: true }), // 주의 소재는 이미지 생성을 건너뛴다
        next: (s) => (s.sensitive ? 'fixed_card' : llms.prompt ? 'prompt' : 'template'),
      },
      {
        id: 'prompt',
        kind: 'llm',
        summary: () => ({ places: facts.placeNames.length, theme: facts.theme }),
        // 보내는 값: 길 이름·테마·장소 이름 (좌표·계정 없음)
        prompt: () => ({ system: PROMPT_SYSTEM, user: JSON.stringify({ title: facts.title, theme: facts.theme, places: facts.placeNames }) }),
        run: (s, { value }) => {
          const c = checkScenePrompt(value, climits);
          return c.ok ? { ok: true, patch: { imagePrompt: c.text } } : { ok: false, code: c.code };
        },
        next: () => 'image',
      },
      {
        id: 'template',
        kind: 'code',
        summary: () => ({ theme: facts.theme, kind: facts.kind }),
        run: () => ({ ok: true, patch: { imagePrompt: cardPrompt(facts) } }),
      },
      {
        id: 'image',
        kind: 'llm',
        summary: () => ({ trip: facts.trip, kind: facts.kind }),
        prompt: (s) => ({ system: '카드 그림을 그립니다.', user: s.imagePrompt }),
        // 그림 값이 없거나 형식이 다르면 고정 카드 틀을 쓴다 (다시 그리지 않는다).
        run: (s, { value }) => (checkImage(value, climits).ok ? { ok: true, patch: { image: value } } : { ok: true, code: 'NO_IMAGE', patch: { noImage: true } }),
        next: (s) => (s.noImage ? 'fixed_card' : 'assemble'),
      },
      { id: 'assemble', kind: 'code', run: (s) => ({ ok: true, patch: { card: assembleCard(s.image, 'generated') } }) },
      {
        id: 'save',
        kind: 'code',
        run: async (s) => ({ ok: true, patch: { saved: await saveCard(s.card) } }),
        next: () => null,
      },
      {
        id: 'fixed_card',
        kind: 'code',
        run: async () => {
          const card = assembleCard(fixedCard, 'fixed');
          return { ok: true, patch: { card, saved: await saveCard(card) } };
        },
        next: () => null,
      },
    ];
    // 묘사가 검사에 걸리면 한 번 더 쓰게 하고, 그래도 안 되면 코드 틀 대신 고정 카드로 간다 (틀로 이어 그리면 노드 순서가 꼬인다)
    const loops = { prompt: { to: 'prompt', exhaust: 'fixed_card' } };

    try {
      const result = await runPipeline({ nodes, loops, run, llms, budget: makeBudget(), limits, promptVersion: PROMPT_VERSION });
      finishFor(run, result);
      if (result.status === 'failed') return { ok: false, reason: result.code, runId: run.id };
      return { ok: true, card: result.state.saved ?? result.state.card, source: result.state.card.source, runId: run.id };
    } catch (err) {
      // 묘사·이미지 생성이 실패해도 카드는 나온다: 고정 카드 틀로 내려간다.
      const card = assembleCard(fixedCard, 'fixed');
      let saved = card;
      try { saved = (await saveCard(card)) ?? card; } catch { /* 저장 실패는 카드를 막지 않는다 */ }
      run.finish({ outcome: 'fallback', fallbackReason: errorCode(err) });
      return { ok: true, card: saved, source: 'fixed', runId: run.id };
    }
  };
}
