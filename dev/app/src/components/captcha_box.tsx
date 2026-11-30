// CAPTCHA 확인 상자 (휴대폰 앱). Turnstile은 앱에서 바로 돌지 않아 WebView 안에 그린다. 웹은 captcha_box.web.tsx를 쓴다.
// baseUrl의 도메인이 Turnstile 위젯의 허용 도메인에 있어야 한다. [확인 필요] 실제 휴대폰에서 시험하지 않았다.
import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';
import { CAPTCHA_SCRIPT, CAPTCHA_SITE_KEY, CaptchaBoxProps } from '../lib/captcha';

// react-native-webview 타입이 React 타입과 어긋나는 경우를 피하려고 느슨하게 받는다 (tmap_view.tsx와 같은 방식).
const WebView = RNWebView as unknown as ComponentType<any>;
const BASE_URL = 'https://treagent-web.vercel.app';

const HTML = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body{margin:0;background:transparent;display:flex;justify-content:center}</style></head>
<body><div id="box"></div>
<script>
function send(token){window.ReactNativeWebView.postMessage(JSON.stringify({token:token}));}
function draw(){turnstile.render('#box',{sitekey:${JSON.stringify(CAPTCHA_SITE_KEY)},callback:send,
'expired-callback':function(){send(null)},'error-callback':function(){send(null)}});}
</script>
<script src="${CAPTCHA_SCRIPT}" onload="draw()" onerror="send(null)"></script>
</body></html>`;

export function CaptchaBox({ onToken }: CaptchaBoxProps) {
  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const { token } = JSON.parse(e.nativeEvent.data);
      onToken(typeof token === 'string' ? token : null);
    } catch {
      onToken(null);
    }
  };

  return (
    <View style={styles.box}>
      <WebView
        originWhitelist={['https://*', 'about:*']}
        source={{ html: HTML, baseUrl: BASE_URL }}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        scrollEnabled={false}
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 80 },
  web: { flex: 1, backgroundColor: 'transparent' },
});
