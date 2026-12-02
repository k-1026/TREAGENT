// 미니 게임 순위표 서버 호출. 서버 /games/* (dev/server/src/routes/games.js).
//  - start: 서버가 씨앗(seed)과 티켓을 준다. 장소에서 시작하면 좌표를 본문으로 보내 도착을 확인한다 (서버는 저장하지 않는다).
//  - finish: 점수가 아니라 한 수 목록을 보낸다. 점수는 서버가 다시 계산한다.
//  - board: 상위 10명과 내 순위. 닉네임만 온다.
// 좌표와 오류 내용은 로그에 남기지 않는다. 서버는 로그인이 필요하다 (토큰은 supabase 세션에서 붙인다).
import type { BoardGame } from '../games/shared/play_codes';
import { supabase } from './supabase';

const SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL;

export type GamesResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string };
export type Period = 'week' | 'all';
export type BoardRow = { rank: number; name: string; score: number; durationMs: number; moves: number; me: boolean };
export type Board = { game: BoardGame; mode: string; place: string | null; period: Period; since: string; top: BoardRow[]; me: BoardRow | null };

async function call<T>(path: string, body?: unknown, timeoutMs = 15000): Promise<GamesResult<T>> {
  if (!SERVER_URL) return { ok: false, status: 0, code: 'NO_SERVER_URL' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
    const res = await fetch(`${SERVER_URL}/games${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (res.ok) return { ok: true, data: json as T };
    return { ok: false, status: res.status, code: typeof json?.error === 'string' ? json.error : 'SERVER' };
  } catch (e) {
    return { ok: false, status: 0, code: e instanceof Error && e.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK' };
  } finally {
    clearTimeout(timer);
  }
}

export function startPlay(game: BoardGame, mode: string, placeId: string | null, position?: { latitude: number; longitude: number }) {
  return call<{ ticketId: string; seed: number; onSite: boolean }>('/start', { game, mode, placeId, position });
}

export function finishPlay(ticketId: string, log: number[], times?: number[]) {
  return call<{ score: number; cleared: boolean; durationMs: number; moves: number }>('/finish', { ticketId, log, times }, 30000);
}

export function fetchBoard(game: BoardGame, mode: string, place: string | null, period: Period) {
  const q = new URLSearchParams({ game, mode, period });
  if (place) q.set('place', place);
  return call<Board>(`/board?${q.toString()}`);
}
