// 하랑이 방향별 그림 4장을 지도 HTML 안에서 쓸 수 있게 data URI로 바꿔 src/lib/harangi_views.ts에 저장한다.
// 실행: node scripts/make_view_frames.js (dev/app 폴더에서)
const fs = require('fs');
const path = require('path');

const dirs = ['front', 'back', 'left', 'right'];
const out = {};
for (const d of dirs) {
  const b = fs.readFileSync(path.join(__dirname, '..', 'assets', `harangi_view_${d}_v1.png`));
  out[d] = 'data:image/png;base64,' + b.toString('base64');
}

const ts =
  '// 하랑이 방향별 모습(정면·뒷모습·왼쪽·오른쪽). assets/harangi_view_*_v1.png를 옮긴 값이다.\n' +
  '// 그림을 바꾸면 scripts/make_view_frames.js를 다시 실행한다.\n' +
  'export const HARANGI_VIEWS: { front: string; back: string; left: string; right: string } = ' +
  JSON.stringify(out, null, 2) + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'src', 'lib', 'harangi_views.ts'), ts);
console.log('harangi_views.ts 생성 완료');
