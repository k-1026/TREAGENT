import { z } from 'zod';
import { createGeminiLlmsWithPool } from '../common/gemini.js';

// 코스 설계의 테마별 AI 3개(역사·문화·자연). 셋 다 답 모양은 같고 지시문만 다르다 (profiles.js).
// 키·모델 전환은 공통 풀(common/failover.js)이 맡는다. 출력 모양이 틀려도 코드(장소 검사·확인)가 거부한다.
const pickSchema = z.object({
  keyword: z.string(),
  summary: z.string(),
  places: z.array(z.object({ placeId: z.string(), reason: z.string(), evidenceIds: z.array(z.string()) })),
});

export const COURSE_SCHEMAS = { history: pickSchema, culture: pickSchema, nature: pickSchema };

export const createCourseLlms = (pool) => createGeminiLlmsWithPool(COURSE_SCHEMAS, pool);
