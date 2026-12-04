// 개발 모드(__DEV__)에서 받은 도장: 서버 DB에 쓰지 않고, 그 여행(tripRef) 안에서만 앱 메모리에 둔다.
// 새 여행을 시작하면 빈 상태에서 다시 시작하고, 앱을 다시 켜면 모두 사라진다 (시연 촬영을 몇 번이든 다시 하려고).
// 서버는 MISSION_SIM_ALLOWED=1이고 앱이 sim:true로 내면 도장을 DB에 쓰지 않는다 (server/src/agents/mission/agent.js devRun).
// 배포 앱(__DEV__ false)에서는 쓰지 않는다. 2026-12-04 사용자 결정 (팀 확인 전).
const byTrip = new Map<string, Set<string>>();

export const addDevStamp = (tripRef: string | null, placeId: string) => {
  if (!__DEV__ || !tripRef) return;
  const s = byTrip.get(tripRef) ?? new Set<string>();
  s.add(placeId);
  byTrip.set(tripRef, s);
};

export const devStamps = (tripRef: string | null): ReadonlySet<string> => (tripRef ? byTrip.get(tripRef) : undefined) ?? new Set<string>();
