/*
 * [board.tsx] 사천성: 타일 판과 연결선 그리기
 *
 *  - 판 둘레에 타일 반 칸만큼 여백(MARGIN)을 둔다. 판 바깥 테두리로 도는 길도 이 여백에 선으로 보인다.
 *  - 타일은 칸 번호로 자리를 계산해 겹쳐 놓는다(position: absolute). 지운 칸은 비워 둔다.
 *  - 짝을 지운 직후에는 지운 두 타일을 흐리게 남기고 그 위에 이은 길(빨간 선)을 잠깐 그린다.
 *  - 고른 타일은 노란 바탕 + 빨간 테두리, 힌트 짝은 파란 바탕으로 보인다.
 *
 * 타일을 누르는 것이 판 위 조작 전부라 Pressable만 쓴다 (판 전체 손가락 처리는 필요 없다).
 */
import { memo } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, View } from 'react-native';
import { COLOR } from '../../lib/theme';
import { Game, Link, Point, pointOf } from './engine';
import { itemById } from './items';

const LINE = 4; // 연결선 굵기

// 판 전체 크기 (여백 포함). 화면이 타일 크기를 정할 때 쓴다
export function boardSize(rows: number, cols: number, tile: number) {
  return { width: tile * (cols + 1), height: tile * (rows + 1) };
}

export function SacheonBoard({
  game,
  tile,
  link,
  onTap,
}: {
  game: Game;
  tile: number; // 타일 한 변 (px)
  link: Link | null; // 보여 줄 연결선 (없으면 null)
  onTap: (index: number) => void;
}) {
  const margin = tile / 2;
  const { width, height } = boardSize(game.rows, game.cols, tile);
  const center = (p: Point) => ({ x: margin + (p.c + 0.5) * tile, y: margin + (p.r + 0.5) * tile });

  return (
    <View style={[styles.board, { width, height }]}>
      {game.cells.map((id, i) => {
        const fading = !!link && link.cells.includes(i);
        const itemId = id ?? (fading ? link.itemId : null);
        const item = itemId ? itemById(itemId) : undefined;
        if (!item) return null;
        const p = pointOf(game, i);
        return (
          <Tile
            key={i}
            index={i}
            left={margin + p.c * tile}
            top={margin + p.r * tile}
            size={tile}
            image={item.image}
            label={item.name}
            selected={game.selected === i}
            hinted={!!game.hint?.includes(i)}
            fading={fading}
            onTap={onTap}
          />
        );
      })}

      {/* 이은 길: 꺾이는 곳 사이마다 가로 또는 세로 막대 하나 */}
      {link &&
        link.path.slice(1).map((to, k) => {
          const a = center(link.path[k]);
          const b = center(to);
          return (
            <View
              key={`${link.id}-${k}`}
              pointerEvents="none"
              style={[
                styles.line,
                {
                  left: Math.min(a.x, b.x) - LINE / 2,
                  top: Math.min(a.y, b.y) - LINE / 2,
                  width: Math.abs(a.x - b.x) + LINE,
                  height: Math.abs(a.y - b.y) + LINE,
                },
              ]}
            />
          );
        })}
    </View>
  );
}

const Tile = memo(function Tile({
  index,
  left,
  top,
  size,
  image,
  label,
  selected,
  hinted,
  fading,
  onTap,
}: {
  index: number;
  left: number;
  top: number;
  size: number;
  image: ImageSourcePropType;
  label: string;
  selected: boolean;
  hinted: boolean;
  fading: boolean; // 방금 지운 타일 (흐리게 잠깐 남는다)
  onTap: (index: number) => void;
}) {
  return (
    <Pressable
      onPress={() => onTap(index)}
      disabled={fading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: fading }}
      style={{ position: 'absolute', left, top, width: size, height: size, padding: 1.5 }}
    >
      <View style={[styles.tile, hinted && styles.hinted, selected && styles.selected, fading && styles.fading]}>
        <Image source={image} style={styles.image} resizeMode="contain" />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  board: { borderRadius: 6, backgroundColor: 'rgba(255, 250, 241, 0.55)' },
  tile: {
    flex: 1,
    padding: 3,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLOR.ink,
    backgroundColor: COLOR.paper,
    boxShadow: `0px 2px 0px 0px ${COLOR.shade}`,
  },
  selected: { backgroundColor: COLOR.yellow, borderColor: COLOR.red, borderWidth: 2.5 },
  hinted: { backgroundColor: COLOR.blue },
  fading: { opacity: 0.35 },
  image: { width: '100%', height: '100%' },
  line: { position: 'absolute', backgroundColor: COLOR.red, borderRadius: LINE / 2 },
});
