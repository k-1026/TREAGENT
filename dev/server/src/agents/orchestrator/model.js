import { ChatGoogleGenerativeAI } from '@langchain/google-genai';

// 도구를 묶은 Gemini 모델. 키·모델 전환 풀(common/failover.js)을 다른 에이전트와 같이 쓴다.
// 풀이 없으면(키 없음) null이고, 지휘자는 "꺼짐"으로 답한다.
// attemptMs: 짝(키·모델) 하나에 기다리는 시간. 넘으면 그 짝은 실패로 치고(잠시 쉼) 다음 짝으로 넘어간다.
//   실제 Gemini가 가끔 응답 없이 60초 넘게 멈췄다 (2026-12-02 확인). 같은 질문의 보통 응답은 1~7초였다.
export const ATTEMPT_MS = 20000;

export function createOrchestratorModel(pool, { temperature = 0.2, attemptMs = ATTEMPT_MS, makeChat = (e) => new ChatGoogleGenerativeAI({ apiKey: e.apiKey, model: e.model, temperature, maxRetries: 0 }) } = {}) {
  if (!pool) return null;
  const chats = new Map();
  const chatOf = (e) => {
    const key = `${e.keyNo}|${e.model}`;
    if (!chats.has(key)) chats.set(key, makeChat(e));
    return chats.get(key);
  };
  // 한 짝 시도: 전체 신호(signal)나 짝 시간(attemptMs) 중 먼저 끝나는 쪽에서 멈춘다.
  const attempt = async (entry, tools, messages, signal) => {
    const own = AbortSignal.timeout(attemptMs);
    const both = signal ? AbortSignal.any([signal, own]) : own;
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(new Error('ATTEMPT_TIMEOUT'), { code: 'ATTEMPT_TIMEOUT' })), attemptMs);
    });
    try {
      return await Promise.race([chatOf(entry).bindTools(tools).invoke(messages, { signal: both }), timeout]);
    } catch (err) {
      // 짝 시간이 끝나 멈춘 것이면 이유를 ATTEMPT_TIMEOUT으로 맞춘다 (관리자 화면의 풀 상태에 보인다)
      if (own.aborted && !signal?.aborted) throw Object.assign(new Error('ATTEMPT_TIMEOUT'), { code: 'ATTEMPT_TIMEOUT' });
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };
  const factory = (tools) => (messages, { signal } = {}) =>
    pool.run((entry) => attempt(entry, tools, messages, signal), { signal });
  factory.currentModel = () => pool.currentModel();
  return factory;
}
