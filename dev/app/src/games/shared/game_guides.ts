/*
 * [game_guides.ts] 게임 설명 페이지(app/games/guide.tsx)에 보여 줄 게임별 설명 (React 없음)
 *
 *  - 규칙·조작·점수 숫자는 각 게임 규칙 파일에서 가져오거나, 그 파일의 내용을 옮겨 적었다 (아래 "근거").
 *    규칙 파일의 숫자를 바꾸면 여기 문장도 함께 본다. 숫자 상수는 가능한 한 import해서 쓴다.
 *  - 문장은 [임시 문구] (창작, 팀 확인 전). 해요체, 금칙어(유일·최초·최고) 없음.
 *  - 순위 기준 문장은 board_labels.ts byTime()과 같은 기준이다 (점수 게임 / 시간 게임).
 *
 * 근거
 *  - 계단: stairs/engine.ts (POINTS_PER_STEP, CHEER_EVERY, step: 다른 쪽을 누르면 떨어짐, 오를 때 시간 막대 채움), stairs/controls.tsx
 *  - 테트리스: tetris/engine.ts (10×20, 한 칸 내림 1점, 바로 떨어뜨리기 칸마다 2점, 줄 점수×레벨, 10줄마다 레벨), tetris/controls.tsx
 *  - 두더지: mole/engine.ts (PLAY_MS 30초, 9구멍, 10점·놀란 하랑이 20점), mole/controls.tsx
 *  - 사천성: sacheon/engine.ts (두 번까지 꺾는 길, 막히면 다시 섞기, LEVELS), app/games/sacheon.tsx (힌트, H·P 키)
 *  - 카드 뒤집기: card_flip/engine.ts (BOARD_SIZES), app/games/card_flip.tsx (다르면 잠깐 보여 준 뒤 덮음)
 *  - 카드 쌓기: solitaire/modes.ts (MODES의 rule 문장을 그대로 씀), app/games/solitaire.tsx (끌어 놓기·한 번 누르기, Z·H·P 키)
 */
import { BOARD_SIZES } from '../card_flip/engine';
import { BONUS_SCORE, NORMAL_SCORE, PLAY_MS } from '../mole/engine';
import { LEVELS } from '../sacheon/engine';
import { MODES } from '../solitaire/modes';
import { CHEER_EVERY, POINTS_PER_STEP } from '../stairs/engine';
import type { BoardGame } from './play_codes';

export type GameGuide = {
  goal: string; // 한 줄 목표
  steps: string[]; // 하는 법 (순서대로)
  controls: string[]; // 조작 (폰 버튼 / 웹 키보드)
  modes?: { name: string; text: string }[]; // 고를 수 있는 모드·판 크기 (게임 안에서 고른다)
  score: string; // 점수·기록을 매기는 법
};

export const GAME_GUIDES: Record<BoardGame, GameGuide> = {
  stairs: {
    goal: '하랑이와 계단을 한 칸씩 올라 높이 가요.',
    steps: [
      '다음 계단이 왼쪽에 있으면 ◀, 오른쪽에 있으면 ▶를 눌러요.',
      '다른 쪽을 누르면 하랑이가 떨어지고 판이 끝나요.',
      '위의 시간 막대가 다 줄어도 떨어져요. 한 칸 오를 때마다 막대가 조금 채워져요.',
    ],
    controls: ['폰: 아래 ◀ ▶ 버튼', '웹: ← → 키로 오르기, P 멈춤, M 소리'],
    score: `한 칸 오를 때마다 ${POINTS_PER_STEP}점이에요. ${CHEER_EVERY}점마다 하랑이가 응원해요.`,
  },
  tetris: {
    goal: '떨어지는 조각을 돌리고 옮겨서 가로줄을 꽉 채워요.',
    steps: [
      '가로줄이 빈칸 없이 차면 그 줄이 지워지고 하랑이가 웃어요.',
      '조각이 맨 위까지 쌓이면 판이 끝나요.',
      '10줄을 지울 때마다 레벨이 올라 조각이 더 빨리 내려와요.',
    ],
    controls: ['폰: ← → 옮기기, ↻ 돌리기, ↓ 한 칸 내리기, ⤓ 바로 떨어뜨리기 (←·→·↓는 누르고 있으면 계속)', '웹: ← → 옮기기, ↑ 돌리기, ↓ 내리기, Space 떨어뜨리기, P 멈춤'],
    score: '한 번에 지운 줄이 많을수록 점수가 커지고, 레벨을 곱해요. 한 칸 내리면 1점, 바로 떨어뜨리면 내려간 칸마다 2점이에요.',
  },
  mole: {
    goal: `${PLAY_MS / 1000}초 동안 구멍에서 나온 하랑이를 눌러요.`,
    steps: [
      '구멍 9개 중 하나에서 하랑이가 쏙 나와요. 숨기 전에 눌러요.',
      '가끔 놀란 하랑이가 나와요. 놓치지 마세요.',
      '시간이 지날수록 하랑이가 더 자주, 더 짧게 나와요.',
    ],
    controls: ['폰: 하랑이를 직접 눌러요', '웹: 1~9 키 = 구멍 번호 (뒤 줄 왼쪽부터), P·Esc 멈춤'],
    score: `하랑이는 ${NORMAL_SCORE}점, 놀란 하랑이는 ${BONUS_SCORE}점이에요.`,
  },
  sacheon: {
    goal: '같은 그림 타일 두 개를 이어서 판을 모두 비워요.',
    steps: [
      '같은 그림 두 개를 차례로 누르면 지워져요.',
      '단, 두 타일 사이에 길이 있어야 해요. 길은 가로·세로로만 가고 두 번까지 꺾을 수 있어요.',
      '길은 빈칸과 판 바깥 테두리로 지나갈 수 있어요.',
      '지울 짝이 없으면 남은 타일을 자동으로 다시 섞어요.',
    ],
    controls: ['폰: 타일을 눌러 골라요. 힌트 버튼은 지울 수 있는 짝 하나를 보여 줘요', '웹: H 힌트, P 멈춤'],
    modes: (Object.keys(LEVELS) as (keyof typeof LEVELS)[]).map((k) => {
      const [name, size] = LEVELS[k].label.split(' · ');
      return { name, text: size };
    }),
    score: '다 지운 시간이 짧을수록 순위가 높아요.',
  },
  card_flip: {
    goal: '뒤집힌 카드 속 같은 그림 두 장을 모두 찾아요.',
    steps: [
      '카드를 두 장 뒤집어요.',
      '같은 그림이면 열린 채로 남고 하랑이가 웃어요.',
      '다른 그림이면 잠깐 보여 준 뒤 다시 덮여요. 자리를 기억해 두세요.',
    ],
    controls: ['폰·웹: 카드를 눌러 뒤집어요'],
    modes: Object.values(BOARD_SIZES).map((s) => ({ name: s.label, text: `카드 ${s.pairs * 2}장` })),
    score: '짝을 다 찾은 시간이 짧을수록 순위가 높아요.',
  },
  solitaire: {
    goal: '규칙에 맞게 카드를 옮겨 모두 모으거나 지워요.',
    steps: [
      '게임을 열면 먼저 모드를 골라요.',
      '카드를 끌어다 놓거나, 카드를 누른 뒤 놓을 곳을 눌러요.',
      '고른 카드를 한 번 더 누르면 놓을 수 있는 곳으로 알아서 가요.',
      '막히면 되돌리기와 힌트 버튼을 써요.',
    ],
    controls: ['폰: 끌어서 놓기 또는 한 번 누르기', '웹: Z 되돌리기, H 힌트, P 멈춤'],
    modes: MODES.map((m) => ({
      name: m.options.length > 1 ? `${m.name} (${m.options.map((o) => o.label).join(' / ')})` : m.name,
      text: m.rule,
    })),
    score: '다 모은 시간이 짧을수록 순위가 높아요.',
  },
};
