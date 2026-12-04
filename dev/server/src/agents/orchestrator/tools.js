import { trackProgress } from '../common/progress.js';
import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { PLACE_COUNT } from '../course/config.js';

// 지휘자(하랑이)가 부를 수 있는 도구 = 테마별 코스 설계 3개 + 미션·이야기하기·웹 검색·기록 정리·하랑이 카드.
// 코스 설계는 테마마다 도구가 따로 있고, 부른 테마의 AI만 실행된다 (사용자 결정 2026-11-30). 테마는 코드가 넣는다.
// AI가 정하는 것은 "어느 도구를, 어떤 동행·장소 수·장소로"까지다. 위치·계정·미션 번호·사진은 코드가 요청에서 꺼내 넣는다 (입력에 자리가 없다).
// 미션의 제출(판정·도장)은 도구가 아니다. 코드가 처리한다 (dev/CLAUDE.md: 점수·도장을 바꾸는 도구는 두지 않는다).
export const THEMES = ['history', 'culture', 'nature'];
export const COMPANIONS = ['solo', 'friends', 'kids', 'couple'];

const courseSchema = z.object({
  companion: z.enum(COMPANIONS).optional().describe('solo=혼자, friends=친구, kids=아이와 함께, couple=연인과. 말하지 않았으면 비운다'),
  placeCount: z.number().int().min(PLACE_COUNT.min).max(PLACE_COUNT.max).optional()
    .describe(`길에 넣을 장소 수 (${PLACE_COUNT.min}~${PLACE_COUNT.max}). 이용자가 개수를 말했을 때만 넣고, 아니면 비운다`),
});
const COURSE_WHEN = '이용자가 이 테마의 길을 원할 때만 부른다. 테마를 모르면 어느 코스 도구도 부르지 말고 물어본다. 한 번에 코스 도구 하나만 부른다.';

export const TOOL_DEFS = Object.freeze([
  { name: 'history_course', runner: 'course', fixed: { theme: 'history' }, description: `역사·옛날 건물·근대 골목 테마로 오늘 걸을 길을 짠다. ${COURSE_WHEN}`, schema: courseSchema },
  { name: 'culture_course', runner: 'course', fixed: { theme: 'culture' }, description: `문화·전시·공연 테마로 오늘 걸을 길을 짠다. ${COURSE_WHEN}`, schema: courseSchema },
  { name: 'nature_course', runner: 'course', fixed: { theme: 'nature' }, description: `자연·초록·숲·공원 테마로 오늘 걸을 길을 짠다. ${COURSE_WHEN}`, schema: courseSchema },
  {
    name: 'mission',
    runner: 'mission',
    description: '장소 미션. start=도착한 장소의 미션을 시작하거나 문제를 낸다, hint=진행 중인 퀴즈의 힌트, replay=진행 중인 과제를 다시 보여 준다. 도장을 주거나 정답을 알려 주지 못한다.',
    schema: z.object({
      action: z.enum(['start', 'hint', 'replay']),
      placeId: z.string().optional().describe('start일 때 장소 목록의 id'),
      kind: z.enum(['quiz', 'photo', 'game']).optional().describe('앱 개발 모드 전용. AI는 채우지 않는다'),
    }),
  },
  {
    name: 'talk',
    runner: 'talk',
    description: '이용자와 이야기한다. 장소의 운영 시간·계단·주의 질문, 게임 규칙(도장, 미션, 힌트 방법) 질문, 장소나 걷기에 대한 잡담에 부른다. 역사·유래·인물 질문은 web_search를 부른다. 짧은 인사나 감사는 도구 없이 답해도 된다.',
    schema: z.object({
      question: z.string().describe('이용자의 질문 그대로'),
      placeId: z.string().optional().describe('특정 장소에 대한 질문이면 장소 목록의 id'),
    }),
  },
  {
    // 웹 검색 (사용자 결정 2026-12-02, 팀 확인 전): 어느 단계에서든 역사·유래·인물·회사 질문이면 찾아보고 자세히 답한다.
    name: 'web_search',
    runner: 'search',
    description: '웹에서 찾아본다. 인물·회사·장소·사건의 역사, 유래, 시작, "누구야", "어떻게 생겼어", "왜 유명해" 같은 질문이면 어느 단계에서든 부른다. 장소 목록에 있는 장소의 역사를 물어도 부른다. 찾은 결과를 보고 자세히 답한다.',
    schema: z.object({
      query: z.string().min(2).max(200).describe('검색어 (예: "이상화 시인", "삼성 창업 역사", "대구 약령시 유래"). 이용자의 이름·연락처 같은 개인 정보는 넣지 않는다'),
    }),
  },
  {
    name: 'write_diary',
    runner: 'diary',
    description: '오늘 걸은 기록으로 일기를 쓴다. 하루를 마무리하거나 일기·기록 정리를 원할 때 부른다.',
    schema: z.object({}),
  },
  {
    name: 'make_card',
    runner: 'card',
    description: '장소 한 곳의 하랑이 카드를 만든다. 카드를 원할 때 부른다.',
    schema: z.object({ placeId: z.string().describe('장소 목록의 id') }),
  },
]);

export const TOOL_NAMES = Object.freeze(TOOL_DEFS.map((d) => d.name));

// ---- 칩 명령 (command): 앱의 칩이 "어느 도구를 어떤 값으로" 부를지 정해서 보낸다 ----
// AI가 도구를 고르지 않는다 (결과가 늘 같고 AI 비용이 들지 않는다). 실행기와 문지기(장소는 목록 안)는 AI가 부를 때와 같다.
// 코스 도구만 칩 전용 값(후보 길 수·뺄 장소·브리핑)을 더 받는다. 모르는 값은 버린다.
const ID = /^[A-Za-z0-9_-]{1,60}$/;
const courseCommand = courseSchema.extend({
  count: z.number().int().min(1).max(3).optional(),
  exclude: z.array(z.string().regex(ID)).max(15).optional(),
  briefing: z.boolean().optional(),
});
const COMMAND_SCHEMAS = Object.freeze(Object.fromEntries(TOOL_DEFS.map((d) => [d.name, d.runner === 'course' ? courseCommand : d.schema])));

// 결과: { ok: true, result } | { ok: false, error }  (result는 createAgentTools의 results 한 줄과 같은 모양)
export async function runCommand({ runners, request, command }) {
  const def = TOOL_DEFS.find((d) => d.name === command?.tool);
  if (!def) return { ok: false, error: 'INVALID_COMMAND' };
  const parsed = COMMAND_SCHEMAS[def.name].safeParse(command.args ?? {});
  if (!parsed.success) return { ok: false, error: 'INVALID_COMMAND' };
  const args = parsed.data;
  const allowed = new Set((request.places ?? []).map((p) => p.id));
  const row = (out) => ({ tool: def.name, ok: out.ok, data: out.data ?? null, error: out.error ?? null });
  if (args.placeId !== undefined && args.placeId !== '' && !allowed.has(args.placeId)) return { ok: true, result: row({ ok: false, error: 'NOT_IN_LIST' }) };
  try {
    const out = await trackProgress({ agent: 'talk', node: `tool:${def.name}` }, () => runners[def.runner]({ ...args, ...(def.fixed ?? {}) }, request), (o) => ({ ok: o.ok, code: o.error ?? null, detail: o.detail }));
    return { ok: true, result: row(out) };
  } catch {
    return { ok: true, result: row({ ok: false, error: 'TOOL_FAILED' }) }; // 원본 에러 메시지는 버린다
  }
}

const HIDDEN = new Set(['ticketId', 'image', 'imageBase64', 'base64']);
// AI에게 돌려주는 결과에서 서버 전용 값과 큰 값을 뺀다.
export function forModel(value) {
  if (Array.isArray(value)) return value.map(forModel);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([k]) => !HIDDEN.has(k)).map(([k, v]) => [k, forModel(v)]));
}

// 요청 한 번에 쓸 도구 묶음을 만든다. results에 실행 결과가 쌓인다 (앱에 돌려줄 값).
//   runners: { course, mission, talk, search, diary, card }  각각 async (args, request) → { ok, data } | { ok:false, error }
export function createAgentTools({ runners, request }) {
  const results = [];
  const used = new Set();
  const allowed = new Set((request.places ?? []).map((p) => p.id));

  const tools = TOOL_DEFS.map((def) =>
    tool(
      async (args) => {
        const done = (out) => {
          results.push({ tool: def.name, ok: out.ok, data: out.data ?? null, error: out.error ?? null });
          return JSON.stringify(out.ok ? forModel(out.data) : { error: out.error });
        };
        // 문지기: 같은 실행기는 한 번만 (코스 도구 3개는 실행기가 같아서 테마 하나만), 장소는 지금 목록 안에서만.
        if (used.has(def.runner)) return JSON.stringify({ error: 'ALREADY_CALLED' });
        used.add(def.runner);
        if (args.placeId !== undefined && args.placeId !== '' && !allowed.has(args.placeId)) return done({ ok: false, error: 'NOT_IN_LIST' });
        try {
          const node = `tool:${def.name}`;
          return done(await trackProgress({ agent: 'talk', node }, () => runners[def.runner]({ ...args, ...(def.fixed ?? {}) }, request), (o) => ({ ok: o.ok, code: o.error ?? null, detail: o.detail })));
        } catch {
          return done({ ok: false, error: 'TOOL_FAILED' }); // 원본 에러 메시지는 버린다
        }
      },
      { name: def.name, description: def.description, schema: def.schema },
    ),
  );
  return { tools, results };
}
