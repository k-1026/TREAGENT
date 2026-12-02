// 하랑이 대사 후보 한곳 (창작, 팀 승인 전). 설계 plan/spec/harangi_talk_today_design_v2.md 7장.
// 후보마다 [A, B] 두 문장이다. 팀이 정하기 전에는 A를 임시값으로 쓴다 (배포 전 승인 필요).
// 금칙어(유일·최초·최고)는 쓰지 않는다 (brand/persona_sheet.md 7장).
// 서버 브리핑, 미션 설명·과제, 대화 답, 지금 앱의 오류 문구는 여기 두지 않고 그대로 쓴다.

export type LineKey =
  | 'hello' | 'friends' | 'teamMade' | 'joined' | 'codeAsk' | 'joinedMe' | 'hostPicked' | 'teamChosen'
  | 'teamStart' | 'lobby' | 'notHost' | 'themeAgain' | 'who' | 'search' | 'found' | 'noMore' | 'none' | 'heading'
  | 'prep' | 'stamped' | 'later' | 'progress' | 'done' | 'cardBack' | 'aiRoute'
  | 'startAsk' | 'startSet' | 'startFail' | 'startOther' | 'cardSay';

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
  // v2에서 더함: 지휘자(코스 도구)가 길 하나를 짜 왔을 때
  aiRoute: () => ['말한 대로 길 하나를 짜 봤어요! 이 길은 어때요?', '이야기 듣고 길을 하나 골라 왔어요. 볼래요?'],
  // v2에서 더함: 시작 위치를 대화로 고르기
  startAsk: () => ['출발하기 전에, 어디서 시작할지 알려 줘요!', '먼저 출발 지점부터 정해요. 어디서 걸을까요?'],
  startSet: (v) => [`${v.place} 기준으로 볼게요!`, `좋아요, ${v.place}에서 시작해요!`],
  startFail: () => ['위치를 못 읽었어요. 구·군으로 골라도 괜찮아요.', '앗, 위치가 안 잡혀요. 동네를 골라 줄래요?'],
  startOther: () => ['지금은 중구 길만 안내해요. 다른 동네는 준비 중이에요.', '다른 동네 길은 아직 준비 중이에요. 중구에서 걸어 볼까요?'],
};

// 지금 쓰는 문장 (A안 임시값)
export function line(key: LineKey, v: LineVars = {}): string {
  return LINES[key](v)[0];
}
