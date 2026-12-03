// Metro 설정: 기본값에 홈 3D 방 파일 종류를 더한다
//  - glb: 하랑이 v3 모형 (assets/models/)
//  - html: WebView 방식의 묶은 장면 (assets/room/room_scene.html)
//  - ply: 하랑이 점 모형 (assets/models/harangi_splat_v1.ply, 웹 방식이 주소로 불러온다)
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
for (const ext of ['glb', 'html', 'ply']) {
  if (!config.resolver.assetExts.includes(ext)) config.resolver.assetExts.push(ext);
}

module.exports = config;
