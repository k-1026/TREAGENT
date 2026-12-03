// 여행 중 하랑이 대화와 대화 미션 상태 (설계 plan/spec/harangi_talk_today_design_v2.md 5-3, 5-5).
// 길(장소 id 묶음)마다 앱 메모리에만 둔다. 홈에 다녀와도 남고, 다른 길을 고르거나 로그인한 사람이 바뀌면 지운다.
// 서버나 기기에 저장하지 않는다 (사진 원본·좌표는 넣지 않는다).
import { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useAuth } from './auth_context';
import type { MissionGame } from './agents_api';
import type { MissionView, TalkMessage } from './talk_input';

export type MissionState = MissionView & {
  placeIndex: number;
  placeId: string;
  placeName: string;
  seq: number; // 시작할 때마다 늘어난다. 늦게 온 응답을 버리는 데 쓴다
  ticketId: string | null;
  game?: MissionGame | null; // 게임 미션이면 서버가 고른 게임
  played?: boolean; // 게임 미션: [게임 하기]로 게임 화면을 열었는가 (돌아오면 저절로 결과를 낸다)
};

type TripTalkValue = {
  key: string | null;
  messages: TalkMessage[];
  push: (m: Omit<TalkMessage, 'id'>) => void;
  ensure: (key: string) => void; // 다른 길이면 비우고 새로 시작한다
  open: boolean;
  setOpen: (v: boolean) => void;
  once: (tag: string) => boolean; // 그 길에서 처음이면 true
  mission: MissionState | null;
  setMission: (next: MissionState | null | ((cur: MissionState | null) => MissionState | null)) => void;
  currentMission: () => MissionState | null; // 비동기 처리 중 지금 값을 읽는다
  nextSeq: () => number;
  requestOpen: (key: string) => void; // 완주 카드에서 [하랑이와 계속 이야기]
  takeOpenRequest: (key: string) => boolean;
};

const TripTalkContext = createContext<TripTalkValue | null>(null);

export function TripTalkProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const [key, setKey] = useState<string | null>(null);
  const [messages, setMessages] = useState<TalkMessage[]>([]);
  const [open, setOpen] = useState(false);
  const [mission, setMissionState] = useState<MissionState | null>(null);
  const missionRef = useRef<MissionState | null>(null);
  const tags = useRef(new Set<string>());
  const seq = useRef(0);
  const nextId = useRef(1);
  const openReq = useRef<string | null>(null);

  const reset = useCallback(() => {
    setMessages([]);
    setOpen(false);
    missionRef.current = null;
    setMissionState(null);
    tags.current = new Set();
    openReq.current = null;
  }, []);

  // 로그인한 사람이 바뀌면 전부 지운다 (그리는 중에 바로 바꾼다. 다음 ensure에서 길이 달라 나머지도 지운다)
  const [owner, setOwner] = useState(userId);
  if (owner !== userId) {
    setOwner(userId);
    setKey(null);
    setMessages([]);
    setOpen(false);
    setMissionState(null);
  }

  const ensure = useCallback((k: string) => {
    if (key === k) return;
    setKey(k);
    reset();
  }, [key, reset]);

  const push = useCallback((m: Omit<TalkMessage, 'id'>) => {
    const id = nextId.current++;
    setMessages((list) => [...list, { ...m, id }]);
  }, []);

  const once = useCallback((tag: string) => {
    if (tags.current.has(tag)) return false;
    tags.current.add(tag);
    return true;
  }, []);

  const setMission = useCallback((next: MissionState | null | ((cur: MissionState | null) => MissionState | null)) => {
    const value = typeof next === 'function' ? next(missionRef.current) : next;
    missionRef.current = value;
    setMissionState(value);
  }, []);

  const value = useMemo<TripTalkValue>(() => ({
    key, messages, push, ensure, open, setOpen, once, mission, setMission,
    currentMission: () => missionRef.current,
    nextSeq: () => ++seq.current,
    requestOpen: (k: string) => { openReq.current = k; },
    takeOpenRequest: (k: string) => {
      if (openReq.current !== k) return false;
      openReq.current = null;
      return true;
    },
  }), [key, messages, push, ensure, open, once, mission, setMission]);

  return <TripTalkContext.Provider value={value}>{children}</TripTalkContext.Provider>;
}

export function useTripTalk(): TripTalkValue {
  const value = useContext(TripTalkContext);
  if (!value) throw new Error('useTripTalk는 TripTalkProvider 안에서만 쓸 수 있어요');
  return value;
}
