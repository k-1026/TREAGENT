// [build_room_scene.mjs] 홈 3D 방 — 앱용 결과물 두 개를 만든다
//
// 1) assets/room/room_scene.html  (앱 ① WebView 방식)
//    src/room3d/webview_entry.ts + scene_core.ts + three.js를 esbuild로 한 파일로 묶고,
//    그림·모형을 data 주소로 HTML 안에 넣는다 → WebView가 인터넷·파일 접근 없이 그린다.
// 2) src/room3d/gl_textures.ts  (앱 ② GL 방식)
//    하랑이 v3 모형(glb) 안의 얼굴·몸 무늬 PNG를 풀어 색 배열(RGBA)로 적는다.
//    GL 방식에는 그림을 풀 브라우저가 없어서, 미리 풀어 둔 값을 DataTexture로 입힌다.
//
// 실행: dev/app에서 `npm run build:room` (장면 코드나 그림을 바꾸면 다시 실행해서 결과물을 함께 커밋한다)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = (p) => join(APP, p);

// src/room3d/room_assets.ts와 같은 목록 (바꾸면 둘 다 고친다)
const ASSETS = {
  model: ['assets/models/harangi_model_v3.glb', 'model/gltf-binary'],
  mesh: ['assets/models/harangi_mesh_v1.glb', 'model/gltf-binary'],
  splat: ['assets/models/harangi_splat_v2.ply', 'application/octet-stream'],
  hr_front: ['assets/harangi_room_front_v1.webp', 'image/webp'],
  hr_side: ['assets/harangi_room_side_v1.webp', 'image/webp'],
  hr_back: ['assets/harangi_room_back_v1.webp', 'image/webp'],
  fan: ['assets/fan_sprite_v1.png', 'image/png'],
  key: ['assets/key_sprite_v1.png', 'image/png'],
  alley: ['assets/tutorial/alley_bg_v1.webp', 'image/webp'],
  room_day: ['assets/home_room_day_v1.webp', 'image/webp'],
  room_sunny: ['assets/home_room_day_v2.webp', 'image/webp'],
  room_heat: ['assets/home_room_heat_v1.webp', 'image/webp'],
  room_rain: ['assets/home_room_storm_v1.webp', 'image/webp'],
};

// ── 1) WebView HTML ──
const out = await build({
  entryPoints: [at('src/room3d/webview_entry.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  write: false,
  legalComments: 'none',
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const data = Object.fromEntries(
  Object.entries(ASSETS).map(([k, [p, mime]]) => [k, `data:${mime};base64,${readFileSync(at(p)).toString('base64')}`]),
);
const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>하랑이 3D 방 (앱 WebView용)</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#7cc8f0;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}</style>
</head>
<body>
<script>window.__ROOM_ASSETS=${JSON.stringify(data)};</script>
<script>${js}</script>
</body>
</html>
`;
mkdirSync(at('assets/room'), { recursive: true });
writeFileSync(at('assets/room/room_scene.html'), html);
console.log(`room_scene.html ${(html.length / 1024 / 1024).toFixed(2)} MB (장면 코드 ${(js.length / 1024).toFixed(0)} KB)`);

// ── 2) GL용 모형 무늬 ──
// glb 안의 PNG를 찾아 푼다 (8비트, 비월 없음, RGB/RGBA만)
const glb = readFileSync(at(ASSETS.model[0]));
const jsonLen = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
function decodePng(buf) {
  let p = 8;
  let w = 0, h = 0, type = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const kind = buf.toString('ascii', p + 4, p + 8);
    const body = buf.subarray(p + 8, p + 8 + len);
    if (kind === 'IHDR') {
      w = body.readUInt32BE(0);
      h = body.readUInt32BE(4);
      if (body[8] !== 8 || body[12] !== 0) throw new Error('8비트·비월 없는 PNG만 풉니다');
      type = body[9];
    } else if (kind === 'IDAT') idat.push(body);
    else if (kind === 'IEND') break;
    p += 12 + len;
  }
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 0;
  if (!bpp) throw new Error(`색 형식 ${type}은 풀지 않습니다`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y > 0 ? px[(y - 1) * stride + x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * stride + x] = v & 255;
    }
  }
  // RGBA로 맞추고, 가로 256을 넘으면 가까운 점으로 줄인다 (앱 번들 크기를 줄이려고)
  const s = Math.max(1, Math.ceil(w / 256));
  const ow = Math.floor(w / s), oh = Math.floor(h / s);
  const rgba = Buffer.alloc(ow * oh * 4);
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
    const i = (y * s * w + x * s) * bpp;
    const o = (y * ow + x) * 4;
    rgba[o] = px[i]; rgba[o + 1] = px[i + 1]; rgba[o + 2] = px[i + 2]; rgba[o + 3] = bpp === 4 ? px[i + 3] : 255;
  }
  return { w: ow, h: oh, b64: rgba.toString('base64') };
}
const pick = (name) => {
  const img = gltf.images.find((i) => i.name === name);
  if (!img) throw new Error(`모형 안에 ${name} 그림이 없습니다`);
  const v = gltf.bufferViews[img.bufferView];
  return decodePng(glb.subarray(binStart + (v.byteOffset ?? 0), binStart + (v.byteOffset ?? 0) + v.byteLength));
};
const tex = { head: pick('head_m_tex'), body: pick('body_tex') };
writeFileSync(
  at('src/room3d/gl_textures.ts'),
  `// 자동 생성 파일 — scripts/build_room_scene.mjs가 만든다. 손으로 고치지 않는다.
// 하랑이 v3 모형(assets/models/harangi_model_v3.glb) 안의 얼굴(head_m_tex)·몸(body_tex) 무늬를 푼 RGBA 값 (base64)
export const GL_TEXTURES = ${JSON.stringify(tex)} as const;
`,
);
console.log(`gl_textures.ts head ${tex.head.w}x${tex.head.h}, body ${tex.body.w}x${tex.body.h}`);
