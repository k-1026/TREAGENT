/*
 * [use_chat_mission.ts] 여행 지도의 대화 안에서 하는 미션 (설계 plan/spec/harangi_talk_today_design_v2.md 5-5)
 * components/live_mission.tsx의 서버 호출과 문구를 대화로 옮겼다. live_mission.tsx(/mission 화면)는 그대로 둔다.
 *  - 판정과 도장은 서버가 한다 (dev 절대 규칙 3). 앱은 서버가 알려 준 결과만 말한다.
 *  - 시작·힌트·과제 다시 보기는 지휘자의 미션 도구를 칩 명령(command)으로 부른다.
 *  - 제출은 지휘자의 submission(코드 판정, AI를 거치지 않음)으로 보내고, 지휘자가 꺼져 있으면 미션 API로 보낸다 (agents_api.ts).
 *  - 위치는 시작·제출 때 한 번씩 읽어 요청 본문으로만 보낸다. 사진 원본은 대화에 남기지 않는다.
 *  - 모든 await 뒤에 "지금도 같은 미션인가"(seq)를 확인한다. [나중에 하기] 뒤에 늦게 온 응답은 버린다.
 *  - 종류: 포즈 촬영·퀴즈·게임 (2026-12-03 사용자 결정, 영수증은 뺐다).
 *    게임은 [게임 하기]로 서버가 고른 게임 화면을 열고, 돌아와서 [미션 완료]를 누르면 제출한다.
 *    2026-12-04 사용자 결정 (팀 확인 전): 서버는 순위표(깬 판)를 보지 않고, 도착 위치만 확인해 도장을 준다.
 *  - 개발용 걷기 시뮬레이션 중이면 위치는 시뮬레이션 위치이고(lib/location.ts), 사진은 시뮬레이션 제출(sim)로 표시한다.
 *    2026-12-04 사용자 결정 (팀 확인 전, 시연 촬영용): 개발 모드(__DEV__)에서도 사진을 sim으로 내고, 미션 종류를 퀴즈 → 사진 → 게임 차례로 요청한다.
 */
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { AgentResult, Mission, missionErrorText, missionHintByAgent, missionStartByAgent, MissionSubmit, missionTaskByAgent, submitMissionAnswer } from './agents_api';
import { getCurrentLocation, isSimLocation } from './location';
import { LOCATION_HELP, LocationIssue, locationIssue } from './location_help';
import type { OnStep } from './agents_api';
import type { TalkCard } from './talk_input';
import { line } from './talk_lines';
import { useTripTalk } from './trip_talk_context';

const GAME_NOTE = '게임을 하고 돌아와서 [미션 완료]를 누르면 도장을 받아요.';
const HELD = '이번에는 도장을 보류했어요. 나중에 다시 도전할 수 있어요.';
const LOST = '미션 정보가 사라졌어요. 미션을 다시 받아 주세요.';

// 다시 해 볼 때의 문구 (live_mission.tsx와 같음)
function retryText(code: string | null, left: number | null): string {
  const c = code ?? '';
  if (c === 'DUPLICATE') return '이미 낸 사진이에요. 다른 사진으로 다시 해 봐요.';
  if (c === 'IMAGE_FORMAT' || c === 'GPS_OUT' || c === 'ALREADY_STAMPED') return missionErrorText(c);
  return `아쉬워요. 다시 해 봐요. (남은 기회 ${left ?? 0}번)`;
}

// 위치와, 못 읽었으면 그 이유(권한 거절·브라우저 차단·GPS 꺼짐)를 함께 돌려준다
async function readPosition(): Promise<{ pos?: { latitude: number; longitude: number }; issue: LocationIssue | null }> {
  const loc = await getCurrentLocation();
  if (loc.status === 'ok') return { pos: { latitude: loc.latitude, longitude: loc.longitude }, issue: null };
  return { issue: locationIssue(loc, Platform.OS) };
}

// think: 생각 과정 (lib/use_thinking.ts). 시작·제출 동안 서버 단계를 보여 주고 끝나면 접은 요약을 남긴다.
type Think = { begin: () => void; onStep: OnStep; end: () => TalkCard | null };
export function useChatMission(o: { placeIds: string[]; courseTitle: string; theme?: string; onEnd: (stamped: boolean, placeId?: string) => void; think?: Think }) {
  const talk = useTripTalk();
  const { push, setMission, currentMission, nextSeq } = talk;
  const { placeIds, courseTitle, theme, onEnd, think } = o;
  const thinkEnd = useCallback(() => {
    const card = think?.end();
    if (card) push({ who: 'hara', card });
  }, [think, push]);
  const stale = useCallback((seq: number) => currentMission()?.seq !== seq, [currentMission]);

  // 서버가 준 미션을 대화에 놓는다 (시작 버튼으로 받았든, 지휘자가 시작했든)
  const adopt = useCallback((m: Mission, base: { placeIndex: number; placeId: string; placeName: string; seq?: number }) => {
    const seq = base.seq ?? nextSeq();
    setMission({ status: 'ready', kind: m.kind, game: m.game ?? null, submitsLeft: m.submitsLeft, ticketId: m.ticketId, placeIndex: base.placeIndex, placeId: base.placeId, placeName: base.placeName, seq });
    if (m.explanation) push({ who: 'hara', text: m.explanation });
    push({ who: 'hara', text: m.task, ...(m.kind === 'game' ? { note: GAME_NOTE } : {}) });
  }, [nextSeq, setMission, push]);

  const start = useCallback(async (placeIndex: number, placeId: string, placeName: string) => {
    const cur = currentMission();
    if (cur && cur.placeId === placeId && cur.status !== 'error' && cur.status !== 'lost') return; // 이미 하는 중
    const seq = nextSeq();
    setMission({ status: 'preparing', placeIndex, placeId, placeName, seq, ticketId: null });
    push({ who: 'hara', text: line('prep'), note: `${placeIndex + 1}번 ${placeName}` });
    const { pos, issue } = await readPosition();
    if (stale(seq)) return;
    if (!pos) {
      // 위치를 못 읽은 이유에 맞는 안내를 붙이고, [위치 권한 허용하기]·[설정 열기] 칩을 낸다 (talk_input.ts missionChoices)
      push({ who: 'hara', text: missionErrorText('NO_POSITION'), ...(issue ? { note: LOCATION_HELP[issue] } : {}) });
      setMission((m) => (m ? { ...m, status: 'error', locIssue: issue ?? 'off' } : m));
      return;
    }
    think?.begin();
    // 개발 모드(시연 촬영)에서는 장소 순서대로 퀴즈 → 사진 → 게임을 차례로 요청한다.
    //   서버가 MISSION_SIM_ALLOWED=1일 때만 따르고, 그 장소에서 낼 수 없는 종류면 무작위로 고른다.
    const devKind = __DEV__ ? (['quiz', 'photo', 'game'] as const)[placeIndex % 3] : undefined;
    const r = await missionStartByAgent(placeId, pos, placeIds, think?.onStep, devKind); // 지휘자의 미션 도구 (꺼져 있으면 미션 API)
    thinkEnd();
    if (stale(seq)) return;
    if (!r.ok) {
      push({ who: 'hara', text: missionErrorText(r.code) });
      setMission((m) => (m ? { ...m, status: 'error' } : m));
      return;
    }
    adopt(r.data.mission, { placeIndex, placeId, placeName: r.data.place.name || placeName, seq });
  }, [currentMission, nextSeq, setMission, push, stale, adopt, placeIds, think, thinkEnd]);

  // 제출 결과를 말로 바꾼다
  const settle = useCallback((r: AgentResult<MissionSubmit>) => {
    if (!r.ok) {
      if (r.code === 'NO_TICKET') {
        push({ who: 'hara', text: LOST });
        setMission((cur) => (cur ? { ...cur, status: 'lost', ticketId: null } : cur));
        return;
      }
      push({ who: 'hara', text: missionErrorText(r.code) });
      setMission((cur) => (cur ? { ...cur, status: 'ready' } : cur));
      return;
    }
    if (r.data.status === 'stamped') {
      const placeId = currentMission()?.placeId; // 개발 모드에서 이 여행의 도장으로 남긴다 (travel.tsx endMission)
      push({ who: 'hara', text: line('stamped'), card: { type: 'stamp' } });
      setMission(null);
      onEnd(true, placeId);
      return;
    }
    if (r.data.status === 'held') {
      push({ who: 'hara', text: HELD });
      setMission(null);
      onEnd(false);
      return;
    }
    push({ who: 'hara', text: retryText(r.data.code, r.data.submitsLeft) });
    setMission((cur) => (cur ? { ...cur, status: 'ready', submitsLeft: r.data.submitsLeft ?? cur.submitsLeft } : cur));
  }, [push, setMission, onEnd, currentMission]);

  const context = { step: 'mission' as const, placeIds, courseTitle, theme };

  const answer = useCallback(async (text: string) => {
    const m = currentMission();
    if (!m || m.status !== 'ready' || !m.ticketId || m.kind !== 'quiz') return;
    push({ who: 'me', text });
    setMission({ ...m, status: 'checking' });
    const { pos, issue } = await readPosition();
    if (stale(m.seq)) return;
    if (!pos) {
      // 제출할 때 위치를 못 읽으면 서버에 보내지 않고 안내만 한다. 권한을 허용한 뒤 다시 내면 된다.
      push({ who: 'hara', text: missionErrorText('NO_POSITION'), ...(issue ? { note: LOCATION_HELP[issue] } : {}) });
      setMission({ ...m, status: 'ready' });
      return;
    }
    think?.begin();
    // 개발 모드면 시연용 제출로 표시한다 (서버가 MISSION_SIM_ALLOWED=1이면 도장을 DB에 쓰지 않는다)
    const r = await submitMissionAnswer(m.ticketId, { answer: text, ...(__DEV__ ? { sim: true } : {}) }, context, pos, think?.onStep);
    thinkEnd();
    if (stale(m.seq)) return;
    settle(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMission, push, setMission, stale, settle, placeIds, courseTitle, theme, think, thinkEnd]);

  const photo = useCallback(async (from: 'camera' | 'library') => {
    const m = currentMission();
    if (!m || m.status !== 'ready' || !m.ticketId) return;
    const perm = from === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      push({ who: 'hara', text: '사진 권한이 없어요. 설정에서 허용해 주세요.' });
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.5, exif: false, allowsEditing: false };
    const picked = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const b64 = picked.canceled ? null : picked.assets?.[0]?.base64;
    if (!b64 || stale(m.seq)) return;
    push({ who: 'me', text: '사진을 보냈어요' }); // 사진 원본은 대화에 넣지 않는다
    setMission({ ...m, status: 'checking' });
    const { pos, issue } = await readPosition();
    if (stale(m.seq)) return;
    if (!pos) {
      // 제출할 때 위치를 못 읽으면 서버에 보내지 않고 안내만 한다. 권한을 허용한 뒤 다시 내면 된다.
      push({ who: 'hara', text: missionErrorText('NO_POSITION'), ...(issue ? { note: LOCATION_HELP[issue] } : {}) });
      setMission({ ...m, status: 'ready' });
      return;
    }
    think?.begin();
    // 개발 모드(__DEV__, Expo 개발 서버로 연 앱)나 걷기 시뮬레이션이면 시뮬레이션 사진으로 표시한다.
    //   실제 통과 여부는 서버가 MISSION_SIM_ALLOWED=1일 때만 정한다 (AI 판정 없이 통과).
    const simPhoto = __DEV__ || isSimLocation();
    const r = await submitMissionAnswer(m.ticketId, { imageBase64: b64, ...(simPhoto ? { sim: true } : {}) }, context, pos, think?.onStep);
    thinkEnd();
    if (stale(m.seq)) return;
    settle(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMission, push, setMission, stale, settle, placeIds, courseTitle, theme, think, thinkEnd]);

  // 게임 미션: 서버가 고른 게임 화면을 이 장소로 연다. 게임 화면이 도착 확인(위치)과 판 기록을 서버에 보낸다.
  const game = useCallback(() => {
    const m = currentMission();
    if (!m || m.status !== 'ready' || m.kind !== 'game' || !m.game) return;
    setMission({ ...m, played: true });
    router.push({ pathname: `/games/${m.game.id}` as never, params: { place: m.placeId, name: m.placeName, mission: '1' } }); // mission: 끝 화면에 [미션 완료]를 보인다
  }, [currentMission, setMission]);

  // 게임 미션 제출 ([미션 완료]): 낼 것은 없다. 서버는 도착 위치만 확인하고 도장을 준다 (순위표는 보지 않는다)
  //   인증에 실패해도 played는 그대로 둬서 [미션 완료]를 다시 누를 수 있게 한다
  const gameCheck = useCallback(async () => {
    const m = currentMission();
    if (!m || m.status !== 'ready' || !m.ticketId || m.kind !== 'game') return;
    push({ who: 'me', text: '미션 완료' });
    setMission({ ...m, status: 'checking' });
    const { pos, issue } = await readPosition();
    if (stale(m.seq)) return;
    if (!pos) {
      push({ who: 'hara', text: missionErrorText('NO_POSITION'), ...(issue ? { note: LOCATION_HELP[issue] } : {}) });
      setMission({ ...m, status: 'ready' });
      return;
    }
    think?.begin();
    const r = await submitMissionAnswer(m.ticketId, __DEV__ ? { sim: true } : {}, context, pos, think?.onStep); // 개발 모드: 시연용 제출
    thinkEnd();
    if (stale(m.seq)) return;
    settle(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMission, push, setMission, stale, settle, placeIds, courseTitle, theme, think, thinkEnd]);

  const hint = useCallback(async () => {
    const m = currentMission();
    if (!m?.ticketId) return;
    const r = await missionHintByAgent(m.ticketId);
    if (stale(m.seq)) return;
    push({ who: 'hara', text: r.ok ? `힌트: ${r.data.hint}` : r.code === 'HINT_LIMIT' ? '힌트는 두 번까지 볼 수 있어요.' : r.code === 'NO_TICKET' ? LOST : missionErrorText(r.code) });
    if (!r.ok && r.code === 'NO_TICKET') setMission((cur) => (cur ? { ...cur, status: 'lost', ticketId: null } : cur));
  }, [currentMission, stale, push, setMission]);

  const task = useCallback(async () => {
    const m = currentMission();
    if (!m?.ticketId) return;
    const r = await missionTaskByAgent(m.ticketId);
    if (stale(m.seq)) return;
    push({ who: 'hara', text: r.ok ? `과제: ${r.data.task}` : r.code === 'NO_TICKET' ? LOST : missionErrorText(r.code) });
    if (!r.ok && r.code === 'NO_TICKET') setMission((cur) => (cur ? { ...cur, status: 'lost', ticketId: null } : cur));
  }, [currentMission, stale, push, setMission]);

  const retry = useCallback(() => {
    const m = currentMission();
    if (!m) return;
    void start(m.placeIndex, m.placeId, m.placeName);
  }, [currentMission, start]);

  const later = useCallback(() => {
    if (!currentMission()) return;
    push({ who: 'hara', text: line('later') });
    setMission(null);
    onEnd(false);
  }, [currentMission, push, setMission, onEnd]);

  return { start, adopt, answer, photo, game, gameCheck, hint, task, retry, later };
}
