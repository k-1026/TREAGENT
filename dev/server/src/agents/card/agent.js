import { createBudget } from '../common/budget.js';
import { AGENT_LIMITS } from '../common/config.js';
import { runPipeline, NOOP_RUN, finishFor, errorCode } from '../common/pipeline.js';
import { clean } from '../course/tools.js';

// 하랑이 카드 에이전트 (구조 변경 2026-12-01, 사용자 결정):
//   사실 묶음(코드) → 프롬프트 틀(코드) → 이미지 생성(Gemini 1번) → 카드 조립(코드) → 카드 저장(코드). 폴백은 고정 카드 틀.
//   프롬프트 작성 AI와 이미지 검증·LLM 검토는 뺐다. 그림에 글자가 들어가거나 캐릭터 모습이 달라져도 거르지 못한다 [확인 필요].
//   캐릭터 고정 문구는 image_gen.js가 앞에 붙인다. 장면 틀 문구는 brand/character/prompts.md에 기록한다 (창작, 팀 확정 전).
// 코스 완주 때 미션 결과마다 한 장씩 만든다. 이용자 사진·영수증·좌표는 재료로 쓰지 않는다.
// 카드 문구, 레이아웃, 도장은 코드(템플릿)가 채운다.

export const PROMPT_VERSION = 'card-v3';
export const CARD_SCHEMAS = {
  image: null, // 호출하는 쪽이 이미지 생성 함수를 넣는다 ({ value: { base64, mime } }). 아래 createCardAgent 설명 참고
};

// 장면 틀 (창작 임시값, 팀 확정 전 [결정 필요]). 기록: brand/character/prompts.md "하랑이 카드 장면 틀".
const KIND_SCENE = { quiz: '퀴즈를 풀고 기뻐하는', photo: '기념사진을 찍는', receipt: '기념품을 산' };
export function cardPrompt(facts) {
  const theme = { history: '옛 골목과 근대 건물', culture: '전시와 공연', nature: '초록 나무와 공원' }[facts.theme] ?? '대구 골목';
  return [
    `하랑이가 ${facts.placeName}에서 ${KIND_SCENE[facts.kind] ?? '산책하는'} 장면.`,
    `배경 분위기: ${theme}. 밝고 따뜻한 일러스트, 카드 한 장 크기.`,
    '그림 안에 글자, 간판 글씨, 실존 인물, 실제 가게 이름을 넣지 않는다.',
  ].join(' ');
}

export const CARD_LIMITS = Object.freeze({ promptMaxChars: 600, imageMaxChars: 8_000_000, mimes: ['image/png', 'image/jpeg', 'image/webp'] });

// 카드 소재로 쓰지 않는 주의 소재 (CLAUDE.md 민감한 소재). 걸리면 고정 카드 틀로 보낸다. [확인 필요] 목록은 팀이 보강한다.
const SENSITIVE = /식민|전쟁|참사|학살|폭염\s*경보|한파\s*경보/;

// results: [{ placeName, kind, passed, caution? }]  (완주 기록. 좌표·사진·영수증은 넣지 않는다)
export function buildCardFacts({ courseTheme, date, result }) {
  return {
    theme: clean(courseTheme ?? ''),
    date: typeof date === 'string' ? date : '',
    placeName: clean(result.placeName),
    kind: result.kind,
    passed: result.passed === true,
    sensitive: SENSITIVE.test(`${result.placeName} ${result.caution ?? ''}`),
  };
}

// 그림 값 형식·크기 (카드를 그릴 수 있는 값인지만 본다. 검증 단계가 아니라 받은 값을 쓸지 고르는 데만 쓴다)
export function checkImage(value, limits = CARD_LIMITS) {
  if (value === null || typeof value !== 'object') return { ok: false, code: 'NOT_OBJECT' };
  if (!limits.mimes.includes(value.mime)) return { ok: false, code: 'BAD_MIME' };
  if (typeof value.base64 !== 'string' || value.base64.length === 0) return { ok: false, code: 'NO_IMAGE' };
  if (value.base64.length > limits.imageMaxChars) return { ok: false, code: 'TOO_LARGE' };
  return { ok: true };
}

// llms: { image }  (image: async ({ system, user }, { signal }) => ({ value: { base64, mime }, usage }))
// saveCard: async (card) => 저장된 카드  (추가만 하는 저장. 호출하는 쪽이 DB에 연결한다)
// fixedCard: { base64, mime }  미리 만든 고정 카드 틀 이미지 (폴백)
export function createCardAgent({ llms, saveCard = async (c) => c, fixedCard = null, recorder = null, limits = AGENT_LIMITS, climits = CARD_LIMITS, makeBudget = () => createBudget({ maxCalls: limits.maxLlmCalls, deadlineMs: limits.deadlineMs }) }) {
  return async function makeCard({ courseTheme, date, result }, { actorKey = null } = {}) {
    const run = recorder ? recorder.startRun({ agent: 'card', actorKey }) : NOOP_RUN;
    const facts = buildCardFacts({ courseTheme, date, result });

    // 템플릿이 채우는 문구 (LLM이 정하지 않는다). 창작 임시값, 팀 확정 전.
    const assembleCard = (image, source) => ({
      placeName: facts.placeName,
      stamp: facts.passed,
      date: facts.date,
      caption: facts.passed ? `${facts.placeName}에서 도장을 받았어요.` : `${facts.placeName}에 다녀왔어요.`,
      image,
      source,
    });

    const nodes = [
      {
        id: 'facts',
        kind: 'code',
        summary: () => ({ kind: facts.kind, passed: facts.passed }),
        run: () => (facts.sensitive ? { ok: true, code: 'SENSITIVE', patch: { sensitive: true } } : { ok: true }), // 주의 소재는 이미지 생성을 건너뛴다
        next: (s) => (s.sensitive ? 'fixed_card' : 'template'),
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
        summary: () => ({ kind: facts.kind }),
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

    try {
      const result = await runPipeline({ nodes, run, llms, budget: makeBudget(), limits, promptVersion: PROMPT_VERSION });
      finishFor(run, result);
      if (result.status === 'failed') return { ok: false, reason: result.code, runId: run.id };
      return { ok: true, card: result.state.saved ?? result.state.card, source: result.state.card.source, runId: run.id };
    } catch (err) {
      // 이미지 생성이 실패해도 카드는 나온다: 고정 카드 틀로 내려간다.
      const card = assembleCard(fixedCard, 'fixed');
      let saved = card;
      try { saved = (await saveCard(card)) ?? card; } catch { /* 저장 실패는 카드를 막지 않는다 */ }
      run.finish({ outcome: 'fallback', fallbackReason: errorCode(err) });
      return { ok: true, card: saved, source: 'fixed', runId: run.id };
    }
  };
}
