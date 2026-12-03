/*
 * [protocol.ts] 홈 3D 방 — 화면(React Native)과 3D 장면이 주고받는 신호
 *
 * 3D 장면(scene_core.ts)은 세 가지 방식으로 그린다. 세 방식 모두 이 신호를 똑같이 쓴다.
 *  - 웹: 브라우저 안에서 바로 그림 (components/room_3d.web.tsx)
 *  - 앱 ① WebView: 장면을 묶은 HTML 한 장(assets/room/room_scene.html)을 WebView 안에서 그림 (room_3d_webview.tsx)
 *  - 앱 ② GL: expo-gl로 앱 화면 안에서 바로 그림 (room_3d_gl.tsx)
 * 그래서 홈 화면(app/index.tsx)은 지금 어느 방식으로 그리는지 몰라도 된다.
 */

// 방 안의 날씨 연출 (데모 room_iso_demo_v1.html의 7가지)
export type RoomWeather = 'day' | 'heat' | 'storm' | 'night' | 'rain' | 'cloudy' | 'snow';

// 화면에 겹쳐 그릴 자리 (장면 안 px, 왼쪽 위 기준). 카메라 밖이면 null
export type RoomPoint = { x: number; y: number } | null;
export type RoomAnchors = { head: RoomPoint; book: RoomPoint; game: RoomPoint; door: RoomPoint; pick: RoomPoint }; // pick: 꾸미기 중 고른 물건 위

// 방 물건 (꾸미기). 좌표는 방 안 좌표(-3~3)이고 사용자의 지리 좌표와 관련 없다. rot 0~3 = 90°씩
export type RoomItemKind =
  | 'table' | 'cushion' | 'rug' | 'lamp' | 'toybox'
  | 'plant' | 'screen' | 'shelf' | 'jar' | 'starcushion' | 'wallkite' | 'minilamp';
// 꾸미기에서 넣을 수 있는 물건 (탁자·게임 상자는 방에 하나씩만, 뺄 수도 없다)
export const ROOM_ADDABLE: RoomItemKind[] = ['cushion', 'rug', 'lamp', 'plant', 'screen', 'shelf', 'jar', 'starcushion', 'wallkite', 'minilamp'];
export const ROOM_LOCKED: RoomItemKind[] = ['table', 'toybox'];
export const ROOM_MAX_ITEMS = 12; // 한 방에 놓을 수 있는 물건 수 [결정 필요: 팀 확인]
export type RoomItem = { id: string; kind: RoomItemKind; x: number; z: number; rot: number };
export type RoomEditAction = 'rotate' | 'cancel' | 'done' | 'remove' | `add:${RoomItemKind}`;

// 화면 → 장면: 지금 상태
export type RoomState = {
  weather: RoomWeather;
  doorReady: boolean; // 출발 준비: 하랑이가 문 앞에 가면 출발한다
  departing: boolean; // 출발 중: 하랑이가 스스로 문까지 걸어가 사라진다 (false가 되면 처음 자리로)
  editing: boolean; // 꾸미기 중: 물건을 눌러 고르고 끌어서 옮긴다. 하랑이는 멈춘다
};
export type RoomDir = 'up' | 'down' | 'left' | 'right';

// 장면 → 화면: 일어난 일
export type RoomEvent =
  | { type: 'ready' } // 장면을 처음 그렸다
  | { type: 'door' } // 문을 눌렀거나, 출발 준비 중에 하랑이가 문 앞에 닿았다
  | { type: 'book' } // 탁자 위 장부를 눌렀다
  | { type: 'game' } // 게임 상자를 눌렀다
  | { type: 'harangi' } // 하랑이를 눌렀다
  | { type: 'departed' } // 문으로 나가는 연출이 끝났다
  | { type: 'anchors'; anchors: RoomAnchors }
  | { type: 'select'; id: string | null; kind: RoomItemKind | null } // 꾸미기 중 고른 물건 (null = 고른 것 없음)
  | { type: 'editNote'; note: 'full' | 'noSpace' | 'locked' } // 넣기·빼기를 할 수 없을 때
  | { type: 'thumbs'; thumbs: Partial<Record<RoomItemKind, string>> } // 꾸미기 목록 그림 (data 주소). GL 방식은 보내지 않는다
  | { type: 'layout'; items: RoomItem[] } // 꾸미기를 마쳤을 때 배치 → 홈 화면이 계정에 저장한다 (PUT /room)
  | { type: 'error'; message: string; fatal?: boolean }; // fatal: 장면을 그릴 수 없음 → 화면이 다른 방식이나 2D 방으로 바꾼다

// WebView 안 장면에 보내는 명령 (room_3d_webview.tsx → webview_entry.ts)
export type RoomCommand =
  | { type: 'state'; state: RoomState }
  | { type: 'keys'; keys: RoomDir[] }
  | { type: 'edit'; action: RoomEditAction }
  | { type: 'layout'; items: RoomItem[] };
// 그리기 품질: high = 털결 무늬·반사·큰 그림자 (웹·WebView), low = 가볍게 (GL)
export type RoomQuality = 'high' | 'low';

// 홈 화면이 Room3D에 넘기는 값 (웹·앱 세 방식이 함께 쓴다)
export type Room3DProps = RoomState & {
  width: number;
  height: number;
  controlsHidden: boolean; // 방향 패드 숨김 (출발 준비·출발 중)
  padBottom: number; // 방향 패드 아래 여백 (알림 띠가 있으면 그 위로)
  editAction: { n: number; action: RoomEditAction } | null; // 꾸미기 막대 버튼 (n이 바뀔 때마다 한 번 실행)
  savedLayout: RoomItem[] | null; // 계정에 저장한 배치 (GET /room). null이면 기본 배치
  onEvent: (e: RoomEvent) => void;
};
