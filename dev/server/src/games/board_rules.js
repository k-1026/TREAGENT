// 순위표 규칙: 어떤 게임·모드가 있는지, 무엇으로 줄을 세우는지, 기간과 한도.
// 2026-12-02 사용자 결정 (팀 확인 전): 6게임 모두 순위에 넣는다 (카드 쌓기는 모드마다 따로),
//   기간은 이번 주와 전체 둘 다, 장소 순위는 도착 확인 뒤 시작한 판만 센다.

// order: 'score' = 점수가 높은 순(같으면 시간이 짧은 순) / 'time' = 다 깬 판만, 시간이 짧은 순(같으면 수가 적은 순)
export const BOARD_GAMES = {
  tetris: { modes: ['default'], order: 'score' },
  mole: { modes: ['default'], order: 'score' },
  stairs: { modes: ['default'], order: 'score' },
  card_flip: { modes: ['4x3', '4x4'], order: 'time' },
  sacheon: { modes: ['easy', 'normal'], order: 'time' },
  solitaire: { modes: ['klondike_1', 'klondike_3', 'spider_1', 'spider_2', 'freecell', 'pyramid', 'tripeaks'], order: 'time' },
};

export const BOARD_LIMITS = {
  ticketTtlMs: 3 * 60 * 60 * 1000, // 판을 시작하고 3시간 안에 끝내야 기록된다
  ticketMax: 5000, // 서버 메모리에 들고 있는 판 수 상한 (넘으면 오래된 것부터 버린다)
  onSiteMs: 30 * 60 * 1000, // 장소 도착 확인 후 이 시간 안에 시작한 판만 장소 순위에 (게임 시작 때 바로 확인하므로 표시용)
  wallSlackMs: 3000, // 게임 시간이 실제 흐른 시간보다 이만큼까지 길어도 봐준다 (기기 시계 오차)
  maxLog: 60000,
  topN: 10,
  bodyLimit: '512kb',
  defaultName: '길동무', // 닉네임이 없을 때 (profiles.nickname 설명과 같은 말)
};

export const isGame = (g) => typeof g === 'string' && Object.hasOwn(BOARD_GAMES, g);
export const isMode = (g, m) => isGame(g) && BOARD_GAMES[g].modes.includes(m);
export const PLACE_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

// 이번 주 시작: 한국 시간 월요일 00:00 (2026-12-02 기본값, 팀 확인 전)
export function weekStart(now = new Date()) {
  const KST = 9 * 60 * 60 * 1000;
  const k = new Date(now.getTime() + KST); // 한국 시간 날짜를 UTC 칸으로 읽기 위한 값
  const daysSinceMonday = (k.getUTCDay() + 6) % 7;
  const mondayKst = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - daysSinceMonday);
  return new Date(mondayKst - KST);
}

// 두 기록 중 어느 쪽이 더 잘했는지 (음수면 a가 앞)
export function compareRecords(order, a, b) {
  if (order === 'score') return b.score - a.score || a.durationMs - b.durationMs || a.at - b.at;
  return a.durationMs - b.durationMs || a.moves - b.moves || a.at - b.at;
}
