import { AsyncLocalStorage } from 'node:async_hooks';

// 생각 과정 알림 (설계 plan/spec/harangi_talk_today_design_v2.md "생각 과정 보여 주기", 사용자 결정 2026-12-01).
// 요청 하나를 withProgress(emit, fn) 안에서 돌리면, 그 요청에서 일어난 에이전트 단계가 emit으로 전해진다.
//   - 요청마다 따로 묶인다 (AsyncLocalStorage). 다른 사람의 단계는 섞이지 않는다.
//   - 보내는 값: 단계 이름, 시작·끝, 성공 여부, 실패 이유 코드, 걸린 시간뿐. 프롬프트·좌표·계정·사진은 넣지 않는다.
//   - 알릴 곳이 없으면(보통 요청) 아무것도 하지 않는다. 알리는 쪽의 에러는 본 작업에 영향을 주지 않는다.
const store = new AsyncLocalStorage();
const NAME = /^[a-z_:]{1,40}$/;

export function withProgress(emit, fn) {
  return store.run(emit, fn);
}

// event: { phase: 'start'|'end', agent?, node, attempt?, ok?, code?, ms? }
export function reportProgress(event) {
  const emit = store.getStore();
  if (!emit || !event || !NAME.test(String(event.node ?? ''))) return;
  const out = {
    type: 'step',
    phase: event.phase === 'end' ? 'end' : 'start',
    agent: NAME.test(String(event.agent ?? '')) ? event.agent : null,
    node: event.node,
    attempt: Number.isInteger(event.attempt) && event.attempt > 0 ? event.attempt : 1,
  };
  if (out.phase === 'end') {
    out.ok = event.ok !== false;
    out.code = typeof event.code === 'string' && /^[A-Z_]{1,40}$/.test(event.code) ? event.code : null;
    out.ms = Number.isFinite(event.ms) ? Math.max(0, Math.round(event.ms)) : null;
  }
  try {
    emit(out);
  } catch {
    // 알림 실패는 무시한다
  }
}

// 단계 하나를 감싸 시작·끝을 알린다. toEnd(value) → { ok, code } (선택)
export async function trackProgress(meta, fn, toEnd = () => ({ ok: true })) {
  const t0 = Date.now();
  reportProgress({ phase: 'start', ...meta });
  try {
    const value = await fn();
    let end = { ok: true };
    try {
      end = toEnd(value) ?? { ok: true };
    } catch {
      end = { ok: true };
    }
    reportProgress({ phase: 'end', ...meta, ok: end.ok, code: end.code, ms: Date.now() - t0 });
    return value;
  } catch (err) {
    reportProgress({ phase: 'end', ...meta, ok: false, code: 'ERROR', ms: Date.now() - t0 });
    throw err;
  }
}
