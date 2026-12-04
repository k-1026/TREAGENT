// 게임 끝 화면에서 [미션 완료]를 누르면 요청을 남긴다 (lib/replan_request.ts와 같은 방식).
// 여행 화면(/travel)이 다시 보일 때 요청을 한 번 꺼내서, 게임 미션 완료(chatMission.gameCheck)를 낸다.
let pending = false;
export const requestGameMissionDone = () => {
  pending = true;
};
export const takeGameMissionDone = () => {
  const p = pending;
  pending = false;
  return p;
};
