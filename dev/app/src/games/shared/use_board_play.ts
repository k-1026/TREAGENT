/*
 * [use_board_play.ts] 게임 화면과 순위표 서버를 잇는 훅
 *
 *  - begin(mode): 판을 시작하기 전에 부른다. 서버에서 씨앗과 티켓을 받아 씨앗을 돌려준다.
 *      장소(place)에서 연 게임이면 현재 위치를 한 번 읽어 함께 보낸다 (도착 확인용, 서버는 저장하지 않는다).
 *      서버에 닿지 못하면(로그인 전, 인터넷 없음) 기기 씨앗을 돌려준다. 게임은 되지만 순위에는 기록되지 않는다.
 *  - done이 true가 되면(판이 끝나면) record()로 한 수 목록을 꺼내 한 번만 보낸다. 점수는 서버가 다시 계산한다.
 *  - line: 판이 끝난 뒤 안내에 덧붙일 한 줄 (기록 중 / 이번 주 몇 위 / 기록 안 됨).
 *  - openBoard(): 이 게임 페이지(/games/guide, 설명과 순위표)로 게임 화면을 바꾼다. 방금 한 모드를 먼저 고르고,
 *      도착이 확인된 판이면 장소 순위를, 아니면 모든 곳 순위를 먼저 보여 준다 (장소 배경을 위해 place는 그대로 넘긴다).
 *      2026-12-02 사용자 요청 (팀 확인 전): 순위표는 각 게임 페이지 안에서만 보여 준다.
 * 문구는 [임시 문구] (창작, 팀 확인 전).
 */
import { Href, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBoard, finishPlay, startPlay } from '../../lib/games_api';
import { getCurrentLocation } from '../../lib/location';
import { byTime } from './board_labels';
import type { BoardGame } from './play_codes';
import { localSeed } from './seeded_rand';

type Ticket = { id: string; mode: string; onSite: boolean };
type Sent = { ticketId: string; ok: boolean; rank: number | null; placeRank: number | null };

export function useBoardPlay(game: BoardGame, place: string | undefined, done: boolean, record: () => { log: number[]; times: number[] }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const [lastMode, setLastMode] = useState<string | null>(null);
  const sending = useRef<string | null>(null);

  const begin = useCallback(
    async (mode: string): Promise<number> => {
      setBusy(true);
      setLastMode(mode);
      let position: { latitude: number; longitude: number } | undefined;
      if (place) {
        const loc = await getCurrentLocation();
        if (loc.status === 'ok') position = { latitude: loc.latitude, longitude: loc.longitude };
      }
      const r = await startPlay(game, mode, place ?? null, position);
      setBusy(false);
      if (r.ok) {
        setTicket({ id: r.data.ticketId, mode, onSite: r.data.onSite });
        return r.data.seed;
      }
      setTicket(null);
      return localSeed();
    },
    [game, place],
  );

  // 판이 끝나면 한 번만 보낸다
  useEffect(() => {
    if (!done || !ticket || sending.current === ticket.id) return;
    sending.current = ticket.id;
    const t = ticket;
    const { log, times } = record();
    void (async () => {
      const r = await finishPlay(t.id, log, byTime(game) ? times : undefined);
      if (!r.ok) {
        setSent({ ticketId: t.id, ok: false, rank: null, placeRank: null });
        return;
      }
      const [all, here] = await Promise.all([
        fetchBoard(game, t.mode, null, 'week'),
        t.onSite && place ? fetchBoard(game, t.mode, place, 'week') : Promise.resolve(null),
      ]);
      setSent({
        ticketId: t.id,
        ok: true,
        rank: all.ok ? (all.data.me?.rank ?? null) : null,
        placeRank: here && here.ok ? (here.data.me?.rank ?? null) : null,
      });
    })();
  }, [done, ticket, record, game, place]);

  let line: string | null = null;
  if (busy) line = '순위표에 연결하고 있어요…';
  else if (done && !ticket) line = '이번 판은 순위에 기록되지 않아요 (서버에 연결하지 못했어요).';
  else if (done && ticket) {
    if (sent?.ticketId !== ticket.id) line = '기록을 보내고 있어요…';
    else if (!sent.ok) line = '이번 판은 순위에 기록하지 못했어요.';
    else {
      const parts = [sent.rank !== null ? `이번 주 ${sent.rank}위` : null, sent.placeRank !== null ? `이 장소 ${sent.placeRank}위` : null].filter(Boolean);
      const unranked = byTime(game) && sent.rank === null; // 다 깨지 못한 판은 시간 순위에 들지 않는다
      line = parts.length ? `${parts.join(' · ')}예요.` : unranked ? '다 깨면 시간 순위에 올라가요.' : '기록했어요.';
    }
  }

  const openBoard = useCallback(() => {
    const mode = ticket?.mode ?? lastMode;
    const params = new URLSearchParams({ game });
    if (mode) params.set('mode', mode);
    if (place) {
      params.set('place', place);
      if (!ticket?.onSite) params.set('at', 'all');
    }
    router.replace(`/games/guide?${params.toString()}` as Href);
  }, [game, place, ticket, lastMode]);

  return { begin, busy, line, openBoard, onSite: ticket?.onSite ?? false };
}
