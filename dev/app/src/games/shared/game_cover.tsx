/*
 * [game_cover.tsx] 게임 공통: 판 위에 겹쳐 보이는 시작 / 멈춤 / 끝 안내
 *
 * 게임 판을 감싼 View 안에 넣으면 판 전체를 덮는다 (position: absolute).
 * image: 제목 위에 보여 줄 하랑이 그림 (선택. 이미 있는 그림만 넘긴다)
 * note: 안내 아래 한 줄 더 (선택. 순위표 기록 결과 등)
 * button2·onPress2: 아래에 두는 두 번째 버튼 (선택. 예: 순위 보기)
 * button3·onPress3: 맨 아래에 두는 세 번째 버튼 (선택. 예: 미션으로 연 게임의 다시 하기)
 */
import { Image, ImageSourcePropType, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { COLOR, pxBox } from '../../lib/theme';
import { GAME_TEXT } from './game_text';

export function GameCover({
  title,
  sub,
  button,
  onPress,
  image,
  note,
  button2,
  onPress2,
  button3,
  onPress3,
}: {
  title: string;
  sub?: string;
  button: string;
  onPress: () => void;
  image?: ImageSourcePropType;
  note?: string | null;
  button2?: string;
  onPress2?: () => void;
  button3?: string;
  onPress3?: () => void;
}) {
  return (
    <View style={styles.cover}>
      <View style={[pxBox(), styles.card]}>
        {image ? <Image source={image} style={styles.image} resizeMode="contain" accessibilityIgnoresInvertColors /> : null}
        <Text style={styles.title}>{title}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.btn, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.btnText}>{button}</Text>
        </Pressable>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {button2 && onPress2 ? (
          <Pressable accessibilityRole="button" onPress={onPress2} style={({ pressed }) => [pxBox(), styles.btn2, pressed && { opacity: 0.85 }]}>
            <Text style={styles.btn2Text}>{button2}</Text>
          </Pressable>
        ) : null}
        {button3 && onPress3 ? (
          <Pressable accessibilityRole="button" onPress={onPress3} style={({ pressed }) => [pxBox(), styles.btn2, pressed && { opacity: 0.85 }]}>
            <Text style={styles.btn2Text}>{button3}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(43, 18, 14, 0.45)',
    borderRadius: 6,
  },
  card: { width: '84%', padding: 16, alignItems: 'center', gap: 10 },
  image: { width: 96, height: 96 },
  title: { ...GAME_TEXT.title },
  sub: { ...GAME_TEXT.body, textAlign: 'center' },
  btn: { paddingHorizontal: 22, paddingVertical: 10 },
  btnText: { ...GAME_TEXT.button, color: '#fff' },
  note: { ...GAME_TEXT.small, fontWeight: '700', color: COLOR.ink, textAlign: 'center' },
  btn2: { paddingHorizontal: 18, paddingVertical: 8 },
  btn2Text: { ...GAME_TEXT.button, color: COLOR.ink },
});
