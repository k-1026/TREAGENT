// 키보드가 올라왔는지와, 웹에서 키보드에 가려진 높이를 알려 준다 (대화 화면 today·travel·chat에서 쓴다).
//  - iOS: 화면을 올리는 일은 KeyboardAvoidingView(behavior 'padding')가 한다. 여기서는 열림 여부만 알린다.
//  - 안드로이드: 키보드 높이를 inset으로 돌려준다. 화면은 그만큼 아래 여백을 준다 (KeyboardAvoidingView behavior는 끈다).
//    Expo 58 안드로이드는 화면을 맨 아래까지 그려서(edge-to-edge) 안드로이드가 스스로 화면을 줄여 주지 않는다.
//  - 웹(휴대폰 브라우저): 키보드가 올라오면 실제로 보이는 화면(visualViewport)이 줄어든다. 줄어든 만큼을 inset으로 돌려주고,
//    화면은 그만큼 아래 여백을 줘서 입력칸이 키보드 위에 오게 한다.
import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export function useKeyboardInset(): { inset: number; open: boolean } {
  const [inset, setInset] = useState(0);
  const [nativeOpen, setNativeOpen] = useState(false);
  const [nativeH, setNativeH] = useState(0); // 앱에서 키보드 높이 (안드로이드는 이만큼 화면 아래를 직접 비운다)

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      const fake = devFakeKeyboard();
      if (fake > 0) return fakeKeyboard(fake, setInset);
      if (!window.visualViewport) return;
      const vv = window.visualViewport;
      const update = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
      return () => {
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
      };
    }
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      setNativeOpen(true);
      setNativeH(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      setNativeOpen(false);
      setNativeH(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // 웹은 주소창이 접히는 정도의 작은 변화(80 미만)는 키보드로 보지 않는다
  // 안드로이드: KeyboardAvoidingView 대신 키보드 높이를 inset으로 돌려줘서 화면이 직접 그만큼 비운다 (edge-to-edge라 자동으로 줄지 않음)
  return { inset: Platform.OS === 'android' ? nativeH : inset, open: Platform.OS === 'web' ? inset >= 80 : nativeOpen };
}

// ---- 개발용 가짜 키보드 (컴퓨터 미리보기에서는 진짜 키보드가 뜨지 않아서) ----
// 주소에 ?fake_kb=300 을 붙여 한 번 열면, 그 탭에서는 입력칸을 누를 때마다 높이 300짜리 회색 키보드가 아래에 뜬다.
// 앱 안에서 화면을 옮기면 주소의 값이 사라지므로 탭 저장소(sessionStorage)에 기억한다. ?fake_kb=0 으로 끈다. 배포(__DEV__ 아님)에서는 쓰지 않는다.
function devFakeKeyboard(): number {
  if (!__DEV__ || typeof window === 'undefined') return 0;
  const q = new URLSearchParams(window.location.search).get('fake_kb');
  try {
    if (q !== null) window.sessionStorage.setItem('fake_kb', q);
    return Number(window.sessionStorage.getItem('fake_kb')) || 0;
  } catch {
    return Number(q) || 0;
  }
}

function fakeKeyboard(height: number, setInset: (n: number) => void): () => void {
  const box = document.createElement('div');
  box.textContent = `가짜 키보드 (개발용 · 높이 ${height})`;
  Object.assign(box.style, {
    position: 'fixed', left: '0', right: '0', bottom: '0', height: `${height}px`, zIndex: '9999',
    background: 'repeating-linear-gradient(0deg,#cfd3d8 0 46px,#bfc4ca 46px 50px)', color: '#333',
    font: '700 13px sans-serif', display: 'none', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '8px',
    pointerEvents: 'none',
  });
  document.body.appendChild(box);
  const isField = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
  const onIn = (e: FocusEvent) => {
    if (!isField(e.target)) return;
    box.style.display = 'flex';
    setInset(height);
  };
  const onOut = (e: FocusEvent) => {
    if (!isField(e.target)) return;
    box.style.display = 'none';
    setInset(0);
  };
  document.addEventListener('focusin', onIn);
  document.addEventListener('focusout', onOut);
  return () => {
    document.removeEventListener('focusin', onIn);
    document.removeEventListener('focusout', onOut);
    box.remove();
  };
}
