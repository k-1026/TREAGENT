import { clean } from './tools.js';

// 후보·근거 준비(코드): 테마 AI가 쓸 근거 목록을 만든다. AI는 이 근거 번호로만 이유를 쓴다.
//   1) 장소마다 DB 근거 한 줄 (유형, 운영 시간, 주의, 테마 프로필의 항목). 후보 순서대로 E1, E2, ...
//   2) 그 뒤에 팀이 확인한 이야기 문장 (place_stories, status='reviewed'). 장소 id로 꺼낸다.
//      민감한 소재(caution) 문장은 "[주의 소재]"를 붙여 사실 안내만 하게 한다.
//   3) 그 뒤에 웹 검색 결과 (공식 사이트만, search/tavily.js). "[웹]"을 붙이고 출처 주소를 함께 둔다 (주소는 AI에 보내지 않는다).
// 결과: [{ id, placeId, text, source: 'db' | 'story' | 'web', storyId?, url? }]
const LABELS = Object.freeze({
  type: '유형', hoursText: '운영', closedText: '휴관', caution: '주의',
  stairs: '계단', slope: '경사', restSpots: '쉴 곳', eduFit: '교육 적합',
});

export function buildEvidence({ candidates, profile, stories = new Map(), web = new Map(), maxChars = 160 }) {
  const cut = (s) => clean(s).slice(0, maxChars);
  const items = [];
  for (const p of candidates) {
    const keys = [...new Set(['type', 'hoursText', 'caution', ...profile.focus])];
    const parts = keys.filter((k) => p[k] != null && p[k] !== '').map((k) => `${LABELS[k] ?? k} ${clean(p[k])}`);
    items.push({ placeId: p.id, text: cut(parts.join(', ') || '정보 없음'), source: 'db' });
  }
  for (const p of candidates) {
    for (const s of stories.get(p.id) ?? []) {
      items.push({ placeId: p.id, text: cut(`${s.caution ? '[주의 소재] ' : ''}${s.sentence}`), source: 'story', storyId: s.id });
    }
  }
  for (const p of candidates) {
    for (const w of web.get(p.id) ?? []) items.push({ placeId: p.id, text: cut(`[웹] ${w.text}`), source: 'web', url: w.url });
  }
  return items.map((it, i) => ({ id: `E${i + 1}`, ...it }));
}
