// 첫 만남 튜토리얼 화면 (로그인 직후, 프로필이 없을 때 한 번). 대본은 lib/tutorial_script.ts, 목업은 storyboard/tutorial_first_meet_mockup_v1.html
//
// 흐름: 능금 굴러옴 → 하랑이 등장·자기소개 → 손수건 → 열쇠로 장부 열기 → 그늘 → 이름·나이대 입력 → 청함 → 머무르는 곳 소개
// 입력 화면에서 [확인]을 누르면 프로필을 저장한다. 저장 뒤에도 튜토리얼은 끝까지 간다 (_layout.tsx Gate가 /tutorial은 건드리지 않는다).
// 이름을 건너뛰면 닉네임 없이 저장하고, 화면에서는 "길동무"로 부른다 (profile.ts DEFAULT_NICKNAME).
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, PanResponder, Platform, Pressable, useWindowDimensions, StyleSheet, TextInput, View } from 'react-native';
import { Text } from './app_text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PxButton, PxMessage } from './auth_ui';
import { APP_MAX_WIDTH } from './phone_column';
import { Chip } from './chip';
import { PixelIcon } from './pixel_icons';
import { PixelSprite } from './pixel_book';
import { AGE_OPTIONS } from '../lib/labels';
import { checkNickname, NICKNAME_MAX, NICKNAME_MIN } from '../lib/profile';
import type { AgeGroup } from '../lib/server_api';
import { TUTORIAL_SCENES, type Pose, type Wait } from '../lib/tutorial_script';
import { useTutorialBgm } from '../lib/tutorial_sound';
import { COLOR, pxBox } from '../lib/theme';

const POSE: Record<Pose, ImageSourcePropType> = {
  calm: require('../../assets/tutorial/pose_calm.png'),
  fan: require('../../assets/tutorial/pose_fan.png'),
  wave: require('../../assets/tutorial/pose_wave.png'),
  pray: require('../../assets/tutorial/pose_pray.png'),
  cheer: require('../../assets/tutorial/pose_cheer.png'),
  surprised: require('../../assets/tutorial/pose_surprised.png'),
  happy: require('../../assets/tutorial/pose_happy.png'),
  tired: require('../../assets/tutorial/pose_tired.png'),
  ledger: require('../../assets/tutorial/pose_ledger.png'),
};
const BG_ALLEY = require('../../assets/tutorial/alley_bg_v1.webp');
const BG_HOME = require('../../assets/tutorial/home_room_v1.webp');
const BG_SHADE = require('../../assets/tutorial/shade_bg_v1.webp');

// 개발용: 웹 미리보기에는 폰 네비게이션 바가 없어서 높이가 0이다.
// 주소 끝에 ?fake_nav=48 을 붙이면 그 높이의 가짜 바를 아래에 그리고, 대사창도 그만큼 올린다. 배포 빌드에서는 0이다.
const DEV_FAKE_NAV =
  __DEV__ && Platform.OS === 'web' && typeof window !== 'undefined'
    ? Number(new URLSearchParams(window.location.search).get('fake_nav')) || 0
    : 0;
// 배경 그림 원본 크기 (가로, 세로)
const BG_SIZE = { alley: [941, 1672], home: [941, 1672], shade: [916, 1717] } as const;

// 배경을 화면에 맞춘다 (2026-12-03 사용자 요청, 팀 확인 전).
//  - 화면을 빈틈없이 덮을 만큼 키우고, 가로는 가운데(하랑이가 서는 곳)에 맞춘다.
//  - 세로는 아래에 맞춘다. 화면 비율이 그림과 다르면 위쪽이 잘리고, 하랑이가 선 바닥은 늘 보인다.
//  - zoom: 그림을 더 키우는 배율. anchor: 화면 바닥에 오는 그림 높이 비율 (1이면 그림 맨 아래)
function bgFit(size: readonly [number, number], W: number, H: number, zoom = 1, anchor = 1) {
  const s = Math.max(W / size[0], H / size[1]) * zoom;
  const w = size[0] * s;
  const h = size[1] * s;
  return { position: 'absolute' as const, left: (W - w) / 2, top: H - h * anchor, width: w, height: h };
}
const WALK = [
  require('../../assets/tutorial/walk_01.png'),
  require('../../assets/tutorial/walk_02.png'),
  require('../../assets/tutorial/walk_03.png'),
  require('../../assets/tutorial/walk_04.png'),
];
const ITEM_APPLE = require('../../assets/tutorial/item_nunggeum.png');
const ITEM_HANKY = require('../../assets/tutorial/item_handkerchief.png');
const ITEM_KEY = require('../../assets/tutorial/item_key.png');
const LEDGER_CLOSED = require('../../assets/tutorial/item_ledger_closed.png');
const LEDGER_OPEN = require('../../assets/tutorial/item_ledger_open.webp');
const NEXT_ICON = require('../../assets/tutorial/next_icon.webp');

// 대사 한 줄을 한 글자씩 보여 준다 (글자 간격 ms). 출력 중에 누르면 전체를 바로 보여 준다.
const TYPE_MS = 30;
// 능금 크기 (화면 폭 비율). 이전 0.16의 150%
const APPLE_W = 0.24;
// 능금이 구르는 높이 (화면 높이 비율, 아래에서부터)
const APPLE_BOTTOM = 0.3;
// 하랑이 발 위치 (화면 높이 비율, 아래에서부터)
// 모든 배경에서 하랑이 발은 같은 높이 (화면 높이의 30%)
const SPRITE_BOTTOM = 0.3;
// 능금이 굴러 오는 시간 (ms). 끝나면 첫 대사가 뜬다
const APPLE_MS = 2000;
// 화면이 열리고 능금이 나오기까지 기다리는 시간 (ms). 이전에는 바로 나왔다
const APPLE_START_MS = 800;
// 장부가 열린 뒤 흰 반짝임이 지나갈 때까지 기다리는 시간 (ms)
const SPARKLE_MS = 2600;
// 흰 반짝임이 장부 중심에서 퍼지는 거리 비율 (1보다 작을수록 장부 가까이)
const SPARKLE_SPREAD = 0.8;
// 하랑이 등장 이동 시간 (ms). 이전 700의 2배. 끝난 뒤에 대사가 뜬다
const SPRITE_MS = 1400;
// 능금을 누른 뒤 하랑이가 나오기까지 기다리는 시간 (ms). 겹치지 않게 시간차를 둔다
const SPRITE_DELAY = 800;
// 열쇠가 나타나기까지 기다리는 시간 (ms). 대사가 끝난 뒤에 페이드인
const KEY_DELAY = 1300;
// 대사 고정 높이
// 대사창은 항상 이 높이 (대사 길이와 상관없이 크기가 바뀌지 않는다). 이름표 + 3줄 + 다음 버튼이 들어가는 높이
const DIALOG_H = 160;
// 장면이 검게 됐다가 바뀐 뒤 대사를 띄우기까지 기다리는 시간 (ms). 화면이 밝아지는 동안 기다린다
const BLACK_TO_DIALOG_MS = 2000;

type Overlay = { card?: boolean; input?: boolean; preview?: boolean; routeCount?: number };
export type SaveResult = { ok: true } | { ok: false; error: string };

// 장부가 열릴 때 나오는 흰 픽셀 반짝임 그림 (칸 격자, 칸 하나 = cell px)
const SPARK_CROSS = ['..K..', '..K..', 'KKKKK', '..K..', '..K..'];
const SPARK_DIAMOND = ['...K...', '..KKK..', '.KKKKK.', 'KKKKKKK', '.KKKKK.', '..KKK..', '...K...'];
const SPARK_BURST = ['K.K.K', '.KKK.', 'KKKKK', '.KKK.', 'K.K.K'];
const SPARK_DOT = ['KK', 'KK'];
const SPARK_THIN = ['...K...', '...K...', '...K...', 'KKKKKKK', '...K...', '...K...', '...K...'];
// 장부 둘레에 흩어지는 흰 반짝임 (장부 중심 기준 비율, cell은 칸 크기)
const WHITE_SPARKS: { dx: number; dy: number; grid: string[]; cell: number }[] = [
  { dx: -0.62, dy: 0.5, grid: SPARK_DIAMOND, cell: 3 },
  { dx: 0.6, dy: 0.56, grid: SPARK_BURST, cell: 4 },
  { dx: -0.72, dy: -0.1, grid: SPARK_CROSS, cell: 4 },
  { dx: 0.72, dy: -0.2, grid: SPARK_DIAMOND, cell: 3 },
  { dx: -0.14, dy: 0.72, grid: SPARK_DOT, cell: 3 },
  { dx: 0.14, dy: -0.68, grid: SPARK_BURST, cell: 3 },
  { dx: -0.5, dy: -0.56, grid: SPARK_CROSS, cell: 3 },
  { dx: 0.5, dy: -0.62, grid: SPARK_DOT, cell: 4 },
  { dx: 0.8, dy: 0.22, grid: SPARK_CROSS, cell: 3 },
  { dx: -0.82, dy: 0.26, grid: SPARK_DOT, cell: 3 },
  { dx: 0.0, dy: 0.84, grid: SPARK_THIN, cell: 2 },
];

// 길 안내 카드 제목 (칸 안에는 짧은 명사형만 쓴다. 설명은 대사에서 한다)
const CARD_TITLES = ['길 고르기', '문 열고 출발', '같이 걷기', '하루 끝'];

// 기다리는 동안 대사창 아래에 띄우는 안내. hand는 손 그림, move는 손이 움직이는 모양
//  tap: 콕 누르듯 위아래로, drag: 끌어 옮기듯 옆으로 밀었다 돌아옴, write: 쓰듯 좌우로 까딱임
const WAIT_HINT: Record<Wait, { hand: string; text: string; move: 'tap' | 'drag' | 'write' }> = {
  apple: { hand: '👆', text: '굴러온 능금을 눌러 주세요', move: 'tap' },
  hanky: { hand: '✋', text: '손수건을 하랑이에게 끌어다 주세요', move: 'drag' },
  key: { hand: '✋', text: '열쇠를 장부 위로 끌어다 놓아 주세요', move: 'drag' },
  input: { hand: '✍', text: '이름과 나이대를 고르고 확인을 눌러 주세요', move: 'write' },
};

export function FirstMeetTutorial({
  save,
  onFinish,
  replay,
  needsSetup = false,
}: {
  save: (nickname: string | null, ageGroup: AgeGroup) => Promise<SaveResult>;
  onFinish: () => void;
  // 내 정보에서 다시 볼 때: 이름 입력 없이 저장된 호칭을 쓴다 (nickname이 null이면 "길동무")
  replay?: { nickname: string | null };
  // 이름이나 나이대를 아직 정하지 않았으면 true. 건너뛰어도 이 설정은 하고 나간다
  needsSetup?: boolean;
}) {
  const isReplay = !!replay;
  const insets = useSafeAreaInsets();
  // 폰 화면 크기: 앱 폭(최대 430)과 창 높이. 웹에서도 PhoneColumn과 같은 칸이 된다 (onLayout은 웹에서 창 폭을 돌려줘서 쓰지 않는다)
  const win = useWindowDimensions();
  const W = Math.min(win.width, APP_MAX_WIDTH);
  // 높이는 실제로 차지한 높이와 창 높이 중 큰 값 (안드로이드는 창 높이에 네비게이션 바 자리가 빠져 있어서,
  // 창 높이만 쓰면 배경이 바 위에서 끝나고 아래에 검은 띠가 보인다. 2026-12-04)
  const [rootH, setRootH] = useState(0);
  const H = Math.max(rootH, win.height);

  // 처음 상태는 첫 장면의 첫 줄 (능금이 굴러 들어오기 전: 하랑이는 아직 없다)
  const [si, setSi] = useState(0);
  const [li, setLi] = useState(0);
  const [waitKind, setWait] = useState<Wait | null>(TUTORIAL_SCENES[0].lines[0].w ?? null);
  const [pose, setPose] = useState<Pose>('calm');
  const [spriteOn, setSpriteOn] = useState(!TUTORIAL_SCENES[0].hideSprite);
  const [bg, setBg] = useState<'alley' | 'home' | 'shade'>('alley');
  useTutorialBgm(bg); // 장소(골목길·그늘길·집)마다 배경음악이 바뀐다 (lib/tutorial_sound.ts)
  // 능금은 APPLE_START_MS 뒤에 나타난다 (처음에는 안 보인다)
  const [appleOn, setAppleOn] = useState(false);
  const [hankyOn, setHankyOn] = useState(false);
  const [keyOn, setKeyOn] = useState(false);
  const [ledger, setLedger] = useState<'none' | 'closed' | 'open'>('none');
  const [overlay, setOverlay] = useState<Overlay>({});
  // 하랑이가 들어오는 동안은 대사를 잠시 가린다
  // 처음에는 능금이 굴러 올 때까지 대사를 가린다
  const [hold, setHold] = useState(true);
  // 대사창은 첫 대사 때 처음 나타난다 (그 전에는 없다)
  const [dialogOn, setDialogOn] = useState(false);
  const [dialogX] = useState(() => new Animated.Value(0));
  const [dialogS] = useState(() => new Animated.Value(0.6));
  // 날씨 카드와 빈 칸 카드는 페이드인으로 나타난다
  const [cardA] = useState(() => new Animated.Value(0));

  // 이름 입력 결과
  const [nameInput, setNameInput] = useState('');
  const [ageSel, setAgeSel] = useState<AgeGroup | null>(null);
  const [skipped, setSkipped] = useState(isReplay && replay?.nickname == null);
  const [resolvedName, setResolvedName] = useState<string | null>(isReplay ? (replay?.nickname ?? null) : null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // 확인을 누를 때 state가 덜 갱신됐을 수 있어 입력값을 ref에도 둔다
  const nameRef = useRef('');

  // 애니메이션 값 (모두 native driver로 돈다)
  const [appleX] = useState(() => new Animated.Value(0));
  const [appleY] = useState(() => new Animated.Value(0));
  // 능금을 주우면 천천히 사라진다 (한 번만 주울 수 있게 ref로 막는다)
  const [appleA] = useState(() => new Animated.Value(1));
  const [appleTaken, setAppleTaken] = useState(false);
  const [spriteX] = useState(() => new Animated.Value(0));
  const [keyA] = useState(() => new Animated.Value(1));
  const [ledgerX] = useState(() => new Animated.Value(0));
  const [ledgerY] = useState(() => new Animated.Value(0));
  const [ledgerS] = useState(() => new Animated.Value(1));
  // 장부 흔들림 (-1..1 → 약 -6도..6도)
  const [ledgerRot] = useState(() => new Animated.Value(0));
  // 열쇠가 장부로 들어가는 이동·축소
  // 열쇠는 드래그로 옮긴다 (위치 = 손가락이 움직인 만큼)
  const [keyPos] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [keyS] = useState(() => new Animated.Value(1));
  const [keyTaken, setKeyTaken] = useState(false);
  // 손수건: 대사가 끝나고 잠깐 뒤에 나타난다
  const [hankyA] = useState(() => new Animated.Value(0));
  // 손수건은 드래그로 하랑이에게 준다 (위치 = 손가락이 움직인 만큼)
  const [hankyPos] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  // 카드 1~4는 하나씩 순서대로 나타난다
  const [cardVals] = useState(() => [0, 1, 2, 3].map(() => new Animated.Value(0)));
  // 마지막 대사 뒤 검게 사라지는 중인지 (중복 실행 방지)
  const [ending, setEnding] = useState(false);
  // 스킵 확인 팝업을 보이는지, 스킵 뒤 이름·나이대를 정하는 중인지
  const [askSkip, setAskSkip] = useState(false);
  const [skipping, setSkipping] = useState(false);
  // 흰 반짝임 6개: 장부가 열릴 때 하나씩 번쩍인다
  const [whiteVals] = useState(() => WHITE_SPARKS.map(() => new Animated.Value(0)));
  // 손수건을 이미 준 뒤에는 다시 눌려도 한 번만 처리한다
  const [hankyTaken, setHankyTaken] = useState(false);
  // 장부가 열릴 때 반짝임 (0→1 한 번)
  // 하랑이 등장 때 걷는 프레임 (옆모습, 오른쪽을 보고 있어서 왼쪽으로 올 때 뒤집는다)
  const [walking, setWalking] = useState(false);
  const [walkFrame, setWalkFrame] = useState(0);
  const [blackA] = useState(() => new Animated.Value(0));
  const [pulseA] = useState(() => new Animated.Value(0));
  // 안내 손 움직임 (0 → 1 → 0을 되풀이)
  const [handA] = useState(() => new Animated.Value(0));
  // 장면 위 안내 손 (능금 누르기, 손수건·열쇠 끌기). 0 → 1을 되풀이한다
  const [guideA] = useState(() => new Animated.Value(0));

  const scene = TUTORIAL_SCENES[si];
  const line = scene.lines[li];
  const lastScene = si === TUTORIAL_SCENES.length - 1;
  const isFinal = lastScene && li === scene.lines.length - 1;
  const nameForCall = skipped ? '길동무' : resolvedName ?? '길동무';
  const text = line.t.replace('{호칭}', nameForCall);
  const showGo = !!line.a?.includes('go') && !isFinal;

  // 글자 출력: key가 지금 대사와 같을 때만 n을 쓴다 (대사가 바뀌면 자동으로 0부터)
  const [typing, setTyping] = useState<{ key: string; n: number }>({ key: '', n: 0 });
  const typed = typing.key === text ? typing.n : 0;
  const done = typed >= text.length;
  useEffect(() => {
    if (hold) return;
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      // 이미 스킵으로 전부 보여 준 대사는 다시 한 글자씩 나오지 않게 둔다
      setTyping((prev) => (prev.key === text && prev.n >= text.length ? prev : { key: text, n }));
      if (n >= text.length) clearInterval(id);
    }, TYPE_MS);
    return () => clearInterval(id);
  }, [text, hold]);

  // 길 안내 카드: 설명 대사에 맞춰 한 장씩 페이드인 (routeCount가 바뀔 때 새로 나온 카드만 움직인다)
  useEffect(() => {
    const n = overlay.routeCount;
    if (!n) return;
    cardVals[n - 1].setValue(0);
    Animated.timing(cardVals[n - 1], { toValue: 1, duration: 700, useNativeDriver: true }).start();
  }, [overlay.routeCount, cardVals]);

  // 카드가 뜰 때 페이드인
  useEffect(() => {
    if (!overlay.card && !overlay.preview) return;
    cardA.setValue(0);
    Animated.timing(cardA, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, [overlay.card, overlay.preview, cardA]);

  // 다음 아이콘: 나타나 있는 동안 계속 깜빡인다
  const iconOn = done && !waitKind && !showGo;
  // 아이콘과 안내 문구는 같은 움직임으로 깜빡인다
  const pulseOn = done && !showGo;
  useEffect(() => {
    if (!pulseOn) return;
    pulseA.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseA, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(pulseA, { toValue: 0, duration: 500, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseOn, pulseA]);

  // 안내 손: 대사가 끝나고 행동을 기다리는 동안 계속 움직인다
  // 능금·손수건·열쇠는 장면 위 안내 손이 대신 움직이므로, 대사창 손은 이름 쓰기 때만 움직인다
  const handOn = done && waitKind === 'input' && !showGo;
  useEffect(() => {
    if (!handOn) return;
    handA.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(handA, { toValue: 1, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(handA, { toValue: 0, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay(250),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [handOn, handA]);

  // 손수건은 대사가 끝난 뒤 0.5초 쉬었다가 페이드인한다 (아래 안내 손 반복은 guideKey가 바뀔 때 다시 시작)
  useEffect(() => {
    if (!hankyOn || !done) return;
    hankyA.setValue(0);
    Animated.sequence([
      Animated.delay(500),
      Animated.timing(hankyA, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]).start();
  }, [hankyOn, done, hankyA]);

  const TALL = 583 / 345; // 손수건·열쇠 그림의 세로/가로
  const isHome = bg === 'home';
  // 하랑이 크기는 모든 배경에서 화면 높이의 26%
  const stage = H * 0.26;
  const spriteBottom = H * SPRITE_BOTTOM;

  // 능금: 화면 오른쪽 밖에서 아래쪽으로 굴러 들어온다. 굴러가며 세 번 통통 튀고, 도착하면 한 번 더 튄다.
  const runApple = () => {
    appleX.setValue(1);
    appleY.setValue(0);
    appleA.setValue(1);
    const hop =Animated.sequence([
      Animated.timing(appleY, { toValue: -16, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(appleY, { toValue: 0, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    Animated.parallel([
      Animated.timing(appleX, { toValue: 0, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.sequence([hop, hop, hop, Animated.delay(150)]),
    ]).start(() => {
      Animated.sequence([
        Animated.timing(appleY, { toValue: -8, duration: 100, useNativeDriver: true }),
        Animated.timing(appleY, { toValue: 0, duration: 100, useNativeDriver: true }),
      ]).start();
    });
  };

  // 하랑이: 오른쪽 밖에서 미끄러져 들어온다 (SPRITE_MS). 끝나면 대사가 뜬다
  const runSpriteIn = () => {
    spriteX.setValue(W);
    Animated.sequence([
      Animated.delay(SPRITE_DELAY),
      Animated.timing(spriteX, { toValue: 0, duration: SPRITE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  };

  // 열쇠: 대사가 나온 뒤 조금 늦게 천천히 나타난다
  const runKeyFade = () => {
    keyA.setValue(0);
    Animated.sequence([
      Animated.delay(KEY_DELAY),
      Animated.timing(keyA, { toValue: 1, duration: 700, useNativeDriver: true }),
    ]).start();
  };

  // 장부 위치와 크기 (화면 기준). 닫힌 장부는 왼쪽 아래, 열린 장부는 화면 가운데
  const LEDGER_W = W * 0.26;
  const LEDGER_L = W * 0.22;
  const LEDGER_B = H * 0.2;
  // 펼친 장부는 하랑이 발 바로 아래에 둔다 (몸과 겹치지 않게)
  const OPEN_B = H * 0.16;
  const OPEN_SCALE = 1.3;
  const KEY_W = W * 0.16;
  const KEY_L = W * 0.66;
  const KEY_B = H * 0.23;
  const keyH = KEY_W * TALL;
  const ledgerDx = W / 2 - LEDGER_W / 2 - LEDGER_L;
  const ledgerDy = -(OPEN_B - LEDGER_B);
  // 열쇠가 장부 가운데 구멍 위에 겹치는 위치 (지금 장부 위치 기준)
  const keyOverDx = LEDGER_L + LEDGER_W / 2 - (KEY_L + KEY_W / 2);
  const keyOverDy = -((LEDGER_B + LEDGER_W / 2) - (KEY_B + keyH / 2));
  // 열쇠를 드래그해서 장부 위에 놓으면 장부 구멍에 넣는다. 빗나가면 제자리로 돌아온다.
  const keyPan = PanResponder.create({
    onStartShouldSetPanResponder: () => waitKind === 'key',
    onMoveShouldSetPanResponder: () => waitKind === 'key',
    onPanResponderMove: Animated.event([null, { dx: keyPos.x, dy: keyPos.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, gs) => {
      if (keyTaken) return;
      const cx = KEY_L + KEY_W / 2 + gs.dx;
      const cyB = KEY_B + keyH / 2 - gs.dy;
      const lx = LEDGER_L + LEDGER_W / 2;
      const lyB = LEDGER_B + LEDGER_W / 2;
      if (Math.abs(cx - lx) < LEDGER_W * 0.7 && Math.abs(cyB - lyB) < LEDGER_W * 0.7) {
        setKeyTaken(true);
        runKeyInsert(() => complete('key'));
      } else {
        Animated.spring(keyPos, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(keyPos, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
    },
  });

  // 손수건을 드래그해서 하랑이 위에 놓으면 준다. 빗나가면 제자리로 돌아온다.
  const HANKY_W = W * 0.22;
  const HANKY_H = HANKY_W * TALL;
  const HANKY_L = W * 0.66;
  const HANKY_B = H * 0.17;
  const hankyPan = PanResponder.create({
    onStartShouldSetPanResponder: () => waitKind === 'hanky' && !hankyTaken,
    onMoveShouldSetPanResponder: () => waitKind === 'hanky' && !hankyTaken,
    onPanResponderMove: Animated.event([null, { dx: hankyPos.x, dy: hankyPos.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, gs) => {
      const cx = HANKY_L + HANKY_W / 2 + gs.dx;
      const cyB = HANKY_B + HANKY_H / 2 - gs.dy;
      // 하랑이 그림 위에 놓였는지 (그림 둘레 16px까지 넉넉히 본다)
      const hit =
        cx >= (W - stage) / 2 - 16 && cx <= (W + stage) / 2 + 16 && cyB >= spriteBottom - 16 && cyB <= spriteBottom + stage + 16;
      if (hit) {
        setHankyTaken(true);
        // 하랑이에게 건네듯 천천히 사라진 뒤 다음 줄로 넘어간다
        Animated.timing(hankyA, { toValue: 0, duration: 450, useNativeDriver: true }).start(() => {
          setHankyOn(false);
          setTimeout(() => complete('hanky'), 900);
        });
      } else {
        Animated.spring(hankyPos, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(hankyPos, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
    },
  });

  // 열쇠를 장부 구멍에 넣는다: 열쇠가 장부로 들어가고, 장부는 가운데로 옮겨 흔들린 뒤 반짝이며 열린다
  // 먼저 열쇠를 장부 구멍 위에 겹쳐 놓고, 장부와 열쇠가 겹친 채로 함께 가운데로 옮겨 간다
  const runKeyInsert = (done: () => void) => {
    const rot = (v: number) => Animated.timing(ledgerRot, { toValue: v, duration: 160, useNativeDriver: true });
    const moveTiming = { duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: true };
    Animated.sequence([
      // 1) 열쇠를 장부 위로 옮긴다 (장부는 제자리)
      Animated.timing(keyPos, { toValue: { x: keyOverDx, y: keyOverDy }, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      // 2) 장부와 열쇠가 같은 거리만큼 동시에 가운데로 간다. 열쇠는 장부 안으로 줄어든다
      Animated.parallel([
        Animated.timing(keyPos, { toValue: { x: keyOverDx + ledgerDx, y: keyOverDy + ledgerDy }, ...moveTiming }),
        Animated.timing(keyS, { toValue: 0.3, ...moveTiming }),
        Animated.timing(ledgerX, { toValue: ledgerDx, ...moveTiming }),
        Animated.timing(ledgerY, { toValue: ledgerDy, ...moveTiming }),
      ]),
      // 천천히, 크게 흔들린다
      Animated.sequence([rot(1), rot(-1), rot(0.8), rot(-0.8), rot(0.5), rot(-0.5), rot(0)]),
      Animated.delay(200),
    ]).start(() => {
      setKeyOn(false);
      setLedger('open');
      // 장부가 커지는 동안, 흰 반짝임이 모두 지나갈 때까지 기다린 뒤 다음으로 넘어간다
      Animated.parallel([
        Animated.timing(ledgerS, { toValue: OPEN_SCALE, duration: 600, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
        Animated.delay(SPARKLE_MS),
      ]).start(done);
      // 흰 반짝임을 하나씩 두 번 번쩍이게 한다
      whiteVals.forEach((v) => v.setValue(0));
      Animated.stagger(
        130,
        whiteVals.map((v) =>
          Animated.sequence([
            Animated.timing(v, { toValue: 1, duration: 260, useNativeDriver: true }),
            Animated.timing(v, { toValue: 0.45, duration: 380, useNativeDriver: true }),
            Animated.timing(v, { toValue: 1, duration: 220, useNativeDriver: true }),
            Animated.timing(v, { toValue: 0, duration: 600, useNativeDriver: true }),
          ])
        )
      ).start();
    });
  };

  // 장면 전환: 검게 됐다가 중간에 내용을 바꾸고 다시 밝아진다
  const runBlack = (mid: () => void) => {
    // 페이드 아웃·인을 천천히 (이전 500/600ms → 900/1100ms)
    Animated.timing(blackA, { toValue: 1, duration: 900, useNativeDriver: true }).start(() => {
      mid();
      Animated.sequence([
        Animated.delay(400),
        Animated.timing(blackA, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ]).start();
    });
  };

  // 줄의 연출을 실행하고 그 줄로 간다. 첫 줄이면 장면의 소품과 카드를 먼저 내린다 (열쇠는 keepKey 장면에서 남긴다).
  const applyLine = (nsi: number, nli: number) => {
    const sc = TUTORIAL_SCENES[nsi];
    const cur = sc.lines[nli];
    if (nli === 0) {
      setSpriteOn(!sc.hideSprite);
      setAppleOn(false);
      setHankyOn(false);
      if (!sc.keepKey) setKeyOn(false);
      setOverlay({});
      setBg(cur.bg ?? 'alley');
    } else if (cur.bg) {
      setBg(cur.bg);
    }
    if (cur.p) setPose(cur.p);
    // 장부는 장면이 바뀌면 내려간다 (keepLedger 장면은 남긴다). 검은 전환에서는 장부를 내린다.
    if (nli === 0 && !sc.keepLedger) setLedger('none');
    (cur.a ?? []).forEach((a) => {
      if (a === 'apple-in') { setAppleOn(true); setAppleTaken(false); runApple(); }
      if (a === 'sprite-in') {
        setSpriteOn(true);
        setHold(true);
        runSpriteIn();
        // 시간차 뒤에 걷기 시작하고, 도착하면 걷기를 멈추고 대사를 보여 준다
        setTimeout(() => setWalking(true), SPRITE_DELAY);
        setTimeout(() => {
          setHold(false);
          setWalking(false);
        }, SPRITE_DELAY + SPRITE_MS);
      }
      if (a === 'hanky-in') {
        setHankyOn(true);
        setHankyTaken(false);
        hankyPos.setValue({ x: 0, y: 0 });
      }
      if (a === 'key-fade') {
        setKeyOn(true);
        keyPos.setValue({ x: 0, y: 0 });
        keyS.setValue(1);
        setKeyTaken(false);
        runKeyFade();
        // 열쇠가 다 나타난 뒤에 "열쇠?!" 대사를 보여 준다
        setHold(true);
        setTimeout(() => setHold(false), KEY_DELAY + 700);
      }
      if (a === 'ledger-closed') {
        ledgerS.setValue(1);
        ledgerX.setValue(0);
        ledgerY.setValue(0);
        ledgerRot.setValue(0);
        setLedger('closed');
      }
      if (a === 'card') setOverlay((o) => ({ ...o, card: true }));
      if (a === 'input' && !isReplay) setOverlay((o) => ({ ...o, input: true }));
      if (a === 'preview') setOverlay((o) => ({ ...o, preview: true }));
      if (a.startsWith('route-')) setOverlay((o) => ({ ...o, routeCount: Number(a.slice(6)) }));
    });
    // 다시 보기에서는 이름 입력을 기다리지 않는다
    setWait(isReplay && cur.w === 'input' ? null : (cur.w ?? null));
    setSi(nsi);
    setLi(nli);
  };

  const enterLine = (nsi: number, nli: number) => {
    const cur = TUTORIAL_SCENES[nsi].lines[nli];
    if (cur.a?.includes('fade-black')) {
      // 장부는 검은 막이 올라오기 전에 바로 내린다
      setLedger('none');
      // 검은 막이 올라간 뒤 바로 대사를 띄우지 않는다. 화면이 밝아질 때까지 잠깐 기다렸다가 보여 준다
      runBlack(() => {
        applyLine(nsi, nli);
        setHold(true);
        setTimeout(() => setHold(false), BLACK_TO_DIALOG_MS);
      });
    } else {
      applyLine(nsi, nli);
    }
  };

  // 처음 화면에서 능금 굴러오기를 한 번 시작한다 (애니메이션 값만 다룬다)
  // 걷는 중에는 프레임을 바꿔 가며 발을 움직인다
  useEffect(() => {
    if (!walking) return;
    const id = setInterval(() => setWalkFrame((f) => (f + 1) % WALK.length), 140);
    return () => clearInterval(id);
  }, [walking]);

  // 대사창이 소리치듯 튀어나온다: 살짝 커졌다가 줄고, 좌우로 흔들린다
  const runDialogPop = () => {
    dialogS.setValue(0.6);
    dialogX.setValue(0);
    const shake = (v: number) => Animated.timing(dialogX, { toValue: v, duration: 80, useNativeDriver: true });
    // 진폭이 점점 줄어드는 흔들림 (약 1.2초)
    const amps = [10, -10, 9, -9, 8, -7, 6, -5, 4, -3, 2, -1, 0];
    Animated.parallel([
      Animated.sequence([
        Animated.timing(dialogS, { toValue: 1.08, duration: 160, useNativeDriver: true }),
        Animated.timing(dialogS, { toValue: 1, duration: 120, useNativeDriver: true }),
      ]),
      Animated.sequence(amps.map(shake)),
    ]).start();
  };

  // 능금이 다 굴러온 뒤에 대사창을 띄우고 첫 대사를 보여 준다
  useEffect(() => {
    // 능금은 시작하고 조금 있다가 굴러 들어온다 (APPLE_START_MS)
    const start = setTimeout(() => {
      setAppleOn(true);
      runApple();
    }, APPLE_START_MS);
    const t = setTimeout(() => {
      setHold(false);
      setDialogOn(true);
      runDialogPop();
    }, APPLE_START_MS + APPLE_MS);
    return () => {
      clearTimeout(start);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const advance = () => {
    if (li < scene.lines.length - 1) enterLine(si, li + 1);
    else if (!lastScene) enterLine(si + 1, 0);
  };

  const complete = (kind: Wait) => {
    if (waitKind === kind) advance();
  };

  const onDialogPress = () => {
    // 출력 중이거나 기다리는 중에 대사창을 누르면 연출을 건너뛰고 이 대사를 전부 보여 준다
    if (!done) {
      setHold(false);
      setTyping({ key: text, n: text.length });
      return;
    }
    if (waitKind || ending) return;
    if (isFinal) {
      finishWithFade();
      return;
    }
    advance();
  };

  // 끝도 바로 끊지 않고 검게 사라진 뒤 나간다
  const finishWithFade = () => {
    setEnding(true);
    Animated.timing(blackA, { toValue: 1, duration: 900, useNativeDriver: true }).start(() => onFinish());
  };

  // 스킵 확인: 이름·나이대를 아직 안 정했으면 입력 화면을 띄우고, 정하면 나간다. 다시 보기는 바로 나간다.
  const confirmSkip = () => {
    setAskSkip(false);
    if (!isReplay && needsSetup) {
      setSkipping(true);
      setWait(null);
      setOverlay((o) => ({ ...o, input: true }));
      return;
    }
    finishWithFade();
  };

  const submitName = async (skip: boolean) => {
    if (!ageSel) {
      setInputError('나이대를 골라 주세요');
      return;
    }
    let nick: string | null = null;
    if (!skip) {
      const raw = nameRef.current;
      // 아무것도 쓰지 않고 확인을 누르면 "길동무"로 저장되지 않게, 입력하거나 건너뛰라고 알려 준다
      if (raw.trim() === '') {
        setInputError('이름을 입력하거나, 건너뛰기를 눌러 주세요.');
        return;
      }
      // 한글 자모만 남아 있으면 글자가 덜 완성된 것이다
      if (/[ㄱ-ㅎㅏ-ㅣ]/.test(raw)) {
        setInputError('글자를 완성해서 입력해 주세요.');
        return;
      }
      const c = checkNickname(raw);
      if (!c.ok) {
        setInputError(`닉네임은 한글, 영문, 숫자, 밑줄로 ${NICKNAME_MIN}~${NICKNAME_MAX}자까지 쓸 수 있어요.`);
        return;
      }
      nick = c.value;
    }
    setSaving(true);
    setInputError(null);
    const r = await save(nick, ageSel);
    setSaving(false);
    if (!r.ok) {
      setInputError(r.error);
      return;
    }
    setSkipped(nick === null);
    setResolvedName(nick);
    setOverlay((o) => ({ ...o, input: false }));
    if (skipping) finishWithFade();
    else complete('input');
  };

  // 장면 위 안내 손: 할 일을 그 물건 위에서 직접 보여 준다 (2026-12-03 사용자 요청, 팀 확인 전)
  //  - 능금: 능금 위를 콕 누르고, 누른 자리에 동그라미가 퍼진다
  //  - 손수건: 손수건에서 하랑이까지 끌어 옮긴다 / 열쇠: 열쇠에서 장부까지 끌어 옮긴다
  // 좌표는 장면과 같이 화면 바닥 기준(bottom)이다. 원본 물건을 이미 옮겼으면 손을 감춘다
  const guide: { kind: 'tap' | 'drag'; from: [number, number]; to: [number, number] } | null =
    !done || showGo
      ? null
      : waitKind === 'apple' && appleOn && !appleTaken
        ? (() => {
            const c: [number, number] = [W * 0.4 + (W * APPLE_W) / 2, H * APPLE_BOTTOM - 25 + (W * APPLE_W) / 2];
            return { kind: 'tap', from: c, to: c };
          })()
        : waitKind === 'hanky' && hankyOn && !hankyTaken
          ? { kind: 'drag', from: [HANKY_L + HANKY_W / 2, HANKY_B + HANKY_H / 2], to: [W / 2, spriteBottom + stage / 2] }
          : waitKind === 'key' && keyOn && !keyTaken
            ? { kind: 'drag', from: [KEY_L + KEY_W / 2, KEY_B + keyH / 2], to: [LEDGER_L + LEDGER_W / 2, LEDGER_B + LEDGER_W / 2] }
            : null;
  const guideKey = guide ? `${guide.kind}${waitKind}` : '';
  useEffect(() => {
    if (!guideKey) return;
    guideA.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(guideA, { toValue: 1, duration: guideKey.startsWith('tap') ? 1100 : 1700, easing: Easing.linear, useNativeDriver: true }),
        Animated.delay(350),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [guideKey, guideA]);

  const hint = waitKind ? WAIT_HINT[waitKind] : null;
  const handMove =
    hint?.move === 'drag'
      ? [{ translateX: handA.interpolate({ inputRange: [0, 1], outputRange: [-6, 10] }) }, { rotate: '-10deg' }]
      : hint?.move === 'write'
        ? [{ rotate: handA.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '14deg'] }) }]
        : [
            { translateY: handA.interpolate({ inputRange: [0, 1], outputRange: [-5, 3] }) },
            { scale: handA.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] }) },
          ];

  return (
    <View style={styles.root} onLayout={(e) => setRootH(e.nativeEvent.layout.height)}>
      {isHome ? (
        <Image
          source={BG_HOME}
          style={bgFit(BG_SIZE.home, W, H)}
          resizeMode="stretch"
        />
      ) : (
        // 그늘 배경은 한 단계 키워서 하랑이가 상대적으로 작아 보이게 한다 (가운데 기준)
        <Image
          source={bg === 'shade' ? BG_SHADE : BG_ALLEY}
          // 그늘: 1.6배로 키우고, 그림의 맨 아래(바닥 길)가 화면 바닥에 오게 한다. 바닥이 잘리지 않게 아래에 맞춘다
          style={bg === 'shade' ? bgFit(BG_SIZE.shade, W, H, 1.6) : bgFit(BG_SIZE.alley, W, H)}
          resizeMode="stretch"
        />
      )}

      {/* 하랑이: 포즈가 바뀌어도 같은 정사각 상자, 아래 가운데에 맞춘다 (발 기준 정렬은 pose 그림에 이미 들어 있다) */}
      {spriteOn && (
        <Animated.Image
          source={walking ? WALK[walkFrame] : POSE[pose]}
          style={{
            position: 'absolute',
            width: stage,
            height: stage,
            left: (W - stage) / 2,
            bottom: spriteBottom,
            transform: [{ translateX: spriteX }, { scaleX: walking ? -1 : 1 }],
          }}
          resizeMode="contain"
        />
      )}

      {appleOn && (
        <Pressable
          onPress={() => {
            if (appleTaken) return;
            setAppleTaken(true);
            Animated.timing(appleA, { toValue: 0, duration: 450, useNativeDriver: true }).start(() => {
              setAppleOn(false);
              complete('apple');
            });
          }}
          style={[styles.item, { left: W * 0.4, bottom: H * APPLE_BOTTOM - 25, width: W * APPLE_W, height: W * APPLE_W }]}
        >
          <Animated.Image
            source={ITEM_APPLE}
            style={{
              width: W * APPLE_W,
              height: W * APPLE_W,
              opacity: appleA,
              transform: [
                { translateX: appleX.interpolate({ inputRange: [0, 1], outputRange: [0, W * 0.9] }) },
                { translateY: appleY },
                { rotate: appleX.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-900deg'] }) },
              ],
            }}
          />
        </Pressable>
      )}

      {hankyOn && done && (
        <Animated.View
          {...hankyPan.panHandlers}
          style={[
            styles.item,
            { left: HANKY_L, bottom: HANKY_B, width: HANKY_W, height: HANKY_H, zIndex: 5, transform: hankyPos.getTranslateTransform() },
          ]}
        >
          <Animated.Image
            source={ITEM_HANKY}
            style={{ width: HANKY_W, height: HANKY_H, opacity: hankyA }}
            resizeMode="contain"
          />
        </Animated.View>
      )}

      {keyOn && (
        <Animated.View
          {...keyPan.panHandlers}
          style={[
            styles.item,
            {
              left: KEY_L,
              bottom: KEY_B,
              width: KEY_W,
              height: keyH,
              zIndex: 5,
              transform: [{ translateX: keyPos.x }, { translateY: keyPos.y }, { scale: keyS }],
            },
          ]}
        >
          <Animated.Image
            source={ITEM_KEY}
            style={{ width: KEY_W, height: keyH, opacity: keyA }}
            resizeMode="contain"
          />
        </Animated.View>
      )}

      {ledger !== 'none' && (
        <Animated.View
          style={[
            styles.item,
            {
              left: LEDGER_L,
              bottom: LEDGER_B,
              zIndex: 1,
              width: LEDGER_W,
              height: LEDGER_W,
              transform: [
                { translateX: ledgerX },
                { translateY: ledgerY },
                { rotate: ledgerRot.interpolate({ inputRange: [-1, 1], outputRange: ['-6deg', '6deg'] }) },
                { scale: ledgerS },
              ],
            },
          ]}
          pointerEvents="none"
        >
          <Image
            source={ledger === 'open' ? LEDGER_OPEN : LEDGER_CLOSED}
            style={{ width: LEDGER_W, height: LEDGER_W }}
            resizeMode="contain"
          />
        </Animated.View>
      )}

      {/* 장부가 열릴 때 흰 픽셀 반짝임 (노란 반짝임은 쓰지 않는다) */}
      {ledger === 'open' &&
        WHITE_SPARKS.map((sp, i) => {
          const w = sp.grid[0].length * sp.cell;
          const h = sp.grid.length * sp.cell;
          return (
            <Animated.View
              key={`w${i}`}
              style={{
                position: 'absolute',
                left: W / 2 + sp.dx * SPARKLE_SPREAD * LEDGER_W * OPEN_SCALE - w / 2,
                bottom: OPEN_B + LEDGER_W / 2 + sp.dy * SPARKLE_SPREAD * LEDGER_W * OPEN_SCALE - h / 2,
                opacity: whiteVals[i],
                transform: [{ scale: whiteVals[i].interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.15] }) }],
              }}
              pointerEvents="none"
            >
              <PixelSprite grid={sp.grid} cell={sp.cell} tint="#ffffff" />
            </Animated.View>
          );
        })}

      {guide && (() => {
        // 👆 그림의 손가락 끝(위 가운데)이 물건 가운데에 오도록 손 상자를 놓는다
        const HAND = 40;
        const [fx, fy] = guide.from;
        const dx = guide.to[0] - fx;
        const dy = -(guide.to[1] - fy); // 화면 아래 기준 → 위에서 아래 방향
        const handStyle =
          guide.kind === 'tap'
            ? {
                opacity: 1,
                transform: [
                  { translateY: guideA.interpolate({ inputRange: [0, 0.35, 0.5, 0.75, 1], outputRange: [-16, 0, 0, -16, -16] }) },
                  { scale: guideA.interpolate({ inputRange: [0, 0.35, 0.5, 0.75, 1], outputRange: [1, 0.88, 0.88, 1, 1] }) },
                ],
              }
            : {
                opacity: guideA.interpolate({ inputRange: [0, 0.12, 0.82, 0.95, 1], outputRange: [0, 1, 1, 0, 0] }),
                transform: [
                  { translateX: guideA.interpolate({ inputRange: [0, 0.22, 0.8, 1], outputRange: [0, 0, dx, dx] }) },
                  { translateY: guideA.interpolate({ inputRange: [0, 0.22, 0.8, 1], outputRange: [0, 0, dy, dy] }) },
                  { scale: guideA.interpolate({ inputRange: [0, 0.12, 0.22, 1], outputRange: [1, 1, 0.88, 0.88] }) },
                ],
              };
        return (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 15 }]}>
            {/* 누른 자리에 퍼지는 동그라미 (누르기: 물건 위, 끌기: 출발점) */}
            <Animated.View
              style={[
                styles.guideRing,
                {
                  left: fx - 22,
                  bottom: fy - 22,
                  opacity: guideA.interpolate({
                    inputRange: guide.kind === 'tap' ? [0, 0.35, 0.8, 1] : [0, 0.12, 0.4, 1],
                    outputRange: [0, 0.9, 0, 0],
                  }),
                  transform: [
                    {
                      scale: guideA.interpolate({
                        inputRange: guide.kind === 'tap' ? [0, 0.35, 0.8, 1] : [0, 0.12, 0.4, 1],
                        outputRange: [0.4, 0.4, 1.5, 1.5],
                      }),
                    },
                  ],
                },
              ]}
            />
            <Animated.View style={[{ position: 'absolute', left: fx - HAND / 2, bottom: fy - HAND, width: HAND, height: HAND }, handStyle]}>
              <Text maxFontSizeMultiplier={1} style={styles.guideHand}>👆</Text>
            </Animated.View>
          </View>
        );
      })()}

      {overlay.card && (
        <Animated.View style={[styles.overlayTop, { top: insets.top + 60, opacity: cardA }]}>
          <View style={[styles.card, pxBox(COLOR.cream, COLOR.shade)]}>
            <View style={styles.weatherRow}>
              <PixelIcon name="heat" color={COLOR.red} cell={2} />
              <Text style={styles.cardTitle}>오늘의 날씨 · 폭염</Text>
            </View>
            <Text style={styles.cardBody}>그늘에서 쉬어 가요</Text>
          </View>
        </Animated.View>
      )}

      {overlay.preview && (
        <Animated.View style={[styles.overlayTop, { top: insets.top + 60, opacity: cardA }]}>
          <View style={[styles.card, pxBox(COLOR.cream, COLOR.shade)]}>
            <Text style={styles.cardTitle}>오늘의 빈 칸</Text>
            <Text style={styles.cardBody}>아직 아무도 걷지 않은 칸</Text>
          </View>
        </Animated.View>
      )}

      {!!overlay.routeCount && (
        <View style={[styles.routeWrap, { top: insets.top + H * 0.15, left: W * 0.2, width: W * 0.6 }]}>
          {CARD_TITLES.slice(0, overlay.routeCount).map((title, i) => (
            <Animated.View key={title} style={{ opacity: cardVals[i] }}>
              <View style={[styles.routeCard, pxBox(COLOR.paper, COLOR.shade)]}>
                <View style={styles.routeNum}>
                  <Text style={styles.routeNumText}>{i + 1}</Text>
                </View>
                <Text style={styles.routeTitle}>{title}</Text>
              </View>
            </Animated.View>
          ))}
        </View>
      )}

      {overlay.input && (
        <View style={styles.center} pointerEvents="box-none">
          <View style={[styles.card, styles.inputCard, pxBox(COLOR.paper, COLOR.shade)]}>
            <Text style={styles.label}>이름 (호칭)</Text>
            <Text style={styles.note}>비워 두면 “길동무”로 불러요.</Text>
            <TextInput
              value={nameInput}
              onChangeText={(t) => { nameRef.current = t; setNameInput(t); setInputError(null); }}
              placeholder={`${NICKNAME_MIN}~${NICKNAME_MAX}자`}
              placeholderTextColor={COLOR.muted}
              maxLength={NICKNAME_MAX}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.input, pxBox(COLOR.paper, COLOR.shade)]}
            />
            <Text style={styles.note}>닉네임은 한글, 영문, 숫자, 밑줄로 {NICKNAME_MIN}~{NICKNAME_MAX}자까지 쓸 수 있어요.</Text>
            <Text style={[styles.label, { marginTop: 10 }]}>나이대</Text>
            <Text style={styles.note}>길을 고를 때 참고해요. 내 정보에서 바꿀 수 있어요.</Text>
            <View style={styles.chips}>
              {AGE_OPTIONS.map((o) => (
                <Chip
                  key={o.value}
                  label={o.label}
                  selected={ageSel === o.value}
                  onPress={() => { setAgeSel(o.value); setInputError(null); }}
                  style={styles.ageChip}
                  textStyle={styles.ageChipText}
                />
              ))}
            </View>
            {inputError && <PxMessage tone="error">{inputError}</PxMessage>}
            <View style={styles.row}>
              <View style={styles.half}>
                <PxButton label="건너뛰기" variant="sub" onPress={() => submitName(true)} disabled={saving} />
              </View>
              <View style={styles.half}>
                <PxButton label={saving ? '저장하는 중...' : '확인'} onPress={() => submitName(false)} disabled={saving} />
              </View>
            </View>
          </View>
        </View>
      )}

      {/* 스킵: 화면 우측 상단. 입력 화면이나 끝나는 중에는 숨긴다 */}
      {!overlay.input && !ending && (
        <Pressable
          onPress={() => setAskSkip(true)}
          style={({ pressed }) => [styles.skipBtn, pxBox(COLOR.paper, COLOR.shade), { top: insets.top + 8 }, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.skipText}>스킵</Text>
        </Pressable>
      )}

      {/* 스킵 확인 팝업 */}
      {askSkip && (
        <View style={styles.dimAll}>
          <View style={[styles.card, styles.skipCard, pxBox(COLOR.paper, COLOR.shade)]}>
            <Text style={styles.cardTitle}>튜토리얼을 건너뛸까요?</Text>
            <Text style={styles.note}>
              {!isReplay && needsSetup ? '건너뛰면 이름과 나이대만 정하고 시작해요.' : '건너뛰면 바로 나가요.'}
            </Text>
            <View style={styles.row}>
              <View style={styles.half}>
                <PxButton label="취소" variant="sub" onPress={() => setAskSkip(false)} />
              </View>
              <View style={styles.half}>
                <PxButton label="확인" onPress={confirmSkip} />
              </View>
            </View>
          </View>
        </View>
      )}

      {!overlay.input && dialogOn && (
        <Animated.View
          style={[
            styles.dialogWrap,
            { bottom: insets.bottom + DEV_FAKE_NAV + 14, transform: [{ translateX: dialogX }, { scale: dialogS }] },
          ]}
        >
        <Pressable
          onPress={onDialogPress}
          style={[styles.dialog, pxBox(COLOR.cream, COLOR.shade)]}
        >
          {/* 이름표는 대사와 같은 순간에 뜬다 (기다리는 동안은 숨김) */}
          {!hold && (
          <View style={styles.nameTag}>
            <Text style={styles.nameText}>{line.n === '???' ? '???' : '하랑이'}</Text>
          </View>
          )}
          <Text style={styles.text}>{hold ? '' : text.slice(0, typed)}</Text>
          {showGo ? (
            <View style={styles.goRow}>
              <PxButton label="같이 가자" onPress={advance} />
            </View>
          ) : waitKind ? (
            done &&
            hint && (
              <View style={styles.hintRow}>
                <Animated.View style={{ transform: handMove }}>
                  <Text style={styles.hintHand}>{hint.hand}</Text>
                </Animated.View>
                <Animated.View style={{ opacity: pulseA.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }), flexShrink: 1 }}>
                  <Text style={styles.hint}>{hint.text}</Text>
                </Animated.View>
              </View>
            )
          ) : (
            <View style={styles.nextRow}>
              {iconOn && <Text style={styles.nextText}>다음</Text>}
              {iconOn && (
                <Animated.Image
                  source={NEXT_ICON}
                  style={[
                    styles.nextIcon,
                    {
                      opacity: pulseA.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
                      transform: [{ translateY: pulseA.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
                    },
                  ]}
                  resizeMode="contain"
                />
              )}
            </View>
          )}
        </Pressable>
        </Animated.View>
      )}

      {DEV_FAKE_NAV > 0 && (
        <View pointerEvents="none" style={[styles.fakeNav, { height: DEV_FAKE_NAV }]}>
          <View style={styles.fakeNavPill} />
        </View>
      )}

      {/* 장면 전환용 검은 막 (맨 위, 터치는 막지 않는다) */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: blackA }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#222', overflow: 'hidden' },
  item: { position: 'absolute' },
  overlayTop: { position: 'absolute', left: 20, right: 20 },
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  // 스킵 버튼: 우측 상단 작은 칸
  skipBtn: { position: 'absolute', right: 12, zIndex: 20, paddingVertical: 6, paddingHorizontal: 12 },
  skipText: { fontSize: 13, fontWeight: '800', color: COLOR.ink },
  // 확인 팝업 덮개와 카드 (화면 전체를 어둡게 덮고 가운데 카드)
  dimAll: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 30, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  skipCard: { width: '100%', gap: 10 },
  inputCard: { width: '100%' },
  card: { padding: 14, gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: COLOR.ink, marginBottom: 4 },
  weatherRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  // 길 안내 카드: 화면 위쪽 가로 폭을 채우고, 카드 사이 간격은 10
  // 가운데 정렬: 폭은 화면의 60% (위치는 JSX에서 W로 잡는다)
  routeWrap: { position: 'absolute', gap: 10 },
  routeCard: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 10 },
  routeNum: { width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, borderColor: COLOR.ink, backgroundColor: COLOR.red, alignItems: 'center', justifyContent: 'center' },
  routeNumText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  routeTitle: { fontSize: 15, fontWeight: '800', color: COLOR.ink },
  cardBody: { fontSize: 13, color: COLOR.ink, lineHeight: 19 },
  label: { fontSize: 15, fontWeight: '800', color: COLOR.ink },
  note: { fontSize: 12.5, color: COLOR.muted, lineHeight: 18 },
  input: { fontSize: 16, color: COLOR.ink, paddingHorizontal: 12, paddingVertical: 10, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 6 },
  ageChip: { width: '31.5%' },
  ageChipText: { fontSize: 14 },
  row: { flexDirection: 'row', gap: 10, marginTop: 6 },
  half: { flex: 1 },
  dialogWrap: { position: 'absolute', left: 12, right: 12 },
  // 높이는 고정 (DIALOG_H). 대사가 길어도 창 크기는 그대로다
  dialog: { height: DIALOG_H, padding: 14, paddingBottom: 12 },
  nameTag: { alignSelf: 'flex-start', backgroundColor: COLOR.red, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 6, marginBottom: 6 },
  nameText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  text: { fontSize: 15, lineHeight: 23, color: COLOR.ink, minHeight: 23 },
  // 안내: 대사 아래 오른쪽. 글자 12 → 14로 키우고 진하게 (2026-12-03 사용자 요청)
  hintRow: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 'auto', paddingTop: 6 },
  hintHand: { fontSize: 20 },
  hint: { fontSize: 14, fontWeight: '700', color: COLOR.beam },
  // 다음 아이콘은 대사창 안쪽 우측 하단에 붙는다 (테두리에 걸리지 않게)
  // 대사 아래 오른쪽에 차례로 놓는다 (예전에는 칸 바닥에 고정해서 긴 대사와 겹쳤다)
  nextRow: { alignSelf: 'flex-end', marginTop: 'auto', height: 40, marginBottom: -4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  nextText: { fontSize: 13, fontWeight: '800', color: COLOR.muted },
  nextIcon: { width: 40, height: 40 },
  // 같이 가자 버튼은 대사창 안쪽 아래에 가로로 채운다
  // 장면 위 안내 손과 동그라미
  guideRing: { position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: '#fff', backgroundColor: 'rgba(255,255,255,0.25)' },
  guideHand: { fontSize: 32, lineHeight: 40, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 2 },
  // 개발용 가짜 네비게이션 바 (DEV_FAKE_NAV)
  fakeNav: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center' },
  fakeNavPill: { width: 110, height: 5, borderRadius: 3, backgroundColor: '#fff' },
  goRow: { alignSelf: 'flex-end', marginTop: 'auto', width: 170 },
});
