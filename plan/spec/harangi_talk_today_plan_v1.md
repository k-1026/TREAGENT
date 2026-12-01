# 오늘의 길 하랑이 대화 구현 계획 v1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 오늘의 길 고르기, 친구와 함께, 여행 지도의 질문·미션·완주를 하랑이와의 대화로 진행합니다.

**Architecture:** 지금 화면 주소(`/today`, `/travel`)를 두고 공통 대화 부품을 붙입니다. 화면 없는 판단(입력 가르기, 고를 말, 서버 결과 해석)은 `dev/app/src/lib/`의 순수 파일에 두고 Node 내장 시험으로 확인합니다. 판정·도장·팀 길은 지금처럼 서버가 정합니다.

**Tech Stack:** Expo SDK 58, Expo Router, React Native 0.88, TypeScript 6, Express(서버), `node --test`. 새 라이브러리 없음.

**Spec:** `plan/spec/harangi_talk_today_design_v1.md` (Task 1에서 넣습니다. 그전에는 같은 이름의 임시 폴더 초안)

## Global Constraints

- 파일 수정은 사용자가 "적용해줘"라고 한 뒤에 시작합니다. 커밋·푸시·PR은 요청받았을 때만 합니다.
- 작업마다 최신 `dev`에서 `<타입>/<영역>-<설명>` 브랜치를 만듭니다. 작업 하나 = 브랜치 하나 = PR 하나. 커밋 제목은 `<타입>/<영역>: <내용>`.
- 줄 번호의 기준은 `dev` a51822e입니다. 시작 전에 `git log a51822e..origin/dev -- <고칠 파일>`로 바뀐 것이 있는지 봅니다.
- Expo·React Native API를 만지기 전에 https://docs.expo.dev/versions/v58.0.0/ 의 해당 문서를 읽습니다 (`dev/app/AGENTS.md`).
- 각 작업의 끝: `dev/app`에서 `node --test "test/*.test.mjs"`, `npx tsc --noEmit`, `npx expo lint`가 모두 통과합니다.
- 시험 파일은 `dev/app/test/*.test.mjs`이고 `.ts`를 직접 import합니다 (Node 22.18 이상 `[확인 필요: 팀원 Node 버전]`). 시험 대상 `.ts`는 `import type`만 씁니다 (값 import가 있으면 Node에서 열리지 않음).
- 앱은 정답·도장·팀 길을 판정하지 않습니다. 좌표, 대화 기록, 사진 원본을 저장하지 않습니다 (메모리에서만).
- 새 하랑이 대사는 창작 임시값입니다. 설계 7장의 A와 B를 글자 그대로 `talk_lines.ts`에 두고 A를 씁니다. 금칙어 `유일` `최초` `최고`를 쓰지 않습니다.
- 질문은 200자, 퀴즈 답은 100자까지입니다. 팀 다시 읽기 간격은 6000ms입니다 `[임시값]`.
- 지도·위치·도착·경로 이탈·일시 중단·날씨 알림의 기존 동작은 바꾸지 않습니다. 더하는 조건은 Task 5·6에 적은 것만입니다.
- `app/team/*`, `today/routes.tsx`, `today/route/[n].tsx`, `mission.tsx`, `components/live_mission.tsx`, `app/chat.tsx`는 지우거나 고치지 않습니다.
- 새 파일을 만든 PR은 해당 폴더 `README.md` 목록이 있으면 반영합니다.

## Review Focus

| # | 상황 | 기대 동작 | 시험 |
|---|---|---|---|
| 1 | 하루 요청 30건 상한(`/agents`, 임시값)에 걸림. 대화가 늘어 여행 중에 닿을 수 있음 | 대화·미션에 "오늘 쓸 수 있는 횟수를 모두 썼어요." 도착 확인은 계속 됨 | Task 3, 6 |
| 2 | `나중에 하기` 뒤에 미션 응답이 늦게 옴 | 버림. 지금 화면이 바뀌지 않음 | Task 6 |
| 3 | 팀 길을 고른 뒤 날씨 모드가 바뀌어 길 읽기가 빈 값 | 앱이 가지고 있던 팀 길로 출발 | Task 4 |
| 4 | 초대 코드를 소문자·공백·하이픈으로, 또는 `0` `O` `1` `I`를 섞어 입력 | 앞은 참여, 뒤는 "초대 코드는 8글자예요" | Task 2 |
| 5 | 닉네임이 없거나 같은 사람이 팀에 들어옴 | 새로 온 사람 수만큼 알림 | Task 4 |

## 파일 구조 (`dev/app/` 기준)

| 파일 | 책임 | 작업 |
|---|---|---|
| `src/lib/talk_input.ts` | 적은 말 → 의도 | 2 |
| `src/lib/talk_lines.ts` | 하랑이 대사 A/B | 2 |
| `src/lib/talk_log.ts` | 대화 메시지 타입과 붙이기 | 3 |
| `src/lib/talk_answer.ts` | 대화 서버 응답 → 말풍선 | 3 |
| `src/lib/today_flow.ts` | `/today`의 단계별 고를 말 | 3 |
| `src/components/talk_panel.tsx` | 진행 한 줄, 대화 목록, 칩·입력 | 3, 5 |
| `src/lib/party_flow.ts` | 팀 단계별 고를 말과 서버 값 해석 | 4 |
| `src/lib/use_chat_party.ts` | 팀 서버 호출과 다시 읽기 | 4 |
| `src/lib/travel_talk.ts` | 여행 중 문구·판단 | 5, 7 |
| `src/lib/trip_talk_context.tsx` | 길별 대화·미션 상태 (메모리) | 5 |
| `src/lib/mission_flow.ts` | 미션 결과·고를 말 | 6 |
| `src/lib/use_chat_mission.ts` | 미션 서버 호출 | 6 |

---

### Task 1: 설계·계획 문서 넣기

**Files:**
- Create: `plan/spec/harangi_talk_today_design_v1.md`, `plan/spec/harangi_talk_today_plan_v1.md`
- Modify: `archive/metadata.csv`, `plan/spec/README.md`(있으면)

- [ ] **Step 1:** 임시 폴더의 설계·계획 두 파일을 위 경로로 복사하고, 설계의 `상태` 줄에 "저장소 반영"을 더합니다.
- [ ] **Step 2:** `archive/metadata.csv`에 두 줄을 더합니다 (`plan/spec/trip_visit_design_v1.md` 행과 같은 열 순서, 태그는 `archive/tags.md` 목록에서).
- [ ] **Step 3:** 두 파일의 상대 링크가 깨지지 않았는지 봅니다. Expected: 깨진 링크 0개.
- [ ] **Step 4:** 요청받으면 커밋 `docs/개발부분: 오늘의 길 하랑이 대화 설계·구현 계획 추가`.

---

### Task 2: 적은 말 가르기와 대사

**Files:**
- Create: `dev/app/src/lib/talk_input.ts`, `dev/app/src/lib/talk_lines.ts`
- Test: `dev/app/test/talk_input.test.mjs`, `dev/app/test/talk_lines.test.mjs`

**Interfaces (Produces):**

```ts
export type TalkChoice = { id: string; label: string; match?: RegExp; aliases?: string[]; primary?: boolean; hidden?: boolean };
export type InputMode = 'free' | 'quiz' | 'code';
export type TalkIntent =
  | { type: 'choice'; id: string } | { type: 'question'; text: string } | { type: 'progress' }
  | { type: 'answer'; text: string } | { type: 'code'; code: string } | { type: 'bad_code' } | { type: 'none' };
export function isQuestion(text: string): boolean;
export function normalizeCode(text: string): string | null;
export function routeInput(text: string, mode: InputMode, choices: readonly TalkChoice[], opts?: { progress?: boolean }): TalkIntent;

export type LineKey = 'hello' | 'friends' | 'teamMade' | 'joined' | 'codeAsk' | 'joinedMe' | 'hostPicked' | 'teamChosen'
  | 'teamStart' | 'lobby' | 'notHost' | 'themeAgain' | 'who' | 'search' | 'found' | 'noMore' | 'none' | 'heading'
  | 'prep' | 'stamped' | 'later' | 'progress' | 'done' | 'cardBack';
export type LineVars = { theme?: string; companion?: string; name?: string; count?: number; place?: string; content?: string };
export const LINES: Record<LineKey, (v: LineVars) => readonly [string, string]>;
export function line(key: LineKey, v?: LineVars): string; // A안
```

- [ ] **Step 1: 실패하는 시험 작성** (`talk_input.test.mjs`)

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { routeInput, normalizeCode } from '../src/lib/talk_input.ts';
const C = [
  { id: 'companion:friends', label: '친구와', match: /친구/ },
  { id: 'route:1', label: '2번 길', match: /^\s*2\s*(번|$)|(두|둘)\s*번째/ },
];
const Q = [{ id: 'hint', label: '힌트 보기', aliases: ['힌트'] }, { id: 'later', label: '나중에 하기', aliases: ['나중에'] }];

test('칩과 맞는 말은 고른 것으로, 질문 모양은 질문으로', () => {
  assert.deepEqual(routeInput('친구랑', 'free', C), { type: 'choice', id: 'companion:friends' });
  assert.deepEqual(routeInput('두 번째', 'free', C), { type: 'choice', id: 'route:1' });
  assert.deepEqual(routeInput('2번 길 어때?', 'free', C), { type: 'question', text: '2번 길 어때?' });
  assert.deepEqual(routeInput('   ', 'free', C), { type: 'none' });
  assert.equal(routeInput('가'.repeat(201), 'free', C).text.length, 200);
});
test('진행 질문은 progress 옵션이 있을 때만 앱이 답한다', () => {
  assert.deepEqual(routeInput('어디까지 했어?', 'free', C, { progress: true }), { type: 'progress' });
  assert.equal(routeInput('어디까지 했어?', 'free', C).type, 'question');
  assert.equal(routeInput('여기 몇 시에 열어?', 'free', C, { progress: true }).type, 'question');
});
test('퀴즈 답 모드: 칩 이름·별칭과 똑같을 때만 칩, 나머지는 답', () => {
  assert.deepEqual(routeInput('힌트', 'quiz', Q), { type: 'choice', id: 'hint' });
  assert.deepEqual(routeInput('나중에하기', 'quiz', Q), { type: 'choice', id: 'later' });
  assert.deepEqual(routeInput('3', 'quiz', Q), { type: 'answer', text: '3' });
  assert.deepEqual(routeInput('힌트 나무', 'quiz', Q), { type: 'answer', text: '힌트 나무' });
  assert.equal(routeInput('가'.repeat(101), 'quiz', Q).text.length, 100);
});
test('초대 코드 모드', () => {
  assert.equal(normalizeCode(' k7m2-pq9x '), 'K7M2PQ9X');
  for (const bad of ['AB12CD34', 'K7M2PQ9O', 'K7M2PQ9', 'K7M2PQ9XX', '']) assert.equal(normalizeCode(bad), null);
  assert.deepEqual(routeInput('k7m2 pq9x', 'code', []), { type: 'code', code: 'K7M2PQ9X' });
  assert.equal(routeInput('코드가 뭐야?', 'code', []).type, 'question');
  assert.deepEqual(routeInput('abc', 'code', []), { type: 'bad_code' });
});
```

- [ ] **Step 2: 실패하는 시험 작성** (`talk_lines.test.mjs`)
  - `대사는 키마다 A/B 두 문장이고 금칙어가 없다`: 모든 `LineKey`에 `{theme:'역사',companion:'혼자',name:'가',count:2,place:'동성로',content:'x'}`를 넣어 길이 2, 빈 문자열 없음, `/유일|최초|최고/` 불일치.
  - `A안을 돌려준다`: `line('joined',{name:'가',count:2}) === '가 님이 들어왔어요! 이제 2명이에요.'`
- [ ] **Step 3:** `node --test "test/*.test.mjs"` — Expected: FAIL (모듈 없음)
- [ ] **Step 4: `talk_input.ts` 구현.** 판단 순서:
  1. 앞뒤 공백 제거, 비면 `none`.
  2. `quiz`: 공백을 뺀 글이 어떤 칩의 `label` 또는 `aliases`(공백 제거)와 같으면 `choice`, 아니면 `answer`(100자).
  3. `code`: `normalizeCode` 성공 → `code`. 질문 → `question`. `match`가 맞는 칩 → `choice`. 그 밖 → `bad_code`.
  4. `free`: `opts.progress`이고 `/진행|어디까지|남았|남은\s*(장소|곳)|몇\s*(번째|곳\s*남)/` → `progress`. 질문이 아니고 `match`가 맞는 첫 칩 → `choice`. 그 밖 → `question`(200자).
  - `isQuestion`: `/[?？]\s*$|뭐|어디|어떻게|알려|이야기|왜|몇/`
  - `normalizeCode`: 대문자화, 공백·하이픈 제거 후 `/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/` (서버 `party/invite_code.js`와 같음)
- [ ] **Step 5: `talk_lines.ts` 구현.** 설계 7장 표의 행을 키에 이렇게 대응합니다: 첫 질문 `hello`, 친구와 `friends`, 팀 만듦 `teamMade`, 참여 알림 `joined`, 코드 묻기 `codeAsk`, 참여함 `joinedMe`, 방장이 고름 `hostPicked`, 팀 길 정함 `teamChosen`, 팀 출발 `teamStart`, 대기실 `lobby`, 팀원이 고르려 함 `notHost`, 테마 다시 `themeAgain`, 동행 `who`, 길 요청 `search`, 후보 `found`, 다른 길 없음 `noMore`, 길 없음 `none`, 이동 `heading`, 미션 준비 `prep`, 도장 `stamped`, 나중에 `later`, 진행 `progress`, 완주 `done`, 카드 뒤 `cardBack`. `{장소}`=`place`, `{n}`=`count`, `{내용}`=`content`.
- [ ] **Step 6:** `node --test "test/*.test.mjs"` — Expected: PASS. `npx tsc --noEmit`, `npx expo lint` 통과.
- [ ] **Step 7:** 요청받으면 커밋 `feat/개발부분: 대화 입력 가르기와 하랑이 대사 후보 추가` (브랜치 `feat/app-talk-today`, Task 3과 같은 PR)

---

### Task 3: 대화 부품과 `/today` 대화 화면 (혼자)

**Files:**
- Create: `dev/app/src/lib/talk_log.ts`, `talk_answer.ts`, `today_flow.ts`, `dev/app/src/components/talk_panel.tsx`
- Modify: `dev/app/src/app/today.tsx` (전체를 대화 화면으로)
- Test: `dev/app/test/today_flow.test.mjs`, `talk_answer.test.mjs`

**Interfaces:**
- Consumes: Task 2의 `TalkChoice`, `InputMode`, `routeInput`, `line`.
- Produces:

```ts
// talk_log.ts
export type TalkCard = { type: 'routes'; routes: TodayRoute[] } | { type: 'route'; route: TodayRoute; text: string } | { type: 'party' } | { type: 'stamp' };
export type TalkMessage = { id: number; who: 'me' | 'hara'; text?: string; note?: string; card?: TalkCard };
export function appendMessage(list: TalkMessage[], m: Omit<TalkMessage, 'id'>): TalkMessage[]; // id는 마지막 id + 1, 처음은 1

// talk_answer.ts
export function chatAnswer(r: AgentResult<ChatReply>): { text: string; note?: string };

// today_flow.ts
export type TodayStep = 'theme' | 'companion' | 'searching' | 'routes' | 'brief' | 'empty';
type Option = { value: string; label: string };
export function todayChoices(step: TodayStep, o: { themes: readonly Option[]; companions: readonly Option[]; routeCount: number }): TalkChoice[];
export function routeChoices(count: number): TalkChoice[];   // 'route:i' 칩. 팀 화면도 같은 것을 씁니다
export function isNoNewRoutes(next: { isNew: boolean }[]): boolean;

// talk_panel.tsx
export function NowLine(p: { stage: string; text: string; working?: boolean }): JSX.Element;
export function TalkLog(p: { messages: TalkMessage[]; renderCard?: (card: TalkCard) => ReactNode }): JSX.Element;
export function TalkControls(p: { title?: string; choices: readonly TalkChoice[]; questions?: readonly TalkChoice[]; busy: boolean; mode: InputMode;
  onChoice: (c: TalkChoice) => void; onQuestion?: (c: TalkChoice) => void; onSubmit: (text: string) => void }): JSX.Element;
```

고를 말 (id · 라벨 · `match`):

| 단계 | 칩 |
|---|---|
| theme | `theme:<value>` 라벨, 라벨 글자 |
| companion | `companion:solo` `/혼자\|나만/`, `companion:friends` `/친구/`, `companion:kids` `/아이\|애기\|자녀/`, `again` `‹ 테마 다시` `/테마\|다시\|이전\|처음/` |
| routes | `route:i` `i+1번 길` `^\s*(i+1)\s*(번\|$)` 또는 `(첫)`·`(두\|둘)`·`(세\|셋)` + `\s*번째`, `more` `다른 길 3개` `/다른\s*길\|새로/`, `redo` `조건 다시` `/조건\|테마\|처음/` |
| brief | `go`(primary) `이 길로 갈래` `/이\s*길\|갈래\|좋아\|출발\|^응/`, `other` `다른 길 볼래` `/다른\|별로\|아니/` |
| empty | `retry`(primary) `다시 확인` `/다시\s*(확인\|찾)/`, `district` `구·군 바꾸기` `/구\s*·?\s*군\|위치\|동네/` |
| searching | 없음 |

- [ ] **Step 1: 실패하는 시험 작성**
  - `today_flow.test.mjs`: `routeInput(말, 'free', todayChoices(...))`로 확인 — companion `'친구랑'`→`companion:friends`, routes `'2번'`→`route:1`, `'세 번째'`→`route:2`, routeCount 2면 `'3번'`→`question`, brief `'응'`→`go`, brief `'다른 길'`→`other`, empty `'위치 바꿀래'`→`district`. `isNoNewRoutes([])`·`([{isNew:false}])`는 true, `([{isNew:false},{isNew:true}])`는 false.
  - `talk_answer.test.mjs`:

```js
const ok = (kind) => ({ ok: true, data: { reply: '답', kind } });
assert.deepEqual(chatAnswer(ok('unknown')), { text: '답', note: '근거: 근거 없음 · 추측 안 함' });
assert.deepEqual(chatAnswer(ok('empty')), { text: '답' });
assert.deepEqual(chatAnswer({ ok: false, status: 429, code: 'DAILY_LIMIT' }), { text: '오늘 쓸 수 있는 횟수를 모두 썼어요.' });
assert.deepEqual(chatAnswer({ ok: false, status: 0, code: 'NETWORK' }), { text: '앗, 지금은 대답하기 어려워요. 잠시 뒤에 다시 물어봐 주세요!' });
```

- [ ] **Step 2:** 시험 실행 — Expected: FAIL
- [ ] **Step 3:** `talk_log.ts`, `talk_answer.ts`(`SOURCE` 값은 `app/chat.tsx` 24행과 같음), `today_flow.ts` 구현.
- [ ] **Step 4: `talk_panel.tsx` 구현.** 모양과 색은 `app/chat.tsx` 72~182행을 따릅니다. `busy`면 칩·보내기를 막고 안내는 `하랑이가 생각 중이에요…`. 안내 문구: `free` `하랑이에게 물어보기`, `quiz` `퀴즈 답 적기`(테두리 `COLOR.red` 2.5), `code` `초대 코드 8글자`. `maxLength`는 `quiz` 100, 그 밖 200. `hidden` 칩은 그리지 않습니다. `NowLine`은 `[stage] text` 한 줄이고 `working`이면 `ActivityIndicator`를 붙입니다.
- [ ] **Step 5: `today.tsx` 구현.** 설계 5-2. 지킬 것:
  - 위치 없음 안내(지금 53~63행)는 그대로. `profile.ageGroup`이 올 때까지 칩을 막습니다.
  - 진행 한 줄: `[테마] 테마를 기다리는 중`, `[동행] 동행을 기다리는 중`, 요청 중 `[길 고르기] 길 3개를 고르는 중`, 후보 `[길 고르기] 길을 골라 주세요`, 브리핑 `[길 고르기] N번 길 살펴보는 중`, 길 없음 `[길 고르기] 맞는 길이 없어요`.
  - 대사: 첫 질문 `hello`, 다시 고르기 `themeAgain`, 동행 `who`, 요청 `search`, 후보 `found`.
  - 길 요청은 `getTodayRoutes`. 오류면 `ERROR_LABEL`, 0개면 `none` 대사와 지금 46행의 이유 문구를 말하고 `empty` 칩.
  - `more`는 `getTodayRoutes(…, 지금까지 보여 준 장소 id)`. `isNoNewRoutes`면 `noMore` 대사, 오류면 보던 길 유지.
  - 길 카드는 `RouteCard`(누를 수 있음), 고른 길은 장소 목록(이름·종류·운영·**주의**)과 `briefing?.text ?? reason`.
  - `go`: `today.set(...)` → `today.choose(i)` → `router.dismissTo('/')`.
  - 질문은 `askHarangi(text, 고른 길의 장소 id 최대 5개)` → `chatAnswer`. 응답을 기다리는 동안 `busy`.
  - 화면을 떠난 뒤 온 응답은 버립니다 (요청 번호 ref).
- [ ] **Step 6:** 시험·타입·린트 통과.
- [ ] **Step 7: 웹 손 확인** (로그인, 서버 필요): 칩과 타이핑으로 테마→동행→길→브리핑→홈 현관문→[여행 지도 보기]. 서버를 끄고 오류 칩, 위치 없이 열기.
- [ ] **Step 8:** 요청받으면 커밋 `feat/개발부분: 오늘의 길을 하랑이 대화 화면으로 변경`

---

### Task 4: 친구와 함께 대화

**Files:**
- Create: `dev/app/src/lib/party_flow.ts`, `use_chat_party.ts`
- Modify: `dev/app/src/lib/today_flow.ts`, `today_context.tsx`, `server_api.ts` (`getPartyRoute`), `dev/app/src/app/today.tsx`, `dev/app/src/components/location_screen.tsx` (74~85행, 194행)
- Test: `dev/app/test/party_flow.test.mjs`, `today_flow.test.mjs`

**Interfaces:**
- Consumes: `server_api`의 `createParty` `joinParty` `getParty` `getPartyCandidates` `choosePartyRoute` `startParty`, Task 2·3.
- Produces:

```ts
// server_api.ts
getPartyRoute(accessToken, partyId, latitude, longitude, briefing = true)
// today_context.tsx
type Party = { id: string; role: 'host' | 'member'; userId: string };
party: Party | null; setParty: (p: Party | null) => void;
// party_flow.ts
export type PartyStep = 'friends' | 'code' | 'lobby' | 'candidates' | 'brief' | 'chosen' | 'waiting' | 'ready' | 'expired';
export function partyChoices(step: PartyStep, o: { routes: TalkChoice[] }): TalkChoice[]; // routes = routeChoices(n)
export function joinedNames(prev: PartyMember[], next: PartyMember[], fallback: string): string[]; // next.slice(prev.length)의 nickname ?? fallback
export function routeKey(route: TodayRoute): string;           // 장소 id를 정렬해 '|'로 이음 (사람마다 순서가 달라서)
export function departureRoute(fresh: PartyRoute | null, held: { mode: string; route: TodayRoute } | null): { mode: string; route: TodayRoute } | null;
export function toTodayResult(d: { mode: string; route: TodayRoute }): TodayResult; // { mode, reason: 'OK', route, routes: [route] }
export function joinErrorText(error: string, labels: Record<string, string>): string;
// use_chat_party.ts
export type PartyEvent = { type: 'joined'; names: string[]; count: number } | { type: 'route'; route: TodayRoute } | { type: 'started' } | { type: 'expired' };
export function useChatParty(onEvent: (e: PartyEvent) => void): {
  info: PartyInfo | null; candidates: PartyCandidates | null;
  create(theme: Theme): Promise<string | null>; join(code: string): Promise<string | null>;       // 실패하면 오류 코드
  loadCandidates(more: boolean): Promise<string | null>; choose(index: number): Promise<string | null>;
  depart(): Promise<string | null>; leave(): void;
};
```

| 단계 | 칩 (id · 라벨 · `match`) |
|---|---|
| friends | `host`(primary) `방장 할게요 (코드 만들기)` `/방장\|리더\|만들/`, `nocode` `코드 없이 고르기` `/없이\|그냥/`, `code` `초대 코드 있어요` `/초대\|코드\s*있\|들어/`, `back` `‹ 동행 다시` `/동행\|다시\|뒤로/` |
| code | `home` `‹ 처음으로` `/처음\|뒤로\|테마/` |
| lobby | `candidates`(primary) `후보 길 받기` `/후보\|길\|받/`, `home` |
| candidates | `o.routes`, `more` `다른 길 새로 받기`, `lobby` `팀 대기실` `/대기\|팀\|뒤로/` |
| brief | `team_choose`(primary) `팀 길로 정하기` `/이\s*길\|팀\s*길\|정하\|좋아\|^응/`, `other` `다른 길 볼래` |
| chosen | `start`(primary) `이 길로 출발` `/출발\|가자/`, `candidates` `다른 길 고르기` `/다른\|바꿔\|고를/` |
| waiting | `home`, `pick`(hidden) `/\d\s*번\|고를\|골라\|바꿔\|다른\s*길/` → `notHost` |
| ready | `map`(primary) `여행 지도 보기` `/지도\|출발\|가자\|^응/`, `home` |
| expired | `home` |

`todayChoices('theme')`에 `code` `초대 코드 있어요` `/초대|코드/`를 테마 칩 뒤에 더합니다.

- [ ] **Step 1: 실패하는 시험 작성** (`party_flow.test.mjs`)
  - `'코드 없이 고를래'`→`nocode`, `'내가 리더'`→`host`, `'코드 만들기'`→`host`, `'초대 코드 있어'`→`code` (friends 단계)
  - waiting `'2번'`→`pick`, 그 칩은 `hidden === true`
  - `joinedNames([{nickname:null,role:'host',isMe:true}], [그 사람, {nickname:null,…}, {nickname:'가',…}], '길동무')` → `['길동무','가']`; 같은 길이면 `[]`
  - `routeKey`: 순서만 다른 두 길은 같은 값
  - `departureRoute({mode:'SHADE',route:null,routeReason:'NOT_CHOSEN'}, held)` → `held`; fresh에 길이 있으면 fresh의 `mode`·`route`; 둘 다 없으면 `null`
  - `toTodayResult(d).routes.length === 1`, `.mode === d.mode`
  - `joinErrorText`: `NOT_FOUND` `초대 코드를 찾을 수 없어요`, `INVALID` `초대 코드는 8글자예요`, `RATE_LIMIT` `너무 자주 시도했어요. 잠시 뒤 다시 해 주세요`, `ALREADY_STARTED`는 labels 값, 모르는 값은 `labels.SERVER`
  - `today_flow.test.mjs`: theme `'초대 코드 있어요'`→`code`
- [ ] **Step 2:** 시험 실행 — Expected: FAIL
- [ ] **Step 3:** `party_flow.ts` 구현 (`join.tsx` 14~19행의 문구).
- [ ] **Step 4:** `today_context.tsx`에 `party`, `server_api.ts`에 `briefing` 인자.
- [ ] **Step 5: `use_chat_party.ts` 구현.**
  - `useFocusEffect` 안에서 6000ms마다 `getParty`. 사람이 늘면 `joined`.
  - 팀원이고 `routeChosen`이면 `getPartyRoute(…, false)`. `routeKey`가 바뀐 경우에만 `getPartyRoute(…, true)`를 한 번 더 부르고 `route` 이벤트, 그 길과 `mode`를 보관합니다.
  - 방장은 `choose` 성공 때 고른 후보 길과 `candidates.mode`를 보관합니다.
  - `startedAt`이 처음 보이면 `started`, `PARTY_EXPIRED`면 `expired`. 둘 다 다시 읽기를 멈춥니다. 그 밖의 읽기 실패는 직전 값을 둡니다.
  - `choose`의 `STALE_CANDIDATES`는 후보를 다시 받고 오류 코드를 돌려줍니다 (`candidates.tsx` 72~76행과 같음).
  - `depart`: (방장이면 먼저 `startParty`) → `getPartyRoute` → `departureRoute` → `today.set({ prefs: { ageGroup, theme: info.theme ?? 'history', companion: info.companion ?? 'friends' }, result: toTodayResult(d), rounds: 0 })` (서버 값은 문자열이라 `Theme`·`Companion`으로 좁힘) → `today.choose(0)` → `router.dismissTo('/')` → `router.push('/travel')`.
  - `party.userId`가 지금 로그인 사용자와 다르면 `setParty(null)`.
- [ ] **Step 6: `today.tsx`와 `location_screen.tsx` 연결.** 설계 5-2-1. `companion:friends` → `friends` 단계. `nocode`는 Task 3의 길 요청(동행 `friends`). `?team=1`이면 테마를 고른 뒤 동행 질문 없이 `friends` 단계. `goWithPlace`는 [친구와 함께]에서 `router.push({ pathname: '/today', params: { team: '1' } })`. 저장된 `party`가 있으면 대기실(방장) 또는 대기(팀원) 단계로 시작합니다. `home`은 `leave()` 뒤 테마부터.
  - 팀 카드(`{ type: 'party' }`): 방장에게만 `inviteCode`(큰 글자), `함께하는 사람 N명 (최대 6명)`, 구성원 줄 `이름 · 방장 (나)`. 이름이 없으면 `DEFAULT_NICKNAME`.
  - 대사: 갈래 `friends`, 코드 `codeAsk`, 만듦 `teamMade`, 참여 `joinedMe`, 대기실로 돌아옴 `lobby`, 팀 길 정함 `teamChosen`, 팀원의 `pick` `notHost`. 이벤트: `joined` → `joined`(이름은 `, `로 이음), `route` → `hostPicked` + 길 카드, `started` → `teamStart` + `ready` 칩, `expired` → `ERROR_LABEL.PARTY_EXPIRED` + `expired` 칩.
  - `bad_code`는 `joinErrorText('INVALID', ERROR_LABEL)`로 답합니다.
  - 진행 한 줄(단계 `팀`): 갈래 `함께 가는 방법을 기다리는 중`, 코드 `초대 코드를 기다리는 중`, 대기실 `팀 대기실 · N명`, 후보 `팀 길을 골라 주세요`, 정함 `팀 길 정함 · N명 · 출발 전`, 팀원 `방장이 길을 고르는 중`(길이 정해지면 `방장이 출발하기를 기다리는 중`), 출발 `방장이 출발했어요`, 만료 `팀이 끝났어요`.
- [ ] **Step 7:** 시험·타입·린트 통과.
- [ ] **Step 8: 계정 2개(브라우저 2개) 손 확인:** 코드 만들기 → 참여 알림 → 후보 → 팀 길 → 팀원 화면에 같은 길 → 방장이 바꾸기 → 다시 보임 → 출발 → 양쪽 여행 지도. 잘못된 코드, 출발한 팀 코드.
- [ ] **Step 9:** 요청받으면 커밋 `feat/개발부분: 친구와 함께를 대화로 연결하고 팀 출발을 여행 지도에 연결` (브랜치 `feat/app-talk-party`)

---

### Task 5: 여행 지도에 대화 붙이기 (진행, 질문)

**Files:**
- Create: `dev/app/src/lib/travel_talk.ts`, `trip_talk_context.tsx`
- Modify: `dev/app/src/app/_layout.tsx` (104~120행), `app/travel.tsx`, `components/talk_panel.tsx`(`TalkBar`), `components/travel_sheets.tsx`(`ArrivedSheet`)
- Test: `dev/app/test/travel_talk.test.mjs`

**Interfaces:**
- Produces:

```ts
// travel_talk.ts
export type MissionKind = 'quiz' | 'photo' | 'receipt';
export type MissionView = { status: 'preparing' | 'ready' | 'checking' | 'error' | 'lost'; kind?: MissionKind; submitsLeft?: number };
export const talkKey = (placeIds: string[]): string => placeIds.join('|');
export function storyPlaceIndex(o: { reached: number; total: number; askedAt: number | null }): number; // askedAt ?? min(reached, total-1)
export function placeIdsForQuestion(placeId: string | undefined, quizPlaceId: string | null): string[] | undefined;
export function travelNow(o: { loading: boolean; reached: number; total: number; mission: MissionView | null }): { stage: '걷기' | '완주'; text: string; working: boolean };
export function progressText(o: { names: string[]; reached: number; stamped: number; missionName?: string }): string;
// trip_talk_context.tsx
export function TripTalkProvider(p: { children: ReactNode }): JSX.Element;
export function useTripTalk(): { messages: TalkMessage[]; open: boolean; setOpen(v: boolean): void; push(m: Omit<TalkMessage, 'id'>): void;
  ensure(key: string): void; once(tag: string): boolean };   // once: 그 길에서 처음이면 true
// talk_panel.tsx
export function TalkBar(p: { lastText?: string; onOpen: () => void }): JSX.Element; // 글이 없으면 '하랑이에게 물어보기', 오른쪽 '대화 열기 ▴'
// travel_sheets.tsx
ArrivedSheet에 onAsk?: () => void  →  맨 아래 밑줄 글자 [하랑이에게 물어보기]
```

- [ ] **Step 1: 실패하는 시험 작성**

```js
assert.equal(storyPlaceIndex({ reached: 1, total: 3, askedAt: null }), 1);
assert.equal(storyPlaceIndex({ reached: 1, total: 3, askedAt: 0 }), 0);
assert.equal(storyPlaceIndex({ reached: 3, total: 3, askedAt: null }), 2);
assert.deepEqual(placeIdsForQuestion('p1', null), ['p1']);
assert.equal(placeIdsForQuestion('p1', 'p1'), undefined);   // 퀴즈 중인 장소는 보내지 않는다
assert.deepEqual(travelNow({ loading: false, reached: 1, total: 3, mission: null }), { stage: '걷기', text: '2번 장소로 걷는 중', working: false });
assert.deepEqual(travelNow({ loading: true, reached: 0, total: 3, mission: null }), { stage: '걷기', text: '도보 경로를 찾는 중', working: true });
assert.equal(travelNow({ loading: false, reached: 3, total: 3, mission: null }).stage, '완주');
assert.equal(travelNow({ loading: false, reached: 1, total: 3, mission: { status: 'ready', kind: 'quiz', submitsLeft: 2 } }).text, '미션 중 · 퀴즈형 · 남은 기회 2번');
assert.equal(travelNow({ loading: false, reached: 1, total: 3, mission: { status: 'checking', kind: 'photo' } }).text, '사진 확인 중');
assert.equal(progressText({ names: ['가', '나', '다'], reached: 1, stamped: 0 }), '2번 나 쪽으로 가는 중이에요. 지난 장소 1/3, 도장 0/3.');
assert.equal(progressText({ names: ['가', '나', '다'], reached: 3, stamped: 2 }), '3곳을 모두 지났어요. 도장은 2/3이에요.');
assert.equal(progressText({ names: ['가', '나', '다'], reached: 1, stamped: 0, missionName: '가' }), '가 미션 중이에요. 도장 0/3.');
```

  그 밖의 문구: `preparing` `미션 준비 중`(working), `checking`+quiz `답 확인 중`(working), 완주 `오늘의 길 끝`, 종류 라벨 `퀴즈형`·`인증샷형`·`영수증형`.
- [ ] **Step 2:** 시험 실행 — Expected: FAIL
- [ ] **Step 3:** `travel_talk.ts` 구현.
- [ ] **Step 4:** `trip_talk_context.tsx` 구현. `ensure`에 다른 `key`가 오거나 로그인 사용자 id가 바뀌면 전부 비웁니다. `_layout.tsx`에서 `TodayProvider` 안쪽에 감쌉니다.
- [ ] **Step 5: `travel.tsx` 연결.** 설계 5-3의 그림대로.
  - `ScreenHead` 바로 아래 `NowLine`(확대 중에는 숨김).
  - 지도(529행): `height: 270` → `flexBasis: 270, flexShrink: 1, minHeight: 150`. 확대 스타일은 그대로.
  - 안내 영역(626~659행): 닫힘이면 `CoursePlacesCard`를 `ScrollView`(`contentContainerStyle={{ flexGrow: 1 }}`)로 감싸 두고, 열림이면 같은 자리에 `TalkLog`(`flex: 1, minHeight: 110`). 이동 방법 줄은 두 상태 모두 남깁니다.
  - 도크 위: 닫힘 `TalkBar`, 열림 `장소 목록 보기 ▾`. 도크(663~692행): 버튼은 그대로, 열림이면 거리 줄 대신 `TalkControls`.
  - 바깥을 `KeyboardAvoidingView`(`app/chat.tsx` 64행과 같은 `behavior`)로.
  - 질문 칩: `progress` `내 진행 어디까지?`(앱이 `line('progress', { content: progressText(...) })`로 답함, 서버 호출 없음), `story` `이 장소 이야기 들려줘`(`askHarangi(라벨, placeIds)`). 적은 말은 `routeInput(…, { progress: true })`.
  - 숨은 고를 말 `arrive` `/도착|다\s*왔/` → `onArrive()`.
  - `once('heading:' + reached)`일 때 `heading` 대사, 장소에 주의가 있으면 `note: '주의 …'`.
  - 도착 창 `onAsk`: `askedAt = arrivedAt`, 창 닫기, 대화 열기. `reached`가 늘면 `askedAt = null`.
- [ ] **Step 6:** 시험·타입·린트 통과.
- [ ] **Step 7: 웹 손 확인** (개발용 걷기 시뮬레이션): 확대·줄이기, 따라가기, 다시 길 찾기, 이동 방법, 경로 이탈 창, `?paused=1`, `?wx=SAFETY`가 대화 닫힘·열림에서 모두 지금처럼 동작. 창 높이 640px에서 장소 카드와 도착 버튼이 보임.
- [ ] **Step 8:** 요청받으면 커밋 `feat/개발부분: 여행 지도에 하랑이 대화창과 진행 한 줄 추가` (브랜치 `feat/app-talk-travel`)

---

### Task 6: 대화 미션

**Files:**
- Create: `dev/app/src/lib/mission_flow.ts`, `use_chat_mission.ts`
- Modify: `dev/app/src/lib/trip_talk_context.tsx`, `app/travel.tsx`
- Test: `dev/app/test/mission_flow.test.mjs`

**Interfaces:**
- Consumes: `agents_api`의 `startMission` `submitQuizAnswer` `submitPhoto` `askHint` `replayTask` `missionErrorText`, Task 5의 `MissionView`.
- Produces:

```ts
// mission_flow.ts
export type MissionState = MissionView & { placeIndex: number; placeId: string; seq: number; ticketId: string | null };
export type Outcome = { type: 'stamped' } | { type: 'held' } | { type: 'retry'; text: string; submitsLeft: number } | { type: 'lost'; text: string } | { type: 'error'; text: string };
export function submitOutcome(r: AgentResult<MissionSubmit>, kind: MissionKind, errorText: (code: string) => string): Outcome;
export function missionChoices(m: MissionState): TalkChoice[];
export function missionInputMode(m: MissionState | null, asking: boolean): InputMode; // ready·quiz·!asking 일 때만 'quiz'
export function isStale(current: MissionState | null, seq: number): boolean;           // current === null 또는 seq가 다름
// trip_talk_context.tsx에 추가
mission: MissionState | null; setMission(next: MissionState | null): void; nextSeq(): number;
// use_chat_mission.ts
export function useChatMission(onEnd: () => void): {
  start(placeIndex: number, placeId: string): void; answer(text: string): void; photo(from: 'camera' | 'library'): void;
  hint(): void; task(): void; retry(): void; later(): void;
};
```

| 상태 | 칩 (id · 라벨 · `match` · `aliases`) |
|---|---|
| preparing | `later` `나중에 하기` `/나중\|그만\|넘어/` `['나중에']` |
| ready·quiz | `hint` `힌트 보기` `/힌트/` `['힌트']`, `ask` `질문하기`, `later` |
| ready·photo·receipt | `library` `갤러리에서 고르기` `/갤러리\|앨범/`, `camera`(primary) `사진 찍기` `/사진\|찍/`, `task` `과제 다시 보기` `/과제\|다시/`, `later` |
| error | `retry` `다시 시도`, `later` |
| lost | `retry` `미션 다시 받기`, `later` |
| checking | 없음 |

- [ ] **Step 1: 실패하는 시험 작성**

```js
const err = (code) => `E:${code}`;
const retry = (code, left = 2) => ({ ok: true, data: { status: 'retry', code, stamp: null, submitsLeft: left } });
assert.deepEqual(submitOutcome({ ok: true, data: { status: 'stamped' } }, 'quiz', err), { type: 'stamped' });
assert.deepEqual(submitOutcome({ ok: true, data: { status: 'held' } }, 'quiz', err), { type: 'held' });
assert.equal(submitOutcome(retry(null), 'quiz', err).text, '아쉬워요. 다시 해 봐요. (남은 기회 2번)');
assert.equal(submitOutcome(retry('JUDGE_REJECTED'), 'receipt', err).text, '영수증에서 장소 이름을 찾지 못했어요. 가게 이름이 보이게 다시 찍어 주세요.');
assert.equal(submitOutcome(retry('DUPLICATE'), 'photo', err).text, '이미 낸 사진이에요. 다른 사진으로 다시 해 봐요.');
for (const c of ['IMAGE_FORMAT', 'GPS_OUT', 'ALREADY_STAMPED']) assert.equal(submitOutcome(retry(c), 'photo', err).text, `E:${c}`);
assert.equal(submitOutcome({ ok: false, status: 404, code: 'NO_TICKET' }, 'quiz', err).type, 'lost');
assert.deepEqual(submitOutcome({ ok: false, status: 429, code: 'DAILY_LIMIT' }, 'quiz', err), { type: 'error', text: 'E:DAILY_LIMIT' });
const m = { status: 'ready', kind: 'quiz', placeIndex: 0, placeId: 'p1', seq: 2, ticketId: 't' };
assert.equal(missionInputMode(m, false), 'quiz');
assert.equal(missionInputMode(m, true), 'free');
assert.equal(missionInputMode({ ...m, status: 'checking' }, false), 'free');
assert.equal(isStale(null, 2), true);
assert.equal(isStale(m, 1), true);
assert.equal(isStale(m, 2), false);
assert.deepEqual(missionChoices({ ...m, status: 'checking' }), []);
```

- [ ] **Step 2:** 시험 실행 — Expected: FAIL
- [ ] **Step 3:** `mission_flow.ts` 구현.
- [ ] **Step 4: `use_chat_mission.ts` 구현** (`live_mission.tsx` 36~157행의 호출과 문구를 옮김).
  - `start`: `seq = nextSeq()`, `prep` 대사 → 위치 읽기(실패 `missionErrorText('NO_POSITION')`, 상태 `error`) → `startMission` → `explanation`, `task` 말풍선. 영수증이면 `note`에 `live_mission.tsx` 194행 문구.
  - 모든 `await` 뒤에 `isStale`이면 아무것도 하지 않습니다.
  - 제출: 상태 `checking` → 위치(있으면 함께) → `submitOutcome`. `stamped` → `stamped` 대사 + `{ type: 'stamp' }` 카드 → 끝. `held` → `이번에는 도장을 보류했어요. 나중에 다시 도전할 수 있어요.` → 끝. `retry`·`error` → 말풍선, 상태 `ready`(티켓 유지). `lost` → 말풍선, 상태 `lost`.
  - 사진: 권한 문구 `사진 권한이 없어요. 설정에서 허용해 주세요.`, 옵션 `{ mediaTypes: ['images'], base64: true, quality: 0.5, exif: false, allowsEditing: false }`. 보낼 때 내 말풍선은 `사진을 보냈어요`. base64는 대화에 넣지 않습니다.
  - 힌트 `힌트: …`, `HINT_LIMIT`은 `힌트는 두 번까지 볼 수 있어요.`, 다시 보기 `과제: …`.
  - `later`: `later` 대사 → `setMission(null)` → `onEnd()`.
- [ ] **Step 5: `travel.tsx` 연결.**
  - `openMission`(437~440행): `/mission` 이동 대신 `setArrivedAt(null)`, `setFull(false)`, 대화 열기, `start`. 미션 중에는 다시 시작하지 않습니다.
  - 미션 중: 지도 칸은 `display: 'none'`(지도를 다시 만들지 않게), 이동 방법·장소 카드·`장소 목록 보기`·도크 버튼·일시 중단 띠·날씨 띠 숨김. 머리글 뒤로는 `later()`.
  - 조건 추가: 도착 자동 감지(294행)에 `!mission`, 경로 이탈 창(457행)과 날씨 알림창(492행)에 `&& !mission`.
  - `status: 'ready'`에서 `ask`를 누르면 다음에 적는 한 마디만 질문으로 보냅니다. 질문의 `placeIds`는 `placeIdsForQuestion(장소, 퀴즈면 mission.placeId)`.
  - 165~187행의 도장 읽기를 `refreshStamps`로 빼서 화면 복귀와 미션 끝에서 함께 씁니다. 끝나면 대화를 닫습니다.
  - 미션이 없을 때 대화를 열면 `reached` 앞의 도장 없는 장소마다 `mission:i` `i+1번 미션 하기` `(i+1)\s*번.*미션` 칩.
- [ ] **Step 6:** 시험·타입·린트 통과.
- [ ] **Step 7: 손 확인** (서버, 장소 근처 위치 `[확인 필요: 브라우저 위치 바꾸기]`): 퀴즈 정답·오답 3번·힌트 3번·질문하기, 인증샷, 100m 밖, 준비 중 `나중에 하기`, 서버 재시작 뒤 제출(`미션 다시 받기`). 웹에서 `사진 찍기`가 열리는지 `[확인 필요]`.
- [ ] **Step 8:** 요청받으면 커밋 `feat/개발부분: 미션을 여행 지도 대화에서 진행` (브랜치 `feat/app-talk-mission`)

---

### Task 7: 완주 연결

**Files:**
- Modify: `dev/app/src/lib/travel_talk.ts`, `trip_talk_context.tsx`, `app/travel.tsx`, `app/trip_card.tsx` (160~164행)
- Test: `dev/app/test/travel_talk.test.mjs`

**Interfaces:**
- Produces: `shouldAnnounceDone(o: { reached: number; total: number; stampsLoaded: boolean; inMission: boolean }): boolean`, `pendingMissions(placeIds: string[], reached: number, stamped: ReadonlySet<string>): number[]`, 컨텍스트에 `requestOpen(key: string): void; takeOpenRequest(key: string): boolean`.

- [ ] **Step 1: 실패하는 시험 작성:** `shouldAnnounceDone`은 `reached 3/3`·도장 읽음·미션 아님일 때만 true (나머지 세 조건을 하나씩 어기면 false). `pendingMissions(['a','b','c'], 2, new Set(['a']))` → `[1]`.
- [ ] **Step 2:** 실패 확인 후 두 함수를 구현하고, Task 6의 `mission:i` 칩이 `pendingMissions`를 쓰게 합니다.
- [ ] **Step 3: `travel.tsx`:** `shouldAnnounceDone && once('done')`이면 `line('done', { count: 도장 수 })`. 고를 말 `card` `완주 카드` `/카드|완주/` → `onFinish()`. 도장 읽기가 실패하면 직전 값으로 말합니다. 화면 복귀 때 `takeOpenRequest`면 대화를 열고 `cardBack` 대사.
- [ ] **Step 4: `trip_card.tsx`:** `isDone && params.ids`일 때 [장부에서 보기] 아래에 [하랑이와 계속 이야기] → `requestOpen(params.ids)` → `router.dismissTo('/travel')`. 카드의 글·그림은 그대로.
- [ ] **Step 5:** 시험·타입·린트 통과. 손 확인: 3곳 → 완주 대사 → 컷씬(첫 번째) → 카드 → [하랑이와 계속 이야기] → 대화 열림. 컷씬 ②를 본 경로에서도.
- [ ] **Step 6:** 요청받으면 커밋 `feat/개발부분: 완주 카드에서 하랑이 대화로 돌아오기` (브랜치 `feat/app-talk-done`)

---

### Task 8: 서버 대화에 게임 규칙 전달 (앞 작업과 독립)

**Files:**
- Create: `dev/server/src/agents/chat/rules_text.js`
- Modify: `dev/server/src/agents/mission/rules.js` (11~22행), `agents/mission/agent.js` (323행), `routes/agents.js` (73행)
- Test: `dev/server/test/agents_infra.test.js`

**Interfaces:**
- Produces: `MISSION_LIMITS.maxHints = 2`, `chatRulesText(limits = MISSION_LIMITS): string`

- [ ] **Step 1: 실패하는 시험 작성** (`agents_infra.test.js`의 `serve` 사용)

```js
test('API: 대화에 게임 규칙 글을 넘긴다', async () => {
  let seen;
  const chat = async (input) => { seen = input; return { reply: 'ok', kind: 'answer' }; };
  const s = await serve({ llmsFor: () => null }, { chat }); // 둘째 인자: 만든 agents에 덮어쓸 값
  try {
    assert.equal((await s.call('/chat', { question: '도장은 어떻게 받아?' })).status, 200);
    assert.match(seen.rulesText, /100m/);
    assert.match(seen.rulesText, /3번까지/);
    assert.match(seen.rulesText, /힌트는 2번까지/);
  } finally { s.close(); }
});
```

- [ ] **Step 2:** `cd dev/server && npm test` — Expected: 새 시험 FAIL
- [ ] **Step 3:** `serve(agentsOpts, override = {})`로 `agents`에 덮어쓰고, `chatRulesText`를 아래 글로 구현해 `agents.chat({ question, places, rulesText: chatRulesText() })`로 부릅니다.

```text
장소에 도착한 뒤 미션을 시작합니다. 장소에서 100m 안에 있어야 시작과 제출이 됩니다. 미션을 통과하면 도장을 받습니다. 제출은 미션마다 3번까지이고, 다 쓰면 도장을 보류합니다. 퀴즈 힌트는 2번까지 볼 수 있습니다.
```

  숫자는 `limits.arriveRadiusM`, `limits.maxSubmits`, `limits.maxHints`에서 넣습니다. `agent.js` 323행은 `mlimits.maxHints`.
- [ ] **Step 4:** `npm test` — Expected: 전체 PASS
- [ ] **Step 5:** 요청받으면 커밋 `fix/개발부분: 하랑이 대화에 게임 규칙 글 전달` (브랜치 `fix/server-chat-rules`)

---

## 결정 필요

| 항목 | 지금 | 제안 | 정하지 않으면 |
|---|---|---|---|
| `/agents` 하루 요청 상한 | 사용자당 30건 `[임시값]`. 도장 읽기·질문·미션·일기가 모두 포함 (`agents/common/config.js` 7행, `app.js` 174행, 코드로 확인·실행 미확인) | 도장 읽기(`GET /stamps`)는 AI를 쓰지 않으니 세지 않는다. 상한 숫자는 팀이 정함 | 계획대로 진행하고, 걸리면 횟수 안내만 보임 |
| 하랑이 대사 | A안 임시값 | 배포 전 팀 승인 | A안으로 진행 |

## 확인 필요

- 팀 방문 순서가 사람마다 다를 수 있음, 팀 길의 장소가 닫히면 출발 뒤에도 서버가 새 길을 만듦 (설계 11장)
- 실제 휴대폰의 키보드·카메라, 지도 높이가 줄 때 TMAP 표시

## 출처

- 설계: `harangi_talk_today_design_v1.md`
- `dev` a51822e: `dev/app/src/app/{today,travel,chat,trip_card,_layout}.tsx`, `today/routes.tsx`, `today/route/[n].tsx`, `team/**`, `components/{live_mission,travel_sheets,course_places_card,route_card,location_screen}.tsx`, `lib/{server_api,agents_api,today_context,auth_context,labels}.ts*`
- `dev/server/src/{app.js,routes/agents.js,routes/parties.js,routes/recommend.js}`, `agents/{chat/agent.js,mission/rules.js,mission/agent.js,common/config.js,common/daily_limit.js}`, `party/{party_rules,invite_code}.js`
- `dev/server/test/agents_infra.test.js`, `agents_other.test.js`
- `dev/app/package.json`, `dev/app/AGENTS.md`, `dev/CLAUDE.md`
