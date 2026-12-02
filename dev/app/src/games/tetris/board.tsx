/*
 * [board.tsx] 테트리스 판 그리기
 *
 * 역할
 *  - TetrisBoard: 10 x 20 판. 칸 하나 = View 하나, 채워진 칸 위에 하랑이 얼굴(shared/hara_face.tsx)을 올린다.
 *  - NextPiece: 다음 조각 미리보기
 *
 * canvas(그림판)를 쓰지 않는 이유: 앱(React Native)에는 canvas가 없다. View로 그리면 앱과 웹에서 같은 코드가 돈다.
 * 성능: 줄마다 React.memo로 묶어, 바뀐 줄만 다시 그린다. 실제 기기 속도는 [확인 필요].
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { COLOR } from '../../lib/theme';
import { HaraFace } from '../shared/hara_face';
import { COLS, PIECES, PieceType, ViewCell } from './engine';

// 몸통색 블록 한 칸 + 얼굴. flash = 지워지기 직전 반짝임
function Block({ size, color, laughing, flash }: { size: number; color: string; laughing: boolean; flash?: boolean }) {
  return (
    <View style={[styles.block, { width: size, height: size, backgroundColor: flash ? COLOR.paper : color }]}>
      <View style={styles.shine} />
      {!flash && (
        <View style={styles.faceSlot}>
          <HaraFace size={size - 2} mood={laughing ? 'laugh' : 'normal'} />
        </View>
      )}
    </View>
  );
}

function rowKey(cells: ViewCell[]): string {
  return cells.map((c) => (!c ? '.' : c.kind === 'ghost' ? 'g' : c.color)).join('|');
}

const Row = memo(
  function Row({ cells, size, laughing, flash }: { cells: ViewCell[]; size: number; laughing: boolean; flash: boolean }) {
    return (
      <View style={styles.row}>
        {cells.map((c, x) => {
          if (!c) return <View key={x} style={[styles.empty, { width: size, height: size }]} />;
          if (c.kind === 'ghost') return <View key={x} style={[styles.ghost, { width: size, height: size }]} />;
          return <Block key={x} size={size} color={c.color} laughing={laughing} flash={flash} />;
        })}
      </View>
    );
  },
  // 줄 내용이 같으면 다시 그리지 않는다
  (a, b) => a.size === b.size && a.laughing === b.laughing && a.flash === b.flash && rowKey(a.cells) === rowKey(b.cells),
);

export function TetrisBoard({
  cells,
  cellSize,
  laughing,
  clearing,
}: {
  cells: ViewCell[][];
  cellSize: number;
  laughing: boolean;
  clearing: number[] | null;
}) {
  return (
    <View style={[styles.board, { width: cellSize * COLS + 5 }]}>
      {cells.map((row, y) => (
        <Row key={y} cells={row} size={cellSize} laughing={laughing} flash={!!clearing?.includes(y)} />
      ))}
    </View>
  );
}

// 다음 조각: 조각 칸 좌표를 그대로 작은 판에 그린다
export function NextPiece({ type, cellSize, laughing }: { type: PieceType; cellSize: number; laughing: boolean }) {
  const { color, cells } = PIECES[type];
  const w = Math.max(...cells.map(([x]) => x)) + 1;
  const top = Math.min(...cells.map(([, y]) => y));
  const h = Math.max(...cells.map(([, y]) => y)) + 1 - top;
  return (
    <View style={{ width: w * cellSize, height: h * cellSize }}>
      {cells.map(([x, y], i) => (
        <View key={i} style={{ position: 'absolute', left: x * cellSize, top: (y - top) * cellSize }}>
          <Block size={cellSize} color={color} laughing={laughing} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    padding: 1,
    borderWidth: 1.5,
    borderColor: COLOR.ink,
    borderRadius: 6,
    backgroundColor: 'rgba(43, 18, 14, 0.55)', // 배경 사진이 비쳐 보이게 반투명
  },
  row: { flexDirection: 'row' },
  empty: { borderWidth: 0.5, borderColor: 'rgba(255, 240, 220, 0.06)' },
  ghost: { borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255, 240, 220, 0.45)', borderRadius: 3 },
  block: { borderWidth: 1, borderColor: COLOR.ink, borderRadius: 3, overflow: 'hidden' },
  shine: { position: 'absolute', left: 1, right: 1, top: 1, height: 2, backgroundColor: 'rgba(255, 190, 170, 0.45)' },
  faceSlot: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
