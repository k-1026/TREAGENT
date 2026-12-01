import { validateRoute } from '../../ai/validate_route.js';
import { buildTitle } from '../../ai/build_title.js';
import { FORBIDDEN_WORDS, REASON_MAX_LENGTH } from '../../ai/ai_config.js';

// 문장 검사(코드): 테마 AI가 쓴 길 이름·요약·장소별 이유를 판정한다. 평가자(LLM)는 두지 않는다 (사용자 결정 2026-11-30).
//   draft: { keyword, summary, places: [{ placeId, reason, evidenceIds }] }
//   placeIds: 방문 순서대로 장소 id, evidence: buildEvidence 결과
// 사유 코드: NOT_OBJECT, KEYWORD_NOT_ALLOWED, REASON_*(요약), PLACE_REASON_LENGTH, PLACE_REASON_FORBIDDEN,
//   NO_EVIDENCE(근거 번호가 없거나 그 장소의 근거가 아님), UNSUPPORTED_NUMBER(근거에 없는 숫자)
// 한계: 문장 뜻이 근거와 맞는지는 판단하지 못한다. 숫자와 근거 번호만 기계적으로 본다 [확인 필요].
const numbersIn = (text) => String(text).match(/\d+/g) ?? [];

export function checkDraft({ draft, placeIds, candidates, evidence, mode, theme }) {
  if (draft === null || typeof draft !== 'object') return { ok: false, code: 'NOT_OBJECT' };
  const title = buildTitle({ mode, theme, keyword: draft.keyword });
  if (title === null) return { ok: false, code: 'KEYWORD_NOT_ALLOWED' };

  const checked = validateRoute({ title, placeIds, reason: draft.summary }, candidates, { count: placeIds.length });
  if (!checked.ok) return { ok: false, code: checked.error };

  const routeEvidence = evidence.filter((e) => placeIds.includes(e.placeId));
  const knownNumbers = new Set(routeEvidence.flatMap((e) => numbersIn(e.text)));
  if (numbersIn(checked.route.reason).some((n) => !knownNumbers.has(n))) return { ok: false, code: 'UNSUPPORTED_NUMBER' };

  const placeReasons = [];
  for (const id of placeIds) {
    const item = draft.places.find((x) => x.placeId === id);
    const reason = typeof item?.reason === 'string' ? item.reason.trim() : '';
    if (reason.length === 0 || reason.length > REASON_MAX_LENGTH) return { ok: false, code: 'PLACE_REASON_LENGTH' };
    if (FORBIDDEN_WORDS.some((w) => reason.includes(w))) return { ok: false, code: 'PLACE_REASON_FORBIDDEN' };
    const mine = evidence.filter((e) => e.placeId === id);
    const ids = item.evidenceIds;
    if (!Array.isArray(ids) || ids.length === 0 || !ids.every((eid) => mine.some((e) => e.id === eid))) return { ok: false, code: 'NO_EVIDENCE' };
    const allowed = new Set(mine.filter((e) => ids.includes(e.id)).flatMap((e) => numbersIn(e.text)));
    if (numbersIn(reason).some((n) => !allowed.has(n))) return { ok: false, code: 'UNSUPPORTED_NUMBER' };
    const sources = mine.filter((e) => ids.includes(e.id) && e.url).map((e) => e.url); // 웹 근거를 썼으면 출처 주소
    placeReasons.push({ placeId: id, reason, evidenceIds: [...ids], sources: [...new Set(sources)] });
  }
  return { ok: true, code: null, route: { ...checked.route, placeReasons } };
}
