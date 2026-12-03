/*
 * [room_3d_webview.tsx] 홈 3D 방 — 앱 ① WebView 방식
 *
 * assets/room/room_scene.html(공통 장면 + three.js + 그림·모형을 묶은 한 장)을 읽어 WebView에 띄운다.
 *  - 그 HTML은 scripts/build_room_scene.mjs가 만든다 (`npm run build:room`).
 *  - 방 누르기·끌기·확대는 WebView 안에서 처리하고, 방향 패드와 라벨은 앱 화면이 위에 겹쳐 그린다.
 *  - 앱 → 장면: injectJavaScript로 window.__roomCmd(명령)을 부른다.
 *  - 장면 → 앱: postMessage(JSON) → onEvent
 * 15초 안에 첫 장면이 안 뜨거나 WebView가 실패하면 fatal 오류를 알린다 (room_3d.tsx가 다른 방식으로 바꾼다).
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
const READY_TIMEOUT_MS = 15000;
// 기기별 설정 (iOS·Android 전용 속성은 타입이 서로 달라 따로 모은다)
const PLATFORM_PROPS = (Platform.OS === 'android'
  ? { overScrollMode: 'never', setSupportMultipleWindows: false, androidLayerType: 'hardware' }
  : { bounces: false }) as object;

let htmlCache: string | null = null;
async function loadHtml(): Promise<string> {
  if (htmlCache) return htmlCache;
  const asset = Asset.fromModule(SCENE_HTML);
  await asset.downloadAsync();
  const res = await fetch(asset.localUri ?? asset.uri);
  htmlCache = await res.text();
  return htmlCache;
}

export function Room3DWebView(props: Room3DProps) {
  const live = useRef(props);
  useLayoutEffect(() => {
    live.current = props;
  });
  const web = useRef<RNWebView>(null);
  const [html, setHtml] = useState<string | null>(htmlCache);
  const ready = useRef(false);
  const fail = (message: string) => live.current.onEvent({ type: 'error', message, fatal: true });

  useEffect(() => {
    let alive = true;
    if (!html) loadHtml().then((h) => alive && setHtml(h), (e) => fail(`장면 HTML을 못 읽었어요: ${String(e)}`));
    const timer = setTimeout(() => {
      if (!ready.current) fail('WebView 장면이 15초 안에 뜨지 않았어요');
    }, READY_TIMEOUT_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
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

  const onMessage = (e: WebViewMessageEvent) => {
    let ev: RoomEvent;
    try {
      ev = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (ev.type === 'ready') {
      ready.current = true;
      sendState();
      if (live.current.savedLayout) send({ type: 'layout', items: live.current.savedLayout });
    }
    live.current.onEvent(ev);
  };

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {html ? (
        <WebView
          ref={web}
          source={{ html }}
          originWhitelist={['*']}
          onMessage={onMessage}
          onError={(e: { nativeEvent: { description?: string } }) => fail(`WebView 오류: ${e.nativeEvent.description}`)}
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
