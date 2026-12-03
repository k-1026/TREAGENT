/*
 * [room_3d_webview.tsx] 홈 3D 방 — 앱 ① WebView 방식
 *
 * assets/room/room_scene.html(공통 장면 + three.js + 그림·모형을 묶은 한 장)을 WebView에 띄운다.
 *  - 그 HTML은 scripts/build_room_scene.mjs가 만든다 (`npm run build:room`).
 *  - 받은 파일(file://)을 WebView가 직접 연다. 5.7MB 문자열을 앱 ↔ WebView 사이로 넘기지 않으려고.
 *    파일 주소가 없을 때만 내용을 읽어 문자열(source.html)로 넘긴다.
 *  - 방 누르기·끌기·확대는 WebView 안에서 처리하고, 방향 패드와 라벨은 앱 화면이 위에 겹쳐 그린다.
 *  - 앱 → 장면: injectJavaScript로 window.__roomCmd(명령)을 부른다.
 *  - 장면 → 앱: postMessage(JSON) → onEvent
 * 시간 제한은 두 단계: 파일 받기·페이지 열기 90초, 페이지가 열린 뒤 첫 장면(ready)까지 15초.
 * 넘기거나 WebView가 실패하면 fatal 오류를 알린다 (room_3d.tsx가 다른 방식으로 바꾼다).
 * 개발 모드에서는 받기 시간, 페이지 열기 단계, WebView 안의 console·오류를 앱 로그([홈 3D 방 WebView])로 넘긴다.
 * [확인 필요] 실제 기기(Android·iOS)에서 프레임과 터치 — 아직 기기에서 확인하지 않았다.
 */
import { Asset } from 'expo-asset';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent } from 'react-native-webview';
import { RoomPad } from './room_pad';
import type { Room3DProps, RoomCommand, RoomEvent } from '../room3d/protocol';

// react-native-webview 타입이 React 타입과 어긋나서 느슨하게 받는다 (tmap_view.tsx와 같은 방법)
const WebView = RNWebView as unknown as ComponentType<any>;

const SCENE_HTML = require('../../assets/room/room_scene.html');
const LOAD_TIMEOUT_MS = 90000; // 파일 받기 + 페이지 열기 (Expo Go 터널에서는 5.7MB 받기가 오래 걸린다)
const READY_TIMEOUT_MS = 15000; // 페이지가 열린 뒤 첫 장면까지
// 기기별 설정 (iOS·Android 전용 속성은 타입이 서로 달라 따로 모은다)
// allowFileAccess: 안드로이드 기본값이 false라서 켜야 file:// 장면을 연다 (react-native-webview 14.0.1)
const PLATFORM_PROPS = (Platform.OS === 'android'
  ? { overScrollMode: 'never', setSupportMultipleWindows: false, androidLayerType: 'hardware', allowFileAccess: true, allowFileAccessFromFileURLs: true }
  : { bounces: false }) as object;

const log = (...a: unknown[]) => {
  if (__DEV__) console.log('[홈 3D 방 WebView]', ...a);
};

// WebView 안의 console·오류를 앱으로 넘기는 코드 (개발 모드에서만, 페이지 스크립트보다 먼저 돈다)
const DEBUG_BRIDGE = [
  '(function(){',
  'var post=function(level,args){try{window.ReactNativeWebView.postMessage(JSON.stringify({type:"log",level:level,message:Array.prototype.map.call(args,function(a){try{return typeof a==="string"?a:(a&&a.stack)||JSON.stringify(a)}catch(e){return String(a)}}).join(" ")}))}catch(e){}};',
  '["log","warn","error"].forEach(function(k){var o=console[k];console[k]=function(){post(k,arguments);if(o)o.apply(console,arguments)}});',
  'addEventListener("error",function(e){post("error",["window.onerror",e.message,(e.filename||"")+":"+e.lineno])});',
  'addEventListener("unhandledrejection",function(e){post("error",["unhandledrejection",String(e.reason)])});',
  'post("log",["페이지 스크립트 시작",location.href.slice(0,60),"WebGL2 "+(typeof WebGL2RenderingContext!=="undefined")]);',
  '})();true;',
].join('');

// file:// 주소를 받으면 그대로 열고, 아니면 내용을 문자열로 읽는다
type SceneSource = { uri: string; dir: string } | { html: string };
let sourceCache: SceneSource | null = null;
async function loadSource(): Promise<SceneSource> {
  if (sourceCache) return sourceCache;
  const t0 = Date.now();
  const asset = Asset.fromModule(SCENE_HTML);
  log('장면 파일 받기 시작', asset.uri.slice(0, 80));
  await asset.downloadAsync();
  log(`장면 파일 받기 끝 ${((Date.now() - t0) / 1000).toFixed(1)}초`, (asset.localUri ?? '').slice(0, 80));
  const local = asset.localUri;
  if (local && local.startsWith('file://')) {
    sourceCache = { uri: local, dir: local.slice(0, local.lastIndexOf('/') + 1) };
  } else {
    const res = await fetch(local ?? asset.uri);
    const html = await res.text();
    log(`장면 문자열 읽기 끝 ${(html.length / 1024 / 1024).toFixed(1)}MB, ${((Date.now() - t0) / 1000).toFixed(1)}초`);
    sourceCache = { html };
  }
  return sourceCache;
}

export function Room3DWebView(props: Room3DProps) {
  const live = useRef(props);
  useLayoutEffect(() => {
    live.current = props;
  });
  const web = useRef<RNWebView>(null);
  const [source, setSource] = useState<SceneSource | null>(sourceCache);
  const ready = useRef(false);
  const failed = useRef(false);
  const loaded = useRef(false);
  const readyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fail = (message: string) => {
    if (failed.current) return;
    failed.current = true;
    live.current.onEvent({ type: 'error', message, fatal: true });
  };

  useEffect(() => {
    let alive = true;
    if (!source)
      loadSource().then(
        (s) => alive && setSource(s),
        (e) => alive && fail(`장면 HTML을 못 읽었어요: ${String(e)}`),
      );
    const timer = setTimeout(() => {
      if (!loaded.current) fail(`WebView 장면 파일을 ${LOAD_TIMEOUT_MS / 1000}초 안에 열지 못했어요`);
    }, LOAD_TIMEOUT_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
      if (readyTimer.current) clearTimeout(readyTimer.current);
    };
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = (cmd: RoomCommand) => web.current?.injectJavaScript(`window.__roomCmd && window.__roomCmd(${JSON.stringify(cmd)}); true;`);
  const sendState = () =>
    send({ type: 'state', state: { weather: live.current.weather, doorReady: live.current.doorReady, departing: live.current.departing, editing: live.current.editing } });
  // 꾸미기 막대 버튼 → 장면. 상태 효과보다 먼저 둔다 (되돌리기를 한 뒤에 편집을 끝내야 한다)
  useEffect(() => {
    if (ready.current && props.editAction) send({ type: 'edit', action: props.editAction.action });
  }, [props.editAction]);
  // 계정에 저장한 배치 → 장면 (장면이 준비되기 전에 오면 ready 때 보낸다)
  useEffect(() => {
    if (ready.current && props.savedLayout) send({ type: 'layout', items: props.savedLayout });
  }, [props.savedLayout]);
  useEffect(() => {
    if (ready.current) sendState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.weather, props.doorReady, props.departing, props.editing]);

  // 페이지가 다 열리면 그때부터 첫 장면을 15초 기다린다
  const onLoadEnd = () => {
    if (loaded.current) return;
    loaded.current = true;
    log('페이지 열기 끝');
    readyTimer.current = setTimeout(() => {
      if (!ready.current) fail(`WebView 장면이 페이지를 연 뒤 ${READY_TIMEOUT_MS / 1000}초 안에 뜨지 않았어요`);
    }, READY_TIMEOUT_MS);
  };

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: RoomEvent | { type: 'log'; level: string; message: string };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    // WebView 안의 console 줄은 로그만 남기고 장면 신호로 넘기지 않는다
    if (msg.type === 'log') {
      if (__DEV__) {
        const m = msg as { level: string; message: string };
        (m.level === 'error' ? console.warn : console.log)(`[홈 3D 방 WebView 안] ${m.level}: ${m.message}`);
      }
      return;
    }
    const ev = msg as RoomEvent;
    if (ev.type === 'ready') {
      ready.current = true;
      log('첫 장면 준비됨');
      sendState();
      if (live.current.savedLayout) send({ type: 'layout', items: live.current.savedLayout });
    }
    live.current.onEvent(ev);
  };

  const webSource = source ? ('uri' in source ? { uri: source.uri } : { html: source.html }) : null;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {webSource && source ? (
        <WebView
          ref={web}
          source={webSource}
          originWhitelist={['*']}
          allowingReadAccessToURL={'dir' in source ? source.dir : undefined}
          injectedJavaScriptBeforeContentLoaded={__DEV__ ? DEBUG_BRIDGE : undefined}
          webviewDebuggingEnabled={__DEV__}
          onMessage={onMessage}
          onLoadStart={() => log('페이지 열기 시작', 'uri' in source ? 'file' : 'html 문자열')}
          onLoadEnd={onLoadEnd}
          onError={(e: { nativeEvent: { description?: string } }) => fail(`WebView 오류: ${e.nativeEvent.description}`)}
          onHttpError={(e: { nativeEvent: { statusCode?: number; description?: string } }) => log('HTTP 오류', e.nativeEvent.statusCode, e.nativeEvent.description)}
          onRenderProcessGone={() => fail('WebView 그리기 프로세스가 멈췄어요 (Android)')}
          onContentProcessDidTerminate={() => fail('WebView 내용 프로세스가 멈췄어요 (iOS)')}
          scrollEnabled={false}
          {...PLATFORM_PROPS}
          style={styles.web}
        />
      ) : null}
      {props.controlsHidden ? null : <RoomPad bottom={props.padBottom} onKeys={(keys) => send({ type: 'keys', keys })} />}
    </View>
  );
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: '#7cc8f0' },
});
