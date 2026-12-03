/*
 * [score_bar.tsx] 게임 공통: 점수 칸 (이름 + 숫자)
 *
 * 점수는 화면에 보여 주기만 한다. 순위표 점수는 서버가 따로 다시 계산하고, 스탬프·포인트로 바꾸지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 */
import { StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { COLOR, pxBox } from '../../lib/theme';
import { GAME_TEXT } from './game_text';

export function ScoreBox({ label, value }: { label: string; value: number }) {
  return (
    <View style={[pxBox(), styles.box]}>
      {/* 칸 높이가 고정이라 글자 크기 설정을 1.15배까지만 따른다 */}
      <Text style={styles.label} maxFontSizeMultiplier={1.15}>{label}</Text>
      <Text style={styles.value} numberOfLines={1} maxFontSizeMultiplier={1.15}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { minWidth: 58, paddingHorizontal: 8, justifyContent: 'center' },
  label: { ...GAME_TEXT.small },
  value: { fontSize: 18, fontWeight: '700', color: COLOR.ink },
});
