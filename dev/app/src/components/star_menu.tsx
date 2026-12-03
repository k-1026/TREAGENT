/*
 * [star_menu.tsx] 홈 메뉴 — 3D 방 홈의 오른쪽 위 능금도장 버튼과 펼친 메뉴
 *
 * 홈에서 하단 탭과 큰 버튼을 걷어낸 대신, 갈 수 있는 곳을 모두 여기 모은다.
 * 방 안 물건(문·장부·게임 상자)으로 갈 수 있는 곳도 함께 넣는다 (3D 물건을 못 찾아도 갈 수 있게).
 * 쓰는 곳: 홈 화면(app/index.tsx)
 */
import { ReactNode, useState } from 'react';
import { Image, ImageSourcePropType, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './app_text';
import { COLOR, pxBox } from '../lib/theme';

// 메뉴 버튼 그림: 기존 도장 그림 (ledger·mission 등과 같은 파일)
const STAMP = require('../../assets/stamp_nungeum.webp');

export type StarMenuItem = {
  key: string;
  label: string;
  sub?: string; // 작은 설명 (예: 길찾기가 지금 멈춘 이유)
  icon?: ImageSourcePropType;
  disabled?: boolean;
  onPress: () => void;
};

export function StarMenu({ top, items, children }: { top: number; items: StarMenuItem[]; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pick = (it: StarMenuItem) => {
    setOpen(false);
    it.onPress();
  };
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="메뉴 열기"
        style={({ pressed }) => [styles.star, { top }, pressed && styles.pressed]}
      >
        <Image source={STAMP} style={styles.stampImg} resizeMode="contain" />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.dim} onPress={() => setOpen(false)} accessibilityLabel="메뉴 닫기">
          {/* 안쪽을 눌러도 닫히지 않게 한 번 더 감싼다 */}
          <Pressable style={[styles.sheet, { marginTop: top }]} onPress={() => {}}>
            <View style={styles.head}>
              <Text style={styles.title}>메뉴</Text>
              <Pressable onPress={() => setOpen(false)} accessibilityLabel="메뉴 닫기" hitSlop={10}>
                <Text style={styles.close}>✕</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.list}>
              {items.map((it) => (
                <Pressable
                  key={it.key}
                  onPress={it.disabled ? undefined : () => pick(it)}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !!it.disabled }}
                  style={({ pressed }) => [styles.row, it.disabled && styles.rowOff, pressed && styles.pressed]}
                >
                  {it.icon ? <Image source={it.icon} style={styles.icon} resizeMode="contain" /> : <View style={styles.icon} />}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>{it.label}</Text>
                    {it.sub ? <Text style={styles.sub} numberOfLines={2}>{it.sub}</Text> : null}
                  </View>
                  {it.disabled ? null : <Text style={styles.chev}>›</Text>}
                </Pressable>
              ))}
              {children}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  // 메뉴 버튼 칸 자체가 능금도장 그림이다 (노란 네모 틀은 없앴다, 2026-12-03 사용자 요청)
  star: {
    position: 'absolute',
    right: 12,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 8,
  },
  stampImg: { width: 48, height: 48 },
  pressed: { opacity: 0.85 },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'flex-end', paddingHorizontal: 12 },
  sheet: { ...pxBox(COLOR.paper), borderWidth: 2.5, width: '100%', maxWidth: 360, maxHeight: '80%', padding: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '800', color: COLOR.ink },
  close: { fontSize: 18, fontWeight: '800', color: COLOR.ink },
  list: { gap: 10, paddingBottom: 6 },
  row: { ...pxBox(COLOR.cream), flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, minHeight: 56 },
  rowOff: { opacity: 0.6 },
  icon: { width: 32, height: 32 },
  label: { fontSize: 16, fontWeight: '800', color: COLOR.ink },
  sub: { fontSize: 12, color: COLOR.muted, marginTop: 2 },
  chev: { fontSize: 22, fontWeight: '800', color: COLOR.ink },
});
