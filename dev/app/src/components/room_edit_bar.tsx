/*
 * [room_edit_bar.tsx] 홈 3D 방 꾸미기 막대 (화면 아래)
 *
 * - 맨 위 [바깥] 칩 줄: 방 바깥 연출을 자동(날씨·시간) 또는 직접 고른다. 가로로 넘긴다 (손가락, 웹은 휠·마우스 끌기).
 * - 물건 그림 목록: 가로로 넘긴다 (손가락, [‹][›], 웹은 휠·마우스 끌기).
 *   누르면 그 물건이 방의 빈자리에 놓인다. 그림은 장면이 3D 모형을 찍어 보낸 것이고,
 *   없으면(GL 방식) 이름 글자로 나온다.
 * - [돌리기]·[빼기]는 물건을 고르면 그 물건 위에 뜬다 (app/index.tsx).
 * - [되돌리기]는 꾸미기를 시작하기 전 배치로 돌리고 끝낸다. [다 했어요]는 지금 배치로 끝낸다.
 * - 저장은 아직 없다: 새로고침하면 기본 배치로 돌아간다 (계정 저장은 다음 단계)
 * - 물건 이름과 문구는 임시 [창작, 팀 확인 필요]
 */
import { useEffect, useRef, type ComponentRef, type RefObject } from "react";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  ROOM_SKY_LABEL,
  ROOM_SKY_OPTIONS,
  type RoomSkyPref,
} from "../lib/room_sky_pref";
import { COLOR, pxBox } from "../lib/theme";
import {
  ROOM_ADDABLE,
  ROOM_LOCKED,
  type RoomItemKind,
} from "../room3d/protocol";

export const ROOM_ITEM_NAME: Record<RoomItemKind, string> = {
  table: "탁자",
  cushion: "방석",
  rug: "깔개",
  lamp: "청사초롱",
  toybox: "게임 상자",
  plant: "화분",
  screen: "병풍",
  shelf: "작은 책장",
  jar: "항아리",
  starcushion: "별 쿠션",
  wallkite: "연 장식",
  minilamp: "작은 등불",
};

const STEP = 74 * 3; // [‹][›] 한 번에 물건 3칸 (칸 68 + 사이 6)

type HScrollRef = RefObject<ComponentRef<typeof ScrollView> | null>;

// 웹: 마우스 휠 → 가로로 넘기기, 마우스로 끌어서 넘기기 (물건 목록·바깥 칩 줄이 같이 쓴다)
function useWebHScroll(ref: HScrollRef, dragged: RefObject<boolean>) {
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const node = (
      ref.current as unknown as {
        getScrollableNode?: () => HTMLElement;
      } | null
    )?.getScrollableNode?.();
    if (!node) return;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      node.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    let start: { x: number; left: number } | null = null;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      start = { x: e.clientX, left: node.scrollLeft };
      dragged.current = false;
    };
    const move = (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (Math.abs(dx) > 5) dragged.current = true;
      node.scrollLeft = start.left - dx;
    };
    const up = () => {
      start = null;
    };
    node.addEventListener("wheel", wheel, { passive: false });
    node.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      node.removeEventListener("wheel", wheel);
      node.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [ref, dragged]);
}

type Props = {
  picked: RoomItemKind | null;
  note: string | null; // 넣기·빼기를 못 할 때 알림
  thumbs: Partial<Record<RoomItemKind, string>>;
  bottom: number;
  onAdd: (kind: RoomItemKind) => void;
  onCancel: () => void;
  onDone: () => void;
  sky: RoomSkyPref; // 방 바깥 연출 (자동 또는 직접 고른 값)
  onSky: (p: RoomSkyPref) => void;
};

export function RoomEditBar({
  picked,
  note,
  thumbs,
  bottom,
  onAdd,
  onCancel,
  onDone,
  sky,
  onSky,
}: Props) {
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const x = useRef(0); // 지금 넘긴 거리
  const dragged = useRef(false); // 웹: 끌어서 넘겼으면 그 손 뗌은 누르기로 치지 않는다
  const go = (dx: number) =>
    list.current?.scrollTo({ x: Math.max(0, x.current + dx), animated: true });

  const skyList = useRef<ComponentRef<typeof ScrollView>>(null); // 바깥 칩 줄
  const skyDragged = useRef(false); // 끌어서 넘겼으면 그 손 뗌은 칩 누르기로 치지 않는다
  useWebHScroll(list, dragged);
  useWebHScroll(skyList, skyDragged);

  const hint =
    note ??
    (picked
      ? ROOM_LOCKED.includes(picked)
        ? `${ROOM_ITEM_NAME[picked]}: 옮길 수 있지만 뺄 수는 없어요`
        : `${ROOM_ITEM_NAME[picked]}: 끌어서 옮겨요`
      : "물건을 골라 넣거나, 방 안 물건을 눌러요");
  return (
    <View style={[styles.bar, { bottom }]}>
      {/* 바깥 연출: 자동(날씨·시간) 또는 직접 고르기 */}
      <ScrollView
        ref={skyList}
        horizontal
        showsHorizontalScrollIndicator
        contentContainerStyle={styles.skyRow}
      >
        <Text style={styles.skyTitle}>바깥</Text>
        {ROOM_SKY_OPTIONS.map((p) => (
          <Pressable
            key={p}
            onPress={() => !skyDragged.current && onSky(p)}
            accessibilityLabel={`방 바깥 ${ROOM_SKY_LABEL[p]}`}
            accessibilityState={{ selected: sky === p }}
            style={[styles.skyChip, sky === p && styles.skyChipOn]}
          >
            <Text style={styles.skyText}>{ROOM_SKY_LABEL[p]}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text style={styles.hint}>{hint}</Text>
      <View style={styles.listRow}>
        <Pressable
          onPress={() => go(-STEP)}
          accessibilityLabel="물건 목록 앞으로"
          style={styles.arrow}
        >
          <Text style={styles.btnText}>‹</Text>
        </Pressable>
        <ScrollView
          ref={list}
          horizontal
          showsHorizontalScrollIndicator
          onScroll={(e) => {
            x.current = e.nativeEvent.contentOffset.x;
          }}
          scrollEventThrottle={32}
          style={styles.scroll}
          contentContainerStyle={styles.list}
        >
          {ROOM_ADDABLE.map((k) => {
            const uri = thumbs[k];
            return (
              <Pressable
                key={k}
                onPress={() => !dragged.current && onAdd(k)}
                accessibilityLabel={`${ROOM_ITEM_NAME[k]} 넣기`}
                style={styles.thumb}
              >
                {uri ? (
                  <Image source={{ uri }} style={styles.thumbImg} />
                ) : (
                  <View style={styles.thumbImg} />
                )}
                <Text style={styles.thumbText} numberOfLines={1}>
                  {ROOM_ITEM_NAME[k]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Pressable
          onPress={() => go(STEP)}
          accessibilityLabel="물건 목록 뒤로"
          style={styles.arrow}
        >
          <Text style={styles.btnText}>›</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        <Pressable
          onPress={onCancel}
          accessibilityLabel="꾸미기 되돌리기"
          style={styles.btn}
        >
          <Text style={styles.btnText}>되돌리기</Text>
        </Pressable>
        <Pressable
          onPress={onDone}
          accessibilityLabel="꾸미기 마치기"
          style={[styles.btn, styles.done]}
        >
          <Text style={[styles.btnText, { color: "#fff" }]}>다 했어요</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 8,
    padding: 10,
    gap: 8,
    ...pxBox(COLOR.cream),
    borderWidth: 2.5,
    boxShadow: "none",
  },
  skyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingBottom: 6, // 아래 여백: 스크롤 막대 자리
  },
  skyTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLOR.ink,
    marginRight: 2,
  },
  skyChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    ...pxBox("#fffaf0"),
    borderWidth: 2,
    boxShadow: "none",
  },
  skyChipOn: { backgroundColor: COLOR.yellow },
  skyText: { fontSize: 13, fontWeight: "800", color: COLOR.ink },
  hint: {
    fontSize: 14,
    fontWeight: "800",
    color: COLOR.ink,
    textAlign: "center",
  },
  listRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  scroll: { flex: 1 },
  arrow: {
    width: 26,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    ...pxBox(COLOR.cream),
    borderWidth: 2,
    boxShadow: "none",
  },
  list: { flexDirection: "row", gap: 6, paddingTop: 2, paddingBottom: 6 }, // 아래 여백: 스크롤 막대 자리
  thumb: {
    width: 68,
    alignItems: "center",
    paddingVertical: 4,
    ...pxBox("#fffaf0"),
    borderWidth: 2,
    boxShadow: "none",
  },
  thumbImg: { width: 56, height: 56 },
  thumbText: { fontSize: 11, fontWeight: "800", color: COLOR.ink },
  row: { flexDirection: "row", gap: 8 },
  btn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    ...pxBox(COLOR.cream),
    borderWidth: 2,
    boxShadow: "none",
  },
  done: {
    ...pxBox(COLOR.red, COLOR.redDark),
    borderWidth: 2,
    boxShadow: "none",
  },
  btnText: { fontSize: 14, fontWeight: "800", color: COLOR.ink },
});
