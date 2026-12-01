// 경로 변경 화면(/reroute)에서 [여기서 길 다시 짜기]를 누르면 요청을 남긴다.
// 여행 화면(/travel)이 다시 보일 때 요청을 한 번 꺼내서, 지금 위치에서 남은 장소까지 길을 다시 받는다.
let pending = false;
export const requestReplan = () => { pending = true; };
export const takeReplanRequest = () => { const p = pending; pending = false; return p; };
