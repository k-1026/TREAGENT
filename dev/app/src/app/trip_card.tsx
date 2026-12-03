/*
 * [trip_card.tsx] 내 여행 카드 미리보기 (주소: /trip_card?i=번호) — 장부 [내 여행]의 카드를 누르면 열린다
 * 목업: storyboard/app_home_mockup_v1.html의 내 여행 카드 미리보기·전체보기 (.tc-prev, .tc-full)
 *
 * 보이는 것: 9:16 카드(앞면/뒷면 뒤집기) → [저장] [공유] (하랑이 일기 보기 버튼은 팀 요청으로 뺐다, 2026-11-24)
 *  - 카드 오른쪽 아래 ⛶: 전체보기. 전체보기는 화면을 채우고, 평소엔 버튼이 없다. 화면을 누르면 [닫기]와 뒤집기가 나왔다 사라진다.
 *  - [저장]: 보이는 면(앞/뒤) 그대로 카드를 PNG로 저장한다 (lib/save_card.ts). 휴대폰은 사진첩, 웹은 파일 내려받기.
 *    사진첩 'daeprica' 앨범에 넣는다. 앨범을 만들 수 없으면 앨범 없이 사진첩에 넣는다 [확인 필요: 실제 기기]
 *  - [공유]를 누르면 인스타그램·카카오톡·링크 복사 칩이 나온다 (목업 #tcChips).
 *    인스타그램·카카오톡 칩: 카드 PNG를 붙여 휴대폰 기본 공유창을 연다. 앱은 공유창에서 고른다 (lib/save_card.ts).
 *    링크 복사 칩: 이 카드를 다시 여는 주소(배포 웹 주소 + 길 이름·장소 이름·도장·여행 번호·날씨 한 줄, shared=1)를 복사한다.
 *    좌표·장소 id·계정 정보는 넣지 않는다. 휴대폰은 expo-clipboard, 웹은 navigator.clipboard (2026-12-03 사용자 결정)
 *
 * 공유 링크 모드 (shared=1) — 링크를 받은 사람이 연다. 로그인 없이 열린다 (_layout.tsx, 팀 확인 전 [결정 필요])
 *  - 머리글 "완주 카드", 뒤로 버튼 없음. [저장]·[공유]만 두고 [장부에서 보기]·[하랑이와 계속 이야기]는 숨긴다.
 *  - 일기 요청을 보내지 않는다 (링크에 장소 id가 없다). 이름은 받은 사람 프로필이 없으면 [이름] 자리표시.
 *  - 카드 내용은 예시 자료(trip_card_data.ts)이고 실제 여행 기록이 저장되면 바꾼다.
 *
 * 완주 모드 (주소: /trip_card?done=1&title=길이름&names=장소1|장소2|장소3) — 여행 지도의 [완주 한 장 보기]로 연다
 *  - 목업 app_home_mockup_v1.html의 #v-done(renderDone): 방금 걸은 길로 9:16 카드를 채운다. 머리글은 "완주", 뒤로는 홈.
 *  - 날짜는 오늘, 장소는 걸은 길의 장소 이름. 시각·일기 문단·대사는 기록 저장 전이라 자리표시 [확인 필요]
 *  - 앞면 그림: 미리 만든 하랑이 그림 16장 중 1장 (lib/trip_card_pics.ts). 같은 여행 번호(trip)면 늘 같은 그림.
 *    그림 생성(POST /agents/card)은 지금 쓰지 않는다 (2026-12-03 사용자 결정, 팀 확인 전). 어떤 그림을 쓸지는 창작 후보라 팀이 정한다.
 *
 * 저장한 카드 모드 (saved=1, at=저장 시각) — 장부 > 내 여행에서 저장한 카드를 누르면 연다 (lib/trip_store.ts)
 *  - 미션을 다 마치면 여행 지도가 카드를 이 기기에 저장한다 (2026-12-03 사용자 결정, 팀 확인 전).
 *  - 날짜는 저장한 날. 하랑이 일기는 처음 받아 온 것을 카드에 붙여 두고, 다시 열 때는 새로 쓰지 않는다.
 *  - 머리글은 "내 여행", 뒤로는 장부. [장부에서 보기]·[하랑이와 계속 이야기]는 숨긴다.
 */
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ImageSourcePropType, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/app_text';
import { APP_MAX_WIDTH, CONTENT } from '../components/phone_column';
import { ScreenHead } from '../components/screen_head';
import { TripCard } from '../components/trip_card';
import { makeDiary } from '../lib/agents_api';
import { useAuth } from '../lib/auth_context';
import { listTrips, setTripDiary } from '../lib/trip_store';
import { displayName } from '../lib/profile';
import { useProfile } from '../lib/profile_context';
import { SaveResult, saveCardImages, shareCardImage } from '../lib/save_card';
import { COLOR, pxBox } from '../lib/theme';
import { doneTrip, SAMPLE_TRIPS } from '../lib/trip_card_data';
import { pickTripCardPic } from '../lib/trip_card_pics';
import { useTripTalk } from '../lib/trip_talk_context';

// 공유할 곳 (목업 #tcChips 순서 그대로)
// app: 공유창에서 고를 앱 이름 (안내 문구용). null이면 공유창 대신 링크를 복사한다 (링크 복사)
// soon: 아직 연결 전인 곳. 누르면 안내만 띄운다 (인스타그램 바로 공유는 Meta 앱 ID 연결 뒤, 2026-12-03 사용자 결정)
const SHARE_TO: { label: string; app: string | null; soon?: boolean }[] = [
  { label: '인스타그램', app: '인스타그램', soon: true },
  { label: '카카오톡', app: '카카오톡' },
  { label: '링크 복사', app: null },
];

// 공유 버튼의 그림: 인스타그램·카카오톡은 로고, 링크 복사는 체인 아이콘(아래에서 그린다)
const SHARE_ICON: Record<string, ImageSourcePropType | 'link'> = {
  인스타그램: require('../../assets/share_instagram.png'),
  카카오톡: require('../../assets/share_kakaotalk.png'),
  '링크 복사': 'link',
};

// 공유 링크의 앞부분: 배포된 웹 주소 (captcha_box.tsx와 같은 주소). 개발 중 웹에서는 지금 연 주소를 쓴다
const WEB_BASE = 'https://treagent-web.vercel.app';

// 오늘 날짜 (서버 형식 YYYY-MM-DD)
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 체인 아이콘: 기울어진 고리 두 개를 겹쳐 그린다 (잉크색 테두리, 바탕 없음)
function ChainIcon() {
  const link = { width: 16, height: 10, borderRadius: 5, borderWidth: 2.5, borderColor: COLOR.ink };
  return (
    <View style={{ width: 26, height: 26 }}>
      <View style={[link, { position: 'absolute', left: 1, top: 8, transform: [{ rotate: '-45deg' }] }]} />
      <View style={[link, { position: 'absolute', right: 1, top: 8, transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

export default function TripCardScreen() {
  const params = useLocalSearchParams<{ i?: string; done?: string; title?: string; names?: string; ids?: string; got?: string; trip?: string; theme?: string; shared?: string; saved?: string; at?: string; wx?: string }>();
  const isDone = params.done === '1';
  const isShared = isDone && params.shared === '1'; // 링크를 받은 사람이 연 화면
  const isSaved = isDone && !isShared && params.saved === '1'; // 장부 > 내 여행에서 연 저장한 카드
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const tripTalk = useTripTalk();
  const idx = Math.max(0, Math.min(SAMPLE_TRIPS.length - 1, parseInt(params.i ?? '0', 10) || 0));
  // 완주 모드: 서버 기록 정리 에이전트(POST /agents/diary)가 쓴 하랑이 일기를 마무리 문단에 넣는다. 방문 사실은 서버 도장 장부가 정한다.
  const [diary, setDiary] = useState<{ state: 'loading' | 'ok' | 'fail'; text: string }>({ state: 'loading', text: '' });
  // 받아 온 일기는 저장한 카드에 붙여 둔다 (다시 열 때 새로 쓰지 않게). 저장한 카드에 일기가 있으면 그것을 쓴다.
  useEffect(() => {
    if (!isDone || isShared || !params.ids) return;
    let alive = true;
    const tripRef = params.trip ?? '';
    (async () => {
      if (isSaved && tripRef) {
        const kept = (await listTrips(userId)).find((t) => t.tripRef === tripRef)?.diary;
        if (!alive) return;
        if (kept) return setDiary({ state: 'ok', text: kept });
      }
      const r = await makeDiary(params.title ?? '', today(), (params.ids ?? '').split('|').filter(Boolean));
      if (!alive) return;
      setDiary(r.ok ? { state: 'ok', text: r.data.text } : { state: 'fail', text: '' });
      if (r.ok && tripRef) void setTripDiary(userId, tripRef, r.data.text);
    })();
    return () => { alive = false; };
  }, [isDone, isShared, isSaved, params.ids, params.title, params.trip, userId]);
  // 완주 모드 앞면 그림: 미리 만든 그림 중 1장. 여행 번호로 고르니 다시 열어도 같은 그림이다.
  // useMemo로 한 번만 고른다 (여행 번호가 없을 때 화면이 다시 그려질 때마다 그림이 바뀌지 않게).
  const pic = useMemo(() => (isDone ? pickTripCardPic(params.trip || undefined) : undefined), [isDone, params.trip]);
  const base = isDone ? doneTrip(params.title ?? '', (params.names ?? '').split('|').filter(Boolean), params.got?.split('').map((c) => c === '1'), params.at ? new Date(params.at) : undefined, params.wx) : SAMPLE_TRIPS[idx];
  const withDiary = isDone && !isShared && params.ids && diary.state !== 'fail'
    ? { ...base, close: diary.state === 'ok' ? diary.text : '하랑이가 일기를 쓰고 있어요…' }
    : base;
  const trip = pic ? { ...withDiary, pic } : withDiary;
  const { profile } = useProfile();
  const name = displayName(profile);
  const { width: winW, height: winH } = useWindowDimensions();
  // 폰 네비게이션 바 높이: 크게 보기의 어두운 바탕은 바닥까지 두고, 버튼과 알림만 그만큼 올린다 (2026-12-04)
  const insets = useSafeAreaInsets();
  const [flipped, setFlipped] = useState(false);
  const [full, setFull] = useState(false);
  const [chrome, setChrome] = useState(false); // 전체보기에서 닫기·뒤집기 버튼 보임
  const [toast, setToast] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const show = (text: string) => {
    setToast(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 1800);
  };

  // [저장]·공유 칩: 미리보기 카드 칸을 이미지로 찍는다
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const frontRef = useRef<ComponentRef<typeof View>>(null); // 저장용 앞면 (화면에 보이지 않는 복사본)
  const backRef = useRef<ComponentRef<typeof View>>(null); // 저장용 뒷면
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  const saving = busy !== null; // 찍는 동안에는 카드 위 버튼(⛶·뒤집기)을 숨겨서 이미지에 안 들어가게 한다
  const hideCardButtons = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50)));
  const SAVE_MSG: Record<SaveResult, string> = {
    saved: '사진첩에 카드를 저장했어요',
    saved_no_album: '사진첩에 카드를 저장했어요. 앨범에는 넣지 못했어요',
    downloaded: '카드 이미지를 내려받았어요',
    denied: '사진 저장 권한이 없어요. 설정에서 켜 주세요',
    failed: '카드를 저장하지 못했어요. 다시 해 주세요',
  };
  const onSave = async () => {
    if (busy) return;
    setBusy('save');
    await hideCardButtons();
    show(SAVE_MSG[await saveCardImages(frontRef, backRef)]);
    setBusy(null);
  };
  // 이 카드를 다시 여는 주소. 길 이름·장소 이름·도장·여행 번호만 담는다 (좌표·장소 id·계정 정보는 넣지 않는다)
  const shareLink = () => {
    const base = Platform.OS === 'web' && __DEV__ && typeof window !== 'undefined' ? window.location.origin : WEB_BASE;
    const q = new URLSearchParams({ done: '1', shared: '1', title: params.title ?? '', names: params.names ?? '', got: params.got ?? '', trip: params.trip ?? '', wx: params.wx ?? '' });
    return `${base}/trip_card?${q.toString()}`;
  };
  const copyLink = async () => {
    const url = shareLink();
    try {
      await Clipboard.setStringAsync(url);
      show('링크를 복사했어요. 보낼 곳에 붙여 넣어 주세요');
    } catch {
      show(`복사하지 못했어요. 이 주소를 보내 주세요: ${url}`); // 복사가 막힌 브라우저
    }
  };
  const onShare = async (c: (typeof SHARE_TO)[number]) => {
    if (c.soon) return show(`${c.label} 공유는 준비 중이에요`);
    if (!c.app) return copyLink();
    if (busy) return;
    setBusy('share');
    await hideCardButtons();
    const r = await shareCardImage(cardRef);
    setBusy(null);
    if (r === 'shared') return;
    if (r === 'copied') return show('카드 이미지를 복사했어요. 보낼 곳에 붙여 넣어 주세요');
    if (r === 'unsupported') return show('이 기기에서는 공유창을 열 수 없어요. [저장]으로 받아 주세요');
    if (r === 'failed') show('공유창을 열지 못했어요. 다시 해 주세요');
  };

  const appW = Math.min(winW, APP_MAX_WIDTH);
  // 미리보기 카드: 머리글(100)과 아래 버튼 영역(약 210, 공유 칩이 열리면 약 250)을 빼고 남는 높이에 맞춘다
  const prevW = Math.min(appW - 36, ((winH - 100 - 210) * 9) / 16);
  // 전체보기 카드: 화면을 꽉 채운다 (폭과 높이 중 작은 쪽에 맞춤)
  const fullW = Math.min(appW, (winH * 9) / 16);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/ledger'));
  const home = () => (router.canDismiss() ? router.dismissTo('/') : router.replace('/'));
  const continueTalk = () => {
    if (!params.ids) return;
    tripTalk.requestOpen(params.ids); // 여행 지도가 다시 보일 때 대화를 열고 하랑이가 한마디 한다
    router.dismissTo('/travel');
  };

  return (
    <View style={styles.safe}>
      {isShared ? (
        <ScreenHead title="완주 카드" sub="하랑이와 끝까지 걸은 한 장" />
      ) : isSaved ? (
        <ScreenHead title="내 여행" sub="미션을 마친 여행 한 장" backLabel="‹ 장부" onBack={back} />
      ) : isDone ? (
        <ScreenHead title="완주" sub="하랑이와 함께 끝까지 걸었어요" backLabel="‹ 뒤로" onBack={home} />
      ) : (
        <ScreenHead title="내 여행" sub="지난 여행 한 장" backLabel="‹ 장부" onBack={back} />
      )}
      <View style={[CONTENT, styles.body, { paddingBottom: 16 + insets.bottom }]}>
        <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }}>
          <View ref={cardRef} collapsable={false}>
            <TripCard trip={trip} width={Math.max(160, prevW)} name={name} flipped={flipped} onFlip={() => setFlipped((f) => !f)} onFull={saving ? undefined : () => { setFull(true); setChrome(false); }} showFlip={!saving} />
          </View>
        </View>
        <View style={styles.acts}>
          <Pressable onPress={onSave} disabled={saving} style={[styles.act, styles.save, saving && { opacity: 0.6 }]}>
            <Text style={[styles.actText, { color: '#fff' }]}>{busy === 'save' ? '저장 중…' : '저장'}</Text>
          </Pressable>
          <Pressable onPress={() => setShareOpen(true)} style={styles.act}>
            <Text style={styles.actText}>공유</Text>
          </Pressable>
        </View>
        {isDone && !isShared && !isSaved ? (
          <Pressable onPress={() => router.push({ pathname: '/ledger', params: { tab: 'trips' } })} style={[pxBox(), { marginTop: 10, height: 48, alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={{ color: COLOR.ink, fontWeight: '800', fontSize: 15 }}>장부에서 보기</Text>
          </Pressable>
        ) : null}
        {/* 완주 뒤 여행 지도 대화로 돌아간다 (설계 harangi_talk_today_design_v2.md 5-6). 카드의 글·그림은 그대로 */}
        {isDone && !isShared && !isSaved && params.ids ? (
          <Pressable onPress={continueTalk} style={[pxBox(), { marginTop: 8, height: 48, alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={{ color: COLOR.ink, fontWeight: '800', fontSize: 15 }}>하랑이와 계속 이야기</Text>
          </Pressable>
        ) : null}
      </View>

      {/* 공유 선택 팝업: [공유]를 누르면 가운데에 뜬다. 뒤의 화면은 움직이지 않는다 (목업 #tcChips를 팝업으로 바꿈) */}
      {shareOpen ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Pressable onPress={() => setShareOpen(false)} accessibilityLabel="닫기" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(60,40,20,0.45)' }} />
          <View style={{ width: 280, padding: 18, gap: 10, backgroundColor: COLOR.paper, borderWidth: 3, borderColor: COLOR.ink, borderRadius: 16 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: COLOR.ink, textAlign: 'center' }}>카드 공유하기</Text>
            {SHARE_TO.map((c) => {
              const icon = SHARE_ICON[c.label];
              return (
                <Pressable
                  key={c.label}
                  onPress={() => { setShareOpen(false); onShare(c); }}
                  disabled={saving}
                  style={[pxBox(), { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, (saving || c.soon) && { opacity: 0.6 }]}
                >
                  {icon === 'link' ? <ChainIcon /> : icon ? <Image source={icon} style={{ width: 26, height: 26 }} resizeMode="contain" /> : null}
                  <Text style={{ fontSize: 15, fontWeight: '800', color: COLOR.ink }}>{c.soon ? `${c.label} (개발중)` : c.label}</Text>
                </Pressable>
              );
            })}
            <Pressable onPress={() => setShareOpen(false)} style={[pxBox(), { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 10 }]}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: COLOR.ink }}>닫기</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {full ? (
        <Pressable onPress={() => setChrome((c) => !c)} style={styles.full}>
          <TripCard trip={trip} width={fullW} name={name} flipped={flipped} onFlip={() => setFlipped((f) => !f)} square showFlip={chrome} />
          {chrome ? (
            <Pressable onPress={() => setFull(false)} style={styles.close}>
              <Text style={styles.actText}>닫기</Text>
            </Pressable>
          ) : null}
        </Pressable>
      ) : null}

      {/* 저장용 앞뒷면 복사본: 화면 밖에 두고 한 면씩 찍는다 */}
      <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0 }}>
        <TripCard trip={trip} width={360} name={name} flipped={false} onFlip={() => {}} capture="front" rootRef={frontRef} />
        <TripCard trip={trip} width={360} name={name} flipped={false} onFlip={() => {}} capture="back" rootRef={backRef} />
      </View>
      {toast ? (
        <View style={[styles.toast, { bottom: 24 + insets.bottom }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLOR.cream },
  body: { flex: 1, paddingTop: 14, paddingHorizontal: 18, paddingBottom: 16, gap: 12 },
  acts: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  // 저장·공유 버튼: 목업 #264에서 모서리 6으로 다듬음, 아래 4px 그림자
  act: { width: 150, height: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.paper, borderRadius: 6, borderWidth: 1.5, borderColor: COLOR.ink, boxShadow: `0px 4px 0px 0px ${COLOR.shade}` },
  save: { backgroundColor: COLOR.red },
  actText: { fontSize: 16, fontWeight: '800', color: COLOR.ink },
  // 공유 칩: 목업 .tc-chips span (종이 바탕, 1.5px 테두리, 작은 글자)

  full: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#2b1814', alignItems: 'center', justifyContent: 'center', zIndex: 70 },
  close: { position: 'absolute', left: 16, top: 14, paddingVertical: 7, paddingHorizontal: 12, backgroundColor: COLOR.paper, borderRadius: 6, borderWidth: 1.5, borderColor: COLOR.ink },
  toast: { position: 'absolute', left: 24, right: 24, bottom: 24, backgroundColor: COLOR.ink, paddingVertical: 12, paddingHorizontal: 14, zIndex: 80 },
  toastText: { color: '#fff8ea', fontSize: 15, textAlign: 'center' },
});
