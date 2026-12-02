/*
 * [game_cover.tsx] 게임 공통: 판 위에 겹쳐 보이는 시작 / 멈춤 / 끝 안내
 *
 * 게임 판을 감싼 View 안에 넣으면 판 전체를 덮는다 (position: absolute).
 * image: 제목 위에 보여 줄 하랑이 그림 (선택. 이미 있는 그림만 넘긴다)
 */
import { Image, ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLOR, pxBox } from '../../lib/theme';

export function GameCover({
  title,
  sub,
  button,
  onPress,
  image,
}: {
  title: string;
  sub?: string;
  button: string;
  onPress: () => void;
  image?: ImageSourcePropType;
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
  title: { fontSize: 20, fontWeight: '800', color: COLOR.ink },
  sub: { fontSize: 13, color: COLOR.muted, textAlign: 'center' },
  btn: { paddingHorizontal: 22, paddingVertical: 10 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
