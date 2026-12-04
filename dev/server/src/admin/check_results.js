// 점검 결과 요약(하네스·E2E)을 공유 DB의 check_results 표에 추가하고(로컬 실행기 --upload), 관리자 화면이 읽는다(배포 서버).
// 점검 자체는 로컬에서만 돈다. 공유 DB에는 결과 요약만 올라간다 (테스트 계정·이메일·토큰·좌표 없음).
import pg from 'pg';

// 업로드 대상이 로컬 DB면 거부한다 (점검용 로컬 DB에 올리면 배포 화면에 안 보인다)
const isLocalDbUrl = (url) => {
  try {
    return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
};

// 하네스 기록에서 테스트 출력 원문(tail)은 빼고 올린다.
function stripHarness(rec) {
  return {
    checks: (rec.checks ?? []).map((c) => {
      if (!c.detail || typeof c.detail !== 'object') return { ...c, detail: c.detail ?? null };
      const { tail, ...rest } = c.detail;
      return { ...c, detail: rest };
    }),
  };
}

export const harnessRow = (rec) => ({
  kind: 'harness', runId: rec.runId, setNo: 0, label: rec.label ?? null, startedAt: rec.startedAt, endedAt: rec.endedAt ?? null, ms: rec.ms ?? null, allPass: Boolean(rec.allPass), body: stripHarness(rec),
});
export const e2eRow = (set) => ({
  kind: 'e2e', runId: set.runId, setNo: set.setNo, label: set.label ?? null, startedAt: set.startedAt, endedAt: set.endedAt ?? null, ms: set.ms ?? null, allPass: Boolean(set.fullPass), body: set,
});

// rows를 한 줄씩 추가한다. 이미 있는 (kind, run_id, set_no)는 건너뛴다.
// connect는 시험에서 가짜 DB를 넣으려고 둔다.
export async function uploadCheckResults(url, rows, { connect = defaultConnect } = {}) {
  if (!url) throw new Error('CHECK_RESULTS_DATABASE_URL이 없습니다');
  if (isLocalDbUrl(url)) throw new Error('업로드 대상이 로컬 DB입니다 (공유 DB 주소를 넣어 주세요)');
  const client = await connect(url);
  try {
    let added = 0;
    for (const r of rows) {
      const res = await client.query(
        `insert into public.check_results (kind, run_id, set_no, label, started_at, ended_at, ms, all_pass, body)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict (kind, run_id, set_no) do nothing`,
        [r.kind, r.runId, r.setNo ?? 0, r.label ? String(r.label).slice(0, 60) : null, r.startedAt, r.endedAt, r.ms == null ? null : Math.round(r.ms), r.allPass, JSON.stringify(r.body)],
      );
      added += res.rowCount ?? 0;
    }
    return { added, skipped: rows.length - added };
  } finally {
    await client.end().catch(() => {});
  }
}

async function defaultConnect(url) {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
  await client.connect();
  return client;
}

const iso = (v) => (v == null ? null : v instanceof Date ? v.toISOString() : String(v));

// 관리자 화면: 공유 DB의 최근 결과를 파일 기록과 같은 모양으로 돌려준다.
// query는 app.js의 공용 함수로, 행 배열을 바로 돌려준다 (load_places.js createPgQuery).
export function createPgCheckReader({ query }) {
  return {
    async harnessRuns(limit = 30) {
      const rows = await query(
        `select run_id, label, started_at, ended_at, ms, all_pass, body from public.check_results where kind = 'harness' order by started_at desc limit $1`,
        [limit],
      );
      return rows.map((r) => ({ runId: r.run_id, label: r.label, startedAt: iso(r.started_at), endedAt: iso(r.ended_at), ms: r.ms, allPass: r.all_pass, lane: r.body?.lane ?? null, checks: r.body?.checks ?? [], source: 'db' }));
    },
    async e2eSets(limit = 500) {
      const rows = await query(`select body from public.check_results where kind = 'e2e' order by started_at desc limit $1`, [limit]);
      return rows.map((r) => ({ ...r.body, source: 'db' })).reverse(); // 오래된 것부터 (파일 읽기와 같은 순서)
    },
  };
}

// 파일 기록과 DB 기록을 합친다. 같은 것이 둘 다 있으면 파일(로컬) 것을 쓴다.
export function mergeByKey(fileRows, dbRows, keyOf) {
  const seen = new Set(fileRows.map(keyOf));
  return [...fileRows, ...dbRows.filter((r) => !seen.has(keyOf(r)))];
}
