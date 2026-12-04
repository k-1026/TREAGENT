import express from 'express';
import { FORBIDDEN_WORDS } from '../ai/ai_config.js';
import { isDanger, SAFETY_REPLY } from '../agents/chat/agent.js';

// 문지기: 에이전트로 가는 모든 요청의 입구와 모든 답의 출구 (사용자 결정 2026-11-30).
//   입구: 위험한 말은 에이전트에 닿기 전에 안전 안내로 끝낸다. (입력 형식·로그인·하루 횟수는 기존 미들웨어와 라우트가 같은 자리에서 본다)
//   출구: 답의 글을 한 번만 검사한다. 에이전트 안의 LLM 검토·글 검증 단계는 없앴다.
//     금칙어 → 고정 문장, 좌표처럼 보이는 숫자 → 지움. 글 길이는 자르지 않는다 (사용자 결정 2026-12-02: 답 길이 제한 없음).
//   한계: 금칙어·좌표만 본다. 사실이 근거와 맞는지는 판단하지 못한다 [확인 필요].
// 도구 단위 문지기(도구당 한 번, 장소는 목록 안)는 agents/orchestrator/tools.js에 있다.

export const OUT_FALLBACK = '앗, 지금은 제대로 대답을 못 했어요. 잠시 뒤에 다시 물어봐 주세요!'; // chat FIXED_REPLY와 같은 문장
// 검사하는 글 칸: 대화 답, 일기, 카드 문구, 힌트, 이유(코스·장소별)
const TEXT_KEYS = new Set(['reply', 'text', 'caption', 'hint', 'reason']);
// 위도·경도처럼 소수점 아래가 긴 숫자 (예: 35.871234). 09:00 같은 시각은 건드리지 않는다.
const COORD = /\b\d{2,3}\.\d{4,}\b/g;

export function checkOut(text) {
  if (typeof text !== 'string') return text;
  if (FORBIDDEN_WORDS.some((w) => text.includes(w))) return OUT_FALLBACK;
  return text.replace(COORD, '(위치 숨김)');
}

// 출구 검사를 값에 바로 적용한다 (조금씩 보내는 응답의 마지막 결과에 쓴다. res.json을 거치지 않으므로)
export function cleanOutput(value) {
  return walk(value);
}

function walk(value) {
  if (Array.isArray(value)) return value.map(walk);
  if (value === null || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return value; // 날짜 같은 값은 그대로
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, TEXT_KEYS.has(k) && typeof v === 'string' ? checkOut(v) : walk(v)]));
}

// 라우터는 대소문자를 가리지 않고 끝의 '/'도 받으므로, 문지기도 같은 모양으로 맞춘 뒤 비교한다 (예: '/CHAT/' → '/chat').
const routeOf = (req) => req.path.toLowerCase().replace(/\/+$/, '') || '/';

export function createGate() {
  // 위험한 말을 보는 주소만 여기서 읽고, 크기 제한은 routes/agents.js의 같은 주소와 맞춘다 (/talk는 사진이 있어 크다).
  // 나머지 주소는 라우터가 자기 크기 제한으로 읽는다. 여기서 크게 읽어 두면 라우터의 작은 제한이 무력해진다.
  const parsers = new Map([
    ['/talk', express.json({ limit: '8mb' })],
    ['/chat', express.json({ limit: '16kb' })],
  ]);
  const parse = (req, res, next) => {
    const parser = req.method === 'POST' ? parsers.get(routeOf(req)) : null;
    return parser ? parser(req, res, next) : next();
  };
  const danger = (req, res, next) => {
    const said = req.body?.text ?? req.body?.question;
    if (req.method === 'POST' && parsers.has(routeOf(req)) && typeof said === 'string' && isDanger(said)) {
      return res.json({ reply: SAFETY_REPLY, kind: 'safety' }); // 에이전트·AI를 부르지 않는다
    }
    return next();
  };
  const out = (req, res, next) => {
    const send = res.json.bind(res);
    res.json = (body) => send(walk(body));
    next();
  };
  return { in: [parse, danger], out };
}
