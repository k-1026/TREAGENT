// 개발용 미리보기 (로그인 없이 날씨 배지 아이콘 확인). 배포 빌드에서는 게이트가 막는다 (_layout.tsx의 __DEV__ 조건).
import { StyleSheet, View } from 'react-native';
import { Text } from '../components/app_text';

import { PixelIcon, type PixelIconName } from '../components/pixel_icons';
import { BADGE_TONE } from '../lib/home_state';
import { COLOR, pxBox } from '../lib/theme';

// 홈 배지와 같은 매핑 (index.tsx의 BADGE_ICON과 맞춘다)
const ROWS: { label: string; tone: 'normal' | 'warn' | 'storm' | 'grey'; icon: PixelIconName }[] = [
  { label: '맑음 (보통)', tone: 'normal', icon: 'sun' },
  { label: '폭염 (야외 중단)', tone: 'warn', icon: 'heat' },
  { label: '호우·낙뢰 (이동 보류)', tone: 'storm', icon: 'storm' },
  { label: '확인 불가', tone: 'grey', icon: 'unknown' },
];

export default function BadgePreview() {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>날씨 배지 미리보기 (개발용)</Text>
      {ROWS.map((r) => {
        const tone = BADGE_TONE[r.tone];
        return (
          <View key={r.tone} style={[styles.badge, pxBox(tone.bg, tone.shade), { borderWidth: 2.5 }]}>
            <PixelIcon name={r.icon} color={COLOR.ink} cell={2} />
            <Text style={styles.label}>{r.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 24, gap: 16, backgroundColor: COLOR.cream, justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: COLOR.ink },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, alignSelf: 'flex-start' },
  label: { fontSize: 14, fontWeight: '700', color: COLOR.ink },
});
