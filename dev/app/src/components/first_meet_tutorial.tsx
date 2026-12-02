// 첫 만남 튜토리얼 화면 (로그인 직후, 프로필이 없을 때 한 번). 대본은 lib/tutorial_script.ts, 목업은 storyboard/tutorial_first_meet_mockup_v1.html
//
// 흐름: 능금 굴러옴 → 하랑이 등장·자기소개 → 손수건 → 열쇠로 장부 열기 → 그늘 → 이름·나이대 입력 → 청함 → 머무르는 곳 소개
// 입력 화면에서 [확인]을 누르면 프로필을 저장한다. 저장 뒤에도 튜토리얼은 끝까지 간다 (_layout.tsx Gate가 /tutorial은 건드리지 않는다).
// 이름을 건너뛰면 닉네임 없이 저장하고, 화면에서는 "길동무"로 부른다 (profile.ts DEFAULT_NICKNAME).
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  ImageSourcePropType,
  PanResponder,
  Pressable,
  useWindowDimensions,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PxButton, PxMessage } from './auth_ui';
import { APP_MAX_WIDTH } from './phone_column';
import { Chip } from './chip';
import { PixelIcon } from './pixel_icons';
import { AGE_OPTIONS } from '../lib/labels';
import { checkNickname, NICKNAME_MAX, NICKNAME_MIN } from '../lib/profile';
import type { AgeGroup } from '../lib/server_api';
import { TUTORIAL_SCENES, type Pose, type Wait } from '../lib/tutorial_script';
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
const APPLE_START_MS = 1000;
// 하랑이 등장 이동 시간 (ms). 이전 700의 2배. 끝난 뒤에 대사가 뜬다
const SPRITE_MS = 1400;
// 능금을 누른 뒤 하랑이가 나오기까지 기다리는 시간 (ms). 겹치지 않게 시간차를 둔다
const SPRITE_DELAY = 800;
// 열쇠가 나타나기까지 기다리는 시간 (ms). 대사가 끝난 뒤에 페이드인
const KEY_DELAY = 1300;
// 대사 고정 높이
const DIALOG_H = 120;

type Overlay = { card?: boolean; input?: boolean; preview?: boolean; cards3?: boolean };
export type SaveResult = { ok: true } | { ok: false; error: string };

const WAIT_HINT: Record<Wait, string> = {
  apple: '👆 굴러온 능금을 눌러 주세요',
  hanky: '👆 손수건을 눌러 주세요',
  key: '✋ 열쇠를 장부 위로 끌어다 놓아 주세요',
  input: '✍ 이름과 나이대를 고르고 확인을 눌러 주세요',
};

export function FirstMeetTutorial({
  save,
  onFinish,
  replay,
}: {
  save: (nickname: string | null, ageGroup: AgeGroup) => Promise<SaveResult>;
  onFinish: () => void;
  // 내 정보에서 다시 볼 때: 이름 입력 없이 저장된 호칭을 쓴다 (nickname이 null이면 "길동무")
  replay?: { nickname: string | null };
}) {
  const isReplay = !!replay;
  const insets = useSafeAreaInsets();
  // 폰 화면 크기: 앱 폭(최대 430)과 창 높이. 웹에서도 PhoneColumn과 같은 칸이 된다 (onLayout은 웹에서 창 폭을 돌려줘서 쓰지 않는다)
  const win = useWindowDimensions();
  const W = Math.min(win.width, APP_MAX_WIDTH);
  const H = win.height;

  // 처음 상태는 첫 장면의 첫 줄 (능금이 굴러 들어오기 전: 하랑이는 아직 없다)
  const [si, setSi] = useState(0);
  const [li, setLi] = useState(0);
  const [waitKind, setWait] = useState<Wait | null>(TUTORIAL_SCENES[0].lines[0].w ?? null);
  const [pose, setPose] = useState<Pose>('calm');
  const [spriteOn, setSpriteOn] = useState(!TUTORIAL_SCENES[0].hideSprite);
  const [bg, setBg] = useState<'alley' | 'home' | 'shade'>('alley');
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
  // 손수건을 이미 준 뒤에는 다시 눌려도 한 번만 처리한다
  const [hankyTaken, setHankyTaken] = useState(false);
  // 장부가 열릴 때 반짝임 (0→1 한 번)
  const [sparkA] = useState(() => new Animated.Value(0));
  // 하랑이 등장 때 걷는 프레임 (옆모습, 오른쪽을 보고 있어서 왼쪽으로 올 때 뒤집는다)
  const [walking, setWalking] = useState(false);
  const [walkFrame, setWalkFrame] = useState(0);
  const [blackA] = useState(() => new Animated.Value(0));
  const [pulseA] = useState(() => new Animated.Value(0));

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

  // 손수건은 대사가 끝난 뒤 0.5초 쉬었다가 페이드인한다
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
  // 반짝임이 퍼질 위치 (장부 중심 기준 px)
  const SPARKS: { dx: number; dy: number; size: number }[] = [
    { dx: -0.38, dy: 0.32, size: 18 },
    { dx: 0.36, dy: 0.36, size: 14 },
    { dx: -0.3, dy: -0.34, size: 12 },
    { dx: 0.32, dy: -0.3, size: 20 },
  ];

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
      sparkA.setValue(0);
      Animated.parallel([
        Animated.timing(ledgerS, { toValue: OPEN_SCALE, duration: 600, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
        Animated.timing(sparkA, { toValue: 1, duration: 1100, useNativeDriver: true }),
      ]).start(done);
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
      if (a === 'cards3') setOverlay((o) => ({ ...o, cards3: true }));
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
      runBlack(() => applyLine(nsi, nli));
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
    if (waitKind) return;
    if (isFinal) {
      onFinish();
      return;
    }
    advance();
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
    complete('input');
  };

  const hintText = waitKind ? WAIT_HINT[waitKind] : '';

  return (
    <View style={styles.root}>
      {isHome ? (
        <Image
          source={BG_HOME}
          style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}
          resizeMode="cover"
        />
      ) : (
        // 그늘 배경은 한 단계 키워서 하랑이가 상대적으로 작아 보이게 한다 (가운데 기준)
        <Image
          source={bg === 'shade' ? BG_SHADE : BG_ALLEY}
          style={
            bg === 'shade'
              ? { position: 'absolute', left: -W * 0.3, top: -H * 0.55, width: W * 1.6, height: H * 1.6 }
              : { position: 'absolute', left: 0, top: 0, width: W, height: H }
          }
          resizeMode="cover"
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
        <Pressable
          onPress={() => {
            if (hankyTaken) return;
            setHankyTaken(true);
            // 손수건을 주면 천천히 사라진 뒤 다음 줄로 넘어간다
            Animated.timing(hankyA, { toValue: 0, duration: 450, useNativeDriver: true }).start(() => {
              setHankyOn(false);
              // 손수건이 사라진 뒤 잠깐 쉬었다가 하랑이 대사가 나온다
              setTimeout(() => complete('hanky'), 900);
            });
          }}
          style={[styles.item, { left: W * 0.66, bottom: H * 0.17, width: W * 0.22, height: W * 0.22 * TALL }]}
        >
          <Animated.Image
            source={ITEM_HANKY}
            style={{ width: W * 0.22, height: W * 0.22 * TALL, opacity: hankyA }}
            resizeMode="contain"
          />
        </Pressable>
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

      {/* 장부가 열릴 때 반짝임 */}
      {ledger === 'open' &&
        SPARKS.map((s, i) => (
          <Animated.Text
            key={i}
            style={{
              position: 'absolute',
              left: W / 2 + s.dx * LEDGER_W * OPEN_SCALE - s.size / 2,
              bottom: OPEN_B + LEDGER_W / 2 + s.dy * LEDGER_W * OPEN_SCALE - s.size / 2,
              fontSize: s.size,
              color: '#ffd76a',
              opacity: sparkA.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] }),
              transform: [{ scale: sparkA.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.4, 1.3, 0.4] }) }],
            }}
            pointerEvents="none"
          >
            ✦
          </Animated.Text>
        ))}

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

      {overlay.cards3 && (
        <View style={[styles.overlayTop, { top: insets.top + 60, gap: 8 }]}>
          <View style={[styles.card, pxBox(COLOR.cream, COLOR.shade)]}>
            <Text style={styles.cardTitle}>1. 길 고르기</Text>
            <Text style={styles.cardBody}>하랑이에게 말을 걸어 날씨에 맞는 길을 골라요.</Text>
          </View>
          <View style={[styles.card, pxBox(COLOR.cream, COLOR.shade)]}>
            <Text style={styles.cardTitle}>2. 문 열고 출발</Text>
            <Text style={styles.cardBody}>길을 고른 뒤 문을 눌러 출발해요.</Text>
          </View>
          <View style={[styles.card, pxBox(COLOR.cream, COLOR.shade)]}>
            <Text style={styles.cardTitle}>3. 같이 걷기</Text>
            <Text style={styles.cardBody}>장소에 도착하면 인증하고, 장부에 한 칸을 채워요.</Text>
          </View>
          <View style={[styles.card, pxBox(COLOR.cream, COLOR.shade)]}>
            <Text style={styles.cardTitle}>4. 하루 끝</Text>
            <Text style={styles.cardBody}>오늘 걸은 길이 장부에 남으면 하루가 끝나요.</Text>
          </View>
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

      {!overlay.input && dialogOn && (
        <Animated.View
          style={[
            styles.dialogWrap,
            { bottom: insets.bottom + 14, transform: [{ translateX: dialogX }, { scale: dialogS }] },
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
              <PxButton label="같이 갈래요" onPress={advance} />
            </View>
          ) : waitKind ? (
            done && (
              <Animated.Text
                style={[
                  styles.hint,
                  {
                    opacity: pulseA.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
                    transform: [{ translateY: pulseA.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
                  },
                ]}
              >
                {hintText}
              </Animated.Text>
            )
          ) : (
            <View style={styles.nextRow}>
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
  inputCard: { width: '100%' },
  card: { padding: 14, gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: COLOR.ink, marginBottom: 4 },
  weatherRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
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
  dialog: { height: DIALOG_H, padding: 14, paddingBottom: 12 },
  nameTag: { alignSelf: 'flex-start', backgroundColor: COLOR.red, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 6, marginBottom: 6 },
  nameText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  text: { fontSize: 15, lineHeight: 23, color: COLOR.ink, minHeight: 46 },
  hint: { alignSelf: 'flex-end', fontSize: 12, color: COLOR.muted, marginTop: 4 },
  // 다음 아이콘은 대사창 안쪽 우측 하단에 붙는다 (테두리에 걸리지 않게)
  nextRow: { position: 'absolute', right: 12, bottom: 10, width: 40, height: 40 },
  nextIcon: { width: 40, height: 40 },
  // 같이 갈래요 버튼은 대사창 안쪽 아래에 가로로 채운다
  goRow: { position: 'absolute', right: 12, bottom: 10, width: 170 },
});
