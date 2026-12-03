/*
 * [travel_sheets.tsx] 여행 지도의 겹쳐 뜨는 창 2개 — 목업 storyboard/travel_map_mockup_v1.html
 *  - ArrivedSheet: 도착하면 뜨는 창. [미션 하기] 또는 [나중에 하고 다음 장소로] (목업 #mission을 바꾼 것)
 *  - CutSheet: 첫 완주 때 [완주 한 장 보기] 앞에 한 번 뜨는 컷씬 ② 안내 (목업 #cut)
 *  - (완주 한 장은 9:16 카드 화면 app/trip_card.tsx?done=1로 옮겼다 — 목업 app_home_mockup_v1.html #v-done)
 *
 * 이 파일은 모양만 그린다. 도장·방문 기록은 서버에서만 정해야 해서 (dev 절대 규칙 3) 여기서 저장하거나 계산하지 않고,
 * travel.tsx가 넘겨 주는 "도착한 장소 수"를 그대로 보여 준다 [확인 필요: 방문 기록·도장 서버 기능, TODO(PR F)].
 * 하랑이 대사는 승인 대기 자리표시 그대로다 [창작, 승인 필요].
 */
import { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './app_text';
import { COLOR, pxBox } from '../lib/theme';

const STAMP = require('../../assets/stamp_nungeum.webp');

// 어두운 바탕 + 가운데 종이 창 (목업 .dim, .sheet.center)
function Dialog({ children, onClose, sheetStyle }: { children: ReactNode; onClose: () => void; sheetStyle?: object }) {
  return (
    <View style={styles.dim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="닫기" />
      <View style={[styles.sheet, sheetStyle]}>{children}</View>
    </View>
  );
}

function Btn({ label, primary, onPress }: { label: string; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [primary ? pxBox(COLOR.red, COLOR.redDark) : pxBox(), styles.btn, pressed && { opacity: 0.85 }]}
    >
      <Text style={[styles.btnText, primary && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

function Hara({ text }: { text: string }) {
  return (
    <View style={styles.hara}>
      <Text style={{ fontSize: 13, color: COLOR.ink }}>
        <Text style={{ fontWeight: '800' }}>하랑이 </Text>
        {text}
      </Text>
    </View>
  );
}

export function ArrivedSheet({
  placeNo,
  placeName,
  last,
  onStart,
  onLater,
  onAsk,
  onGame,
}: {
  placeNo: number;
  placeName: string;
  last: boolean; // 마지막 장소인가
  onStart: () => void;
  onLater: () => void;
  onAsk?: () => void; // [하랑이에게 물어보기]: 창을 닫고 여행 지도의 대화를 연다
  onGame?: () => void; // [짝맞추기 하기]: 카드 뒤집기 게임(app/games/card_flip.tsx)을 연다. 창은 닫지 않아서 돌아오면 그대로 있다
}) {
  return (
    <Dialog onClose={onLater} sheetStyle={{ alignItems: 'center' }}>
      <Image source={require('../../assets/harangi_face_arrive_v1.webp')} style={{ width: 96, height: 96 }} resizeMode="contain" />
      <Text style={[styles.ttl, { textAlign: 'center' }]}>{`${placeNo}번 장소에 도착했어요`}</Text>
      <Text style={[styles.body, { textAlign: 'center' }]}>{`${placeName}\n미션을 마치면 도장을 받아요.`}</Text>
      <Hara text="[승인 대사 대기 · 도착]" />
      <View style={{ gap: 8, alignSelf: 'stretch' }}>
        <Btn label="미션 하기" primary onPress={onStart} />
        {onGame ? <Btn label="짝맞추기 하기" onPress={onGame} /> : null}
        <Btn label={last ? '나중에 하기' : '나중에 하고 다음 장소로'} onPress={onLater} />
      </View>
      {onAsk ? (
        <Pressable onPress={onAsk} accessibilityRole="button" style={{ paddingVertical: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '800', color: COLOR.ink, textDecorationLine: 'underline' }}>하랑이에게 물어보기</Text>
        </Pressable>
      ) : null}
    </Dialog>
  );
}

// 첫 완주 컷씬 ② 안내: [컷씬 ② 보기] 또는 [건너뛰기] (목업 #cut). 바깥을 눌러도 건너뛰기와 같다.
export function CutSheet({ onPlay, onSkip }: { onPlay: () => void; onSkip: () => void }) {
  return (
    <Dialog onClose={onSkip}>
      <Text style={[styles.ttl, { textAlign: 'center' }]}>컷씬 ② 보기</Text>
      <Text style={[styles.body, { textAlign: 'center' }]}>첫 완주일 때 한 번 나와요. 건너뛰어도 앨범에 저장돼요.</Text>
      <View style={{ gap: 8, marginTop: 4 }}>
        <Btn label="컷씬 ② 보기" primary onPress={onPlay} />
        <Btn label="건너뛰기" onPress={onSkip} />
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(60,40,20,0.45)', alignItems: 'center', justifyContent: 'center', zIndex: 30 },
  sheet: { width: 330, maxWidth: '92%', backgroundColor: COLOR.paper, borderWidth: 3, borderColor: COLOR.ink, padding: 16, gap: 8 },
  ttl: { fontSize: 17, fontWeight: '800', color: COLOR.ink },
  body: { fontSize: 14, lineHeight: 21, color: COLOR.ink },
  muted: { fontSize: 12, color: COLOR.muted },
  hara: { backgroundColor: COLOR.cream, paddingVertical: 8, paddingHorizontal: 10 },
  srow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLOR.cream, paddingVertical: 8, paddingHorizontal: 10 },
  sn: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.paper, borderWidth: 2, borderColor: COLOR.ink },
  btn: { height: 48, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15, fontWeight: '800', color: COLOR.ink },
});

// 도착 확인 실패 카드 (목업 S-06): 권한 꺼짐 · 측위 실패 · 거리·정확도 문제 · 응답 누락 네 가지 사유.
// 문구는 목업의 임시 문구를 그대로 쓴다. 응답 누락은 서버에 도착 기록을 보내는 기능이 생기면 연결한다 [확인 필요: TODO(PR F)].
export type ArriveFailKind = 'denied' | 'fail' | 'far' | 'noresp';
const ARRIVE_FAIL: Record<ArriveFailKind, { title: string; body: string }> = {
  denied: { title: '위치 권한이 꺼져 있어요', body: '위치를 켜야 도착을 확인할 수 있어요. 설정에서 켜 주세요.' },
  fail: { title: '위치를 읽지 못했어요', body: '잠시 뒤 다시 확인해 주세요.' },
  far: { title: '아직 장소에서 조금 떨어져 있어요', body: '장소 가까이 가서 다시 확인해 주세요.\n위치 정확도가 낮을 수도 있어요.' },
  noresp: { title: '인증 기록 확인이 늦어요', body: '기록을 먼저 다시 확인해요. 같은 요청은 한 번만 보내요.' },
};

export function ArriveFailSheet({
  kind,
  meters,
  onRetry,
  onSettings,
  onClose,
}: {
  kind: ArriveFailKind;
  meters?: number; // far일 때 장소까지 남은 거리(m)
  onRetry: () => void;
  onSettings: () => void;
  onClose: () => void;
}) {
  const info = ARRIVE_FAIL[kind];
  return (
    <Dialog onClose={onClose} sheetStyle={{ borderRadius: 24, borderWidth: 2.5, borderColor: COLOR.ink, padding: 20, gap: 10, alignItems: 'center' }}>
      {/* 하랑이 얼굴: 창 위쪽 */}
      <Image source={require('../../assets/harangi_face_arrive_v1.webp')} style={{ width: 96, height: 96 }} resizeMode="contain" />
      <Text style={[styles.ttl, { textAlign: 'center' }]}>{info.title}</Text>
      <Text style={[styles.body, { textAlign: 'center' }]}>{info.body}</Text>
      {kind === 'far' && meters !== undefined ? <Text style={[styles.muted, { textAlign: 'center' }]}>{`장소까지 약 ${Math.round(meters)}m 남았어요`}</Text> : null}
      <View style={{ gap: 8, alignSelf: 'stretch' }}>
        {kind === 'denied' ? <Btn label="설정 열기" onPress={onSettings} /> : null}
        <Btn label="다시 확인" primary onPress={onRetry} />
        <Btn label="닫기" onPress={onClose} />
      </View>
    </Dialog>
  );
}
