import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyMaxFromEnv } from '../src/agents/common/config.js';

test('하루 상한은 AGENT_DAILY_MAX에 1 이상의 정수를 넣었을 때만 켠다 (기본은 상한 없음)', () => {
  assert.equal(dailyMaxFromEnv({}), null);
  assert.equal(dailyMaxFromEnv({ AGENT_DAILY_MAX: '' }), null);
  assert.equal(dailyMaxFromEnv({ AGENT_DAILY_MAX: '0' }), null);
  assert.equal(dailyMaxFromEnv({ AGENT_DAILY_MAX: 'abc' }), null);
  assert.equal(dailyMaxFromEnv({ AGENT_DAILY_MAX: '2.5' }), null);
  assert.equal(dailyMaxFromEnv({ AGENT_DAILY_MAX: '30' }), 30);
});
