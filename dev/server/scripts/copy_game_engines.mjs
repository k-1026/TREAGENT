// 앱의 게임 규칙(engine.ts)을 서버가 쓸 수 있는 JavaScript로 옮겨 적는다.
//   node scripts/copy_game_engines.mjs          → src/games/engines/ 를 새로 쓴다
//   node scripts/copy_game_engines.mjs --check  → 지금 파일이 앱 규칙과 같은지 확인만 한다 (다르면 종료 코드 1)
//
// 왜: 순위표 점수는 서버가 같은 판을 다시 돌려 계산한다. 규칙을 두 곳에서 따로 고치면 앱과 서버 점수가 어긋나므로,
//     규칙은 앱 쪽(dev/app/src/games/) 한 곳에서만 고치고 이 스크립트로 서버에 옮긴다.
// 방법: Node 내장 node:module의 stripTypeScriptTypes로 타입 표시만 지운다 (새 패키지 없음).
//       Node 22.13 이상 또는 23.2 이상이 필요하다 [확인 필요: 팀원 PC의 Node 버전]. 서버 실행에는 필요 없다 (결과 파일을 커밋한다).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as nodeModule from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const APP_GAMES = join(here, '../../app/src/games');
const OUT = join(here, '../src/games/engines');

// 옮길 파일 (앱 경로 → 서버 경로). 화면·그림(require)을 쓰는 파일은 넣지 않는다.
export const ENGINE_FILES = [
  'shared/seeded_rand.ts',
  'tetris/engine.ts',
  'mole/engine.ts',
  'stairs/engine.ts',
  'card_flip/engine.ts',
  'sacheon/engine.ts',
  // 카드 쌓기(솔리테어)는 규칙이 모드별 파일로 나뉘어 있다
  'solitaire/engine.ts',
  'solitaire/klondike.ts',
  'solitaire/spider.ts',
  'solitaire/freecell.ts',
  'solitaire/pyramid.ts',
  'solitaire/tripeaks.ts',
  'solitaire/modes.ts',
  // 한 수 숫자표와 기록 (서버 replay가 숫자표를, 시험이 play.ts를 쓴다)
  'shared/play_codes.ts',
  'shared/play_record.ts',
  'tetris/play.ts',
  'mole/play.ts',
  'stairs/play.ts',
  'card_flip/play.ts',
  'sacheon/play.ts',
  'solitaire/play.ts',
];

// 원본 파일에서 타입으로만 내보낸 이름 (export type X / export interface X)
function typeNames(src) {
  const code = readFileSync(join(APP_GAMES, src), 'utf8');
  return new Set([...code.matchAll(/^export\s+(?:type|interface)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]));
}

// stripTypeScriptTypes는 "import { Game, newGame }"처럼 값과 섞인 타입 이름을 지우지 못한다.
// 그대로 두면 Node가 "Game을 내보내지 않았다"며 멈추므로, 가져오는 파일에서 타입으로만 내보낸 이름을 뺀다.
function dropTypeImports(src, js) {
  return js.replace(/import\s*\{([^}]*)\}\s*from\s*(['"])(\.{1,2}\/[^'"]+)\2;?/g, (m, names, q, rel) => {
    const target = posix.normalize(posix.join(posix.dirname(src), rel)) + '.ts';
    const types = typeNames(target);
    const keep = names.split(',').map((n) => n.trim()).filter((n) => n && !types.has(n.replace(/^type\s+/, '').split(/\s+as\s+/)[0]) && !n.startsWith('type '));
    return keep.length ? `import { ${keep.join(', ')} } from ${q}${rel}${q};` : '';
  });
}

const HEADER = (src) =>
  `// 자동 생성 파일입니다. 직접 고치지 마세요.\n// 원본: dev/app/src/games/${src}\n// 다시 만들기: cd dev/server && node scripts/copy_game_engines.mjs\n`;

export function convert(src, code) {
  if (typeof nodeModule.stripTypeScriptTypes !== 'function') {
    throw new Error('이 Node에는 stripTypeScriptTypes가 없습니다. Node 22.13 이상(또는 23.2 이상)으로 실행하세요.');
  }
  const js = dropTypeImports(src, nodeModule.stripTypeScriptTypes(code, { mode: 'strip' }));
  // './engine' 같은 상대 경로에 .js를 붙인다 (Node ESM은 확장자가 있어야 찾는다)
  const fixed = js.replace(/(from\s+['"])(\.{1,2}\/[^'"]+?)(['"])/g, (m, a, p, b) => (p.endsWith('.js') ? m : `${a}${p}.js${b}`));
  return HEADER(src) + fixed;
}

export function expected() {
  return ENGINE_FILES.map((src) => ({ out: join(OUT, src.replace(/\.ts$/, '.js')), body: convert(src, readFileSync(join(APP_GAMES, src), 'utf8')) }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const { out, body } of expected()) {
    if (check) {
      let now = '';
      try { now = readFileSync(out, 'utf8'); } catch { /* 없음 */ }
      if (now !== body) { stale++; console.log(`다름: ${out}`); }
    } else {
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, body);
      console.log(`썼음: ${out}`);
    }
  }
  if (check && stale > 0) process.exit(1);
  if (check) console.log('서버 게임 규칙이 앱과 같습니다.');
}
