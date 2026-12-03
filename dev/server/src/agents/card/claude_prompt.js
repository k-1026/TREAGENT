import Anthropic from '@anthropic-ai/sdk';

// 여행 카드 장면 묘사 (Claude API). 카드 에이전트의 prompt 노드 약속을 따른다:
//   async ({ system, user }, { signal }) => ({ value: 묘사 글, usage })
// 보내는 값은 길 이름·테마·장소 이름뿐이다. 좌표·계정 식별자·이용자 사진은 보내지 않는다 (절대 규칙 1).
// 비용이 생긴다 [확인 필요: 팀 승인, dev/CLAUDE.md 비용 0원 조건]. LLM 제공자·모델은 D-13 미확정.
// 거절(refusal)되면 서버 쪽 대체 모델이 이어 쓰게 한다 (server-side-fallback 베타, fallbacks: 'default').
export const CARD_PROMPT_MODEL = 'claude-opus-5-5';

export function createClaudePromptWriter({ client, model = CARD_PROMPT_MODEL }) {
  const fn = async ({ system, user }, { signal } = {}) => {
    const res = await client.beta.messages.create(
      {
        model,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low' }, // 짧은 묘사 한 문단이라 낮게 둔다
        system,
        messages: [{ role: 'user', content: user }],
      },
      { signal },
    );
    if (res.stop_reason === 'refusal') throw Object.assign(new Error('PROMPT_REFUSED'), { code: 'PROMPT_REFUSED' });
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    const u = res.usage;
    return { value: text, usage: { inputTokens: u.input_tokens ?? null, outputTokens: u.output_tokens ?? null, totalTokens: (u.input_tokens ?? 0) + (u.output_tokens ?? 0) } };
  };
  fn.model = model;
  return fn;
}

// 키가 없으면 null. 그러면 카드 에이전트는 코드 틀(cardPrompt)로 묘사를 만든다.
export function createClaudePromptWriterFromEnv(env = process.env) {
  if (!env.ANTHROPIC_API_KEY) return null;
  return createClaudePromptWriter({ client: new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) });
}
