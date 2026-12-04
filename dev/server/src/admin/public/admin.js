// 관리자 화면. 서버에서 온 값은 모두 글자(text node)와 setAttribute로만 넣는다.
// HTML 문자열을 만들어 넣는 방식은 쓰지 않는다 (LLM 출력 같은 글이 스크립트로 실행되지 않게).

const POLL_MS = 1500;

const state = {
  auth: 'checking', // 'checking' | 'login'(로그인 화면) | 'ok' | 'closed'(서버에 관리자 계정 설정이 없음)
  loginError: null,
  loginBusy: false,
  loginUser: '',
  graphs: null, limits: null, scenarios: [],
  runs: [], health: null, presence: null, error: null,
  runId: null, detail: null, check: null, busy: false,
  tryOut: null, tryBusy: null, stats: null, range: 'day', approvals: null, statsAt: 0,
  ai: null, golden: null, places: null, form: { name: '', type: 'indoor', district: '중구', sourceUrl: '', lat: '', lng: '', openHour: '', closeHour: '', caution: '' }, note: null,
  userId: null, // ① 접속 현황에서 누른 사람 (그 사람이 쓰는 에이전트를 아래에 보여 준다)
  status: null, statusHistory: null, statusDraft: {}, // 장소 운영 상태 (S-12)·변경 이력 (S-13)
  ruleStatus: null, // 규칙 상태 (읽기 전용, F-19)
  toolEval: null, evalRound: null, // tool calling 정확도 회차와 골라 본 회차 번호
  e2e: null, e2ePick: null, e2eAt: 0, // 전체 흐름 점검 결과와 고른 칸 { setKey, step }, 마지막으로 읽은 시각
  harness: null, harnessAt: 0, // 하네스(전체 점검) 결과와 ralph-loop 상태, 마지막으로 읽은 시각
  introHidden: readIntroHidden(), // 탭 설명 상자를 닫은 탭 목록 (이 브라우저에만 저장)
};
let lastSig = '';

// ---------- 탭 설명 상자 ----------
// 탭마다 맨 위에 "이 화면은 무엇을 하는 곳인지"를 짧게 적는다. ✕로 닫으면 이 브라우저(localStorage)에 기억하고, "ⓘ 이 화면 설명"으로 다시 연다.
const TAB_INTRO = {
  dashboard: ['대시보드', ['서비스가 잘 돌고 있는지 한눈에 보는 곳입니다.', '실행 수, 통과율(끝난 실행 중 AI 답이 검사를 그대로 통과한 비율), 폴백, 걸린 시간, AI 호출, 막힌 이유를 보여 줍니다.', '위의 기간 버튼(오늘·7일·30일)으로 범위를 바꿉니다.']],
  agents: ['에이전트', ['지금 접속한 사람과 에이전트별 실행을 보는 곳입니다.', '에이전트 카드를 누르면 구조도와 단계(노드)별 결과가 나옵니다.']],
  db: ['DB·승인', ['AI가 찾은 장소 후보를 사람이 승인하는 곳입니다.', 'AI는 장소 표에 직접 쓰지 못합니다. 코드 검사를 거친 뒤 여기서 승인한 것만 반영됩니다.']],
  status: ['장소 상태', ['장소별 운영·중단을 바꾸는 곳입니다. 운영 중인 장소만 추천에 나옵니다.', '바꾼 이력은 지우지 않고 추가만 합니다. 아래 규칙 상태(날씨 모드)는 읽기 전용입니다.']],
  ai: ['AI·골든셋', ['AI 키·모델 짝의 상태를 보고, 에이전트를 시험 실행하는 곳입니다.', '골든셋(정답이 정해진 예제)으로 채점하고, 모델별 사용량을 봅니다.']],
  test: ['테스트', ['모델별 반복 시험 결과를 비교하고, 정해 둔 시나리오를 실행하는 곳입니다.', 'tool calling(도구 고르기) 정확도도 여기서 봅니다.']],
  e2e: ['E2E 점검', ['회원가입부터 탈퇴까지 앱이 부르는 순서대로 실제 서버를 돌린 결과입니다.', '로컬 Supabase에서만 돌립니다. 단계별 통과·막힘·시간과 막힌 이유를 봅니다.']],
  harness: ['하네스', ['단위 테스트, 앱 타입 검사, DB 구조, API 경로, E2E, 그 밖의 기능을 한 번에 돌린 결과입니다.', 'ralph-loop로 "고치고 다시 돌리기"를 반복하면 몇 번째 반복인지도 함께 보입니다. 로컬에서만 돌립니다.']],
};
function readIntroHidden() {
  try {
    const v = JSON.parse(localStorage.getItem('admin.introHidden') ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function setIntroHidden(page, hidden) {
  state.introHidden = hidden ? [...new Set([...state.introHidden, page])] : state.introHidden.filter((p) => p !== page);
  try {
    localStorage.setItem('admin.introHidden', JSON.stringify(state.introHidden));
  } catch { /* 저장이 막힌 브라우저면 이번 화면에서만 기억한다 */ }
  render(true);
}
function introBox(page) {
  const info = TAB_INTRO[page];
  if (!info) return null;
  if (state.introHidden.includes(page)) {
    return h('div', { class: 'intro-reopen' }, h('button', { type: 'button', class: 'intro-open', onclick: () => setIntroHidden(page, false) }, 'ⓘ 이 화면 설명'));
  }
  const [title, lines] = info;
  return h('section', { class: 'intro', 'aria-label': `${title} 설명` },
    h('div', { class: 'intro-body' }, h('strong', {}, `${title} · 이 화면은 이런 곳이에요`), lines.map((l) => h('p', {}, l))),
    h('button', { type: 'button', class: 'intro-close', 'aria-label': '설명 닫기', title: '닫기', onclick: () => setIntroHidden(page, true) }, '✕'));
}

// ---------- 작은 도우미 ----------
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    // style 속성(setAttribute)은 CSP(style-src 'self')가 막는다. el.style로 넣으면 막지 않는다.
    else if (k === 'style') el.style.cssText = String(v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, String(v));
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c);
  return el;
}
function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const c of children.flat()) if (c != null && c !== false) el.append(c);
  return el;
}
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString('ko-KR') : '-');
const fmtMs = (ms) => (ms == null ? '-' : ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`);
const runMs = (r) => (r.endedAt ? Date.parse(r.endedAt) - Date.parse(r.startedAt) : null);
function ago(iso) {
  const sec = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (sec < 10) return '방금';
  if (sec < 60) return `${sec}초 전`;
  return `${Math.floor(sec / 60)}분 전`;
}
const KIND = { llm: 'LLM', code: '코드', human: '사람' };
const titleOf = (key) => state.graphs?.[key]?.title ?? key;

// 로그인 쿠키는 브라우저가 알아서 보낸다 (같은 주소로 요청하면 자동). 화면은 비밀번호나 세션 값을 저장하지 않는다.
async function api(path, options = {}) {
  const res = await fetch(`api/${path}`, options);
  if (!res.ok) {
    const err = new Error(String(res.status));
    err.status = res.status;
    err.body = await res.json().catch(() => null);
    throw err;
  }
  return res.json();
}
function explain(err) {
  if (err.status === 403) return '이 요청은 허용되지 않았습니다.';
  return `서버에 연결하지 못했습니다 (${err.status ?? '네트워크'}).`;
}
// 로그인이 필요하거나(401) 서버에 관리자 설정이 없으면(503) 알맞은 화면으로 바꾼다. 처리했으면 true.
function needLogin(err) {
  if (err.status === 401) state.auth = 'login';
  else if (err.status === 503) state.auth = 'closed';
  else return false;
  return true;
}

// ---------- 로그인 ----------
function pageLogin() {
  const username = h('input', { name: 'username', type: 'text', autocomplete: 'username', required: true, maxlength: 200, value: state.loginUser });
  const password = h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true, maxlength: 200 });
  const submit = async (e) => {
    e.preventDefault();
    state.loginUser = username.value; // 실패해도 아이디는 남겨 둔다 (비밀번호는 남기지 않는다)
    state.loginBusy = true;
    state.loginError = null;
    render(true);
    try {
      await api('login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: username.value, password: password.value }) });
      state.auth = 'checking';
      state.loginBusy = false;
      await load();
    } catch (err) {
      state.loginBusy = false;
      state.loginError = err.status === 401 ? '아이디 또는 비밀번호가 맞지 않습니다.'
        : err.status === 429 ? `시도가 너무 많습니다. ${Math.ceil((err.body?.retryAfterS ?? 900) / 60)}분 뒤에 다시 하세요.`
        : err.status === 503 ? '서버에 관리자 계정이 설정돼 있지 않습니다.'
        : explain(err);
      if (err.status === 503) state.auth = 'closed';
      render(true);
    }
  };
  return h('form', { class: 'card login', onsubmit: submit },
    h('h2', {}, '관리자 로그인'),
    h('label', {}, '아이디', username),
    h('label', {}, '비밀번호', password),
    state.loginError ? h('p', { class: 'notice' }, state.loginError) : null,
    h('button', { type: 'submit', class: 'primary', disabled: state.loginBusy }, state.loginBusy ? '확인 중…' : '로그인'));
}
function pageClosed() {
  return h('div', { class: 'notice' },
    '서버에 관리자 계정이 설정돼 있지 않아 관리자 화면이 닫혀 있습니다. 서버 변수 ADMIN_USERNAME, ADMIN_PASSWORD_HASH, ADMIN_SESSION_SECRET을 넣어 주세요. 로컬에서 확인할 때는 서버를 ADMIN_DEV_OPEN=true로 켜면 로그인 없이 열립니다.');
}
async function logout() {
  await api('logout', { method: 'POST' }).catch(() => {});
  location.reload();
}

// ---------- 구조도 ----------
// 노드는 한 줄에 5개씩 놓는다. 되돌이 화살표는 줄마다 높이를 달리해서 서로 겹치지 않게 하고,
// 글자에는 배경(윤곽선)을 깔아서 화살표·노드 위에 올라가도 읽히게 한다.
// 노드에 at: [열, 줄]이 있으면 그 자리에 놓는다 (코스 설계처럼 갈래가 나란히 있는 구조도).
let graphSeq = 0;
function renderGraph(graph, view) {
  const grid = graph.nodes.every((n) => Array.isArray(n.at));
  const COLS = grid ? Math.max(...graph.nodes.map((n) => n.at[0])) + 1 : 5;
  const W = 116, H = 44, GX = 28, GY = grid ? 36 : 124, PAD = 16, TOP = 64, BOTTOM = 64;
  const rows = grid ? Math.max(...graph.nodes.map((n) => n.at[1])) + 1 : Math.ceil(graph.nodes.length / COLS);
  const width = PAD * 2 + COLS * (W + GX) - GX;
  const height = TOP + rows * (H + GY) - GY + BOTTOM;
  const place = (n, i) => (grid ? { col: n.at[0], row: n.at[1] } : { col: i % COLS, row: Math.floor(i / COLS) });
  const pos = new Map(graph.nodes.map((n, i) => {
    const { col, row } = place(n, i);
    return [n.id, { x: PAD + col * (W + GX), y: TOP + row * (H + GY), row, col }];
  }));
  const stats = view?.nodeStats ?? {};
  const current = new Set(view?.currentNodes ?? []);
  const markerId = `arrow${(graphSeq += 1)}`;
  const label = (id) => graph.nodes.find((n) => n.id === id)?.label ?? id;

  const svg = s('svg', { class: 'graph', viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': '에이전트 구조도' });
  svg.append(s('defs', {}, s('marker', { id: markerId, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }, s('path', { class: 'arrow-fill', d: 'M0,0 L8,4 L0,8 z' }))));

  // 흐름 화살표 (도움말 노드는 화살표가 없다)
  for (const e of graph.edges) {
    const a = pos.get(e.from), b = pos.get(e.to);
    const mx = (a.x + W + b.x) / 2;
    const d = grid && a.col !== b.col
      ? `M${a.x + W},${a.y + H / 2} C${mx},${a.y + H / 2} ${mx},${b.y + H / 2} ${b.x},${b.y + H / 2}`
      : a.row === b.row
      ? `M${a.x + W},${a.y + H / 2} L${b.x},${b.y + H / 2}`
      : `M${a.x + W / 2},${a.y + H} C${a.x + W / 2},${a.y + H + 40} ${b.x + W / 2},${b.y - 40} ${b.x + W / 2},${b.y}`;
    svg.append(s('path', { class: 'edge', d, 'marker-end': `url(#${markerId})` }));
  }

  // 되돌이: 같은 줄에서 시작하는 것끼리 높이(lane)를 다르게 한다
  const lanes = {};
  const laneOf = (loop) => {
    const row = pos.get(loop.from).row;
    lanes[row] = (lanes[row] ?? -1) + 1;
    return lanes[row];
  };
  const loopLanes = graph.loops.map(laneOf);
  const exhaustLanes = {};
  view?.loopHits.forEach((hit, i) => {
    const l = graph.loops[i];
    const a = pos.get(l.from), b = pos.get(l.to);
    const x1 = a.x + W / 2, x2 = b.x + W / 2;
    const sameRow = a.row === b.row;
    const hgt = 30 + loopLanes[i] * 18; // 곡선 높이
    const d = sameRow
      ? `M${x1},${a.y} C${x1},${a.y - hgt} ${x2},${b.y - hgt} ${x2},${b.y}`
      : b.row < a.row
      ? `M${x1},${a.y} C${x1},${a.y - 44} ${x2},${b.y + H + 44} ${x2},${b.y + H}`
      : `M${x1},${a.y + H} C${x1},${a.y + H + 44} ${x2},${b.y - 44} ${x2},${b.y}`; // 되돌아갈 노드가 아래 줄
    const cls = hit.count > 0 ? 'loop hit' : 'loop';
    svg.append(s('path', { class: cls, d, 'marker-end': `url(#${markerId})` }, s('title', {}, `${label(l.from)} 실패 → ${label(l.to)} (${l.label})`)));
    if (hit.count > 0) {
      const lx = (x1 + x2) / 2;
      const ly = sameRow ? a.y - hgt * 0.75 - 6 : (a.y + b.y + H) / 2;
      svg.append(s('text', { class: 'loop-label hit', x: lx, y: ly }, `↩ ${l.label} ×${hit.count}`));
    }
    if (hit.exhausted) {
      // 상한을 다 쓴 경우: 실패한 노드에서 소진 노드(대체 코스·폴백)로 가는 빨간 화살표
      const e = pos.get(l.exhaustTo);
      const lane = (exhaustLanes[l.from] = (exhaustLanes[l.from] ?? -1) + 1);
      const ex = e.x + W / 2;
      const d2 = e.row === a.row
        ? `M${x1},${a.y + H} C${x1},${a.y + H + 34 + lane * 12} ${ex},${e.y + H + 34 + lane * 12} ${ex},${e.y + H}`
        : `M${x1},${a.y + H} C${x1},${a.y + H + 46} ${ex},${e.y - 46} ${ex},${e.y}`;
      svg.append(s('path', { class: 'loop exhausted', d: d2, 'marker-end': `url(#${markerId})` }, s('title', {}, `상한을 다 씀 → ${label(l.exhaustTo)}`)));
      const my = e.row === a.row ? a.y + H + (34 + lane * 12) * 0.75 + 12 : (a.y + H + e.y) / 2;
      svg.append(s('text', { class: 'loop-label exhaust', x: (x1 + ex) / 2, y: my }, `소진 → ${label(l.exhaustTo)}`));
    }
  });

  graph.nodes.forEach((n) => {
    const p = pos.get(n.id);
    const st = stats[n.id];
    const cls = ['node', `kind-${n.kind}`, n.optional ? 'optional' : '', current.has(n.id) ? 'current' : '', st?.fails ? 'failed' : st?.runs ? 'done' : ''].filter(Boolean).join(' ');
    svg.append(s('g', { class: cls },
      s('rect', { x: p.x, y: p.y, width: W, height: H, rx: 8 }),
      s('text', { x: p.x + W / 2, y: p.y + 19 }, n.label),
      s('text', { class: 'kind', x: p.x + W / 2, y: p.y + 35 }, `${KIND[n.kind]}${n.optional ? ' · 요청 시' : ''}`),
      st?.fails ? s('text', { class: 'badge', x: p.x + W - 12, y: p.y - 5 }, `✖×${st.fails}`) : null,
      s('title', {}, `${n.label} (${KIND[n.kind]})${n.note ? ` — ${n.note}` : ''}${st ? ` · 실행 ${st.runs}회, 실패 ${st.fails}회${st.lastReason ? `, 사유 ${st.lastReason}` : ''}` : ''}`),
    ));
  });
  return svg;
}

// ---------- 공통 조각 ----------
function statusChip(run) {
  const st = run.view?.status ?? run.status;
  if (st === 'running') return h('span', { class: 'chip running' }, h('span', { class: 'dot' }), '진행 중');
  if (st === 'stale') return h('span', { class: 'chip warn' }, '중단됨');
  const label = { normal: '정상', substitute: '대체', fallback: '폴백' }[run.outcome] ?? '끝남';
  return h('span', { class: `chip ${run.outcome === 'normal' ? 'ok' : 'fail'}` }, label);
}

// 실행 목록. detailed면 에이전트 상세용으로 번호·유저·LLM 호출·토큰·되돌이까지 보여 준다. 행을 누르면 그 실행의 상세가 열린다.
function runTable(runs, { detailed = false } = {}) {
  if (!runs.length) return h('p', { class: 'muted' }, '아직 실행이 없습니다. [테스트] 페이지에서 시나리오를 돌려 보세요.');
  const loops = (r) => r.view?.loopHits.reduce((a, l) => a + l.count, 0) ?? 0;
  const heads = detailed
    ? ['번호', '시작', '유저', '상태', '단계', '소요', 'LLM 호출', '토큰 합', '되돌이', '폴백 사유']
    : ['시작', '상태', '단계', '소요', '폴백 사유', ''];
  const cells = (r, i) => (detailed
    ? [`#${runs.length - i}`, fmtTime(r.startedAt), r.demo ? h('span', { class: 'chip' }, '시연') : '-', statusChip(r), String(r.stepCount),
      fmtMs(runMs(r)), String(r.totals?.llmCalls ?? 0), r.totals?.totalTokens == null ? '-' : String(r.totals.totalTokens), `${loops(r)}회`, r.fallbackReason ?? '-']
    : [fmtTime(r.startedAt), statusChip(r), String(r.stepCount), fmtMs(runMs(r)), r.fallbackReason ?? '-', r.demo ? h('span', { class: 'chip' }, '시연') : '']);
  return h('div', { class: 'table-wrap' }, h('table', {},
    h('thead', {}, h('tr', {}, heads.map((t) => h('th', {}, t)))),
    h('tbody', {}, runs.map((r, i) => h('tr', { class: `clickable${r.id === state.runId ? ' picked' : ''}`, onclick: () => selectRun(r.id) },
      cells(r, i).map((c) => h('td', {}, c)))))));
}

const json = (v) => JSON.stringify(v);
function textDetails(value, pretty) {
  if (value == null) return '-';
  const text = json(value);
  return h('details', {}, h('summary', {}, text.length > 40 ? `${text.slice(0, 40)}…` : text), h('pre', {}, pretty ? JSON.stringify(value, null, 2) : text));
}
// LLM에 보낸 프롬프트 원문 (시스템 + 사용자 메시지). 글자로만 보여 준다.
function promptCell(step) {
  if (step.prompt == null) return '-';
  const text = typeof step.prompt === 'string' ? step.prompt : `[system]\n${step.prompt.system ?? ''}\n\n[user]\n${step.prompt.user ?? ''}`;
  return h('details', {}, h('summary', {}, '보기'), h('pre', {}, text));
}

function totalsOf(run) {
  const sum = (f) => run.steps.reduce((a, st) => a + (st[f] ?? 0), 0);
  const hasTokens = run.steps.some((st) => st.totalTokens != null);
  return {
    ms: run.endedAt ? runMs(run) : sum('durationMs'),
    llmCalls: sum('llmCalls'),
    tokens: hasTokens ? `${sum('inputTokens')} / ${sum('outputTokens')} / ${sum('totalTokens')}` : '-',
    fails: run.steps.filter((st) => st.verdict !== 'pass').length,
    loops: run.view?.loopHits.reduce((a, l) => a + l.count, 0) ?? 0,
  };
}

// 실행 한 건의 결과를 전부 보여 준다: 요약, 구조도, 단계별 표(입력 요약·프롬프트·출력·판정·시간·토큰), 최종 결과물
function runDetail(run, { withGraph = true } = {}) {
  const graph = state.graphs[run.agent];
  const steps = run.steps;
  const running = run.view?.status === 'running';
  const t = totalsOf(run);
  const lastOutput = [...steps].reverse().find((st) => st.output != null);
  const rows = steps.map((st) => h('tr', {},
    h('td', {}, String(st.seq)), h('td', {}, graph?.nodes.find((n) => n.id === st.node)?.label ?? st.node),
    h('td', {}, KIND[st.kind] ?? st.kind), h('td', {}, String(st.attempt)),
    h('td', { class: `verdict-${st.verdict}` }, st.verdict), h('td', {}, st.reasonCode ?? '-'),
    h('td', {}, fmtMs(st.durationMs)),
    h('td', {}, st.totalTokens == null ? '-' : `${st.inputTokens ?? '?'} / ${st.outputTokens ?? '?'} / ${st.totalTokens}`),
    h('td', {}, textDetails(st.inputSummary)), h('td', {}, promptCell(st)), h('td', {}, textDetails(st.output, true))));
  if (running && run.view.currentNodes.length) {
    rows.push(h('tr', { class: 'running-row' }, h('td', {}, ''), h('td', { colspan: 10 }, h('span', { class: 'dot' }),
      `진행 중: ${run.view.currentNodes.map((id) => graph?.nodes.find((n) => n.id === id)?.label ?? id).join(', ')}`)));
  }
  const check = state.check?.runId === run.id ? state.check : null;
  return h('div', { class: 'card detail' },
    h('div', { class: 'card-head' }, h('h3', {}, `${graph?.title ?? run.agent} 실행 상세`), statusChip(run), run.demo ? h('span', { class: 'chip' }, '시연') : null,
      h('span', { class: 'muted' }, `${fmtTime(run.startedAt)}${run.fallbackReason ? ` · 사유 ${run.fallbackReason}` : ''}`)),
    h('div', { class: 'summary' },
      [['총 소요', fmtMs(t.ms)], ['단계', String(steps.length)], ['LLM 호출', String(t.llmCalls)], ['토큰 입/출/합', t.tokens], ['되돌이', `${t.loops}회`], ['통과 못 한 단계', String(t.fails)]]
        .map(([k, v]) => h('div', { class: 'stat' }, h('div', { class: 'muted' }, k), h('strong', {}, v)))),
    graph && withGraph ? renderGraph(graph, run.view) : null,
    run.view?.unknownNodes.length ? h('p', { class: 'notice' }, `구조도와 다름: 구조도에 없는 노드 ${run.view.unknownNodes.join(', ')}`) : null,
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['#', '노드', '종류', '시도', '판정', '사유', '시간', '토큰 입/출/합', '입력 요약', '프롬프트', '출력'].map((x) => h('th', {}, x)))),
      h('tbody', {}, rows))),
    lastOutput ? h('div', {}, h('strong', {}, '최종 결과물 (마지막 출력)'), textDetails(lastOutput.output, true)) : null,
    h('p', {}, h('button', { type: 'button', disabled: running || state.busy, onclick: () => runCheck(run.id) }, '저장 일치 검사'),
      check ? checkResult(check) : null));
}

function checkResult(c) {
  const note = c.store === 'memory' ? ' (메모리 저장소라 DB 확인은 아닙니다)' : '';
  if (c.ok) return h('span', { class: 'chip ok' }, `✔ 저장 일치${note}`);
  return h('div', {}, h('span', { class: 'chip fail' }, `✖ 불일치 ${c.diffs.length}건${note}`),
    h('table', {}, h('tbody', {}, c.diffs.map((d) => h('tr', {}, h('td', {}, d.field), h('td', {}, `보내려던 값: ${json(d.expected)}`), h('td', {}, `저장된 값: ${json(d.actual)}`))))));
}

function healthLine() {
  const hl = state.health;
  if (!hl) return null;
  return h('p', { class: 'muted' }, `저장소: ${hl.store === 'db' ? 'DB' : '메모리 (DB 아님)'} · 기록 실패 ${hl.recorderFailures}건 · 진행 중 시나리오 ${hl.activeRuns}개`);
}

// ---------- 접속 현황 ----------
function userState(u) {
  const names = u.agents.map(titleOf).join(', ');
  if (u.state === 'using') return h('span', { class: 'chip running' }, h('span', { class: 'dot' }), `에이전트 사용 중: ${names}`);
  if (u.state === 'recent') return h('span', { class: 'chip ok' }, `최근 사용: ${names}`);
  return h('span', { class: 'chip' }, '미사용 (접속만 함)');
}

const selectedUser = () => state.presence?.users.find((u) => u.id === state.userId) ?? null;

// ①에서 사람을 누르면 그 사람이 쓰는 에이전트를 이름만 보여 준다. 지금 쓰는 중이면 깜빡인다. 이름을 누르면 상세로 간다.
function userAgentsPanel() {
  const u = selectedUser();
  if (!u) return h('p', { class: 'muted' }, '사람을 누르면 그 사람이 쓰는 에이전트가 여기에 나옵니다.');
  const using = u.state === 'using';
  const title = using ? '지금 쓰는 에이전트' : u.state === 'recent' ? '최근 쓴 에이전트' : '쓰는 에이전트 없음 (접속만 함)';
  return h('div', { class: 'user-agents' }, h('strong', {}, `${u.label} · ${title}`),
    u.agents.length
      ? h('div', {}, u.agents.map((k) => h('a', { class: `name-chip${using ? ' live' : ''}`, href: `#/agents/${k}` }, using ? h('span', { class: 'dot' }) : null, titleOf(k))))
      : null);
}

function presenceSection() {
  const p = state.presence;
  if (!p) return h('p', { class: 'muted' }, '불러오는 중…');
  const c = p.counts;
  const minutes = Math.round(p.windowMs / 60000);
  return h('div', { class: 'card' },
    h('div', { class: 'card-head' },
      h('span', { class: 'chip' }, `접속 ${c.connected}명`),
      h('span', { class: `chip ${c.using ? 'running' : ''}` }, `에이전트 사용 중 ${c.using}명`),
      h('span', { class: 'chip' }, `최근 사용 ${c.recent}명`), h('span', { class: 'chip' }, `미사용 ${c.idle}명`)),
    h('p', { class: 'muted' }, `최근 ${minutes}분 안에 서버를 쓴 사람 기준입니다. 앱이 서버를 부를 때만 기록됩니다. 서버를 다시 켜면 접속 목록은 비워지지만, 최근에 에이전트를 쓴 사람은 실행 기록에서 다시 채워집니다("기록에서 복원"). 이름 대신 해시 키 앞부분만 보입니다.${p.stable ? '' : ' (RUN_KEY_SECRET이 없어 임시 키를 씁니다. 서버를 다시 켜면 키가 바뀌어서 실제 사용자는 복원되지 않습니다.)'}`),
    p.users.length
      ? h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['유저', '마지막 활동', '지금 상태'].map((x) => h('th', {}, x)))),
        h('tbody', {}, p.users.map((u) => h('tr', { class: `clickable${u.id === state.userId ? ' picked' : ''}`, onclick: () => { state.userId = u.id === state.userId ? null : u.id; render(true); } }, h('td', {}, u.label, u.demo ? h('span', { class: 'chip' }, '시연(가짜)') : null, u.restored ? h('span', { class: 'chip' }, '기록에서 복원') : null), h('td', {}, ago(u.lastSeenAt)), h('td', {}, userState(u)))))))
      : h('p', { class: 'muted' }, '지금 접속한 사람이 없습니다. [테스트] 페이지에서 시나리오를 돌리면 시연 유저가 나타납니다.'),
    p.users.length ? userAgentsPanel() : null);
}

// ---------- 페이지 ----------
// ---------- 대시보드 (통계) ----------
const pct = (v) => (v == null ? '-' : `${Math.round(v * 100)}%`);
const num = (v) => (v == null ? '-' : v.toLocaleString('ko-KR'));
const RANGE_LABEL = { day: '최근 24시간', week: '최근 7일', all: '전체' };

function kpi(label, value, sub, cls = '') {
  return h('div', { class: `kpi ${cls}` }, h('div', { class: 'kpi-label' }, label), h('div', { class: 'kpi-value' }, value), sub ? h('div', { class: 'muted' }, sub) : null);
}
function rateChip(v, goodHigh = true) {
  if (v == null) return h('span', { class: 'chip' }, '-');
  const good = goodHigh ? v >= 0.8 : v <= 0.1;
  const bad = goodHigh ? v < 0.5 : v > 0.3;
  return h('span', { class: `chip ${good ? 'ok' : bad ? 'fail' : 'warn'}` }, pct(v));
}
function bars(daily) {
  const max = Math.max(1, ...daily.map((d) => d.runs));
  return h('div', { class: 'bars' }, daily.map((d) => h('div', { class: 'bar-col', title: `${d.day}: 실행 ${d.runs}건 · 정상 외 ${d.notNormal}건` },
    h('div', { class: 'bar-stack' }, h('div', { class: 'bar bar-ok', style: `height:${((d.runs - d.notNormal) / max) * 100}%` }), h('div', { class: 'bar bar-bad', style: `height:${(d.notNormal / max) * 100}%` })),
    h('div', { class: 'bar-label' }, d.day.slice(5)), h('div', { class: 'bar-label' }, String(d.runs)))));
}
function table(head, rows, empty) {
  if (rows.length === 0) return h('p', { class: 'muted' }, empty);
  return h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, head.map((t) => h('th', {}, t)))), h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, c)))))));
}

function pageDashboard() {
  const st = state.stats;
  const t = st?.totals;
  const ap = state.approvals;
  const hl = state.health;
  // 저장 상태는 문제가 있을 때만 보인다 (메모리 저장소이거나 기록 실패가 있을 때)
  const storeIssue = hl && (hl.store !== 'db' || hl.recorderFailures > 0);
  const rangeBtns = h('div', { class: 'seg' }, Object.entries(RANGE_LABEL).map(([k, label]) => h('button', { type: 'button', class: state.range === k ? 'primary' : '', onclick: () => { state.range = k; loadStats(true); } }, label)));
  const b = st?.budget;
  return h('div', {}, h('div', { class: 'card-head' }, h('h2', {}, '대시보드'), rangeBtns),
    !st ? h('p', { class: 'muted' }, '통계를 불러오는 중…') : [
      st.store === 'memory' ? h('p', { class: 'notice' }, '저장소가 서버 메모리라서 서버를 다시 켜면 통계가 사라집니다 (DB 아님).') : null,
      st.capped ? h('p', { class: 'muted' }, '실행이 1000건을 넘어서 가장 최근 1000건만 계산했습니다.') : null,
      storeIssue ? h('div', { class: 'notice' }, h('strong', {}, '저장 상태 확인 필요 '), healthLine()) : null,
      h('div', { class: 'kpis' },
        kpi('실행', num(t.runs), `끝남 ${num(t.ended)} · 진행 중 ${num(t.running)} · 중단됨 ${num(t.stale)}`),
        kpi('통과율 (정상)', pct(t.passRate), `대체 코스 ${pct(t.substituteRate)}`, t.passRate != null && t.passRate < 0.5 ? 'bad' : ''),
        kpi('폴백 비율', pct(t.fallbackRate), `${num(t.fallback)}건`, t.fallbackRate != null && t.fallbackRate > 0.3 ? 'bad' : ''),
        kpi('평균 소요', fmtMs(t.avgDurationMs), `느린 쪽 5%: ${fmtMs(t.p95DurationMs)}`),
        kpi('LLM 호출', num(t.llmCalls), `토큰 ${num(t.tokens.total)}${t.tokens.unknownCalls ? ` (모름 ${t.tokens.unknownCalls}회 제외)` : ''}`)),
      h('div', { class: 'cols' },
        h('div', { class: 'card' }, h('h3', {}, '최근 7일 (한국 시간)'), bars(st.daily), h('p', { class: 'muted' }, '위쪽 붉은 칸이 정상 외(대체·폴백) 실행입니다.')),
        h('div', { class: 'card' }, h('h3', {}, '호출 예산·비용 한도'),
          b ? h('div', {}, h('p', {}, `실행당 평균 호출 ${b.avgCallsPerRun ?? '-'}회 · 가장 많이 쓴 실행 ${b.maxCallsInRun ?? '-'}회 / 상한 ${b.maxLlmCallsPerRun ?? '-'}회`),
            h('p', {}, `상한의 절반을 넘긴 실행 ${b.runsOverHalfBudget ?? '-'}건`), h('p', { class: 'muted' }, `이용자 1명의 하루 요청 상한 ${b.dailyMax ?? '-'}건 (임시값, 팀 결정 전)`)) : null),
        h('div', { class: 'card' }, h('h3', {}, '승인 대기'),
          ap ? h('p', {}, `장소 DB 갱신 후보 ${ap.placeCandidates.pending}건 (주의 소재 ${ap.placeCandidates.caution}건) `, h('a', { href: '#/db' }, '검수하러 가기')) : h('p', { class: 'muted' }, '-'))),
      h('h3', { class: 'section' }, '에이전트별'),
      table(['에이전트', '실행', '정상', '대체', '폴백', '통과율', '폴백 비율', '평균 소요', 'LLM 호출', '토큰'],
        st.byAgent.map((a) => [titleOf(a.agent), num(a.runs), num(a.normal), num(a.substitute), num(a.fallback), rateChip(a.passRate), rateChip(a.fallbackRate, false), fmtMs(a.avgDurationMs), num(a.llmCalls), num(a.totalTokens)]), '이 기간에 실행이 없습니다.'),
      h('div', { class: 'cols' },
        h('div', { class: 'card' }, h('h3', {}, '많이 막힌 이유 (코드 판정·오류)'),
          table(['에이전트', '노드', '사유 코드', '횟수'], st.topReasons.map((r) => [titleOf(r.agent), r.node, r.reasonCode, num(r.count)]), '막힌 기록이 없습니다.')),
        h('div', { class: 'card' }, h('h3', {}, '폴백·대체 사유'),
          table(['결과', '사유', '횟수'], st.fallbackReasons.map((r) => [r.outcome === 'fallback' ? '폴백' : '대체', r.reason, num(r.count)]), '폴백·대체가 없습니다.'))),
    ]);
}

function agentCard(key) {
  const graph = state.graphs[key];
  const runs = state.runs.filter((r) => r.agent === key);
  const running = runs.filter((r) => r.view?.status === 'running').length;
  const bad = runs.filter((r) => r.view?.status === 'ended' && r.outcome !== 'normal').length;
  const users = state.presence?.perAgent?.[key] ?? 0;
  const live = running > 0 || users > 0; // 지금 움직이는 에이전트는 카드가 깜빡인다
  const mine = selectedUser()?.agents.includes(key); // ①에서 누른 사람이 쓰는 에이전트는 테두리로 표시한다
  // 카드에는 이름과 숫자만 보인다. 구조도는 카드를 눌러 들어간 상세(③)에서 본다.
  return h('a', { class: `card card-link agent-name${live ? ' live' : ''}${mine ? ' mine' : ''}`, href: `#/agents/${key}` },
    h('div', { class: 'card-head' }, live ? h('span', { class: 'dot' }) : null, h('h3', {}, graph.title)),
    h('div', {},
      users ? h('span', { class: 'chip running' }, `지금 ${users}명 사용 중`) : null,
      running ? h('span', { class: 'chip running' }, `진행 중 ${running}`) : null,
      h('span', { class: 'chip' }, `실행 ${runs.length}`),
      bad ? h('span', { class: 'chip fail' }, `정상 외 ${bad}`) : null));
}

// 에이전트 첫 화면: ① 지금 접속한 사람 → ② 어느 에이전트가 움직이나 → (카드를 누르면) ③ 에이전트 상세
function pageAgents() {
  const keys = Object.keys(state.graphs);
  const blocks = [];
  const doneGroups = new Set();
  for (const key of keys) {
    const group = state.graphs[key].group;
    if (!group) blocks.push(agentCard(key));
    else if (!doneGroups.has(group)) {
      doneGroups.add(group);
      blocks.push(h('div', { class: 'group' }, h('h3', {}, group), h('div', { class: 'grid names' }, keys.filter((k) => state.graphs[k].group === group).map(agentCard))));
    }
  }
  return h('div', {}, h('h2', {}, '에이전트'),
    h('h3', { class: 'section' }, '① 지금 접속한 사람'), presenceSection(),
    h('h3', { class: 'section' }, '② 어느 에이전트가 움직이나'),
    h('p', { class: 'muted' }, '깜빡이는 카드가 지금 움직이는 에이전트입니다. 카드를 누르면 구조도와 실행 결과를 자세히 봅니다.'),
    h('div', { class: 'grid names' }, blocks));
}

// 그동안의 실행(view)을 합쳐서 구조도에 그릴 "노드 상태"를 만든다. runs는 최근 순이다.
//   노드별 실행·실패 횟수는 더하고, 되돌이 횟수도 더하고, 지금 진행 중인 실행이 있으면 그 노드들이 도는 중으로 본다.
function aggregateView(runs, graph) {
  const nodeStats = {};
  const loopHits = graph.loops.map((l) => ({ from: l.from, to: l.to, count: 0, exhausted: false }));
  const current = new Set();
  const unknown = new Set();
  for (const r of runs) {
    const v = r.view;
    if (!v) continue;
    for (const [id, st] of Object.entries(v.nodeStats)) {
      const agg = (nodeStats[id] ??= { runs: 0, fails: 0, lastReason: null });
      agg.runs += st.runs;
      agg.fails += st.fails;
      if (st.lastReason && !agg.lastReason) agg.lastReason = st.lastReason; // 가장 최근 실패 사유
    }
    v.loopHits.forEach((hit, i) => {
      loopHits[i].count += hit.count;
      loopHits[i].exhausted = loopHits[i].exhausted || hit.exhausted;
    });
    if (v.status === 'running') for (const n of v.currentNodes) current.add(n);
    for (const n of v.unknownNodes) unknown.add(n);
  }
  return { status: current.size ? 'running' : 'ended', currentNodes: [...current], nodeStats, loopHits, unknownNodes: [...unknown] };
}

// ③ 에이전트 상세: 노드 상태(구조도) → 그동안의 실행 목록 → 목록에서 누른 실행의 자세한 결과
function pageAgentDetail(key) {
  const graph = state.graphs[key];
  const runs = state.runs.filter((r) => r.agent === key);
  const users = state.presence?.perAgent?.[key] ?? 0;
  const picked = state.detail?.agent === key ? state.detail : null;
  const clear = () => { state.runId = null; state.detail = null; state.check = null; render(true); };
  return h('div', {}, h('p', {}, h('a', { href: '#/agents' }, '← 에이전트 목록')),
    h('div', { class: 'card-head' }, h('h2', {}, graph.title),
      users ? h('span', { class: 'chip running' }, h('span', { class: 'dot' }), `지금 ${users}명 사용 중`) : null,
      h('span', { class: 'chip' }, `실행 ${runs.length}번`)),
    h('h3', { class: 'section' }, '노드 상태'),
    h('div', { class: 'card' },
      h('div', { class: 'card-head' },
        picked
          ? [h('strong', {}, `선택한 실행 (${fmtTime(picked.startedAt)})의 노드 상태`), h('button', { type: 'button', onclick: clear }, '전체 보기')]
          : h('span', { class: 'muted' }, runs.length ? `최근 ${runs.length}번 실행을 합친 상태입니다. 깜빡이는 노드가 지금 도는 곳, 빨간 테두리가 실패한 곳, 점선 화살표가 되돌이입니다.` : '아직 실행이 없어서 구조만 보입니다.')),
      renderGraph(graph, picked ? picked.view : aggregateView(runs, graph))),
    h('h3', { class: 'section' }, `실행 목록 (${runs.length}번)`),
    runs.length ? h('p', { class: 'muted' }, '실행을 누르면 아래에 시간, 토큰, 프롬프트, 출력, 판정이 전부 나옵니다.') : null,
    runTable(runs, { detailed: true }),
    picked ? [h('h3', { class: 'section' }, '실행 상세'), runDetail(picked, { withGraph: false })] : null);
}

// ---------- DB: 장소 후보 승인 ----------
const CAND_STATE = { pending: ['warn', '승인 대기'], held: ['', '보류'], applied: ['ok', '반영됨'] };
function candidateRow(c, approvalId) {
  const [cls, label] = CAND_STATE[c.status] ?? ['', c.status];
  const act = (decision) => () => decide(approvalId, decision);
  return h('tr', {},
    h('td', {}, c.name, c.caution ? h('span', { class: 'chip warn' }, c.caution) : null),
    h('td', {}, `${c.type} · ${c.district ?? '-'}`),
    h('td', {}, `${c.openHour ?? '-'}~${c.closeHour ?? '-'}시`),
    h('td', {}, h('span', { class: 'muted' }, c.sourceUrl)),
    h('td', {}, h('span', { class: `chip ${cls}` }, label)),
    h('td', {}, c.status === 'pending' && approvalId
      ? [h('button', { type: 'button', class: 'primary', disabled: state.busy, onclick: act('approve') }, '승인'), ' ', h('button', { type: 'button', disabled: state.busy, onclick: act('reject') }, '거절')]
      : null));
}
// 기존 정보 갱신의 변경 후보 한 줄 (지금 값 → 새 값, 출처)
const FIELD_TEXT = { openHour: '여는 시', closeHour: '닫는 시', hoursText: '운영 시간 글', closedText: '휴관 안내', address: '주소' };
function updateRow(u, approvalId) {
  const [cls, label] = CAND_STATE[u.status] ?? ['', u.status];
  const act = (decision) => () => decide(approvalId, decision);
  return h('tr', {},
    h('td', {}, u.placeId),
    h('td', {}, FIELD_TEXT[u.field] ?? u.field),
    h('td', {}, `${u.oldValue || '(비어 있음)'} → ${u.newValue}`),
    h('td', {}, h('span', { class: 'muted' }, u.sourceUrl)),
    h('td', {}, h('span', { class: `chip ${cls}` }, label)),
    h('td', {}, u.status === 'pending' && approvalId
      ? [h('button', { type: 'button', class: 'primary', disabled: state.busy, onclick: act('approve') }, '승인'), ' ', h('button', { type: 'button', disabled: state.busy, onclick: act('reject') }, '거절')]
      : null));
}
function pageDb() {
  const p = state.places;
  const f = state.form;
  const field = (key, label, attrs = {}) => h('label', { class: 'field' }, label, h('input', { value: f[key] ?? '', ...attrs, oninput: (e) => { f[key] = e.target.value; } }));
  const approvalOf = (id) => p?.pending.find((x) => (x.candidateIds ?? []).includes(id))?.approvalId ?? null;
  const updateApprovalOf = (id) => p?.pending.find((x) => (x.updateIds ?? []).includes(id))?.approvalId ?? null;
  const updates = p?.updates ?? [];
  return h('div', {}, h('h2', {}, 'DB · 장소 후보 승인'),
    h('p', { class: 'muted' }, '에이전트(LLM)는 places에 직접 쓰지 못합니다. 후보 보관소에 올리면 확인자(코드)가 출처·운영 시간·좌표·중복을 검사하고, 사람이 승인한 것만 코드가 places에 반영합니다. 웹 검색은 서버에 TAVILY_API_KEY가 있을 때만 됩니다.'),
    state.note ? h('p', { class: 'notice' }, state.note) : null,
    h('div', { class: 'card' }, h('h3', {}, '웹 검색으로 찾기'),
      h('div', { class: 'form-grid' },
        field('area', '새 장소: 지역 이름 (예: 동성로)', { maxlength: 40 }),
        field('refreshIds', '기존 정보 갱신: 장소 id (쉼표로 최대 5곳, 예: J10,J02)', { maxlength: 60 })),
      h('button', { type: 'button', class: 'primary', disabled: state.busy, onclick: submitDiscover }, '새 장소 찾기'), ' ',
      h('button', { type: 'button', class: 'primary', disabled: state.busy, onclick: submitRefresh }, '기존 정보 확인')),
    h('h3', {}, '변경 후보 (기존 정보 갱신)'),
    !p ? h('p', { class: 'muted' }, '불러오는 중…') : updates.length === 0 ? h('p', { class: 'muted' }, '아직 변경 후보가 없습니다.')
      : h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['장소', '항목', '지금 → 새 값', '출처', '상태', ''].map((t) => h('th', {}, t)))),
        h('tbody', {}, updates.map((u) => updateRow(u, updateApprovalOf(u.id)))))),
    h('div', { class: 'card' }, h('h3', {}, '후보 직접 올리기 (수동 등록)'),
      h('div', { class: 'form-grid' },
        field('name', '이름', { maxlength: 60 }), field('type', '유형 (outdoor·shade·indoor·exhibit)', { maxlength: 20 }), field('district', '구·군', { maxlength: 20 }),
        field('sourceUrl', '출처 주소 (https)', { maxlength: 300 }), field('lat', '위도(장소)', { inputmode: 'decimal' }), field('lng', '경도(장소)', { inputmode: 'decimal' }),
        field('openHour', '여는 시(0~24, 비워도 됨)', { inputmode: 'numeric' }), field('closeHour', '닫는 시', { inputmode: 'numeric' }), field('caution', '주의 (식민지·전쟁 소재면 적기)', { maxlength: 100 })),
      h('button', { type: 'button', class: 'primary', disabled: state.busy, onclick: submitManual }, '확인자에게 보내기')),
    h('h3', {}, '후보 목록'),
    !p ? h('p', { class: 'muted' }, '불러오는 중…') : p.candidates.length === 0 ? h('p', { class: 'muted' }, '아직 후보가 없습니다.')
      : h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['이름', '유형·구', '운영', '출처', '상태', ''].map((t) => h('th', {}, t)))),
        h('tbody', {}, p.candidates.map((c) => candidateRow(c, approvalOf(c.id)))))));
}

// ---------- 장소 운영 상태 (S-12)·변경 이력 (S-13) ----------
// 목업 storyboard/operator_web_mockup_v1.html. 상태는 places.status: open(운영)·paused(일시 중단)·unknown(미확인). 추천은 운영만 쓴다.
const PLACE_STATUS = { open: ['ok', '운영'], paused: ['warn', '일시 중단'], unknown: ['', '미확인'] };
const placeChip = (st) => { const [cls, label] = PLACE_STATUS[st] ?? ['', st]; return h('span', { class: `chip ${cls}` }, label); };
const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('ko-KR') : '-');
function placeStatusRow(p) {
  const draft = state.statusDraft[p.id] ?? p.status;
  return h('tr', {},
    h('td', {}, p.name, h('span', { class: 'muted' }, ` ${p.id}`)),
    h('td', {}, placeChip(p.status)),
    h('td', {}, h('select', { 'aria-label': `${p.name} 바꿀 상태`, disabled: state.busy, onchange: (e) => { state.statusDraft[p.id] = e.target.value; render(true); } },
      Object.entries(PLACE_STATUS).map(([v, [, label]]) => h('option', { value: v, selected: v === draft }, label)))),
    h('td', {}, h('span', { class: 'muted' }, fmtDateTime(p.statusUpdatedAt))),
    h('td', {}, h('button', { type: 'button', class: 'primary', disabled: state.busy || draft === p.status, onclick: () => savePlaceStatus(p, draft) }, '저장')));
}
function pageStatus() {
  const st = state.status;
  const hist = state.statusHistory;
  return h('div', {}, h('h2', {}, '장소 운영 상태'),
    h('p', { class: 'muted' }, '상태를 바꾸고 [저장]을 누르면 기록됩니다. 운영인 장소만 오늘의 길에 추천됩니다. 참여자 앱은 실시간이 아니라 다음 재평가 때 반영돼요 (서버가 장소 목록을 최대 5분 기억합니다).'),
    st?.storeKind === 'memory' ? h('p', { class: 'notice' }, 'DB가 연결되지 않아 서버 메모리에만 저장됩니다. 서버를 다시 켜면 사라집니다.') : null,
    state.note ? h('p', { class: 'notice' }, state.note) : null,
    !st ? h('p', { class: 'muted' }, '불러오는 중…') : st.places.length === 0 ? h('p', { class: 'muted' }, '장소가 없습니다.')
      : h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['장소', '현재 상태', '바꿀 상태', '마지막 변경', ''].map((t) => h('th', {}, t)))),
        h('tbody', {}, st.places.map(placeStatusRow)))),
    ruleStatusCard(),
    h('h3', {}, '변경 이력'),
    h('p', { class: 'muted' }, '이력은 추가만 됩니다 (고치거나 지울 수 없음). 최근 50건까지 보입니다.'),
    !hist ? h('p', { class: 'muted' }, '불러오는 중…')
      : table(['시각', '운영자', '장소', '변경'], hist.history.map((x) => [fmtDateTime(x.changedAt), x.operator, x.name, `${PLACE_STATUS[x.from]?.[1] ?? x.from} → ${PLACE_STATUS[x.to]?.[1] ?? x.to}`]), '아직 저장한 기록이 없어요.'));
}
// 규칙 상태 (읽기 전용): 목업 operator_web_mockup_v1.html "규칙 상태" — 모드 · 특보 반영 · 기준 시각
const RULE_MODE = { EXPLORE: '걷기 좋은 날씨 (야외 길 전체)', SHADE: '그늘 위주', INDOOR: '실내 위주', SAFETY: '안전 우선 (야외 이동 자제)', HOLD: '이동 보류', UNKNOWN: '날씨 확인 불가 (길을 권하지 않음)' };
function ruleStatusCard() {
  const r = state.ruleStatus;
  const row = (k, v) => h('tr', {}, h('th', {}, k), h('td', {}, v));
  return h('div', { class: 'card' }, h('h3', {}, '규칙 상태 (읽기 전용)'),
    !r ? h('p', { class: 'muted' }, '불러오는 중…') : r.error ? h('p', { class: 'muted' }, '규칙 상태를 읽지 못했어요.')
      : h('table', {}, h('tbody', {},
        row('모드', `${RULE_MODE[r.mode] ?? r.mode} · ${r.district} 기준점`),
        row('특보 반영', r.alert ?? '아직 연결되지 않았어요 [확인 필요]'),
        row('기준 시각', r.hour !== null ? `${r.hour}시 날씨 (발표 ${r.baseTime ? fmtDateTime(r.baseTime) : '-'})` : '-'))),
    h('p', { class: 'muted' }, '모드와 특보는 규칙 엔진이 정합니다. 여기서는 바꾸지 않습니다 (F-19). 길 추천과 같은 규칙으로 계산한 값입니다.'));
}
async function savePlaceStatus(p, to) {
  const label = (v) => PLACE_STATUS[v]?.[1] ?? v;
  state.busy = true; state.note = null; render(true);
  try {
    const out = await post(`place-status/${encodeURIComponent(p.id)}`, { status: to });
    state.note = out.unchanged ? `${p.name}은(는) 이미 ${label(to)} 상태예요.`
      : `${p.name}을(를) ${label(out.from)} → ${label(out.to)}(으)로 저장했어요.${to === 'open' ? '' : ' 다음 재평가부터 오늘의 길 추천에서 빠져요.'}`;
    delete state.statusDraft[p.id];
  } catch (err) {
    state.note = err.status === 404 ? '그 장소를 찾지 못했어요. 목록을 새로 불러올게요.'
      : `저장하지 못했어요. ${p.name}은(는) 이전 상태(${label(p.status)})를 유지해요. 다시 저장해 주세요.`;
  }
  state.busy = false;
  await refreshPage();
}

// ---------- AI 키·모델, 골든셋 ----------
function pageAi() {
  const a = state.ai;
  const g = state.golden;
  const last = g?.last;
  return h('div', {}, h('h2', {}, 'AI · 골든셋'),
    state.note ? h('p', { class: 'notice' }, state.note) : null,
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', {}, '키·모델 전환'),
      h('button', { type: 'button', disabled: state.busy || !a?.configured, onclick: resetAi }, '쉬는 키 풀어 주기')),
      h('p', { class: 'muted' }, '호출이 실패하면(쿼터 초과, 인증 오류, 과부하 등) 그 키·모델을 잠시 쉬게 하고 다음 짝으로 자동으로 넘어갑니다. 키 값은 화면에 나오지 않고 번호만 보입니다. 서버 .env의 GOOGLE_API_KEYS, GEMINI_MODELS(쉼표로 여러 개)를 바꾸고 서버를 다시 켜면 목록이 바뀝니다.'),
      !a ? h('p', { class: 'muted' }, '불러오는 중…') : !a.configured ? h('p', { class: 'notice' }, 'AI 키가 설정되지 않았습니다. LLM 에이전트는 꺼져 있고 고정 문장·규칙 결과만 나갑니다.')
        : h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['순서', '키·모델', '상태', '성공', '실패', '마지막 오류'].map((t) => h('th', {}, t)))),
          h('tbody', {}, a.entries.map((e, i) => h('tr', {}, h('td', {}, String(i + 1)), h('td', {}, e.label, e.inUse ? h('span', { class: 'chip running' }, '사용 중') : null),
            h('td', {}, h('span', { class: `chip ${e.state === 'ready' ? 'ok' : 'warn'}` }, e.state === 'ready' ? '정상' : `쉬는 중 ${Math.ceil(e.coolingMs / 1000)}초`)),
            h('td', {}, String(e.successes)), h('td', {}, String(e.failures)), h('td', {}, e.lastCode ?? '-')))))),
      a ? h('p', { class: 'muted' }, `에이전트: ${Object.entries(a.agentsOn).map(([k, v]) => `${k} ${v ? '켜짐' : '꺼짐'}`).join(' · ')} · 저장소: ${a.storeKind === 'db' ? 'DB' : '메모리 (DB 아님)'}`) : null),
    // 모델별 사용량 (대시보드에서 옮겨 왔다. 기간은 대시보드에서 고른 기간을 따른다)
    h('div', { class: 'card' }, h('h3', {}, `모델별 사용량 (${RANGE_LABEL[state.range] ?? ''})`),
      !state.stats ? h('p', { class: 'muted' }, '불러오는 중…')
        : table(['모델', 'LLM 호출', '오류', '토큰', '평균 소요'], state.stats.byModel.map((m) => [m.model, num(m.calls), num(m.errors), num(m.totalTokens), fmtMs(m.avgMs)]), 'LLM 호출 기록이 없습니다.')),
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', {}, '에이전트 시험 실행')),
      h('p', { class: 'muted' }, '실제 장소 자료로 샘플 입력을 만들어 에이전트를 한 번 돌리고 결과를 바로 봅니다. 진짜 LLM을 부르므로 호출 비용이 듭니다. 실행 기록은 시연 유저(demo:admin)로 남아 [에이전트] 페이지와 대시보드에 나옵니다.'),
      h('div', { class: 'seg' }, [['course', '코스 설계'], ['chat', '이야기하기'], ['mission', '미션 시작'], ['diary', '기록 정리'], ['card', '하랑이 카드']].map(([k, label]) =>
        h('button', { type: 'button', disabled: state.tryBusy !== null, onclick: () => runTry(k) }, state.tryBusy === k ? `${label}…` : label))),
      state.tryOut ? h('div', { style: 'margin-top:10px' },
        h('p', {}, h('span', { class: `chip ${state.tryOut.ok ? 'ok' : 'fail'}` }, `${titleOf(state.tryOut.agent ?? '')}`), state.tryOut.ok ? h('span', { class: 'muted' }, ` ${fmtMs(state.tryOut.ms)} 걸림`) : h('span', { class: 'notice' }, ` ${state.tryOut.error}${state.tryOut.hint ? ` · ${state.tryOut.hint}` : ''}`)),
        state.tryOut.ok ? h('pre', { class: 'try-out' }, JSON.stringify(state.tryOut.result, null, 2)) : null) : null),
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', {}, '골든셋'),
      h('button', { type: 'button', class: 'primary', disabled: state.busy, onclick: () => runGoldenSet('mock') }, '가짜 LLM으로 실행 (무료)'),
      h('button', { type: 'button', disabled: state.busy || !g?.canLive, title: g?.canLive ? '' : 'AI 키가 필요합니다', onclick: () => { if (confirm('진짜 LLM을 부릅니다. 호출 비용이 듭니다. 실행할까요?')) runGoldenSet('live'); } }, '진짜 LLM으로 실행 (비용 발생)')),
      h('p', { class: 'muted' }, '에이전트가 반드시 지켜야 하는 것(후보 밖 장소 금지, 닫힌 곳 금지, 금칙어, 정답 노출 금지, GPS 밖 도장 금지 등)을 고정 문제로 시험합니다. 모델·키·프롬프트를 바꿀 때마다 돌려서 비교합니다. 합격 기준은 모두 코드가 확인합니다.'),
      !last ? h('p', { class: 'muted' }, '아직 실행하지 않았습니다.') : [
        h('p', {}, h('span', { class: `chip ${last.failed === 0 ? 'ok' : 'fail'}` }, `${last.passed}/${last.total} 통과`), h('span', { class: 'chip' }, last.mode === 'live' ? '진짜 LLM' : '가짜 LLM'), h('span', { class: 'muted' }, ` ${fmtTime(last.ranAt)}`)),
        h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['문제', '에이전트', '결과', '시간'].map((t) => h('th', {}, t)))),
          h('tbody', {}, last.results.map((r) => h('tr', {}, h('td', {}, r.title), h('td', {}, r.agent),
            h('td', {}, h('span', { class: `chip ${r.ok ? 'ok' : 'fail'}` }, r.ok ? '통과' : '실패'), r.detail ? h('span', { class: 'muted' }, ` ${r.detail}`) : null), h('td', {}, fmtMs(r.ms)))))))]));
}

// ---------- 에이전트 반복 시험 (scripts/eval_agents.mjs가 터미널마다 남기는 진행 기록) ----------
const EVAL_AGENTS = [['conductor', '지휘자'], ['course', '코스 설계'], ['mission', '미션 (퀴즈 출제)'], ['chat', '이야기하기'], ['diary', '기록 정리'], ['place_db', '장소 DB 갱신']];
const EVAL_STATUS = { running: ['실행 중', 'running'], done: ['완료', 'ok'], budget: ['몫 다 씀', 'ok'], quota: ['429로 멈춤', 'fail'], stopped: ['멈춤', 'warn'], stalled: ['5분째 소식 없음', 'warn'], waiting: ['대기', ''] };
const sec = (ms) => (ms == null ? '-' : `${(ms / 1000).toFixed(1)}초`);
const pctText = (v) => (v == null ? '-' : `${v}%`);

function agentEvalCard() {
  const e = state.agentEval;
  const mode = state.evalMode ?? 'live';
  const cells = (e?.cells ?? []).filter((c) => (c.mode ?? 'live') === mode);
  const models = [...new Set(cells.map((c) => c.model))].sort();
  const cellOf = (agent, model) => cells.find((c) => c.agent === agent && c.model === model);
  const picked = cells.find((c) => c.file === state.evalCell) ?? null;
  const head = h('div', { class: 'card-head' }, h('h3', {}, '에이전트 반복 시험 (모델 비교)'),
    h('span', { class: 'chip' }, e?.source === 'summary' ? '저장된 요약' : '실시간 (5초마다)'),
    h('div', { class: 'seg' }, [['live', '진짜 LLM'], ['mock', '가짜 LLM']].map(([k, label]) =>
      h('button', { type: 'button', class: mode === k ? 'primary' : '', onclick: () => { state.evalMode = k; state.evalCell = null; render(true); } }, label))));
  const intro = h('p', { class: 'muted' }, '모델 하나 × 에이전트 하나를 터미널 하나에서 반복해 돌린 결과입니다. 합격 기준은 모두 코드가 확인합니다 (후보 밖·닫힌 장소, 금칙어, 근거에 없는 정답·숫자, 출처 등). 통과율은 AI 답을 받은 회차 중 합격 비율이고, 괄호는 95% 신뢰구간입니다. 429·5xx처럼 답을 못 받은 회차는 "호출 오류"로 따로 셉니다. "1차 통과"는 AI 첫 답이 되돌이 없이 바로 통과한 비율입니다.');
  if (!e) return h('div', { class: 'card' }, head, intro, h('p', { class: 'muted' }, '불러오는 중…'));
  if (cells.length === 0) return h('div', { class: 'card' }, head, intro, h('p', { class: 'muted' }, '아직 결과가 없습니다. dev/server에서 scripts/eval_agents.mjs를 실행하면 여기에 나옵니다.'));
  const usage = models.map((m) => {
    const cs = cells.filter((c) => c.model === m);
    const calls = cs.reduce((n, c) => n + c.llmCalls, 0);
    const budget = cs.reduce((n, c) => n + (c.budget ?? 0), 0);
    return h('span', { class: 'chip' }, `${m}: AI 호출 ${calls}${budget ? ` / 몫 ${budget}` : ''}`);
  });
  const cellView = (c) => {
    if (!c) return h('td', { class: 'muted' }, '-');
    const [label, cls] = EVAL_STATUS[c.status] ?? [c.status, 'warn'];
    return h('td', { style: 'cursor:pointer', onclick: () => { state.evalCell = c.file; render(true); } },
      h('div', {}, h('span', { class: `chip ${cls}` }, label), h('span', { class: 'muted' }, `${c.done}${c.planned ? `/${c.planned}` : ''}회`)),
      h('div', {}, h('strong', {}, pctText(c.passRate)), c.ci95 ? h('span', { class: 'muted' }, ` (${c.ci95[0]}~${c.ci95[1]})`) : null, h('span', { class: 'muted' }, ` · 1차 ${pctText(c.firstPassRate)}`)),
      h('div', { class: 'muted' }, `중앙값 ${sec(c.msMedian)} · 최대 ${sec(c.msMax)}`),
      h('div', {}, c.failed > 0 ? h('span', { class: 'chip fail' }, `실패 ${c.failed}`) : null, c.infraErrors > 0 ? h('span', { class: 'chip warn' }, `호출 오류 ${c.infraErrors}`) : null, c.retries > 0 ? h('span', { class: 'chip' }, `재시도 ${c.retries}`) : null));
  };
  return h('div', { class: 'card' }, head, intro, h('p', {}, usage),
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, '에이전트'), models.map((m) => h('th', {}, m)))),
      h('tbody', {}, EVAL_AGENTS.map(([k, label]) => h('tr', {}, h('td', {}, h('strong', {}, label)), models.map((m) => cellView(cellOf(k, m)))))))),
    picked ? h('div', { style: 'margin-top:10px' },
      h('h3', {}, `${EVAL_AGENTS.find(([k]) => k === picked.agent)?.[1] ?? picked.agent} · ${picked.model}`),
      h('p', { class: 'muted' }, `프롬프트 ${picked.promptVersions ?? '-'} · 시작 ${fmtTime(picked.startedAt)}${picked.endedAt ? ` · 끝 ${fmtTime(picked.endedAt)}` : ''} · AI 호출 ${picked.llmCalls}번 (호출 1번 중앙값 ${sec(picked.llmMsMedian)}) · 조정 문제 ${picked.groups.tuning.passed}/${picked.groups.tuning.total} · 남겨 둔 문제 ${picked.groups.holdout.passed}/${picked.groups.holdout.total}`),
      h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['실패 사유', '호출 에러', '결과 종류', '최근 실패'].map((x) => h('th', {}, x)))),
        h('tbody', {}, h('tr', {},
          h('td', {}, picked.failCodes.length ? picked.failCodes.map((x) => h('div', {}, `${x.code} × ${x.count}`)) : '-'),
          h('td', {}, picked.errorCodes.length ? picked.errorCodes.map((x) => h('div', {}, `${x.code} × ${x.count}`)) : '-'),
          h('td', {}, picked.outcomes.map((x) => h('div', {}, `${x.code} × ${x.count}`))),
          h('td', {}, picked.recentFails.length ? picked.recentFails.map((x) => h('div', {}, `${x.caseId} · ${x.code} · ${fmtTime(x.at)}`)) : '-'))))))
      : h('p', { class: 'muted' }, '칸을 누르면 실패 사유와 최근 실패를 봅니다.'));
}

// ---------- tool calling 정확도 (scripts/eval_toolcall.mjs가 남긴 결과) ----------
const ratio = (v) => (v ? `${v.passed}/${v.total}` : '-');
const callText = (calls) => (calls.length === 0 ? '도구 안 부름' : calls.map((c) => `${c.name ?? c.tool} ${c.args && Object.keys(c.args).length > 0 ? JSON.stringify(c.args) : ''}`.trim()).join(' + '));
const expectText = (alts) => alts.map(callText).join(' 또는 ');

function toolCallCard() {
  const t = state.toolEval;
  const rounds = t?.rounds ?? [];
  const shown = rounds.find((r) => r.round === state.evalRound) ?? rounds.at(-1);
  const head = h('div', { class: 'card-head' }, h('h3', {}, 'tool calling 정확도'), rounds.length > 0 ? h('span', { class: 'chip' }, `${rounds.length}/${t.maxRounds}회차`) : null);
  const intro = h('p', { class: 'muted' }, '하랑이(AI)가 말에 맞는 에이전트 도구를 골랐는지 진짜 LLM으로 시험한 결과입니다. 점수는 답을 받은 문제 중 맞은 비율이고, 에이전트는 실행하지 않습니다. "남겨 둔 문제"는 지시문을 고칠 때 보지 않은 문제입니다.');
  if (!t) return h('div', { class: 'card' }, head, intro, h('p', { class: 'muted' }, '불러오는 중…'));
  if (rounds.length === 0) return h('div', { class: 'card' }, head, intro, h('p', { class: 'muted' }, '아직 시험 결과가 없습니다. dev/server에서 scripts/eval_toolcall.mjs를 실행하면 여기에 나옵니다.'));
  return h('div', { class: 'card' }, head, intro,
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['회차', '점수', '조정 문제', '남겨 둔 문제', '안전', '호출 오류', '모델 · 지시문', '시각', '바꾼 것'].map((x) => h('th', {}, x)))),
      h('tbody', {}, rounds.map((r) => h('tr', {},
        h('td', {}, h('button', { type: 'button', class: r.round === shown.round ? 'primary' : '', onclick: () => { state.evalRound = r.round; render(true); } }, `${r.round}회`)),
        h('td', {}, h('strong', {}, r.summary.score == null ? '-' : `${r.summary.score}점`)),
        h('td', {}, ratio(r.summary.tuning)), h('td', {}, ratio(r.summary.holdout)),
        h('td', {}, h('span', { class: `chip ${r.summary.safety.passed === r.summary.safety.total ? 'ok' : 'fail'}` }, ratio(r.summary.safety))),
        h('td', {}, r.summary.errors > 0 ? h('span', { class: 'chip warn' }, String(r.summary.errors)) : '0'),
        h('td', {}, `${r.model ?? '-'} · ${r.promptVersion ?? '-'}`), h('td', {}, fmtTime(r.ranAt)), h('td', {}, r.note || '-')))))),
    h('h3', {}, `${shown.round}회차 문제별 결과`),
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['결과', '묶음', '이용자 말', '정답', 'AI가 고른 것'].map((x) => h('th', {}, x)))),
      h('tbody', {}, [...shown.cases].sort((a, b) => Number(a.ok) - Number(b.ok)).map((c) => h('tr', {},
        h('td', {}, h('span', { class: `chip ${c.error ? 'warn' : c.ok ? 'ok' : 'fail'}` }, c.error ? '오류' : c.ok ? '통과' : '실패')),
        h('td', {}, `${c.group === 'holdout' ? '남겨 둔' : '조정'}${c.safety ? ' · 안전' : ''}`),
        h('td', {}, c.text), h('td', {}, expectText(c.expected)),
        h('td', {}, c.error ? c.error : `${callText(c.got)}${c.by === 'safety' ? ' (안전 점검 코드)' : c.by === 'guard' ? ' (지시 주입 차단 코드)' : ''}`)))))));
}

function pageTest() {
  return h('div', {}, h('h2', {}, '테스트'),
    agentEvalCard(),
    toolCallCard(),
    h('h3', {}, '시나리오 실행'),
    h('p', { class: 'muted' }, '가짜 LLM으로 구조도를 따라 도는 시연입니다. 실제 LLM은 부르지 않고 비용은 0원입니다. 토큰 수와 프롬프트도 가짜입니다. 실행하면 시연 유저(가짜)가 에이전트를 쓰는 것으로 기록됩니다.'),
    healthLine(),
    h('div', { class: 'card' }, state.scenarios.map((sc) => h('div', { class: 'scenario' },
      h('div', {}, h('strong', {}, sc.title), h('div', { class: 'muted' }, sc.description)),
      h('button', { type: 'button', class: 'primary', disabled: state.busy, onclick: () => startScenario(sc.name) }, '실행')))),
    h('h3', {}, '최근 실행'), runTable(state.runs.slice(0, 8)),
    state.detail ? runDetail(state.detail) : null);
}

// ---------- 전체 흐름 점검 (E2E) ----------
// 막대 길이는 CSP(style-src 'self') 때문에 style 속성 대신 el.style 값으로 넣는다.
const E2E_RESULT = { pass: ['ok', '통과'], blocked: ['fail', '막힘'], skipped: ['', '건너뜀'] };
const fmtKst = (iso) => (iso ? new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false }) : '-');
const setKey = (set) => `${set.runId}#${set.setNo}`;
const stepLabel = (id) => state.e2e?.steps.find((x) => x.id === id)?.label ?? id;
const timingCells = (t) => [fmtMs(t.avg), fmtMs(t.median), fmtMs(t.p95), fmtMs(t.min), fmtMs(t.max)];
const styled = (el, props) => { Object.assign(el.style, props); return el; };

function e2eMatrix(e) {
  const pick = state.e2ePick;
  return h('div', {}, h('div', { class: 'table-wrap' }, h('table', { class: 'e2e-matrix' },
    h('thead', {}, h('tr', {}, h('th', {}, '세트'), e.steps.map((st, i) => h('th', { title: st.label }, `${i + 1}`)), h('th', {}, '총 시간'))),
    h('tbody', {}, e.sets.slice().reverse().map((set) => h('tr', {},
      h('td', { title: `${set.model} · ${fmtKst(set.startedAt)}` }, `${set.label ?? set.model} #${set.setNo}`),
      e.steps.map((st) => {
        const row = set.steps.find((x) => x.step === st.id);
        if (!row) return h('td', {}, '');
        const on = Boolean(pick && pick.setKey === setKey(set) && pick.step === st.id);
        return h('td', {}, h('button', {
          type: 'button',
          class: `cell ${row.result}${on ? ' on' : ''}`,
          title: `${st.label}: ${E2E_RESULT[row.result]?.[1] ?? row.result}${row.reason ? ` (${row.reason})` : ''} · ${fmtMs(row.ms)}`,
          onclick: () => { state.e2ePick = on ? null : { setKey: setKey(set), step: st.id }; render(true); },
        }, row.result === 'skipped' ? '–' : fmtMs(row.ms)));
      }),
      h('td', {}, h('span', { class: `chip ${set.fullPass ? 'ok' : 'fail'}` }, fmtMs(set.ms)))))))),
    h('p', { class: 'muted' }, '열 번호는 아래 "단계별 시간" 표의 순서입니다. 초록은 통과, 빨강은 막힘, 회색은 앞 단계가 막혀 건너뜀입니다. 칸을 누르면 요청별 시간, 오류, 키 전환, 연결된 에이전트 실행이 나옵니다.'));
}

function e2eTimeline(e) {
  const max = Math.max(1, ...e.sets.map((s) => s.ms ?? 0));
  return h('div', { class: 'e2e-timeline' }, e.sets.slice().reverse().map((set) => h('div', { class: 'tl-row' },
    h('span', { class: 'tl-label' }, `#${set.setNo}`),
    h('div', { class: 'tl-track' }, styled(h('div', { class: 'tl-bar' }, set.steps.filter((r) => r.ms).map((r) => {
      const i = Math.max(0, e.steps.findIndex((x) => x.id === r.step));
      return styled(h('span', { class: `tl-seg tl-c${i % 15}${r.result === 'blocked' ? ' blocked' : ''}`, title: `${stepLabel(r.step)} ${fmtMs(r.ms)}${r.reason ? ` · ${r.reason}` : ''}` }), { flex: `${r.ms} 0 0` });
    })), { width: `${((set.ms ?? 0) / max) * 100}%` })),
    h('span', { class: 'tl-ms' }, fmtMs(set.ms)))),
    h('p', { class: 'muted' }, '막대 하나가 세트 하나입니다. 색 조각이 단계(순서대로)이고, 빨간 테두리 빗금이 막힌 단계입니다. 조각에 마우스를 올리면 단계 이름과 시간이 나옵니다.'));
}

function e2eDetail(e) {
  const p = state.e2ePick;
  const set = p && e.sets.find((x) => setKey(x) === p.setKey);
  const row = set?.steps.find((x) => x.step === p.step);
  if (!row) return null;
  const [cls, word] = E2E_RESULT[row.result] ?? ['', row.result];
  return h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', {}, `세트 #${set.setNo} · ${stepLabel(row.step)}`), h('span', { class: `chip ${cls}` }, word), row.reason ? h('span', { class: 'chip fail' }, row.reason) : null),
    h('p', { class: 'muted' }, `${fmtKst(row.startedAt)} → ${fmtKst(row.endedAt)} · ${fmtMs(row.ms)} · 모델 ${set.model}`),
    row.detail ? textDetails(row.detail, true) : null,
    h('h4', {}, '요청별 시간'),
    table(['요청', '시간', 'HTTP', '오류'], row.calls.map((c) => [c.label, fmtMs(c.ms), c.status == null ? '-' : String(c.status), c.error ?? '-']), '요청이 없습니다 (건너뛴 단계).'),
    h('h4', {}, '키 전환'),
    table(['키·모델', '성공', '실패', '마지막 오류'], (row.keyDelta ?? []).map((k) => [k.label, String(k.successes), String(k.failures), k.lastCode ?? '-']), row.keys?.after ? '이 단계에서는 LLM 키를 쓰지 않았습니다.' : '키 상태를 읽지 못했습니다 (서버 .env의 ADMIN_DEV_OPEN=true 확인).'),
    h('h4', {}, '연결된 에이전트 실행'),
    row.runs.length === 0 ? h('p', { class: 'muted' }, '이 시간대에 시작한 에이전트 실행 기록이 없습니다.') : row.runs.map((r) => h('div', { class: 'e2e-run' },
      h('p', {}, h('strong', {}, titleOf(r.agent)), ' ', h('span', { class: `chip ${r.outcome === 'normal' ? 'ok' : r.outcome ? 'warn' : ''}` }, r.outcome ?? '진행 중'), r.fallbackReason ? h('span', { class: 'chip fail' }, r.fallbackReason) : null, h('span', { class: 'muted' }, ` ${fmtMs(r.ms)} `),
        r.id ? h('button', { type: 'button', onclick: () => { location.hash = '#/test'; selectRun(r.id); } }, '실행 상세') : null),
      r.failedNodes.length ? h('p', { class: 'notice' }, `실패한 노드: ${r.failedNodes.map((f) => `${f.node}(${f.reasonCode ?? f.verdict})`).join(', ')}`) : null,
      table(['노드', '종류', '시간', '판정', '모델'], r.nodes.map((n) => [n.node, KIND[n.kind] ?? n.kind, fmtMs(n.ms), n.verdict ?? '-', n.model ?? '-']), '노드 기록이 없습니다.'))));
}

// 실행기가 지금 돌리고 있는 세트: 단계마다 칸이 채워지고, 지금 도는 단계는 파란 테두리로 깜빡인다
function e2eLiveCard(e) {
  const lv = e.live;
  if (!lv) return null;
  if (lv.done) return h('p', { class: 'muted' }, `마지막 실행(${lv.label ?? lv.model})이 끝났습니다 · ${fmtKst(lv.updatedAt)}`);
  const cur = lv.current;
  const since = cur ? Math.round((Date.now() - Date.parse(cur.startedAt)) / 1000) : null;
  return h('div', { class: 'card live-card' },
    h('div', { class: 'card-head' }, h('h3', {}, h('span', { class: 'dot' }), `진행 중 · ${lv.label ?? lv.model} 세트 ${lv.setNo}/${lv.totalSets}`),
      lv.stale ? h('span', { class: 'chip warn' }, '10분 넘게 변화 없음 (실행기가 멈췄을 수 있음)') : h('span', { class: 'muted' }, `갱신 ${fmtKst(lv.updatedAt)}`)),
    h('p', {}, cur ? `지금 단계: ${stepLabel(cur.step)} · ${since}초째` : '다음 단계 준비 중'),
    h('div', { class: 'live-steps' }, e.steps.map((st, i) => {
      const row = lv.steps.find((x) => x.step === st.id);
      const running = cur?.step === st.id;
      const cls = running ? 'running' : row ? row.result : 'pending';
      const text = running ? `${since}s` : row ? (row.result === 'skipped' ? '–' : fmtMs(row.ms)) : '·';
      return h('div', { class: `live-step ${cls}`, title: `${st.label}${row?.reason ? ` · ${row.reason}` : ''}` }, h('div', { class: 'live-no' }, String(i + 1)), h('div', {}, text));
    })));
}

function pageE2e() {
  const e = state.e2e;
  const head = h('div', {}, h('div', { class: 'card-head' }, h('h2', {}, '전체 흐름 점검 (E2E)'), h('button', { type: 'button', onclick: refreshPage }, '새로 읽기')),
    h('p', { class: 'muted' }, '이 화면은 3초마다 새로 읽습니다. 회원가입 → 첫만남 → 첫설정 → 길찾기 → 이야기 → 테마·동행자 코스 → 길찾기 → 미션 3종 → 카드 → 비밀번호 변경 → 아이디 찾기 → 비밀번호 찾기 → 탈퇴를 실제 서버로 돌린 결과입니다. 실행: dev/server에서 node --env-file=.env scripts/e2e_full_flow.mjs --sets 10 (로컬 Supabase 전용). 시각은 한국 시간입니다.'));
  if (!e) return h('div', {}, head, h('p', { class: 'muted' }, '불러오는 중…'));
  if (e.sets.length === 0) return h('div', {}, head, e2eLiveCard(e), h('p', { class: 'notice' }, '아직 끝난 세트가 없습니다. 실행기를 돌리면 E2E_RESULTS_DIR(기본 dev/server/e2e_results)에 기록이 쌓이고, --upload를 붙이면 공유 DB에도 올라가 배포된 관리자 화면에서 보입니다.'));
  const t = e.totals;
  const notes = [...new Set(e.sets.map((s) => s.note).filter(Boolean))];
  return h('div', {}, head,
    notes.map((n) => h('p', { class: 'notice' }, n)),
    e.badLines ? h('p', { class: 'notice' }, `읽지 못한 기록 ${e.badLines}줄이 있습니다.`) : null,
    e.runsCapped ? h('p', { class: 'notice' }, '실행 기록이 많아 최근 것만 이었습니다. 오래된 세트는 단계별 실패 노드가 비어 보일 수 있습니다.') : null,
    e2eLiveCard(e),
    h('div', { class: 'kpis' },
      kpi('세트', num(t.sets), `파일 ${e.files.length}개${e.dbSets ? ` · 공유 DB ${e.dbSets}세트` : ''}`),
      kpi('끝까지 통과', `${t.fullPass}/${t.sets}`, pct(t.sets ? t.fullPass / t.sets : null), t.fullPass < t.sets ? 'bad' : ''),
      kpi('세트 평균 시간', fmtMs(t.setTime.avg), `중앙값 ${fmtMs(t.setTime.median)} · p95 ${fmtMs(t.setTime.p95)} · 최대 ${fmtMs(t.setTime.max)}`),
      kpi('처음 막힌 단계', t.firstBlock[0] ? stepLabel(t.firstBlock[0].step) : '없음', t.firstBlock.map((f) => `${stepLabel(f.step)} ${f.count}세트`).join(' · ') || '모든 세트 통과', t.firstBlock.length ? 'bad' : '')),
    h('div', { class: 'card' }, h('h3', {}, '단계 × 세트'), e2eMatrix(e)),
    e2eDetail(e),
    h('div', { class: 'card' }, h('h3', {}, '막힌 지점 순위'),
      table(['단계', '이유', '횟수', '처음 세트', '처음 시각', '평균 시간'], e.blockers.map((b) => [stepLabel(b.step), b.reason, num(b.count), `#${b.firstSet}`, fmtKst(b.firstAt), fmtMs(b.avgMs)]), '막힌 단계가 없습니다.')),
    h('div', { class: 'card' }, h('h3', {}, '단계별 시간'),
      table(['#', '단계', '통과', '막힘', '건너뜀', '통과율', '평균', '중앙값', 'p95', '최소', '최대', '통과 평균', '막힘 평균'],
        e.byStep.map((r, i) => [String(i + 1), r.label, num(r.pass), num(r.blocked), num(r.skipped), rateChip(r.passRate), ...timingCells(r.time), fmtMs(r.timePass.avg), fmtMs(r.timeBlocked.avg)]), '기록이 없습니다.'),
      h('details', {}, h('summary', {}, '단계 안 요청별 시간'),
        table(['단계', '요청', '횟수', '평균', '중앙값', 'p95', '최소', '최대'], e.byStep.flatMap((r) => r.calls.map((c) => [r.label, c.label, num(c.n), ...timingCells(c)])), '요청 기록이 없습니다.'))),
    h('div', { class: 'cols' },
      h('div', { class: 'card' }, h('h3', {}, '느린 단계 (p95)'), table(['단계', 'p95', '평균'], e.slowest.map((x) => [x.label, fmtMs(x.p95), fmtMs(x.avg)]), '기록이 없습니다.')),
      h('div', { class: 'card' }, h('h3', {}, '모델별'), table(['모델', '세트', '흐름 통과율', '단계 정확도', '세트 평균'], e.byModel.map((m) => [m.model, num(m.sets), rateChip(m.flowPassRate), rateChip(m.stepAccuracy), fmtMs(m.setTime.avg)]), '기록이 없습니다.'))),
    h('div', { class: 'card' }, h('h3', {}, '세트별 타임라인'), e2eTimeline(e)),
    h('div', { class: 'card' }, h('h3', {}, '키 전환 기록'),
      h('p', { class: 'muted' }, '단계 중에 실패가 늘어난 키입니다. 429(쿼터 초과) 등으로 실패하면 그 키를 쉬게 하고 다음 키로 넘어갑니다.'),
      table(['세트', '단계', '시각', '키·모델', '실패', '성공', '오류'], e.keyEvents.map((k) => [`#${k.setNo}`, stepLabel(k.step), fmtKst(k.at), k.label, String(k.failures), String(k.successes), k.lastCode ?? '-']), '키 실패가 없었습니다.')));
}

// ---------- 하네스 ----------
const HARNESS_RESULT = { pass: ['ok', '통과'], fail: ['fail', '실패'], skipped: ['', '건너뜀'] };
const RALPH_CMD = '/ralph-loop:ralph-loop "dev/server에서 node --env-file=.env.e2e scripts/harness.mjs를 돌리고, 실패한 점검이 있으면 원인을 고친 뒤 다시 돌린다. 6개가 모두 통과하면 <promise>HARNESS GREEN</promise>을 출력한다." --completion-promise "HARNESS GREEN" --max-iterations 5';
const harnessChip = (result) => h('span', { class: `chip ${HARNESS_RESULT[result]?.[0] ?? ''}` }, HARNESS_RESULT[result]?.[1] ?? result);

function ralphCard(rl) {
  if (!rl) {
    return h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', {}, 'ralph-loop'), h('span', { class: 'chip' }, '돌고 있지 않음')),
      h('p', { class: 'muted' }, 'Claude Code에서 아래 명령을 넣으면, Claude가 하네스를 돌리고 실패를 고친 뒤 다시 돌리기를 반복합니다. 반복 횟수와 상태는 그 컴퓨터의 관리자 화면(로컬)에서만 보입니다.'),
      h('pre', {}, RALPH_CMD));
  }
  return h('div', { class: `card${rl.active ? ' live-card' : ''}` },
    h('div', { class: 'card-head' }, h('h3', {}, rl.active ? h('span', { class: 'dot' }) : null, 'ralph-loop'),
      h('span', { class: `chip ${rl.active ? 'running' : ''}` }, rl.active ? '반복 중' : '멈춤'),
      h('span', { class: 'chip' }, `반복 ${rl.iteration ?? '-'}${rl.maxIterations ? ` / ${rl.maxIterations}` : ' (상한 없음)'}`),
      rl.completionPromise ? h('span', { class: 'chip' }, `끝 신호: ${rl.completionPromise}`) : null),
    h('p', { class: 'muted' }, `시작 ${fmtKst(rl.startedAt)}`),
    rl.prompt ? h('details', {}, h('summary', {}, '반복하는 지시문'), h('pre', {}, rl.prompt)) : null);
}

function harnessLiveCard(hn) {
  const lv = hn.live;
  if (!lv || lv.done) return null;
  return h('div', { class: 'card live-card' },
    h('div', { class: 'card-head' }, h('h3', {}, h('span', { class: 'dot' }), `진행 중 · ${lv.runId}`),
      lv.stale ? h('span', { class: 'chip warn' }, '10분 넘게 변화 없음 (실행기가 멈췄을 수 있음)') : h('span', { class: 'muted' }, `갱신 ${fmtKst(lv.updatedAt)}`)),
    h('div', { class: 'live-steps' }, hn.checks.map((c, i) => {
      const row = (lv.checks ?? []).find((x) => x.id === c.id);
      const running = lv.current === c.id;
      const cls = running ? 'running' : row ? (row.result === 'fail' ? 'blocked' : row.result) : 'pending';
      const text = running ? '도는 중' : row ? (row.result === 'skipped' ? '–' : fmtMs(row.ms)) : '·';
      return h('div', { class: `live-step ${cls}`, title: `${c.label}${row?.reason ? ` · ${row.reason}` : ''}` }, h('div', { class: 'live-no' }, `${i + 1}. ${c.label}`), h('div', {}, text));
    })));
}

function pageHarness() {
  const hn = state.harness;
  const head = h('div', {}, h('div', { class: 'card-head' }, h('h2', {}, '하네스 (전체 점검)'), h('button', { type: 'button', onclick: refreshPage }, '새로 읽기')),
    h('p', { class: 'muted' }, '이 화면은 3초마다 새로 읽습니다. 실행: 서버를 node --env-file=.env.e2e src/index.js로 켠 뒤, dev/server에서 node --env-file=.env.e2e scripts/harness.mjs --base http://127.0.0.1:3010 --upload (로컬 Supabase 전용, --upload를 붙이면 결과 요약이 공유 DB에 올라가 배포된 관리자 화면에서도 보입니다). 시각은 한국 시간입니다.'));
  if (!hn) return h('div', {}, head, h('p', { class: 'muted' }, '불러오는 중…'));
  const last = hn.runs.find((r) => !r.lane) ?? hn.runs[0]; // 레인 실행(--lane)은 일부 점검만 돌므로 전체 실행을 먼저 보인다
  const tried = last ? last.checks.filter((c) => c.result !== 'skipped') : [];
  return h('div', {}, head,
    hn.badFiles ? h('p', { class: 'notice' }, `읽지 못한 기록 ${hn.badFiles}개가 있습니다.`) : null,
    ralphCard(hn.ralph),
    harnessLiveCard(hn),
    !last ? h('p', { class: 'notice' }, '아직 끝난 실행이 없습니다. 로컬에서 실행기를 돌리면 HARNESS_RESULTS_DIR(기본 dev/server/harness_results)에 기록이 쌓이고, --upload를 붙이면 공유 DB에도 올라갑니다.') : h('div', {},
      h('div', { class: 'kpis' },
        kpi('마지막 결과', last.lane ? (last.allPass ? `레인 ${last.lane} 통과` : `레인 ${last.lane} 실패`) : last.allPass ? '전체 통과' : '실패 있음', fmtKst(last.endedAt), last.allPass ? '' : 'bad'),
        kpi('통과한 점검', `${tried.filter((c) => c.result === 'pass').length}/${tried.length}`, last.checks.length > tried.length ? `건너뜀 ${last.checks.length - tried.length}` : '건너뜀 없음'),
        kpi('걸린 시간', fmtMs(last.ms), `${last.label ?? last.runId} · ${last.source === 'db' ? '공유 DB' : '로컬'}`),
        kpi('최근 실행', `${hn.allPassRuns}/${hn.total}`, hn.laneRuns ? `전체 통과한 실행 수 (레인 실행 ${hn.laneAllPassRuns ?? 0}/${hn.laneRuns}은 따로 셈)` : '전체 통과한 실행 수', hn.allPassRuns < hn.total ? 'bad' : '')),
      h('div', { class: 'card' }, h('h3', {}, '마지막 실행의 점검별 결과'),
        table(['점검', '무엇을 보나', '결과', '시간', '이유', '자세히'], last.checks.map((c) => {
          const meta = hn.checks.find((x) => x.id === c.id) ?? { label: c.id, what: '' };
          return [meta.label, meta.what, harnessChip(c.result), fmtMs(c.ms), c.reason ?? '-', c.detail ? textDetails(c.detail, true) : '-'];
        }), '점검 기록이 없습니다.')),
      h('div', { class: 'card' }, h('h3', {}, '점검별 최근 기록 (전체 실행만)'),
        table(['점검', '통과', '마지막 실패 이유'], hn.byCheck.map((b) => [b.label, b.runs ? `${b.pass}/${b.runs}` : '-', b.lastFailReason ?? '-']), '기록이 없습니다.')),
      h('div', { class: 'card' }, h('h3', {}, '최근 실행'),
        table(['시각', '이름', '출처', ...hn.checks.map((c) => c.label), '시간'], hn.runs.map((r) => [fmtKst(r.startedAt), [r.lane ? `레인 ${r.lane}` : null, r.label].filter(Boolean).join(' · ') || '-', r.source === 'db' ? '공유 DB' : '로컬', ...hn.checks.map((c) => {
          const row = r.checks.find((x) => x.id === c.id);
          return row ? harnessChip(row.result) : '-';
        }), fmtMs(r.ms)]), '기록이 없습니다.'))));
}

function route() {
  const [page, key] = location.hash.replace(/^#\/?/, '').split('/');
  const known = ['dashboard', 'agents', 'db', 'status', 'ai', 'test', 'e2e', 'harness'].includes(page) ? page : 'agents';
  return { page: known, key: known === 'agents' && key && state.graphs?.[key] ? key : null };
}

function render(force = false) {
  const { page, key } = route();
  const tick = page === 'agents' && !key ? Math.floor(Date.now() / 5000) : 0; // "n분 전" 글자를 가끔 새로 그린다
  const sig = JSON.stringify([page, key, tick, state.runs, state.health, state.presence, state.detail, state.check, state.error, state.runId, state.busy, state.tryOut, state.tryBusy, state.stats, state.range, state.approvals, state.ai, state.golden, state.toolEval, state.evalRound, state.agentEval, state.evalMode, state.evalCell, state.places, state.status, state.statusHistory, state.statusDraft, state.ruleStatus, state.e2e, state.e2ePick, state.harness, state.introHidden, state.note, state.userId, state.auth, state.loginError, state.loginBusy]);
  if (!force && sig === lastSig) return;
  lastSig = sig;
  for (const a of document.querySelectorAll('#nav a')) a.classList.toggle('active', a.dataset.page === page);
  document.getElementById('logout-btn').hidden = state.auth !== 'ok';
  const main = document.getElementById('main');
  let content;
  if (state.auth === 'login') content = pageLogin();
  else if (state.auth === 'closed') content = pageClosed();
  else if (state.error) content = h('p', { class: 'notice' }, state.error);
  else if (!state.graphs) content = h('p', { class: 'muted' }, '불러오는 중…');
  else content = h('div', {}, introBox(page), page === 'agents' ? (key ? pageAgentDetail(key) : pageAgents()) : { dashboard: pageDashboard, db: pageDb, status: pageStatus, ai: pageAi, test: pageTest, e2e: pageE2e, harness: pageHarness }[page]());
  main.replaceChildren(content);
}



// ---------- 통계 불러오기 ----------
async function loadStats(force = false) {
  if (!force && Date.now() - state.statsAt < 10000) return; // 통계는 10초에 한 번만 (DB 부담을 줄인다)
  state.statsAt = Date.now();
  try {
    const [st, ap] = await Promise.all([api(`stats?range=${state.range}`), api('approvals')]);
    state.stats = st;
    state.approvals = ap;
  } catch (err) {
    if (!needLogin(err)) state.note = explain(err);
  }
  render(true);
}

// 전체 흐름 점검은 실행기가 도는 동안 계속 바뀌므로 3초마다 다시 읽는다 (화면이 E2E 페이지일 때만)
async function loadE2e() {
  if (Date.now() - state.e2eAt < 3000) return;
  state.e2eAt = Date.now();
  try {
    state.e2e = await api('e2e');
  } catch (err) {
    if (!needLogin(err)) state.note = explain(err);
  }
}

// 하네스도 실행기가 도는 동안 바뀌므로 3초마다 다시 읽는다 (화면이 하네스 페이지일 때만)
async function loadHarness() {
  if (Date.now() - state.harnessAt < 3000) return;
  state.harnessAt = Date.now();
  try {
    state.harness = await api('harness');
  } catch (err) {
    if (!needLogin(err)) state.note = explain(err);
  }
}

// ---------- AI·승인 동작 ----------
async function refreshPage() {
  const { page } = route();
  try {
    if (page === 'ai') [state.ai, state.golden] = await Promise.all([api('ai/status'), api('golden')]);
    if (page === 'test') [state.toolEval, state.agentEval] = await Promise.all([api('toolcall-eval'), api('agent-eval/live')]);
    if (page === 'db') state.places = await api('place-db/candidates');
    if (page === 'status') {
      [state.status, state.statusHistory] = await Promise.all([api('place-status'), api('place-status/history')]);
      state.ruleStatus = await api('rule-status').catch(() => ({ error: true })); // 날씨를 못 읽어도 장소 상태 화면은 보인다
    }
    if (page === 'dashboard' || page === 'ai') await loadStats(true);
    if (page === 'e2e') state.e2e = await api('e2e');
    if (page === 'harness') state.harness = await api('harness');
  } catch (err) {
    if (!needLogin(err)) state.note = explain(err);
  }
  render(true);
}
const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
async function runTry(name) {
  state.tryBusy = name; state.tryOut = null; state.note = null; render(true);
  try { state.tryOut = await post(`try/${name}`, {}); }
  catch (err) { state.tryOut = { ok: false, agent: name, error: err.body?.error ?? `서버 오류 (${err.status ?? '네트워크'})` }; }
  state.tryBusy = null;
  render(true);
}
async function resetAi() {
  await post('ai/reset').catch(() => null);
  await refreshPage();
}
async function runGoldenSet(mode) {
  state.busy = true; state.note = null; render(true);
  try { state.golden = { ...(state.golden ?? {}), ...(await post('golden/run', { mode })) }; }
  catch (err) { state.note = err.body?.error === 'NO_AI_KEY' ? 'AI 키가 없어서 진짜 LLM으로는 실행할 수 없습니다.' : explain(err); }
  state.busy = false; render(true);
}
const CODE_TEXT = { NO_SOURCE: '출처 주소가 https가 아닙니다', SOURCE_NOT_FOUND: '출처를 찾지 못했습니다', BAD_HOURS: '운영 시간이 맞지 않습니다', OUT_OF_AREA: '좌표가 대구 중구 범위 밖입니다', DUPLICATE: '이미 있는 이름입니다', BAD_FIELDS: '입력이 비었거나 형식이 맞지 않습니다', WEB_SEARCH_NOT_CONFIGURED: '서버에 웹 검색 키(TAVILY_API_KEY)가 없습니다', NO_SEARCH_RESULT: '웹 검색 결과가 없습니다', NO_UPDATE_STORE: '변경 후보 저장소가 없습니다' };
async function submitManual() {
  const f = state.form;
  const num = (v) => (String(v).trim() === '' ? null : Number(v));
  state.busy = true; state.note = null; render(true);
  try {
    const out = await post('place-db/manual', { name: f.name, type: f.type, district: f.district, sourceUrl: f.sourceUrl, lat: Number(f.lat), lng: Number(f.lng), openHour: num(f.openHour), closeHour: num(f.closeHour), caution: f.caution || undefined });
    if (out.status === 'waiting_approval') { state.note = '확인자를 통과했습니다. 아래 목록에서 승인하거나 거절하세요.'; state.form = { ...f, name: '', sourceUrl: '', lat: '', lng: '', caution: '' }; }
    else state.note = `확인자가 거부했습니다: ${CODE_TEXT[out.reason] ?? out.reason ?? '이유 미상'}`;
  } catch (err) { state.note = err.status === 400 ? '입력을 확인해 주세요 (이름·유형·출처·좌표는 필수입니다).' : explain(err); }
  state.busy = false;
  await refreshPage();
}
const PLACE_DB_RESULT = { waiting_approval: '찾은 것을 아래 목록에 올렸습니다. 승인하거나 거절하세요.', no_change: '바뀐 정보를 찾지 못했습니다.', discarded: '찾은 후보가 확인자(코드)를 통과하지 못해 폐기했습니다.' };
async function runPlaceDb(path, body) {
  state.busy = true; state.note = null; render(true);
  try {
    const out = await post(path, body);
    state.note = out.ok === false ? `하지 못했습니다: ${CODE_TEXT[out.reason] ?? out.reason ?? '이유 미상'}` : (PLACE_DB_RESULT[out.status] ?? out.status);
  } catch (err) { state.note = err.status === 400 ? '입력을 확인해 주세요.' : err.status === 404 ? '그 id의 장소가 없습니다.' : explain(err); }
  state.busy = false;
  await refreshPage();
}
const submitDiscover = () => runPlaceDb('place-db/discover', { area: String(state.form.area ?? '').trim() });
const submitRefresh = () => runPlaceDb('place-db/refresh', { placeIds: String(state.form.refreshIds ?? '').split(',').map((x) => x.trim()).filter(Boolean) });
async function decide(approvalId, decision) {
  state.busy = true; state.note = null; render(true);
  try { await post('place-db/decide', { approvalId, decision }); state.note = decision === 'approve' ? '승인했습니다. 코드가 places에 반영했습니다. 상태는 미확인이라 추천에 나오지 않아요. 확인한 뒤 [장소 상태] 탭에서 운영으로 바꿔 주세요.' : '거절해서 보류했습니다.'; }
  catch (err) { state.note = explain(err); }
  state.busy = false;
  await refreshPage();
}

// ---------- 동작 ----------
async function selectRun(id) {
  state.runId = id;
  state.check = null;
  state.detail = (await api(`runs/${id}`).catch(() => null))?.run ?? null;
  render(true);
}
async function startScenario(name) {
  state.busy = true;
  render(true);
  try {
    const { runId } = await api(`scenarios/${name}/run`, { method: 'POST' });
    state.runId = runId;
    state.check = null;
    await poll();
  } catch (err) {
    state.error = err.status === 429 ? '동시에 도는 시나리오가 너무 많습니다. 잠시 뒤에 다시 하세요.' : explain(err);
  }
  state.busy = false;
  render(true);
}
async function runCheck(id) {
  state.busy = true;
  render(true);
  try {
    state.check = { runId: id, ...(await api(`runs/${id}/check`, { method: 'POST' })) };
    state.error = null;
  } catch (err) {
    state.error = err.status === 409 ? '실행이 아직 끝나지 않았습니다.' : explain(err);
  }
  state.busy = false;
  render(true);
}

async function poll() {
  try {
    const [runs, health, presence] = await Promise.all([api('runs?limit=60'), api('health'), api('presence')]);
    state.runs = runs.runs;
    state.health = health;
    state.presence = presence;
    if (state.userId && !presence.users.some((u) => u.id === state.userId)) state.userId = null; // 접속 목록에서 사라진 사람은 선택을 푼다
    if (['dashboard', 'ai'].includes(route().page)) loadStats();
    if (route().page === 'test' && Date.now() - (state.agentEvalAt ?? 0) >= 5000) { // 에이전트 반복 시험 표는 5초마다
      state.agentEvalAt = Date.now();
      state.agentEval = await api('agent-eval/live').catch(() => state.agentEval);
    }
    if (route().page === 'e2e') loadE2e();
    if (route().page === 'harness') loadHarness();
    if (state.runId) state.detail = (await api(`runs/${state.runId}`).catch(() => null))?.run ?? null;
    if (state.error && state.error.startsWith('서버')) state.error = null;
  } catch (err) {
    if (!needLogin(err)) state.error = explain(err); // 쿠키가 만료되면 로그인 화면으로 돌아간다
  }
  render();
}

// 구조도·시나리오 목록을 받고 첫 조회를 한다. 처음 열 때와 로그인 직후에 부른다.
async function load() {
  try {
    const [g, sc] = await Promise.all([api('graphs'), api('scenarios')]);
    state.graphs = g.graphs;
    state.limits = g.limits;
    state.scenarios = sc.scenarios;
    state.error = null;
    state.auth = 'ok';
  } catch (err) {
    if (!needLogin(err)) state.error = explain(err);
  }
  if (state.auth === 'ok') await poll();
  render(true);
}

async function boot() {
  document.getElementById('logout-btn').addEventListener('click', logout);
  window.addEventListener('hashchange', () => {
    state.note = null;
    refreshPage();
    state.runId = null;
    state.detail = null;
    state.check = null;
    render(true);
  });
  await load();
  await refreshPage();
  setInterval(() => { if (!document.hidden && state.auth === 'ok') poll(); }, POLL_MS);
}
boot();
