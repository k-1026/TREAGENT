/*
 * [pixel_icons.tsx] 한 가지 색 도트 아이콘 (홈 목업 storyboard/app_home_mockup_v1.html의 .qi, .ic 모양을 칸으로 옮김)
 *
 * 들어 있는 것
 *  - 빠른 버튼 아이콘: 모든 길(줄 목록), 주머니 (쉼터 아이콘은 쉼터를 만들지 않기로 해서 뺐다)
 *  - 하단 탭 아이콘: 홈(집), 장부(펼친 책), 내 정보(사람)
 *  - 게임 버튼 아이콘: 멈추기(막대 둘), 계속하기(삼각형), 소리 켜짐·꺼짐(스피커)
 *
 * 그림 규칙: 글자 하나 = 칸 하나, 'K' = 칠하는 칸, '.' = 빈 칸. 색은 tint로 정한다.
 * 쓰는 곳: 홈 화면(app/index.tsx), 하단 탭(bottom_tab.tsx), 하랑이 테트리스(app/games/tetris.tsx)
 */
import { PixelSprite } from './pixel_book';

const ICONS = {
  // 모든 길: 가로줄 세 개
  list: ['KKKKKKKKKK', 'KKKKKKKKKK', '..........', 'KKKKKKKKKK', 'KKKKKKKKKK', '..........', 'KKKKKKKKKK', 'KKKKKKKKKK', '..........'],
  // 주머니: 묶은 입구 + 둥근 몸통
  pouch: ['...KKKK...', '....KK....', '...KKKK...', '.KKKKKKKK.', 'KKKKKKKKKK', 'KKKKKKKKKK', 'KKKKKKKKKK', '.KKKKKKKK.', '..KKKKKK..'],
  // 홈: 집
  home: ['.....K.....', '....KKK....', '...KKKKK...', '..KKKKKKK..', '.KKKKKKKKK.', 'KKKKKKKKKKK', '.KKKKKKKKK.', '.KKK...KKK.', '.KKK...KKK.', '.KKK...KKK.'],
  // 장부: 펼친 책
  book: ['KKKKK.KKKKK', 'KKKKKKKKKKK', 'KKKKKKKKKKK', 'KKKKKKKKKKK', 'KKKKKKKKKKK', 'KKKKKKKKKKK', 'KKKKKKKKKKK', 'KKKKKKKKKKK', 'KKKKK.KKKKK', '.....K.....'],
  // 내 정보: 사람
  me: ['...KKKKK...', '..KKKKKKK..', '..KKKKKKK..', '...KKKKK...', '....KKK....', '.KKKKKKKKK.', 'KKKKKKKKKKK', 'KKKKKKKKKKK', 'KKKKKKKKKKK', 'KKKKKKKKKKK'],
  // 날씨: 맑음 (해, 광선 8개)
  sun: ['...........', '.K...K...K.', '...........', '....KKK....', '...KKKKK...', '.K.KKKKK.K.', '...KKKKK...', '....KKK....', '...........', '.K...K...K.', '...........'],
  // 날씨: 약한 비 (구름 + 빗방울 2개)
  rain: ['...........', '....KKKK...', '...KKKKK...', '.KKKKKKKKK.', 'KKKKKKKKKKK', 'KKKKKKKKKKK', '.KKKKKKKKK.', '.......K...', '...K..K....', '..K..KK....', '...........'],
  // 날씨: 폭염 (해 + 온도계)
  heat: ['...K....KKK', '........K.K', '..KKK...K.K', 'K.KKK.K.K.K', '..KKK...K.K', '........K.K', '...K....K.K', '........K.K', '........KKK', '........KKK', '...........'],
  // 날씨: 호우·낙뢰 (어두운 구름 + 빗줄기 + 번개)
  storm: ['....KKK....', '....KKKK...', '.KKKKKKKKK.', 'KKKKKKKKKK.', 'KKKKKKKKKKK', '.KKKKKKKKK.', '......KK...', '.K...KK..K.', '...KKKKKK..', '......KK...', '.....KK....'],
  // 날씨: 확인 불가 (물음표)
  unknown: ['...........', '...KKKKK...', '..KK...KK..', '.......KK..', '......KK...', '.....KK....', '.....KK....', '...........', '.....KK....', '.....KK....', '...........'],
  // 게임: 멈추기 (세로 막대 두 개)
  pause: ['.KKK.KKK.', '.KKK.KKK.', '.KKK.KKK.', '.KKK.KKK.', '.KKK.KKK.', '.KKK.KKK.', '.KKK.KKK.', '.KKK.KKK.', '.KKK.KKK.'],
  // 게임: 계속하기 (오른쪽 삼각형)
  play: ['.K.......', '.KK......', '.KKK.....', '.KKKK....', '.KKKKK...', '.KKKK....', '.KKK.....', '.KK......', '.K.......'],
  // 게임: 소리 켜짐 (스피커 + 소리 물결), 소리 꺼짐 (스피커 + X) — 2026-12-03 게임 배경음악과 함께 추가
  sound: ['...K.....', '..KK...K.', 'KKKK.K..K', 'KKKK..K.K', 'KKKK..K.K', 'KKKK..K.K', 'KKKK.K..K', '..KK...K.', '...K.....'],
  mute: ['...K.....', '..KK.....', 'KKKK.K..K', 'KKKK..KK.', 'KKKK..KK.', 'KKKK.K..K', 'KKKK.....', '..KK.....', '...K.....'],
} as const;

export type PixelIconName = keyof typeof ICONS;

export function PixelIcon({ name, color, cell = 2 }: { name: PixelIconName; color: string; cell?: number }) {
  return <PixelSprite grid={[...ICONS[name]]} cell={cell} tint={color} />;
}
