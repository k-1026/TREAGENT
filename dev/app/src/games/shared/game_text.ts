/*
 * [game_text.ts] 게임 공통: 글자 크기·굵기·색 규칙
 *
 * 게임 화면마다 글자 크기가 제각각이라(18·20px 제목, 11·13·14px 설명, 14·15·16·17px 버튼) 하나로 모았다.
 * 화면에서는 숫자를 직접 적지 않고 여기 이름을 가져다 쓴다: styles.title = { ...GAME_TEXT.title, textAlign: 'center' }
 *  - title   큰 제목     20px · 800 · 진한 갈색(GAME_TITLE_INK)   판 고르기 제목, 시작·끝 안내 제목
 *  - heading 소제목      16px · 800 · 진한 갈색(GAME_TITLE_INK)   판·게임 이름, 안내 단락 제목
 *  - body    본문        14px · 500 · 연한 갈색(COLOR.muted), 낱말 사이에서만 줄바꿈   규칙·설명·안내 문장
 *  - button  버튼 글씨   15px · 700 (색은 버튼마다: 빨간 버튼은 COLOR.paper, 흰 버튼은 COLOR.ink)
 *  - small   작은 글씨   12px · 옅은 갈색          점수 칸 이름표, 다음 조각, 짧은 도움말
 * 게임 판 안의 글자(카드 숫자, 점수 터짐, 방향 화살표 등)는 그림의 일부라 여기 규칙을 쓰지 않는다.
 * 숫자는 2026-12-03 사용자와 혼자 카드놀이 판 고르기 화면에서 맞춘 값이다 (팀 확인 전 [확인 필요]).
 * 글자 크기 설정 배율은 components/app_text.tsx가 곱한다.
 */
import { Platform, TextStyle } from 'react-native';
import { COLOR } from '../../lib/theme';

// 제목과 본문 색을 확실히 나눈다 (2026-12-03 사용자 요청: 큰 제목은 진한 갈색, 본문은 연한 갈색)
//  - 제목·소제목: 앱 밤색(COLOR.ink #5b2a22)보다 한 톤 더 진한 갈색
//  - 본문: 앱 옅은 갈색(COLOR.muted #7a5a4c). 14px·굵기 500이라 흐리지 않다
export const GAME_TITLE_INK = '#52261d'; // #45201a보다 살짝 연하게 (2026-12-03 사용자 요청)
export const GAME_BODY_INK = COLOR.muted;

// 웹에서 한글 줄을 낱말 사이에서만 바꾸는 CSS (react-native 스타일 타입에는 없어 웹에서만 넣는다).
// iOS는 <Text lineBreakStrategyIOS="hangul-word">로 같은 효과를 낸다
export const KEEP_WORDS = (Platform.OS === 'web' ? { wordBreak: 'keep-all' } : {}) as TextStyle;

export const GAME_TEXT = {
  title: { fontSize: 20, fontWeight: '800', color: GAME_TITLE_INK },
  heading: { fontSize: 16, fontWeight: '800', color: GAME_TITLE_INK },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: GAME_BODY_INK, ...KEEP_WORDS },
  button: { fontSize: 15, fontWeight: '700' },
  small: { fontSize: 12, lineHeight: 17, color: COLOR.muted },
} satisfies Record<string, TextStyle>;
