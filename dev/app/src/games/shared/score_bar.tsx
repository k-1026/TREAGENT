/*
 * [score_bar.tsx] 게임 공통: 점수 칸 (이름 + 숫자)
 *
 * 점수는 화면에 보여 주기만 한다. 순위표 점수는 서버가 따로 다시 계산하고, 스탬프·포인트로 바꾸지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 */
import { StyleSheet, Text, View } from 'react-native';
import { COLOR, pxBox } from '../../lib/theme';

export function ScoreBox({ label, value }: { label: string; value: number }) {
  return (
    <View style={[pxBox(), styles.box]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { minWidth: 58, paddingHorizontal: 8, justifyContent: 'center' },
  label: { fontSize: 11, color: COLOR.muted },
  value: { fontSize: 18, fontWeight: '700', color: COLOR.ink },
});
