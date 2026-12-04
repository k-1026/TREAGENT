/*
 * [web_scrollbar.ts] 웹 스크롤바를 앱 갈색으로 맞춘다 (웹 전용, 앱에서는 아무 일도 안 함)
 *
 * 색은 #a85a24 (갈색 막대), 바탕은 투명, 테두리는 #fbefdc (크림). 화면에 스크롤이 생기는 모든 곳에 같이 적용한다.
 * 크롬·사파리는 ::-webkit-scrollbar, 파이어폭스는 scrollbar-color를 쓴다.
 * 누르거나 올려도 색은 바뀌지 않는다.
 */
import { Platform } from 'react-native';

const SCROLLBAR_CSS = `
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: transparent; margin: 6px 0; }
::-webkit-scrollbar-thumb { background: #a85a24; border-radius: 6px; border: 2px solid #fbefdc; }
::-webkit-scrollbar-corner { background: transparent; }
@supports (-moz-appearance: none) {
  * { scrollbar-width: thin; scrollbar-color: #a85a24 transparent; }
}
`;

export function installWebScrollbar() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.getElementById('app-scrollbar-style')) return;
  const style = document.createElement('style');
  style.id = 'app-scrollbar-style';
  style.textContent = SCROLLBAR_CSS;
  document.head.appendChild(style);
}
