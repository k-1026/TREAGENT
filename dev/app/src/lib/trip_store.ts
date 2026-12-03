/*
 * [trip_store.ts] 완주한 여행 카드를 이 기기에 저장한다 (장부 > 내 여행)
 *
 * 2026-12-03 사용자 결정 (팀 확인 전): 여행의 미션이 모두 끝나면(모든 장소 도착, 하는 중인 미션 없음) 여행 카드를 저장한다.
 *  - 저장하는 것: 여행 번호(tripRef), 길 이름, 장소 이름·id, 장소별 도장 여부, 길 분위기, 저장 시각, 완주할 때의 날씨 한 줄, 하랑이 일기(나중에 채움).
 *  - 좌표·사진은 담지 않는다 (dev 절대 규칙 1). 도장 여부는 서버 도장 장부에서 읽은 값을 옮겨 적을 뿐이고, 도장은 서버가 정한다.
 *  - 이 기기(AsyncStorage)에만 둔다. 앱을 지우거나 폰을 바꾸면 사라진다 [결정 필요: 서버에 저장할지].
 *  - 로그인한 사람마다 따로 둔다 (같은 폰에서 다른 계정의 카드가 보이지 않게).
 *  - 한 여행은 한 장 (같은 tripRef는 새로 만들지 않고 도장 여부만 고친다). 최근 50장까지.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type SavedTrip = {
  tripRef: string;
  title: string;
  names: string[];
  ids: string[];
  got: string; // 장소별 도장 여부 (1 받음, 0 없음)
  theme: string;
  savedAt: string; // ISO 시각
  wx?: string; // 완주할 때의 날씨 한 줄 (예: "걷기 좋은 날씨 · 14시 기준"). 예전 카드에는 없다
  diary?: string; // 하랑이 일기 (카드 화면이 받아 오면 채운다)
};

const MAX = 50;
const keyOf = (userId: string | null) => `treagent.trips.v1.${userId ?? 'guest'}`;

const isTrip = (v: unknown): v is SavedTrip => {
  const t = v as SavedTrip;
  return !!t && typeof t.tripRef === 'string' && typeof t.title === 'string' && Array.isArray(t.names) && Array.isArray(t.ids) && typeof t.got === 'string' && typeof t.savedAt === 'string';
};

/** 저장한 여행 카드 (최근 것이 먼저). 읽지 못하면 빈 목록 */
export async function listTrips(userId: string | null): Promise<SavedTrip[]> {
  try {
    const raw = await AsyncStorage.getItem(keyOf(userId));
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(isTrip) : [];
  } catch {
    return [];
  }
}

/** 여행 카드 한 장을 저장한다. 새로 저장했으면 true.
 *  이미 있으면 도장 여부(got)만 새 값으로 바꾸고 false (나중에 한 미션의 도장이 카드에도 보이게. 저장 시각·일기는 그대로) */
export async function saveTrip(userId: string | null, t: SavedTrip): Promise<boolean> {
  try {
    const all = await listTrips(userId);
    const old = all.find((x) => x.tripRef === t.tripRef);
    if (old) {
      if (old.got !== t.got) await AsyncStorage.setItem(keyOf(userId), JSON.stringify(all.map((x) => (x.tripRef === t.tripRef ? { ...x, got: t.got } : x))));
      return false;
    }
    await AsyncStorage.setItem(keyOf(userId), JSON.stringify([t, ...all].slice(0, MAX)));
    return true;
  } catch {
    return false;
  }
}

/** 저장한 카드에 하랑이 일기를 붙인다 (다시 열 때 일기를 새로 쓰지 않게) */
export async function setTripDiary(userId: string | null, tripRef: string, diary: string): Promise<void> {
  try {
    const all = await listTrips(userId);
    if (!all.some((x) => x.tripRef === tripRef && x.diary !== diary)) return;
    await AsyncStorage.setItem(keyOf(userId), JSON.stringify(all.map((x) => (x.tripRef === tripRef ? { ...x, diary } : x))));
  } catch {
    // 일기를 못 붙여도 카드는 그대로 쓴다
  }
}

/** 카드 화면(/trip_card)에 넘길 값 */
export const tripCardParams = (t: SavedTrip) => ({
  done: '1',
  saved: '1',
  title: t.title,
  trip: t.tripRef,
  theme: t.theme,
  names: t.names.join('|'),
  ids: t.ids.join('|'),
  got: t.got,
  at: t.savedAt,
  wx: t.wx ?? '',
});
