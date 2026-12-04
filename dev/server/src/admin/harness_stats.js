// 하네스(전체 점검) 결과 읽기: scripts/harness.mjs가 남긴 실행 기록(JSON)과 ralph-loop 상태 파일을 읽어
// 관리자 화면 "하네스" 탭에 낸다. 읽기만 한다.
// 실행 기록 한 개: { runId, label, startedAt, endedAt, ms, allPass, checks: [점검] }
// 점검: { id, result: 'pass'|'fail'|'skipped', ms, reason, detail }
// 키 값·이메일·토큰·좌표는 기록에 없다.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// 점검 순서. 실행기와 화면이 같은 목록을 쓴다.
export const HARNESS_CHECKS = Object.freeze([
  ['unit', '서버 단위 테스트', 'node --test 전체'],
  ['app_types', '앱 타입 검사', 'tsc --noEmit (dev/app)'],
  ['db_tables', 'DB 구조', '마이그레이션에서 만든 표가 로컬 DB에 모두 있는지'],
  ['api_routes', 'API 경로', '앱·관리자 API 경로가 서버에 있는지 (경로 없음·5xx 없음)'],
  ['e2e', 'E2E 전체 흐름', '회원가입부터 탈퇴까지 15단계'],
  ['features', '그 밖의 기능', '일행·게임·방·날씨·대화·일기·도장'],
].map(([id, label, what]) => Object.freeze({ id, label, what })));

const MAX_RUNS = 30; // 화면에 싣는 최근 실행 수

// dir 안의 실행 기록(*.json, _live.json 제외)을 최근 순으로 읽는다. 폴더가 없으면 빈 목록. 깨진 파일은 건너뛰고 수를 센다.
export async function readHarnessRuns(dir) {
  if (!dir) return { runs: [], bad: 0 };
  let names;
  try {
    names = (await readdir(dir)).filter((n) => n.endsWith('.json') && !n.startsWith('_'));
  } catch {
    return { runs: [], bad: 0 };
  }
  names.sort().reverse(); // 파일 이름이 시각으로 시작하므로 이름 역순 = 최근 순
  const runs = [];
  let bad = 0;
  for (const name of names.slice(0, MAX_RUNS)) {
    try {
      const v = JSON.parse(await readFile(join(dir, name), 'utf8'));
      if (v && typeof v.runId === 'string' && Array.isArray(v.checks)) runs.push(v);
      else bad += 1;
    } catch {
      bad += 1;
    }
  }
  return { runs, bad };
}

// 지금 돌고 있는 실행 (_live.json). 10분 넘게 안 바뀌면 멈춘 것으로 본다.
export async function readHarnessLive(dir, { now = Date.now(), staleMs = 10 * 60_000 } = {}) {
  if (!dir) return null;
  try {
    const v = JSON.parse(await readFile(join(dir, '_live.json'), 'utf8'));
    if (!v || typeof v.runId !== 'string') return null;
    return { ...v, stale: !v.done && now - Date.parse(v.updatedAt) > staleMs };
  } catch {
    return null;
  }
}

// ralph-loop 상태 파일(.claude/ralph-loop.local.md)의 머리말을 읽는다. 없으면 null (루프가 돌지 않음).
//   머리말 예: active: true / iteration: 2 / max_iterations: 5 / completion_promise: "HARNESS GREEN" / started_at: "..."
//   프롬프트(본문)는 앞 300자만 낸다. session_id는 내지 않는다.
export function parseRalphState(text) {
  if (typeof text !== 'string') return null;
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, '$1');
  }
  const num = (v) => (v !== undefined && /^\d+$/.test(v) ? Number(v) : null);
  const promise = fm.completion_promise && fm.completion_promise !== 'null' ? fm.completion_promise : null;
  return {
    active: fm.active === 'true',
    iteration: num(fm.iteration),
    maxIterations: num(fm.max_iterations) === 0 ? null : num(fm.max_iterations), // 0은 "끝없음"
    completionPromise: promise,
    startedAt: fm.started_at || null,
    prompt: m[2].trim().slice(0, 300),
  };
}

export async function readRalphState(file) {
  if (!file) return null;
  try {
    return parseRalphState(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

// 레인 실행(--lane)인지: 기록의 lane 값, 없으면 runId 끝의 '_lane-<id>'로 본다.
export function laneOf(run) {
  if (typeof run?.lane === 'string' && run.lane) return run.lane;
  return /_lane-([a-z0-9_]+?)(?:_|$)/i.exec(String(run?.runId ?? ''))?.[1] ?? null;
}

// 점검별 최근 결과 요약: 최근 실행들에서 점검마다 통과 횟수와 마지막 실패 이유를 센다.
//   레인 실행은 그 레인 테스트와 호출만 돌므로 전체 점검 통계(byCheck, allPassRuns)에는 넣지 않고 따로 센다.
export function summarizeHarness(allRuns) {
  const runs = allRuns.filter((r) => !laneOf(r));
  const byCheck = HARNESS_CHECKS.map((c) => {
    const rows = runs.map((r) => r.checks.find((x) => x.id === c.id)).filter(Boolean);
    const tried = rows.filter((x) => x.result !== 'skipped');
    const lastFail = rows.find((x) => x.result === 'fail') ?? null;
    return { id: c.id, label: c.label, what: c.what, runs: tried.length, pass: tried.filter((x) => x.result === 'pass').length, lastFailReason: lastFail?.reason ?? null };
  });
  const lanes = allRuns.filter((r) => laneOf(r));
  return { checks: HARNESS_CHECKS, byCheck, total: runs.length, allPassRuns: runs.filter((r) => r.allPass).length, laneRuns: lanes.length, laneAllPassRuns: lanes.filter((r) => r.allPass).length };
}
