/*
 * [place_backgrounds.ts] 게임 공통: 장소 id → 배경 사진
 *
 * 역할
 *  - 게임 화면 주소의 ?place=장소id 로 배경 사진을 고른다. 장소 id는 src/data/courseA.ts의 stations 키와 같다.
 *  - 사진이 없는 장소는 null → 게임 화면이 사진 없이 기본 배경색을 쓴다.
 *  - 모든 게임이 이 표 하나를 같이 쓴다.
 *
 * 사진 추가 방법
 *  1) 사진을 dev/app/assets/game_bg_<장소id>_v1.webp 로 넣는다 (파일명 규칙: 영문 소문자·숫자·밑줄).
 *  2) 아래 BG 표에 한 줄 추가한다.
 *  3) archive/metadata.csv에 출처·라이선스를 적는다.
 *  넣기 전에 확인: 사용 허락(출처), EXIF 위치 정보 제거, 실존 가게 이름·사람 얼굴 여부 (루트 CLAUDE.md "개인정보").
 *
 * [확인 필요] 웹 시험판의 배경(dev/images/harangi_tetris_bg_v1.webp, 밤 계단·1919·3·1 조명 글자)은
 *   출처·사용 허락 확인 전이고 민감 역사 소재(주의)라 팀 확인 전까지 넣지 않는다.
 */
import type { ImageSourcePropType } from 'react-native';

const BG: Record<string, ImageSourcePropType> = {
  // 예: yangnyeongsi: require('../../../assets/game_bg_yangnyeongsi_v1.webp'),
};

export function placeBackground(placeId: string | undefined): ImageSourcePropType | null {
  if (!placeId) return null;
  return BG[placeId] ?? null;
}
