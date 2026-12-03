/*
 * [trip_card_pics.ts] 완주 카드 앞면 그림 — 미리 만든 하랑이 그림 16장 중 1장을 고른다
 *
 * 그림 생성(POST /agents/card)이 지금 안 되어서, 그림을 미리 만들어 앱에 넣어 두고 불러온다 (2026-12-03 사용자 결정, 팀 확인 전).
 * 같은 여행 번호면 다시 열어도 같은 그림이 나온다. 여행 번호가 없으면 매번 무작위.
 * 그림은 dev/app/assets/trip_cards/ (창작 후보, 어떤 그림을 쓸지는 팀이 정한다).
 */
import type { ImageSourcePropType } from 'react-native';

export const TRIP_CARD_PICS: ImageSourcePropType[] = [
  require('../../assets/trip_cards/trip_card_harangi_01.webp'),
  require('../../assets/trip_cards/trip_card_harangi_02.webp'),
  require('../../assets/trip_cards/trip_card_harangi_03.webp'),
  require('../../assets/trip_cards/trip_card_harangi_04.webp'),
  require('../../assets/trip_cards/trip_card_harangi_05.webp'),
  require('../../assets/trip_cards/trip_card_harangi_06.webp'),
  require('../../assets/trip_cards/trip_card_harangi_07.webp'),
  require('../../assets/trip_cards/trip_card_harangi_08.webp'),
  require('../../assets/trip_cards/trip_card_harangi_09.webp'),
  require('../../assets/trip_cards/trip_card_harangi_10.webp'),
  require('../../assets/trip_cards/trip_card_harangi_11.webp'),
  require('../../assets/trip_cards/trip_card_harangi_12.webp'),
  require('../../assets/trip_cards/trip_card_harangi_13.webp'),
  require('../../assets/trip_cards/trip_card_harangi_14.webp'),
  require('../../assets/trip_cards/trip_card_harangi_15.webp'),
  require('../../assets/trip_cards/trip_card_harangi_16.webp'),
];

// 여행 번호(key)를 숫자로 바꿔 그림 번호를 고른다. 같은 key면 늘 같은 그림.
export function pickTripCardPic(key?: string): ImageSourcePropType {
  const n = TRIP_CARD_PICS.length;
  if (!key) return TRIP_CARD_PICS[Math.floor(Math.random() * n)];
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TRIP_CARD_PICS[h % n];
}
