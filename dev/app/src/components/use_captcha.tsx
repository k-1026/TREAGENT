// 화면에서 CAPTCHA를 쓰는 방법. box를 버튼 위에 놓고, ready일 때만 요청을 보내고, 보낸 뒤에는 reset()을 부른다.
// 확인 값은 한 번만 쓸 수 있어서 요청마다 새로 받아야 한다.
import { useState } from 'react';
import { CAPTCHA_ON } from '../lib/captcha';
import { CaptchaBox } from './captcha_box';

export function useCaptcha() {
  const [token, setToken] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  return {
    token: token ?? undefined,
    ready: !CAPTCHA_ON || token !== null,
    reset: () => {
      setToken(null);
      setRound((r) => r + 1);
    },
    box: CAPTCHA_ON ? <CaptchaBox key={round} onToken={setToken} /> : null,
  };
}
