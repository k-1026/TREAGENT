// CAPTCHA 확인 상자 (웹). Cloudflare Turnstile 스크립트를 한 번만 불러와 div에 그린다.
// 휴대폰 앱은 captcha_box.tsx를 쓴다.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './app_text';
import { CAPTCHA_LOAD_FAILED, CAPTCHA_SCRIPT, CAPTCHA_SITE_KEY, CaptchaBoxProps } from '../lib/captcha';
import { COLOR } from '../lib/theme';

type Turnstile = { render: (el: HTMLElement, options: Record<string, unknown>) => string; remove: (id: string) => void };
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

let loading: Promise<Turnstile> | null = null;
function loadTurnstile(): Promise<Turnstile> {
  const ready = turnstile();
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      loading = null; // 다음 화면에서 다시 시도한다
      script.remove();
      reject(new Error('TURNSTILE_LOAD'));
    };
    script.src = CAPTCHA_SCRIPT;
    script.async = true;
    script.onload = () => {
      const api = turnstile();
      if (api) resolve(api);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

export function CaptchaBox({ onToken }: CaptchaBoxProps) {
  const host = useRef<HTMLDivElement>(null);
  const report = useRef(onToken);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    report.current = onToken;
  }, [onToken]);

  useEffect(() => {
    let cancelled = false;
    let widget: string | null = null;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !host.current) return;
        widget = api.render(host.current, {
          sitekey: CAPTCHA_SITE_KEY,
          callback: (token: string) => report.current(token),
          'expired-callback': () => report.current(null),
          'error-callback': () => report.current(null),
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (widget) turnstile()?.remove(widget);
    };
  }, []);

  if (failed) return <Text style={styles.failed}>{CAPTCHA_LOAD_FAILED}</Text>;
  return (
    <View style={styles.box}>
      <div ref={host} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', minHeight: 65 },
  failed: { color: COLOR.redDark, fontSize: 12, textAlign: 'center' },
});
