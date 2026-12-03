/*
 * [board.tsx] 카드 쌓기: 모드별 판 배치와 그리기
 *
 *  - layoutBoard(): 판에 놓을 카드(와 빈 자리) 목록과 자리(x, y)를 계산한다. 화면 그리기와 떨어진 순수 계산이다.
 *    카드 크기는 화면 폭과 남은 높이로 정한다 (숫자 고정 없음, games/CLAUDE.md "화면").
 *    · 클론다이크(7열) · 스파이더(10열) · 프리셀(8열): 윗줄(뽑을 더미·기초 더미·빈칸) + 아래 열.
 *      열이 길어 남은 높이를 넘으면 그 열만 카드 사이 간격을 줄인다.
 *    · 피라미드: 7줄 삼각형, 아래에 뽑을 더미 · 뒤집은 더미.
 *    · 트라이픽스: 봉우리 3개(3·6·9·10장), 아래에 뽑을 더미 · 바닥.
 *  - 조작 두 가지 (폰·웹 같음)
 *    · 누르기: onTap(더미 번호, 카드 번호). 빈 자리는 카드 번호 -1. 카드를 고른 뒤 놓을 곳을 누르면 옮긴다.
 *    · 끌어서 놓기: 앞면 카드를 끌면 그 위 카드들과 함께 손가락을 따라오고, 놓은 곳의 더미로 onDrop(고른 카드, 더미 번호).
 *      놓을 수 없는 곳이면 제자리로 돌아간다. 2026-12-02 사용자 요청으로 추가.
 *  - 손가락 처리는 판 View 하나의 responder 속성(onResponderGrant 등)으로 한다 (games/CLAUDE.md "조작").
 *    판이 모든 손가락을 먼저 받고(Capture), 누르기인지 끌기인지 판이 정한다. 손가락 위치는 판 기준 좌표로 바꿔 쓴다.
 *  - 고른 카드(그 위 카드들까지)는 노란 바탕 + 빨간 테두리, 힌트는 파란색. 끄는 카드는 색을 바꾸지 않고 zIndex로 위에 올린다.
 */
import { ComponentRef, ReactNode, useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, View } from 'react-native';
import { Card, Game, Sel, top } from './engine';
import { CardView } from './card';
import { K_STOCK, K_WASTE } from './klondike';
import { P_FOUND, P_REDEALS, P_ROWS, P_STOCK, P_WASTE, pyramidExposed, pyramidPos } from './pyramid';
import { S_STOCK } from './spider';
import { T_PEAKS, T_STOCK, T_WASTE, tripeaksPos } from './tripeaks';

const RATIO = 1.4; // 카드 세로 ÷ 가로

interface Item {
  key: string;
  pile: number;
  index: number;
  card: Card | null;
  slot?: string;
  badge?: string;
  compact?: boolean;
  x: number;
  y: number;
}

export type { Item as BoardItem };

export interface BoardLayout {
  w: number;
  h: number;
  width: number;
  height: number;
  items: Item[];
}

function sizeFor(availW: number, cols: number, availH: number, rowsTall: number) {
  const gap = 2; // 카드 사이 틈 (좁을수록 카드가 커진다)
  let w = Math.floor((availW - gap * (cols - 1)) / cols);
  const maxW = Math.floor(availH / rowsTall / RATIO);
  if (w > maxW) w = maxW;
  w = Math.max(18, w);
  return { w, h: Math.round(w * RATIO), gap };
}

// 더미 하나를 맨 위 카드(없으면 빈 자리)로
function topItem(g: Game, pile: number, x: number, y: number, slot?: string, badge?: string): Item {
  const p = g.piles[pile];
  const t = top(p);
  return { key: `p${pile}`, pile, index: t ? p.cards.length - 1 : -1, card: t ?? null, slot, badge, x, y };
}

function stackLayout(g: Game, availW: number, availH: number): BoardLayout {
  const cols = g.mode === 'spider' ? 10 : g.mode === 'freecell' ? 8 : 7;
  const { w, h, gap } = sizeFor(availW, cols, availH, 3);
  const colX = (c: number) => c * (w + gap);
  const items: Item[] = [];

  // 윗줄
  if (g.mode === 'klondike') {
    const stockEmpty = g.piles[K_STOCK].cards.length === 0;
    items.push(topItem(g, K_STOCK, colX(0), 0, stockEmpty && g.piles[K_WASTE].cards.length ? '↻' : '', `${g.piles[K_STOCK].cards.length}`));
    const waste = g.piles[K_WASTE].cards;
    const show = Math.min(g.option, waste.length);
    if (!show) items.push(topItem(g, K_WASTE, colX(1), 0));
    for (let k = 0; k < show; k++) {
      const index = waste.length - show + k;
      items.push({ key: `c${waste[index].id}`, pile: K_WASTE, index, card: waste[index], compact: k < show - 1, x: colX(1) + k * Math.round(w * 0.3), y: 0 });
    }
    for (let f = 0; f < 4; f++) items.push(topItem(g, 2 + f, colX(3 + f), 0, 'A'));
  } else if (g.mode === 'spider') {
    const left = g.piles[S_STOCK].cards.length / 10;
    items.push(topItem(g, S_STOCK, colX(0), 0, '', left ? `${left}번` : undefined));
    for (let f = 0; f < 8; f++) items.push(topItem(g, 1 + f, colX(2 + f), 0, 'K'));
  } else {
    for (let c = 0; c < 4; c++) items.push(topItem(g, c, colX(c), 0, ''));
    for (let f = 0; f < 4; f++) items.push(topItem(g, 4 + f, colX(4 + f), 0, 'A'));
  }

  // 아래 열: 뒷면은 좁게, 앞면은 숫자가 보이게. 남은 높이를 넘으면 그 열만 줄인다
  const baseY = h + gap * 3;
  const room = availH - baseY - h;
  let col = 0;
  g.piles.forEach((p, pi) => {
    if (p.kind !== 'tableau') return;
    const x = colX(col++);
    if (!p.cards.length) {
      items.push({ key: `p${pi}`, pile: pi, index: -1, card: null, slot: g.mode === 'klondike' ? 'K' : '', x, y: baseY });
      return;
    }
    const steps = p.cards.slice(0, -1).map((c) => (c.up ? h * 0.3 : h * 0.16));
    const total = steps.reduce((a, b) => a + b, 0);
    const scale = total > room && total > 0 ? Math.max(0.25, room / total) : 1;
    let y = baseY;
    p.cards.forEach((c, ci) => {
      items.push({ key: `c${c.id}`, pile: pi, index: ci, card: c, compact: ci < p.cards.length - 1, x, y: Math.round(y) });
      y += (steps[ci] ?? 0) * scale;
    });
  });

  return { w, h, width: colX(cols - 1) + w, height: Math.max(availH, baseY + h), items };
}

function pyramidLayout(g: Game, availW: number, availH: number): BoardLayout {
  const { w, h, gap } = sizeFor(availW, P_ROWS, availH, 5.4);
  const width = P_ROWS * w + (P_ROWS - 1) * gap;
  const items: Item[] = [];
  for (let i = 0; i < 28; i++) {
    const c = g.piles[i].cards[0];
    if (!c) continue;
    const { r, c: k } = pyramidPos(i);
    const rowW = (r + 1) * w + r * gap;
    items.push({ key: `c${c.id}`, pile: i, index: 0, card: c, compact: !pyramidExposed(g, i), x: Math.round((width - rowW) / 2 + k * (w + gap)), y: Math.round(r * h * 0.5) });
  }
  const y = Math.round((P_ROWS - 1) * h * 0.5 + h + gap * 4);
  const left = Math.round(width / 2 - w * 1.5 - gap);
  const canRedeal = g.redeals < P_REDEALS && g.piles[P_WASTE].cards.length > 0;
  items.push(topItem(g, P_STOCK, left, y, canRedeal ? '↻' : '', `${g.piles[P_STOCK].cards.length}`));
  items.push(topItem(g, P_WASTE, left + w + gap, y));
  items.push(topItem(g, P_FOUND, left + (w + gap) * 2, y, '', `${g.piles[P_FOUND].cards.length}`));
  return { w, h, width, height: y + h + 4, items };
}

function tripeaksLayout(g: Game, availW: number, availH: number): BoardLayout {
  const { w, h, gap } = sizeFor(availW, 10, availH, 4.2);
  const step = w + gap;
  const xs: number[] = [];
  for (let i = 0; i < T_PEAKS; i++) {
    const { r, k } = tripeaksPos(i);
    if (r === 3) xs[i] = k * step;
    else if (r === 2) xs[i] = (k + 0.5) * step;
  }
  for (let j = 0; j < 6; j++) xs[3 + j] = xs[9 + j + Math.floor(j / 2)] + step / 2;
  for (let i = 0; i < 3; i++) xs[i] = xs[3 + 2 * i] + step / 2;
  const items: Item[] = [];
  for (let i = 0; i < T_PEAKS; i++) {
    const c = g.piles[i].cards[0];
    if (!c) continue;
    items.push({ key: `c${c.id}`, pile: i, index: 0, card: c, x: Math.round(xs[i]), y: Math.round(tripeaksPos(i).r * h * 0.5) });
  }
  const width = 10 * w + 9 * gap;
  const y = Math.round(1.5 * h + h + gap * 4);
  items.push(topItem(g, T_STOCK, Math.round(width / 2 - w - gap * 2), y, '', `${g.piles[T_STOCK].cards.length}`));
  items.push(topItem(g, T_WASTE, Math.round(width / 2 + gap * 2), y));
  return { w, h, width, height: y + h + 4, items };
}

export function layoutBoard(g: Game, availW: number, availH: number): BoardLayout {
  if (g.mode === 'pyramid') return pyramidLayout(g, availW, availH);
  if (g.mode === 'tripeaks') return tripeaksLayout(g, availW, availH);
  return stackLayout(g, availW, availH);
}

// 판 위 한 점에서 맨 위에 보이는 카드(또는 빈 자리)
function hitItem(items: Item[], w: number, h: number, px: number, py: number): Item | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (px >= it.x && px <= it.x + w && py >= it.y && py <= it.y + h) return it;
  }
  return null;
}

// 끌고 온 카드의 가운데가 들어간 더미 (아래 열은 판 바닥까지를 그 열 자리로 본다)
function dropTarget(g: Game, items: Item[], w: number, h: number, height: number, fromPile: number, cx: number, cy: number): number | null {
  const rects = new Map<number, { x0: number; y0: number; x1: number; y1: number }>();
  for (const it of items) {
    if (it.pile === fromPile) continue;
    const r = rects.get(it.pile);
    const box = { x0: it.x, y0: it.y, x1: it.x + w, y1: it.y + h };
    rects.set(it.pile, r ? { x0: Math.min(r.x0, box.x0), y0: Math.min(r.y0, box.y0), x1: Math.max(r.x1, box.x1), y1: Math.max(r.y1, box.y1) } : box);
  }
  let best: number | null = null;
  let bestD = Infinity;
  rects.forEach((r, pile) => {
    const y1 = g.piles[pile].kind === 'tableau' ? height : r.y1;
    const pad = w * 0.25;
    if (cx < r.x0 - pad || cx > r.x1 + pad || cy < r.y0 - pad || cy > y1 + pad) return;
    const d = Math.abs(cx - (r.x0 + r.x1) / 2) + Math.abs(cy - Math.min(Math.max(cy, r.y0), r.y1)) * 0.5;
    if (d < bestD) {
      bestD = d;
      best = pile;
    }
  });
  return best;
}

const DRAG_START = 6; // 이만큼(px) 움직이면 누르기가 아니라 끌기로 본다

type Drag = { from: Sel; dx: number; dy: number };

export function SolitaireBoard({
  game,
  availW,
  availH,
  onTap,
  onDrop,
  hidden,
  overlay,
  hideSlots,
}: {
  game: Game;
  availW: number;
  availH: number;
  onTap: (pile: number, index: number) => void;
  onDrop: (from: Sel, to: number) => void;
  hidden?: Set<string>; // "더미:번호"로 적은, 지금 그리지 않을 카드 (자동 채우기로 날아가는 카드의 원래 자리)
  overlay?: ReactNode; // 판 위에 겹쳐 그릴 연출 (카드가 날아가기, 완성 이벤트). 판 좌표를 쓴다
  hideSlots?: boolean; // 다 모은 뒤: 빈 'K' 자리(놓는 칸 표시)를 감춘다
}) {
  const { w, h, width, height, items } = layoutBoard(game, availW, availH);
  const sel = game.selected;
  const hint = game.hint;
  const stackMode = game.mode !== 'pyramid' && game.mode !== 'tripeaks';

  // 끄는 중인 카드 (그리기용). 손가락 시작점·판 위치는 이벤트 처리 안에서만 읽는 ref에 둔다
  const [drag, setDrag] = useState<Drag | null>(null);
  const boardRef = useRef<ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const press = useRef<{ item: Item | null; px: number; py: number; moved: boolean } | null>(null);

  const measure = () => boardRef.current?.measure((_x, _y, _w, _h, pageX, pageY) => (origin.current = { x: pageX, y: pageY }));
  const local = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX - origin.current.x, y: e.nativeEvent.pageY - origin.current.y });
  const draggable = (it: Item | null): it is Item & { card: Card } =>
    !!it && !!it.card && it.card.up && game.piles[it.pile].kind !== 'stock';

  const onGrant = (e: GestureResponderEvent) => {
    const p = local(e);
    press.current = { item: hitItem(items, w, h, p.x, p.y), px: p.x, py: p.y, moved: false };
    measure();
  };
  const onMove = (e: GestureResponderEvent) => {
    const st = press.current;
    if (!st || !draggable(st.item)) return;
    const p = local(e);
    const dx = p.x - st.px;
    const dy = p.y - st.py;
    if (!st.moved && Math.abs(dx) + Math.abs(dy) < DRAG_START) return;
    st.moved = true;
    setDrag({ from: { pile: st.item.pile, index: st.item.index }, dx, dy });
  };
  const onRelease = (e: GestureResponderEvent) => {
    const st = press.current;
    press.current = null;
    setDrag(null);
    if (!st) return;
    if (!st.moved || !st.item) {
      if (st.item) onTap(st.item.pile, st.item.index);
      return;
    }
    const p = local(e);
    const cx = st.item.x + (p.x - st.px) + w / 2;
    const cy = st.item.y + (p.y - st.py) + h / 2;
    const to = dropTarget(game, items, w, h, height, st.item.pile, cx, cy);
    if (to !== null) onDrop({ pile: st.item.pile, index: st.item.index }, to);
  };
  const onEnd = () => {
    press.current = null;
    setDrag(null);
  };

  const isDragged = (it: Item) =>
    !!drag && it.card !== null && it.pile === drag.from.pile && (stackMode ? it.index >= drag.from.index : it.index === drag.from.index);
  // 고른 카드 표시(노란색)는 누른 뒤 고른 카드에만. 끌 때는 색을 바꾸지 않는다 (2026-12-03 사용자 요청)
  const isSelected = (it: Item) =>
    !!sel && it.card !== null && it.pile === sel.pile && (stackMode ? it.index >= sel.index : it.index === sel.index);
  const isHinted = (it: Item) => {
    if (!hint) return false;
    const f = hint.from;
    if (it.pile === f.pile) return f.index < 0 ? it.index === game.piles[f.pile].cards.length - 1 || it.card === null : it.index >= f.index;
    return hint.to !== null && it.pile === hint.to && it.index === game.piles[hint.to].cards.length - 1;
  };

  // 순서는 바꾸지 않는다 (끄는 카드는 CardView의 lifted로 위에 올린다). 순서를 바꾸면 웹에서 뒤 카드 그림이 안 보였다
  const shown = items.filter(
    (it) => !(it.card && hidden?.has(`${it.pile}:${it.index}`)) && !(hideSlots && it.card === null && it.slot === 'K'),
  );

  return (
    <View
      ref={boardRef}
      onLayout={measure}
      style={[styles.board, { width, height }]}
      onStartShouldSetResponderCapture={() => true}
      onMoveShouldSetResponderCapture={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onRelease}
      onResponderTerminate={onEnd}
    >
      {shown.map((it) => {
        const lift = isDragged(it) && drag ? drag : null;
        return (
          <CardView
            key={it.key}
            card={it.card}
            slot={it.slot}
            badge={it.badge}
            compact={it.compact}
            w={w}
            h={h}
            x={it.x + (lift ? lift.dx : 0)}
            y={it.y + (lift ? lift.dy : 0)}
            selected={isSelected(it)}
            hinted={isHinted(it)}
            lifted={isDragged(it)}
            pile={it.pile}
            index={it.index}
            onTap={onTap}
          />
        );
      })}
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  board: { position: 'relative' },
});
