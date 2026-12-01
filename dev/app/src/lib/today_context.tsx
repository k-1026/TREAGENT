import { createContext, ReactNode, useCallback, useContext, useState } from 'react';
import type { TodayPrefs, TodayResult } from './server_api';

type TodayValue = {
  prefs: TodayPrefs | null;
  result: TodayResult | null;
  rounds: number; // "다른 길 새로 불러오기"를 누른 횟수 (0이면 첫 묶음)
  chosen: number | null; // 고른 후보의 번호 (result.routes 안의 위치)
  set: (v: { prefs: TodayPrefs; result: TodayResult; rounds: number }) => void;
  choose: (index: number | null) => void;
  visit: { key: string; count: number } | null; // 어느 길(장소 id 묶음)에서 몇 곳까지 도착했는가. 앱을 켜 둔 동안만 기억한다
  markReached: (key: string, count: number) => void;
  // 친구와 함께: 지금 들어가 있는 팀 (팀 id, 내 역할, 로그인한 사용자 id). 앱을 켜 둔 동안만 기억한다
  party: Party | null;
  setParty: (p: Party | null) => void;
};

export type Party = { id: string; role: 'host' | 'member'; userId: string };

const TodayContext = createContext<TodayValue | null>(null);

export function TodayProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<TodayPrefs | null>(null);
  const [result, setResult] = useState<TodayResult | null>(null);
  const [rounds, setRounds] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);

  const [party, setParty] = useState<Party | null>(null);
  const [visit, setVisit] = useState<{ key: string; count: number } | null>(null);
  // 같은 길에서는 도착 수가 늘기만 한다. 다른 길이면 새로 센다.
  const markReached = useCallback((key: string, count: number) => {
    setVisit((cur) => (cur && cur.key === key && cur.count >= count ? cur : { key, count }));
  }, []);

  const set = (v: { prefs: TodayPrefs; result: TodayResult; rounds: number }) => {
    setPrefs(v.prefs);
    setResult(v.result);
    setRounds(v.rounds);
    setChosen(null);
  };

  return (
    <TodayContext.Provider value={{ prefs, result, rounds, chosen, set, choose: setChosen, visit, markReached, party, setParty }}>
      {children}
    </TodayContext.Provider>
  );
}

export function useToday(): TodayValue {
  const value = useContext(TodayContext);
  if (!value) throw new Error('useToday는 TodayProvider 안에서만 쓸 수 있어요');
  return value;
}