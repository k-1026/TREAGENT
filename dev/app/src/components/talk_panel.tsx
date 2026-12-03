/*
 * [talk_panel.tsx] 하랑이 대화 부품 (설계 plan/spec/harangi_talk_today_design_v2.md 5-1, 데모 storyboard/harangi_chat_demo_v1.html)
 *
 *  - NowLine: 화면 위 한 줄 "[지금 단계] 지금 하는 일". 앱이 실제로 아는 상태만 쓴다.
 *  - TalkLog: 대화 목록 (하랑이 말풍선 · 내 말풍선 · 카드). 카드 모양은 화면이 renderCard로 그린다.
 *    기다리는 동안은 서버가 보낸 생각 과정 단계를 보여 주고(✓ ✕ ⟳), 끝나면 "생각 과정 N단계 · N초 ▸"로 접는다.
 *  - TalkControls: 고를 말(칩) 줄 + 질문 칩 줄 + 입력칸 + 빨간 보내기. 모양은 app/chat.tsx를 따른다.
 *  - TalkBar: 여행 지도에서 대화가 닫혀 있을 때 보이는 한 줄 (하랑이 마지막 말 · 대화 열기 ▴)
 * 이 파일은 화면 상태를 모른다. 무엇을 고를지, 적은 말을 어디로 보낼지는 화면이 정한다.
 */
import { ComponentRef, ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleProp, StyleSheet, TextInput, View, ViewStyle } from 'react-native';
import { Text } from './app_text';
import { TYPE_LABEL } from '../lib/labels';
import type { TodayRoute } from '../lib/server_api';
import { ANSWER_MAX, InputMode, QUESTION_MAX, TalkCard, TalkChoice, TalkMessage } from '../lib/talk_input';
import { COLOR } from '../lib/theme';
import { secText, ThinkStep } from '../lib/think_steps';
import { currentTask, type Thinking } from '../lib/use_thinking';
import { Tag } from './chip';
import { PixelSprite } from './pixel_book';

const FACE = require('../../assets/harangi_face_v1.png');
// 보내기 버튼의 흰 화살표 (app/chat.tsx와 같은 그림)
const SEND_ARROW = ['KK.....', '.KK....', '..KK...', '...KK..', '..KK...', '.KK....', 'KK.....'];

export function NowLine({ stage, text, working }: { stage: string; text: string; working?: boolean }) {
  return (
    <View style={styles.now} accessibilityRole="text" accessibilityLiveRegion="polite">
      <Text style={styles.stage}>{stage}</Text>
      <Text style={styles.nowText} numberOfLines={1}>{text}</Text>
      {working ? <ActivityIndicator size="small" color={COLOR.red} /> : null}
    </View>
  );
}

// 생각 과정 한 줄: ✓ 끝 · ✕ 실패(이유) · ⟳ 하는 중
function StepLine({ s }: { s: ThinkStep }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
      {s.status === 'run' ? (
        <ActivityIndicator size="small" color={COLOR.muted} style={{ width: 14, height: 14, marginTop: 1 }} />
      ) : (
        <Text style={[styles.stepMark, { color: s.status === 'ok' ? COLOR.sageInk : COLOR.redDark }]}>{s.status === 'ok' ? '✓' : '✕'}</Text>
      )}
      <Text style={[styles.stepText, s.status === 'run' && { color: COLOR.ink }]}>
        {s.label}
        {s.status === 'ok' && s.ms !== null ? ` · ${secText(s.ms)}` : ''}
        {s.note ? `: ${s.note}` : ''}
      </Text>
    </View>
  );
}

// 하는 중: 끝난 뒤와 같은 "생각 과정" 토글을 질문하자마자 펼친 채로 보인다 (사용자 요청 2026-12-02).
//   머리줄: "생각 과정 N단계 · 12초 ▾", 아래에 지금 하는 일과 지금까지의 단계 (서버가 보낸 단계만). 누르면 접힌다.
//   지금 하는 일은 서버가 하고 있는 단계, 없으면 화면이 begin(task)에 넘긴 일이다.
function ThinkingBubble({ thinking }: { thinking: Thinking }) {
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const sec = Math.max(0, Math.floor((now - thinking.startedAt) / 1000));
  return (
    <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityLabel="생각 과정 접기·펼치기" style={[styles.thought, { gap: 5 }]}>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={COLOR.red} style={{ width: 14, height: 14 }} />
        <Text style={styles.thoughtHead}>{`생각 과정 ${thinking.steps.length}단계 · ${sec}초 ${open ? '▾' : '▸'}`}</Text>
      </View>
      {open ? <Text style={[styles.stepText, { color: COLOR.ink }]}>{currentTask(thinking)}</Text> : null}
      {open && thinking.steps.length === 0 && sec >= 3 ? <Text style={styles.stepText}>단계 정보 없이 결과를 기다리는 중이에요</Text> : null}
      {open ? thinking.steps.map((s, i) => <StepLine key={`${s.key}-${i}`} s={s} />) : null}
    </Pressable>
  );
}

// 끝난 생각 과정: 접혀 있다가 누르면 펼친다
function ThoughtSummary({ steps, ms }: { steps: ThinkStep[]; ms: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityLabel="생각 과정 보기" style={[styles.thought, { gap: 5 }]}>
      <Text style={styles.thoughtHead}>{`생각 과정 ${steps.length}단계 · ${secText(ms)} ${open ? '▾' : '▸'}`}</Text>
      {open ? steps.map((s, i) => <StepLine key={`${s.key}-${i}`} s={s} />) : null}
    </Pressable>
  );
}

export function TalkLog({
  messages,
  renderCard,
  style,
  busy,
  thinking,
}: {
  messages: TalkMessage[];
  renderCard?: (card: TalkCard, id: number) => ReactNode;
  style?: StyleProp<ViewStyle>;
  busy?: boolean;
  thinking?: Thinking | null; // 서버가 단계를 보내 주는 동안 (없으면 "생각 중이에요…" 한 줄)
}) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView
      ref={ref}
      style={[{ flex: 1 }, style]}
      contentContainerStyle={styles.logInner}
      onContentSizeChange={() => ref.current?.scrollToEnd({ animated: true })}
      keyboardShouldPersistTaps="handled"
    >
      {messages.map((m) =>
        m.who === 'me' ? (
          <View key={m.id} style={[styles.msg, styles.msgMe]}>
            <View style={[styles.bubble, styles.bubbleMe]}>
              <Text style={styles.bubbleText}>{m.text}</Text>
            </View>
          </View>
        ) : (
          <View key={m.id} style={styles.msg}>
            <Image source={FACE} style={styles.avatar} resizeMode="cover" accessibilityLabel="하랑이" />
            <View style={styles.haraCol}>
              {m.text ? (
                <View style={[styles.bubble, styles.bubbleHara]}>
                  <Text style={styles.bubbleText}>{m.text}</Text>
                </View>
              ) : null}
              {m.note ? <Text style={styles.note}>{m.note}</Text> : null}
              {m.card?.type === 'thought' ? <ThoughtSummary steps={m.card.steps} ms={m.card.ms} /> : null}
              {m.card && m.card.type !== 'thought' && renderCard ? <View style={styles.cardWrap}>{renderCard(m.card, m.id)}</View> : null}
            </View>
          </View>
        ),
      )}
      {busy && thinking ? (
        <View style={styles.msg}>
          <Image source={FACE} style={styles.avatar} resizeMode="cover" />
          <ThinkingBubble thinking={thinking} />
        </View>
      ) : busy ? (
        <View style={styles.msg}>
          <Image source={FACE} style={styles.avatar} resizeMode="cover" />
          <View style={[styles.bubble, styles.bubbleHara, { flexDirection: 'row', gap: 6, alignItems: 'center' }]}>
            <ActivityIndicator size="small" color={COLOR.muted} />
            <Text style={[styles.bubbleText, { color: COLOR.muted }]}>생각 중이에요…</Text>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const PLACEHOLDER: Record<InputMode, string> = { free: '하랑이에게 물어보기', quiz: '퀴즈 답 적기', code: '초대 코드 8글자' };

export function TalkControls({
  title,
  choices,
  questions = [],
  busy,
  mode,
  onChoice,
  onQuestion,
  onSubmit,
  disabled,
  onMore,
}: {
  title?: string;
  choices: readonly TalkChoice[];
  questions?: readonly TalkChoice[];
  busy: boolean;
  mode: InputMode;
  onChoice: (c: TalkChoice) => void;
  onQuestion?: (c: TalkChoice) => void;
  onSubmit: (text: string) => void;
  disabled?: boolean; // 칩과 입력을 모두 막는다 (예: 프로필을 읽기 전)
  onMore?: () => void; // 있으면 입력칸 왼쪽에 [⋯](예시 질문 더보기) 버튼을 둔다
}) {
  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(false);
  // 글자를 적으려고 하면(입력칸을 눌렀거나 글자가 있으면) 칩 줄과 [⋯]을 숨겨 입력에 집중하게 한다
  const quiet = focused || input.length > 0;
  const locked = busy || !!disabled;
  const shown = choices.filter((c) => !c.hidden);
  const send = () => {
    const t = input.trim();
    if (!t || locked) return;
    setInput('');
    onSubmit(t);
  };
  return (
    <View>
      {!quiet && (shown.length > 0 || questions.length > 0) ? (
        <View style={styles.chips}>
          {shown.length > 0 ? (
            <View style={styles.chipRow}>
              {title ? <Text style={styles.chipTitle}>{title}</Text> : null}
              {shown.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => onChoice(c)}
                  disabled={locked}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.chip, styles.pick, c.primary && styles.main, locked && { opacity: 0.5 }, pressed && styles.pressed]}
                >
                  <Text style={[styles.chipText, c.primary && { color: '#fff' }]}>{c.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {questions.length > 0 ? (
            <View style={styles.chipRow}>
              {questions.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => onQuestion?.(c)}
                  disabled={locked}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.chip, locked && { opacity: 0.5 }, pressed && styles.pressed]}
                >
                  <Text style={[styles.chipText, { fontSize: 12 }]}>{c.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={styles.inputBar}>
        {onMore && !quiet ? (
          <Pressable
            onPress={onMore}
            disabled={locked}
            accessibilityRole="button"
            accessibilityLabel="예시 질문 더보기"
            style={({ pressed }) => [styles.send, { backgroundColor: COLOR.paper }, locked && { opacity: 0.6 }, pressed && styles.pressed]}
          >
            <Text style={{ fontSize: 18, fontWeight: '800', color: COLOR.ink }}>⋯</Text>
          </Pressable>
        ) : null}
        <TextInput
          value={input}
          onChangeText={setInput}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={send}
          editable={!disabled}
          placeholder={busy ? '하랑이가 생각 중이에요…' : PLACEHOLDER[mode]}
          placeholderTextColor={COLOR.muted}
          maxLength={mode === 'quiz' ? ANSWER_MAX : QUESTION_MAX}
          autoCapitalize={mode === 'code' ? 'characters' : 'none'}
          autoCorrect={mode !== 'code'}
          returnKeyType="send"
          accessibilityLabel={PLACEHOLDER[mode]}
          style={[styles.input, mode === 'quiz' && { borderColor: COLOR.red, borderWidth: 2.5 }, mode === 'code' && { letterSpacing: 2 }]}
        />
        <Pressable onPress={send} disabled={locked} accessibilityLabel="보내기" style={({ pressed }) => [styles.send, locked && { opacity: 0.6 }, pressed && styles.pressed]}>
          <View style={{ marginLeft: 7.6 }}>
            <PixelSprite grid={SEND_ARROW} cell={3} tint="#fff" />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

export function TalkBar({ lastText, onOpen, label = '대화 열기 ▴' }: { lastText?: string; onOpen: () => void; label?: string }) {
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel="하랑이 대화 열기" style={({ pressed }) => [styles.bar, pressed && styles.pressed]}>
      <Image source={FACE} style={{ width: 26, height: 26, borderRadius: 4 }} resizeMode="cover" />
      <Text style={styles.barText} numberOfLines={1}>{lastText || '하랑이에게 물어보기'}</Text>
      <Text style={styles.barLabel}>{label}</Text>
    </Pressable>
  );
}

// 고른 길 한 장 (대화 안 브리핑 카드): 장소 순서, 종류·운영 시간, 주의 문구, 장소별 이유(있으면)
export function RouteBriefCard({ route }: { route: TodayRoute }) {
  const why = new Map((route.placeReasons ?? []).map((x) => [x.placeId, x.reason]));
  return (
    <View style={[OUTLINE, { backgroundColor: COLOR.paper, padding: 10, gap: 8 }]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: COLOR.ink, flexShrink: 1 }}>{route.title}</Text>
        <Tag label={route.durationMin ? `약 ${route.durationMin}분` : '시간 확인 필요'} tone="yellow" />
      </View>
      {route.places.map((p, i) => (
        <View key={p.id} style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: COLOR.red, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: COLOR.ink }}>{p.name}</Text>
            <Text style={{ fontSize: 12, color: COLOR.muted }}>
              {[TYPE_LABEL[p.type] ?? p.type, p.hoursText].filter(Boolean).join(' · ')}
            </Text>
            {why.get(p.id) ? <Text style={{ fontSize: 12, color: COLOR.ink, lineHeight: 17 }}>{why.get(p.id)}</Text> : null}
            {p.caution ? <Text style={{ fontSize: 12, color: COLOR.redDark, fontWeight: '700', lineHeight: 17 }}>{`주의 ${p.caution}`}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

// 칸 모양 공통: 모서리 6, 잉크색 1.5px 테두리 (app/chat.tsx와 같음)
const OUTLINE = { borderRadius: 6, borderWidth: 1.5, borderColor: COLOR.ink } as const;

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 14, backgroundColor: COLOR.cream2, borderBottomWidth: 1.5, borderBottomColor: COLOR.shade },
  stage: { fontSize: 11, fontWeight: '800', color: '#fff', backgroundColor: COLOR.red, paddingVertical: 2, paddingHorizontal: 6, borderRadius: 4, overflow: 'hidden' },
  nowText: { flex: 1, fontSize: 13, fontWeight: '700', color: COLOR.ink },

  logInner: { paddingTop: 12, paddingHorizontal: 12, paddingBottom: 6, gap: 10 },
  msg: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  msgMe: { justifyContent: 'flex-end' },
  avatar: { ...OUTLINE, width: 36, height: 36, backgroundColor: COLOR.paper },
  haraCol: { flexShrink: 1, flexGrow: 1, alignItems: 'flex-start', gap: 6 },
  bubble: { ...OUTLINE, maxWidth: 280, paddingVertical: 9, paddingHorizontal: 11 },
  bubbleHara: { backgroundColor: COLOR.paper },
  bubbleMe: { backgroundColor: '#ffe1d6' },
  bubbleText: { fontSize: 14, lineHeight: 21, color: COLOR.ink },
  note: { fontSize: 12, fontWeight: '800', color: COLOR.muted, backgroundColor: '#fff', paddingVertical: 2, paddingHorizontal: 6, borderRadius: 6, borderWidth: 1, borderColor: COLOR.shade, overflow: 'hidden' },
  cardWrap: { alignSelf: 'stretch' },
  stepMark: { width: 14, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  stepText: { flexShrink: 1, fontSize: 12, lineHeight: 17, color: COLOR.muted },
  thought: { alignSelf: 'flex-start', maxWidth: 300, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, borderWidth: 1, borderColor: COLOR.shade, backgroundColor: '#fff' },
  thoughtHead: { fontSize: 12, fontWeight: '800', color: COLOR.muted },

  chips: { gap: 6, paddingVertical: 7, paddingHorizontal: 12, backgroundColor: COLOR.cream2, borderTopWidth: 2, borderTopColor: COLOR.ink },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  chipTitle: { width: '100%', fontSize: 12, fontWeight: '800', color: COLOR.muted },
  chip: { ...OUTLINE, backgroundColor: '#ffe1d6', paddingVertical: 7, paddingHorizontal: 10 },
  pick: { backgroundColor: COLOR.paper, boxShadow: `0px 3px 0px 0px ${COLOR.shade}`, marginBottom: 3 },
  main: { backgroundColor: COLOR.red, borderColor: COLOR.redDark, boxShadow: `0px 3px 0px 0px ${COLOR.redDark}` },
  chipText: { fontSize: 13, fontWeight: '800', color: COLOR.ink },

  inputBar: { flexDirection: 'row', gap: 8, paddingTop: 8, paddingHorizontal: 12, paddingBottom: 12, backgroundColor: COLOR.cream },
  input: { ...OUTLINE, flex: 1, minWidth: 0, height: 46, paddingHorizontal: 12, fontSize: 15, color: COLOR.ink, backgroundColor: COLOR.paper },
  send: { ...OUTLINE, width: 46, height: 46, backgroundColor: COLOR.red, alignItems: 'center', justifyContent: 'center' },

  bar: { ...OUTLINE, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLOR.paper, paddingVertical: 6, paddingHorizontal: 8, marginHorizontal: 14, marginTop: 6 },
  barText: { flex: 1, fontSize: 13, color: COLOR.ink },
  barLabel: { fontSize: 12, fontWeight: '800', color: COLOR.muted },
});
