// 첫 만남 튜토리얼 대본 (로그인 직후, 프로필이 없을 때 한 번 재생)
// 원본: storyboard/tutorial_first_meet_v1.md 2절, 목업: storyboard/tutorial_first_meet_mockup_v1.html
//
// 규칙
//  - 대사 한 줄은 한두 문장. 대사창을 누르면 다음 줄.
//  - n: 말하는 사람. 하랑이가 이름을 밝히기 전까지는 '???'.
//  - p: 하랑이 포즈 (first_meet_tutorial.tsx의 POSE 키). 없으면 이전 포즈를 유지한다.
//  - a: 이 줄에서 바로 실행할 연출. w: 이 동작을 끝내야 다음 줄로 넘어간다.
//  - alt: 이름을 건너뛰었을 때 바꿔 말할 줄.
//  - keepKey: 장면이 바뀌어도 열쇠를 내리지 않는다.
//  - fade-black: 이 줄로 들어갈 때 화면이 검게 됐다가 밝아지며 장면이 바뀐다.
//  - 창작 대사다. 확정은 팀이 한다 (CLAUDE.md 창작 표시). 호칭은 worldview 4-7절 규칙을 따른다.
//  - {호칭}: 입력한 이름이 있으면 "탐험가 이름", 건너뛰면 "길동무" (화면에서 바꿔 넣는다).

export type Pose = 'calm' | 'fan' | 'wave' | 'pray' | 'cheer' | 'surprised' | 'happy' | 'tired' | 'ledger';
export type Wait = 'apple' | 'hanky' | 'key' | 'input';
export type Act =
  | 'apple-in'
  | 'sprite-in'
  | 'hanky-in'
  | 'key-fade'
  | 'ledger-closed'
  | 'card'
  | 'input'
  | 'preview'
  | 'route-1'
  | 'route-2'
  | 'route-3'
  | 'route-4'
  | 'fade-black'
  | 'go';

export type Line = {
  n: '???' | '하랑이';
  t: string;
  p?: Pose;
  a?: Act[];
  w?: Wait;
  alt?: string;
  bg?: 'alley' | 'home' | 'shade';
};

// 장면 묶음. 장면이 바뀌면 소품과 카드는 모두 내려간다 (keepKey 장면은 열쇠를 유지).
export type Scene = { id: string; hideSprite?: boolean; keepKey?: boolean; keepLedger?: boolean; lines: Line[] };

export const TUTORIAL_SCENES: Scene[] = [
  {
    id: '등장',
    hideSprite: true,
    lines: [
      { n: '???', t: '으앗, 기다려! 내 능금~!!', a: ['apple-in'], w: 'apple' },
      { n: '???', t: '엇, 주워 주신 거예요?!', p: 'surprised', a: ['sprite-in'] },
      { n: '???', t: '고마워요... 후아, 너무 서둘렀나 봐요.', p: 'tired' },
      { n: '하랑이', t: '아, 저는 하랑이예요! 바람 도사 견습생이에요.', p: 'calm' },
    ],
  },
  {
    id: '손수건',
    lines: [
      { n: '하랑이', t: '후아, 오늘 너무 덥다...', p: 'tired', a: ['hanky-in'], w: 'hanky' },
      { n: '하랑이', t: '이거, 저한테 빌려주는 거예요?', p: 'surprised' },
      { n: '하랑이', t: '고마워요, 그럼 잠깐만 빌릴게요!', p: 'pray' },
      { n: '하랑이', t: '...어? 손수건 안에 뭐가 있어요.', p: 'surprised' },
      { n: '하랑이', t: '열쇠?!', p: 'surprised', a: ['key-fade'] },
    ],
  },
  {
    id: '열쇠',
    keepKey: true,
    lines: [
      { n: '하랑이', t: '이 바람결 문양, 장부 열쇠예요!', p: 'ledger' },
      { n: '하랑이', t: '제 장부는 지금껏 열린 적 없는데...', p: 'ledger' },
      { n: '하랑이', t: '사람 손으로만 열린댔거든요.', p: 'ledger' },
      { n: '하랑이', t: '저, 이 열쇠 돌려 줄 사람 계속 기다렸어요!', p: 'pray', a: ['ledger-closed'] },
      { n: '하랑이', t: '한번 돌려 주실래요?', p: 'pray', w: 'key' },
      { n: '하랑이', t: '열렸다! 오늘 날짜가 새겨졌어요.', p: 'happy' },
      { n: '하랑이', t: '이제 바람 도사 실습을 시작할 수 있어요! 헤헤.', p: 'happy' },
    ],
  },
  {
    id: '그늘',
    keepLedger: true,
    lines: [
      { n: '하랑이', t: '우선 더우니까 이쪽 그늘로 가요.', p: 'calm' },
      { n: '하랑이', t: '...후아, 살겠다.', p: 'tired', a: ['fade-black'], bg: 'shade' },
      { n: '하랑이', t: '오늘 같은 날은 그늘이 제일 좋아요.', p: 'calm', a: ['card'] },
    ],
  },
  {
    id: '이름',
    lines: [
      { n: '하랑이', t: '그러고 보니 이름도 안 물어봤네요!', p: 'calm', bg: 'shade' },
      { n: '하랑이', t: '뭐라고 불러요?', p: 'calm', a: ['input'], w: 'input' },
      { n: '하랑이', t: '{호칭} 님! 좋은 이름이네요, 헤헤.', alt: '그럼 길동무 님이라고 부를게요!', p: 'happy' },
    ],
  },
  {
    id: '청함',
    lines: [
      { n: '하랑이', t: '오늘 같이 걸어 줄 사람이 생겨서 기뻐요.', p: 'wave', bg: 'shade' },
      { n: '하랑이', t: '열쇠로 장부를 열어 준 사람이랑 걸으면 실습이 잘 된대요.', p: 'pray' },
      { n: '하랑이', t: '저, 그 사람 기다렸어요!', p: 'pray' },
      { n: '하랑이', t: '오늘 날씨에 딱 맞는 빈 칸이 있어요.', p: 'wave', a: ['preview'] },
      // 창작 (팀 확정 필요). 후보 B: "오늘은 날이 너무 더워서, 길 떠나기 전에 잠깐 쉬었다 가요."
      { n: '하랑이', t: '그치만 이 더위에 바로 나서면 안 돼요.\n잠깐 안에서 쉬었다 다시 출발해요!', p: 'tired' },
      { n: '하랑이', t: '같이 가 줄래요?', p: 'wave', a: ['go'] },
    ],
  },
  {
    id: '기능 안내',
    lines: [
      { n: '하랑이', t: '여기가 제가 머무르는 곳이에요!', p: 'calm', a: ['fade-black'], bg: 'home' },
      // 방 배경에 장부가 이미 있어서 장부를 든 포즈는 쓰지 않는다
      { n: '하랑이', t: '여기 장부도 있어요. 걸은 길이 한 칸씩 채워지는 곳이에요.', p: 'calm' },
      { n: '하랑이', t: '길을 고르려면 저와 대화하며 날씨에 맞는 길을 같이 골라요.', p: 'wave', a: ['route-1'] },
      { n: '하랑이', t: '길을 고르고 나면 문을 열어 출발해요.', p: 'happy', a: ['route-2'] },
      { n: '하랑이', t: '도착해서 미션으로 방문을 인증하면 장부에 한 칸이 채워져요.', p: 'calm', a: ['route-3'] },
      { n: '하랑이', t: '오늘의 길을 다 걸으면, 오늘의 길이 정리되어 카드로 만들어져요.', p: 'happy', a: ['route-4'] },
      { n: '하랑이', t: '이제 오늘의 길을 걸으러 가 볼까요?', p: 'cheer' },
    ],
  },
];
