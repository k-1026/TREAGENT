/*
 * [use_chat_party.ts] 친구와 함께를 대화로 (설계 plan/spec/harangi_talk_today_design_v2.md 5-2-1)
 * app/team/* 화면의 서버 호출을 옮겼다 (그 화면들은 지우지 않는다).
 *  - 팀 만들기·참여·후보 받기·고르기·출발은 지금 팀 API를 그대로 쓴다. 판정(누가 방장인지, 길)은 서버가 정한다.
 *  - 실시간 알림이 없어서 화면이 보이는 동안 6초마다 다시 읽는다 [임시값]. 다시 읽을 때는 브리핑(AI)을 부르지 않는다.
 *  - 팀 정보(팀 id, 역할)는 앱 메모리(today_context)에만 둔다. 좌표는 요청 본문으로만 보낸다.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './auth_context';
import { usePlace } from './place_context';
import { DEFAULT_NICKNAME } from './profile';
import { useProfile } from './profile_context';
import {
  choosePartyRoute, createParty, getParty, getPartyCandidates, getPartyRoute, joinParty,
  PartyCandidates, PartyInfo, PartyMember, startParty, Theme, TodayRoute,
} from './server_api';
import { joinedNames, routeKey } from './talk_input';
import { useToday } from './today_context';

const POLL_MS = 6000; // [확인 필요] 임시 값 (app/team/[id]/index.tsx와 같음)

export type PartyEvent =
  | { type: 'joined'; names: string[]; count: number }
  | { type: 'route'; route: TodayRoute }
  | { type: 'started' }
  | { type: 'expired' };

export function useChatParty(onEvent: (e: PartyEvent) => void) {
  const { session } = useAuth();
  const token = session?.access_token;
  const userId = session?.user?.id ?? null;
  const { profile } = useProfile();
  const ageGroup = profile?.ageGroup;
  const { place } = usePlace();
  const { party, setParty } = useToday();
  const [info, setInfo] = useState<PartyInfo | null>(null);
  const [candidates, setCandidates] = useState<PartyCandidates | null>(null);
  const held = useRef<{ mode: string; route: TodayRoute } | null>(null); // 마지막으로 본 팀 길 (방장: 고른 후보, 팀원: 읽은 길)
  const members = useRef<PartyMember[] | null>(null);
  const shownKey = useRef<string | null>(null);
  const stopped = useRef(false); // 출발했거나 끝난 팀은 다시 읽지 않는다
  const eventRef = useRef(onEvent);
  useEffect(() => { eventRef.current = onEvent; }, [onEvent]);

  // 다른 사람으로 로그인했으면 팀 기억을 지운다
  useEffect(() => {
    if (party && party.userId !== userId) setParty(null);
  }, [party, userId, setParty]);

  const partyId = party?.id ?? null;
  const role = party?.role ?? null;

  const tick = useCallback(async () => {
    if (!token || !partyId || stopped.current) return;
    const r = await getParty(token, partyId);
    if (stopped.current) return;
    if (!r.ok) {
      if (r.error === 'PARTY_EXPIRED' || r.error === 'NOT_FOUND') {
        stopped.current = true;
        eventRef.current({ type: 'expired' });
      }
      return; // 그 밖의 읽기 실패는 직전 값을 둔다
    }
    const next = r.data;
    if (members.current) {
      const names = joinedNames(members.current, next.members, DEFAULT_NICKNAME);
      if (names.length > 0) eventRef.current({ type: 'joined', names, count: next.memberCount });
    }
    members.current = next.members;
    setInfo(next);
    // 팀원: 방장이 고른 길을 읽는다. 길이 바뀐 때만 브리핑까지 한 번 더 받는다.
    if (role === 'member' && next.routeChosen && place) {
      const rr = await getPartyRoute(token, partyId, place.latitude, place.longitude, false);
      if (rr.ok && rr.data.route && routeKey(rr.data.route) !== shownKey.current) {
        const full = await getPartyRoute(token, partyId, place.latitude, place.longitude, true);
        const route = full.ok && full.data.route ? full.data.route : rr.data.route;
        shownKey.current = routeKey(route);
        held.current = { mode: full.ok ? full.data.mode : rr.data.mode, route };
        eventRef.current({ type: 'route', route });
      }
    }
    if (next.startedAt) {
      stopped.current = true;
      eventRef.current({ type: 'started' });
    }
  }, [token, partyId, role, place]);

  // 화면이 보이는 동안만 다시 읽는다
  useFocusEffect(
    useCallback(() => {
      if (!partyId) return;
      void tick();
      const timer = setInterval(() => void tick(), POLL_MS);
      return () => clearInterval(timer);
    }, [partyId, tick]),
  );

  const resetLocal = () => {
    setInfo(null);
    setCandidates(null);
    held.current = null;
    members.current = null;
    shownKey.current = null;
    stopped.current = false;
  };

  const create = async (theme: Theme): Promise<string | null> => {
    if (!token || !ageGroup || !userId) return 'UNAUTHORIZED';
    const r = await createParty(token, { ageGroup, theme, companion: 'friends' });
    if (!r.ok) return r.error;
    resetLocal();
    setParty({ id: r.data.partyId, role: 'host', userId });
    const i = await getParty(token, r.data.partyId);
    if (i.ok) {
      members.current = i.data.members;
      setInfo(i.data);
    }
    return null;
  };

  const join = async (code: string): Promise<string | null> => {
    if (!token || !ageGroup || !userId) return 'UNAUTHORIZED';
    const r = await joinParty(token, code, ageGroup);
    if (!r.ok) return r.error;
    resetLocal();
    setParty({ id: r.data.partyId, role: 'member', userId });
    const i = await getParty(token, r.data.partyId);
    if (i.ok) {
      members.current = i.data.members;
      setInfo(i.data);
    }
    return null;
  };

  // 방장만. more가 true면 새 묶음. 돌려주는 값: 오류 코드, 새 묶음인지
  const loadCandidates = async (more: boolean): Promise<{ error: string | null; refreshed: boolean; data: PartyCandidates | null }> => {
    if (!token || !partyId) return { error: 'UNAUTHORIZED', refreshed: false, data: null };
    if (!place) return { error: 'NO_PLACE', refreshed: false, data: null };
    const r = await getPartyCandidates(token, partyId, place.latitude, place.longitude, more);
    if (!r.ok) return { error: r.error, refreshed: false, data: null };
    setCandidates(r.data);
    return { error: null, refreshed: r.data.refreshed, data: r.data };
  };

  const choose = async (index: number): Promise<string | null> => {
    if (!token || !partyId || !candidates) return 'NO_CANDIDATES';
    const r = await choosePartyRoute(token, partyId, { mode: candidates.mode, setNo: candidates.setNo, index });
    if (!r.ok) {
      if (r.error === 'STALE_CANDIDATES') await loadCandidates(false); // 화면이 오래됐으면 최신 묶음을 다시 받는다
      return r.error;
    }
    const route = candidates.routes[index];
    if (route) held.current = { mode: candidates.mode, route };
    setInfo((prev) => (prev ? { ...prev, routeChosen: true } : prev));
    return null;
  };

  // 출발: 방장은 먼저 출발을 알린다. 그 뒤 팀 길을 한 번 읽고, 못 읽으면 가지고 있던 팀 길로 간다.
  const depart = async (): Promise<{ error: string } | { mode: string; route: TodayRoute; theme: string | null }> => {
    if (!token || !partyId) return { error: 'UNAUTHORIZED' };
    if (role === 'host' && !info?.startedAt) {
      const s = await startParty(token, partyId);
      if (!s.ok && s.error !== 'ALREADY_STARTED') return { error: s.error };
      stopped.current = true;
    }
    let fresh: { mode: string; route: TodayRoute } | null = null;
    if (place) {
      const r = await getPartyRoute(token, partyId, place.latitude, place.longitude, false);
      if (r.ok && r.data.route) fresh = { mode: r.data.mode, route: r.data.route };
    }
    const pick = fresh ?? held.current;
    if (!pick) return { error: 'NOT_CHOSEN' };
    return { ...pick, theme: info?.theme ?? null };
  };

  const leave = () => {
    resetLocal();
    setParty(null);
  };

  return { party, info, candidates, create, join, loadCandidates, choose, depart, leave, heldRoute: () => held.current };
}
