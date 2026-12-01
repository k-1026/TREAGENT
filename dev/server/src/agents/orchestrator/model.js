import { ChatGoogleGenerativeAI } from '@langchain/google-genai';

// 도구를 묶은 Gemini 모델. 키·모델 전환 풀(common/failover.js)을 다른 에이전트와 같이 쓴다.
// 풀이 없으면(키 없음) null이고, 지휘자는 "꺼짐"으로 답한다.
export function createOrchestratorModel(pool, { temperature = 0.2, makeChat = (e) => new ChatGoogleGenerativeAI({ apiKey: e.apiKey, model: e.model, temperature, maxRetries: 0 }) } = {}) {
  if (!pool) return null;
  const chats = new Map();
  const chatOf = (e) => {
    const key = `${e.keyNo}|${e.model}`;
    if (!chats.has(key)) chats.set(key, makeChat(e));
    return chats.get(key);
  };
  const factory = (tools) => (messages, { signal } = {}) =>
    pool.run((entry) => chatOf(entry).bindTools(tools).invoke(messages, { signal }), { signal });
  factory.currentModel = () => pool.currentModel();
  return factory;
}
