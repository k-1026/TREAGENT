/*
 * [travel_sheets.tsx] 여행 지도의 겹쳐 뜨는 창 — 목업 storyboard/travel_map_mockup_v1.html
 *  - ArrivedSheet: 도착하면 뜨는 창. [미션 하기] 하나 (목업 #mission을 바꾼 것, 2026-12-03 사용자 결정)
 *  - DoneCardSheet: 모든 장소 도장을 받으면 뜨는 완주 팝업 (여행 카드 앞면 + [내 여행에서 보기])
 *  - (컷씬 ② 안내 창 CutSheet와 [완주 한 장 보기]는 2026-12-03 사용자 결정으로 뺐다)
 *
 * 이 파일은 모양만 그린다. 도장·방문 기록은 서버에서만 정해야 해서 (dev 절대 규칙 3) 여기서 저장하거나 계산하지 않고,
 * travel.tsx가 넘겨 주는 "도착한 장소 수"를 그대로 보여 준다 [확인 필요: 방문 기록·도장 서버 기능, TODO(PR F)].
 * 하랑이 대사 자리표시는 화면에서 뺐다 (2026-12-03 사용자 결정). 대사는 창작 후보라 팀이 정한다.
 */
import { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './app_text';
import { COLOR, pxBox } from '../lib/theme';
import { TripCard } from './trip_card';
import type { Trip } from '../lib/trip_card_data';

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

// 도착 창: [미션 하기] 하나만 둔다 (2026-12-03 사용자 결정, 팀 확인 전). 미션 종류(포즈 촬영·퀴즈·게임)는 서버가 고른다.
// 바깥을 눌러도 닫히지 않는다. 미루기는 미션 대화 안의 [나중에 하기]로 한다.
export function ArrivedSheet({ placeNo, placeName, onStart }: { placeNo: number; placeName: string; onStart: () => void }) {
  return (
    <Dialog onClose={() => {}} sheetStyle={{ alignItems: 'center' }}>
      <Image source={require('../../assets/harangi_face_arrive_v1.webp')} style={{ width: 96, height: 96 }} resizeMode="contain" />
      <Text style={[styles.ttl, { textAlign: 'center' }]}>{`${placeNo}번 장소에 도착했어요`}</Text>
      <Text style={[styles.body, { textAlign: 'center' }]}>{`${placeName}\n미션을 마치면 도장을 받아요.`}</Text>
      <View style={{ gap: 8, alignSelf: 'stretch' }}>
        <Btn label="미션 하기" primary onPress={onStart} />
      </View>
    </Dialog>
  );
}

// 완주 팝업: 모든 장소 도장을 받으면 여행 카드 앞면을 띄운다 (2026-12-03 사용자 결정, 팀 확인 전).
// 카드는 이미 장부 > 내 여행에 저장된 뒤다. [내 여행에서 보기]는 저장한 카드 화면(뒷면 일기·공유)을 연다.
export function DoneCardSheet({ trip, name, onClose, onOpen }: { trip: Trip; name: string; onClose: () => void; onOpen: () => void }) {
  return (
    <Dialog onClose={onClose} sheetStyle={{ alignItems: 'center' }}>
      <Text style={[styles.ttl, { textAlign: 'center' }]}>완주했어요!</Text>
      <TripCard trip={trip} width={220} name={name} flipped={false} onFlip={() => {}} showFlip={false} />
      <View style={{ gap: 8, alignSelf: 'stretch' }}>
        <Btn label="내 여행에서 보기" primary onPress={onOpen} />
        <Btn label="닫기" onPress={onClose} />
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
