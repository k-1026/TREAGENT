// 하랑이 대사 후보 한곳 (창작, 팀 승인 전). 설계 plan/spec/harangi_talk_today_design_v2.md 7장.
// 후보마다 [A, B] 두 문장이다. 팀이 정하기 전에는 A를 임시값으로 쓴다 (배포 전 승인 필요).
// 금칙어(유일·최초·최고)는 쓰지 않는다 (brand/persona_sheet.md 7장).
// 서버 브리핑, 미션 설명·과제, 대화 답, 지금 앱의 오류 문구는 여기 두지 않고 그대로 쓴다.

export type LineKey =
  | 'hello' | 'friends' | 'teamMade' | 'joined' | 'codeAsk' | 'joinedMe' | 'hostPicked' | 'teamChosen'
  | 'teamStart' | 'lobby' | 'notHost' | 'themeAgain' | 'who' | 'search' | 'found' | 'noMore' | 'none' | 'heading'
  | 'prep' | 'stamped' | 'later' | 'progress' | 'done' | 'cardBack' | 'aiRoute'
  | 'startAsk' | 'startSet' | 'startFail' | 'startOther' | 'cardSay' | 'cardSaved'
  | 'placeAsk' | 'placeDone' | 'offAsk' | 'offKeep' | 'wxAsk' | 'wxKeep' | 'closedAsk' | 'replanOk' | 'replanFail';

export type LineVars = { theme?: string; companion?: string; name?: string; count?: number; place?: string; content?: string };

export const LINES: Record<LineKey, (v: LineVars) => readonly [string, string]> = {
  hello: () => ['우와, 오늘 바람 좋은데요?! 오늘 여행 테마는 어떻게 할래요?', '왔어요! 오늘은 어떤 길이 끌려요?'],
  friends: () => ['친구들이랑 같은 길을 걸어요? 길은 방장이 골라요!', '친구랑 가요? 방장을 할지, 코드를 넣을지 알려 줘요!'],
  teamMade: () => ['팀을 만들었어요! 이 코드를 친구에게 알려 줘요.', '팀 완성! 코드를 친구들에게 보내 줘요.'],
  joined: (v) => [`${v.name} 님이 들어왔어요! 이제 ${v.count}명이에요.`, `반가워요, ${v.name} 님! 지금 ${v.count}명이 모였어요.`],
  codeAsk: () => ['친구가 알려 준 코드 8글자를 적어 줘요!', '초대 코드가 있군요! 아래 칸에 적어 주세요.'],
  joinedMe: () => ['들어왔어요! 방장이 길을 고르는 중이에요.', '같은 팀이 됐어요! 방장이 고를 때까지 기다려요.'],
  hostPicked: () => ['방장이 길을 골랐어요! 같이 볼까요?', '길이 정해졌어요! 방장이 고른 길이에요.'],
  teamChosen: () => ['팀 길로 정했어요! 친구들 화면에도 보여요.', '좋아요, 이 길이 팀의 길이에요!'],
  teamStart: () => ['방장이 출발했어요! 여행 지도를 볼까요?', '출발 신호가 왔어요! 지도 보러 가요.'],
  lobby: () => ['친구를 더 기다려도 되고, 지금 후보 길을 받아도 돼요.', '모이는 동안 후보 길을 받아 볼 수 있어요.'],
  notHost: () => ['길은 방장이 골라요. 조금만 기다려 줘요!', '고르는 건 방장 몫이에요. 같이 기다려요!'],
  themeAgain: () => ['좋아요, 다시 골라요! 어떤 테마로 갈까요?', '앗, 마음이 바뀌었어요? 테마를 다시 골라 줘요!'],
  who: (v) => [`${v.theme}! 좋아요. 오늘은 누구랑 가요?`, `${v.theme} 길이요? 후훗. 같이 가는 사람이 있어요?`],
  search: (v) => [`${v.companion} 가는 길이네요. 잠깐만요, 3개 골라 볼게요!`, '알았어요! 장부를 넘겨서 길 3개를 찾아볼게요.'],
  found: () => ['골랐어요! 마음에 드는 길 있어요?', '찾았어요! 세 길 중에 어디로 갈까요?'],
  noMore: () => ['다른 길은 더 없어요. 지금 길 중에서 골라 주세요.', '지금은 이 3개가 전부예요. 여기서 골라 줘요!'],
  none: () => ['음... 오늘 조건에 맞는 길이 아직 없어요.', '앗, 오늘은 맞는 길을 아직 못 찾았어요.'],
  heading: (v) => [`다음은 ${v.place}. 도착하면 알려 줘요!`, `이제 ${v.place} 쪽으로 가요. 다 오면 눌러 주세요!`],
  prep: () => ['좋아요, 미션은 여기서 같이 해요!', '잠깐만요, 이 장소 미션을 꺼내 볼게요.'],
  stamped: () => ['찍었다! 한 칸 채웠어요!!', '헤헤, 장부에 도장이 하나 늘었어요!'],
  later: () => ['좋아요, 미션은 나중에 해도 돼요.', '알았어요, 도장 칸은 비워 둘게요.'],
  progress: (v) => [`지금까지 이렇게 왔어요. ${v.content}`, `장부를 보니요, ${v.content}`],
  done: (v) => [`다 돌았어요! 오늘 도장 ${v.count}개를 모았어요. 완주 한 장을 만들어 뒀어요!`, `길을 끝까지 걸었어요! 도장은 ${v.count}개예요. 오늘 길을 카드 한 장에 담았어요!`],
  cardBack: () => ['카드 봤어요? 더 궁금한 거 있으면 물어봐 주세요!', '후훗, 오늘 한 장이 생겼네요. 더 이야기할까요?'],
  // 2026-12-03 더함: 완주 카드 앞면 한마디 (trip_card_data.ts doneTrip)
  cardSay: (v) => ['오늘 길, 끝까지 같이 걸어서 좋았어요!', `도장 ${v.count}개, 오늘도 차곡차곡 모았어요!`],
  // 2026-12-03 더함 (창작, 팀 승인 전): 미션을 다 마쳐 여행 카드를 장부에 저장했을 때
  cardSaved: () => ['미션 끝! 오늘 여행 카드를 장부에 넣어 뒀어요.', '도장 다 모았어요! 여행 카드는 장부 > 내 여행에 있어요.'],
  // v2에서 더함: 지휘자(코스 도구)가 길 하나를 짜 왔을 때
  aiRoute: () => ['말한 대로 길 하나를 짜 봤어요! 이 길은 어때요?', '이야기 듣고 길을 하나 골라 왔어요. 볼래요?'],
  // v2에서 더함: 시작 위치를 대화로 고르기
  startAsk: () => ['출발하기 전에, 어디서 시작할지 알려 줘요!', '먼저 출발 지점부터 정해요. 어디서 걸을까요?'],
  startSet: (v) => [`${v.place} 기준으로 볼게요!`, `좋아요, ${v.place}에서 시작해요!`],
  startFail: () => ['위치를 못 읽었어요. 구·군으로 골라도 괜찮아요.', '앗, 위치가 안 잡혀요. 동네를 골라 줄래요?'],
  startOther: () => ['지금은 중구 길만 안내해요. 다른 동네는 준비 중이에요.', '다른 동네 길은 아직 준비 중이에요. 중구에서 걸어 볼까요?'],
  // v3에서 더함 (창작, 팀 승인 전): 다른 화면에서 시작 위치만 바꾸러 왔을 때 (/today?only=place)
  placeAsk: (v) => [`지금은 ${v.place} 기준이에요. 어디서 시작할까요?`, `시작 위치가 ${v.place}로 되어 있어요. 바꿀까요?`],
  placeDone: (v) => [`${v.place}로 정했어요! 돌아갈까요, 바로 길을 볼까요?`, `시작 위치를 ${v.place}로 바꿨어요. 이대로 길도 골라 볼래요?`],
  // v3에서 더함 (창작, 팀 승인 전): 여행 중 생기는 일을 여행 지도 대화 칸에서 알린다. 길은 사용자가 고를 때만 바꾼다.
  offAsk: () => ['어, 길에서 조금 벗어난 것 같아요. 여기서 다시 길을 찾아볼까요?', '앗, 원래 길이랑 멀어졌어요. 지금 자리에서 길을 다시 짜 볼까요?'],
  offKeep: () => ['알았어요, 원래 길로 같이 가요!', '좋아요, 원래 길 그대로 안내할게요.'],
  wxAsk: (v) => [`${v.content} 다른 길로 바꿔 볼까요?`, `${v.content} 실내 쪽 길도 찾아볼 수 있어요.`],
  wxKeep: () => ['알았어요, 지금 길 그대로 가요. 무리하지 말고요!', '좋아요, 이대로 가요. 쉬고 싶으면 말해 줘요.'],
  closedAsk: (v) => [`지금 ${v.place} 문이 닫혀 있대요. 빼고 다시 길을 짜 볼까요?`, `앗, ${v.place} 쪽은 오늘 쉬는 날이래요. 다른 곳으로 바꿔 볼까요?`],
  replanOk: () => ['새 길을 짰어요! 지도에 바로 그렸어요.', '다시 골랐어요! 이 길로 가 봐요.'],
  replanFail: () => ['지금은 새 길을 못 짰어요. 원래 길로 갈까요?', '앗, 길을 다시 짜지 못했어요. 조금 뒤에 다시 해 봐요.'],
};

// 지금 쓰는 문장 (A안 임시값)
export function line(key: LineKey, v: LineVars = {}): string {
  return LINES[key](v)[0];
}

// 홈에서 하랑이를 눌렀을 때 말풍선에 뜨는 무작위 대사 (창작, 팀 승인 전). {name}은 닉네임으로 바뀐다.
// 금칙어(유일·최초·최고·가장·최대)는 쓰지 않는다.
export const HARANGI_TOUCH_LINES: readonly string[] = [
  '{name} 님, 콕 찔러 주셨어요? 저 여기 있어요!',
  '헤헤, 간지러워요! 오늘도 같이 걸어요.',
  '{name} 님, 오늘 물 챙겼어요? 길 걸을 때 꼭 챙겨요!',
  '장부 넘기는 게 제일 좋아요. {name} 님도 같이 볼래요?',
  '길 고르면 불러 주세요. 여기서 기다릴게요!',
  '같이 걸으니까 발걸음이 가벼워요!',
  // 바람 도사 견습생 설정 (harangi_character.md 1-8절)
  '아직 견습생이지만 언젠가 진짜 바람 도사가 될 거예요, 후훗!',
  // 포쉐트 설정 (harangi_character.md 6절: 납작만두 포쉐트)
  '제 납작만두 가방 안엔 항상 능금이 들어 있어요. 배고프면 같이 나눠 먹어요!',
  '오늘 바람이 살랑살랑해요. 좋은 길 냄새가 나는데요?',
  // 능금 설정 (harangi_character.md 음식 항목, 6절 발끈 규칙)
  '{name} 님, 능금 한 알이면 기분이 좋아져요. 하나 드실래요?',
  '능금을 놀리면 저 삐칠 거예요! 흥, 흥!',
];

// 날씨·시간대별 추가 대사 (창작, 팀 승인 전). 항목마다 후보 2개씩이다.
// 폭염·호우 대사는 날씨 상태(HomeStateKey heat·storm)일 때만 섞는다. 시간대는 기기 시계 기준.
export const HARANGI_HEAT_LINES: readonly string[] = [
  '{name} 님, 오늘은 밖이 많이 더워요. 그늘에서 물 자주 마셔요!',
  '햇볕이 세요. 오늘은 쉬어 가도 괜찮아요, 저도 지금은 좀 쉬어야겠어요.',
];
export const HARANGI_STORM_LINES: readonly string[] = [
  '{name} 님, 비가 많이 와요. 오늘은 실내에서 쉬어요.',
  '바람이랑 비가 세요. 우산 챙기고 안전한 곳에 계세요!',
];
export const HARANGI_TIME_LINES: Record<'morning' | 'afternoon' | 'evening' | 'night', readonly string[]> = {
  morning: ['{name} 님, 좋은 아침이에요! 오늘은 어떤 길이 좋을까요?', '아침 공기가 상쾌해요. 오늘도 같이 걸어요!'],
  afternoon: ['해가 한창이네요. 물 챙기고 그늘 길로 걸어 봐요!', '{name} 님, 오후에도 같이 쉬엄쉬엄 걸어요!'],
  evening: ['{name} 님, 하루 잘 보내셨어요? 저녁 길도 괜찮아요!', '저녁 바람이 선선해요. 산책하기 좋은 시간이에요!'],
  night: ['{name} 님, 늦은 시간이네요. 편하게 쉬어요, 저는 여기 있을게요.', '밤에는 조심해서 걸어요. 내일 길도 같이 골라요!'],
};

// 해·바람·선선함처럼 맑은 날씨를 전제로 한 대사. 폭염·호우·날씨를 못 읽은 때는 빼고 쓴다.
const CLEAR_SKY_ONLY: readonly string[] = [
  '해가 한창이네요. 물 챙기고 그늘 길로 걸어 봐요!',
  '오늘 바람이 살랑살랑해요. 좋은 길 냄새가 나는데요?',
  '아침 공기가 상쾌해요. 오늘도 같이 걸어요!',
  '저녁 바람이 선선해요. 산책하기 좋은 시간이에요!',
];
// 날씨를 알고 맑거나 흐린 상태 (home_state.ts의 none·active·notice·outside·empty)
const SKY_KNOWN_STATES = ['none', 'active', 'notice', 'outside', 'empty'];

// 지금 상태와 시각에 맞는 대사 목록. 기본 대사와 시간대 대사를 합쳐, 날씨에 맞지 않는 것은 뺀다.
export function touchLinesFor(stateKey: string, hour: number): readonly string[] {
  const part = hour >= 5 && hour <= 11 ? 'morning' : hour >= 12 && hour <= 17 ? 'afternoon' : hour >= 18 && hour <= 20 ? 'evening' : 'night';
  const pool = [...HARANGI_TOUCH_LINES, ...HARANGI_TIME_LINES[part]];
  const sky = SKY_KNOWN_STATES.includes(stateKey) ? pool : pool.filter((l) => !CLEAR_SKY_ONLY.includes(l));
  const weather = stateKey === 'heat' ? HARANGI_HEAT_LINES : stateKey === 'storm' ? HARANGI_STORM_LINES : [];
  return [...sky, ...weather];
}

// 목록에서 하나를 고른다. 직전에 뜬 대사(last)와 같은 것은 연속으로 고르지 않는다.
export function pickTouchLine(list: readonly string[], last: string | null): string {
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && list[i] === last) i = (i + 1) % list.length;
  return list[i];
}
