import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// 시험 결과 파일: { rounds: [ ... ] }. 관리자 화면의 테스트 페이지가 읽는다.
// src 아래에 두어서 서버 이미지(Dockerfile은 src만 복사)에도 들어간다.
export const RESULT_FILE = fileURLToPath(new URL('../../../admin/data/toolcall_eval.json', import.meta.url));
export const MAX_ROUNDS = 10;

async function load(file) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (err) {
    if (err?.code === 'ENOENT') return [];
    throw err;
  }
  try {
    const rounds = JSON.parse(text)?.rounds;
    return Array.isArray(rounds) ? rounds : null;
  } catch {
    return null;
  }
}

// 읽기: 없거나 깨졌으면 빈 목록.
export const readRounds = async (file = RESULT_FILE) => (await load(file).catch(() => null)) ?? [];

// 회차 하나를 이어 붙인다. 깨진 파일은 덮어쓰지 않고, 10회차를 넘기지 않는다.
export async function appendRound(file, record) {
  const rounds = await load(file);
  if (rounds === null) throw new Error('BAD_RESULT_FILE');
  if (rounds.length >= MAX_ROUNDS) throw new Error('MAX_ROUNDS');
  const saved = { round: rounds.length + 1, ...record };
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify({ rounds: [...rounds, saved] }, null, 2)}\n`, 'utf8');
  return saved;
}
