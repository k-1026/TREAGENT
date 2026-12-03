/*
 * [rank_share.tsx] 내 순위 카드와 [공유하기] (게임 페이지 순위표 아래, shared/game_ranking.tsx가 쓴다)
 *
 * 2026-12-02 사용자 요청 (팀 확인 전): 순위 나온 것을 공유하는 기능.
 *  - 카드에는 내 기록만 넣는다: 게임 이름, 모드, 기간(이번 주/전체), 장소 이름(장소 순위일 때), 내 순위, 내 기록, 오늘 날짜.
 *    다른 사람 닉네임은 넣지 않는다 (밖으로 나가는 이미지라 남의 이름이 퍼지지 않게. 루트 CLAUDE.md 개인정보).
 *    내 닉네임도 넣지 않는다 [결정 필요: 넣을지 팀 확인].
 *  - [공유하기]: 카드를 PNG로 찍어 공유창을 연다 (lib/save_card.ts shareCardImage, 여행 카드와 같은 방식).
 *    이미지 공유가 안 되는 곳(일부 웹 브라우저)은 글로 공유하고, 그것도 안 되면 글을 복사한다.
 *  - 기록이 없으면(한 판도 안 했거나, 다 깨지 못해 시간 순위에 없음) 카드와 버튼을 보이지 않는다.
 * 순위는 보여 주기만 한다. 도장·포인트와 잇지 않는다 (dev/CLAUDE.md 절대 규칙 3).
 * 문구는 [임시 문구] (창작, 팀 확인 전). 해요체, 금칙어(유일·최초·최고) 없음.
 */
import { ComponentRef, useRef, useState } from 'react';
import { Image, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { Text } from '../../components/app_text';
import { GAMES } from '../../app/games';
import type { BoardRow, Period } from '../../lib/games_api';
import { shareCardImage } from '../../lib/save_card';
import { COLOR, pxBox } from '../../lib/theme';
import { gameName, modeLabel, modesOf, recordText } from './board_labels';
import { HaraFace } from './hara_face';
import type { BoardGame } from './play_codes';

type Props = { game: BoardGame; mode: string; period: Period; placeName: string | null; me: BoardRow };

function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

// 카드 위 작은 글: "보통 · 이번 주 · 약령시 박물관"
function scopeText({ game, mode, period, placeName }: Omit<Props, 'me'>): string {
  const parts = [modesOf(game).length > 1 ? modeLabel(game, mode) : null, period === 'week' ? '이번 주' : '전체 기간', placeName ?? '모든 곳'];
  return parts.filter(Boolean).join(' · ');
}

export function shareText(p: Props): string {
  return `${gameName(p.game)} ${scopeText(p)} 순위에서 ${p.me.rank}위를 했어요! (${recordText(p.game, p.me)}, ${today()})`;
}

// 웹에서 이미지 공유가 안 될 때: 글 공유 → 글 복사
async function shareTextFallback(text: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  try {
    if (Platform.OS !== 'web') {
      const r = await Share.share({ message: text });
      return r.action === Share.dismissedAction ? 'cancelled' : 'shared';
    }
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    if (nav?.share) {
      await nav.share({ text });
      return 'shared';
    }
    if (nav?.clipboard) {
      await nav.clipboard.writeText(text);
      return 'copied';
    }
    return 'failed';
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return 'cancelled';
    if (__DEV__) console.warn('[rank_share] 글 공유 실패', e);
    return 'failed';
  }
}

export function RankShare(props: Props) {
  const { game, me } = props;
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const icon = GAMES.find((g) => g.id === game)?.icon;

  const onShare = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const r = await shareCardImage(cardRef, { base: `game_rank_${game}`, title: '내 순위 공유' });
    if (r === 'copied') setMsg('순위 카드 이미지를 복사했어요. 붙여 넣어 보내 주세요.');
    else if (r === 'unsupported' || r === 'failed') {
      const t = await shareTextFallback(shareText(props));
      if (t === 'copied') setMsg('공유창을 열 수 없어서 순위 글을 복사했어요. 붙여 넣어 보내 주세요.');
      else if (t === 'failed') setMsg('공유하지 못했어요. 잠시 뒤 다시 해 주세요.');
    }
    setBusy(false);
  };

  return (
    <View style={styles.wrap}>
      {/* 이 칸이 그대로 이미지로 찍힌다 (collapsable=false: 안드로이드에서 찍을 칸이 사라지지 않게) */}
      <View ref={cardRef} collapsable={false} style={[pxBox(COLOR.yellow), styles.card]}>
        <View style={styles.head}>
          {icon ? <Image source={icon} style={styles.icon} accessibilityIgnoresInvertColors /> : null}
          <View style={styles.headText}>
            <Text style={styles.game}>{gameName(game)}</Text>
            <Text style={styles.scope}>{scopeText(props)}</Text>
          </View>
          <HaraFace size={40} mood="laugh" />
        </View>
        <View style={styles.body}>
          <Text style={styles.rank}>{me.rank}위</Text>
          <Text style={styles.record}>{recordText(game, me)}</Text>
        </View>
        <Text style={styles.foot}>하랑이 게임 주머니 · {today()}</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="내 순위 공유하기"
        disabled={busy}
        onPress={() => void onShare()}
        style={({ pressed }) => [pxBox(COLOR.red, COLOR.redDark), styles.btn, (pressed || busy) && { opacity: 0.85 }]}
      >
        <Text style={styles.btnText}>{busy ? '공유 준비 중…' : '내 순위 공유하기'}</Text>
      </Pressable>
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  card: { padding: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 44, height: 44, borderRadius: 8, borderWidth: 1.5, borderColor: COLOR.ink },
  headText: { flex: 1 },
  game: { fontSize: 16, fontWeight: '800', color: COLOR.ink },
  scope: { fontSize: 12, color: COLOR.muted, marginTop: 2 },
  body: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 12 },
  rank: { fontSize: 34, fontWeight: '900', color: COLOR.red },
  record: { fontSize: 18, fontWeight: '800', color: COLOR.ink },
  foot: { fontSize: 11, color: COLOR.muted, textAlign: 'right' },
  btn: { alignItems: 'center', paddingVertical: 11 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  msg: { fontSize: 12, lineHeight: 18, color: COLOR.muted, textAlign: 'center' },
});
