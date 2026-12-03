// 집 3D 방 꾸미기 배치 검사.
// 앱 dev/app/src/room3d/protocol.ts(물건 종류·최대 개수)와 DB create_room_layouts.sql(2~12개)과 같은 규칙이다.
// 한쪽을 바꾸면 다른 쪽도 바꾼다. [확인 필요]
// 물건끼리 겹치는지는 여기서 보지 않는다. 앱의 방 장면이 불러올 때 자기 규칙(fits)으로 다시 걸러 낸다.

export const ROOM_KINDS = Object.freeze([
  'table', 'cushion', 'rug', 'lamp', 'toybox', 'plant', 'screen', 'shelf', 'jar', 'starcushion', 'wallkite', 'minilamp',
]);
export const ROOM_LOCKED = Object.freeze(['table', 'toybox']); // 뺄 수 없는 물건: 꼭 하나씩 있어야 한다
export const ROOM_MAX_ITEMS = 12;
const HALF = 3; // 방 안쪽 x, z 범위: -3 ~ 3
const ID_PATTERN = /^[a-z]{2,12}(_\d{1,3})?$/; // 예: table, plant_3

// 본문 { items }를 검사해 다듬은 배열을 돌려준다. 하나라도 이상하면 null.
// 각 물건은 { id, kind, x, z, rot }만 남기고 다른 필드는 버린다.
export function readRoomInput(body) {
  const items = body?.items;
  if (!Array.isArray(items) || items.length < ROOM_LOCKED.length || items.length > ROOM_MAX_ITEMS) return null;
  const out = [];
  const ids = new Set();
  for (const it of items) {
    const { id, kind, x, z, rot } = it ?? {};
    if (typeof id !== 'string' || !ID_PATTERN.test(id) || ids.has(id)) return null;
    if (!ROOM_KINDS.includes(kind)) return null;
    if (![x, z].every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= HALF)) return null;
    if (!Number.isInteger(rot) || rot < 0 || rot > 3) return null;
    ids.add(id);
    out.push({ id, kind, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, rot });
  }
  if (!ROOM_LOCKED.every((k) => out.filter((it) => it.kind === k).length === 1)) return null;
  return out;
}
