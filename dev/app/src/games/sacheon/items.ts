/*
 * [items.ts] 사천성: 타일 그림 표 (12종)
 *
 *  - 앞에서부터 쉬움 판은 9종, 보통 판은 12종을 쓴다 (engine.ts LEVELS).
 *  - 아이템 8종 + 하랑이 스티커 4종. 모두 이미 있는 그림이다 (새로 그리지 않는다).
 *    스티커 01~04와 선크림은 brand/images/ 원본을 dev/app/assets/로 복사해 썼다 (PNG, 위치 정보 없음 확인).
 *  - 고른 기준: 작은 타일에서 서로 닮지 않은 것만 같은 판에 넣는다.
 *    양산(우산과 닮음), 능금 배지(능금과 닮음), 펼친 장부(닫힌 장부와 닮음)는 넣지 않았다.
 *    손수건·모자·점퍼·양말은 바꿔 넣을 예비 그림이다.
 *  - 물병·우산·선크림 원본은 96px라 타일에서 조금 흐릴 수 있다 [확인 필요: 실제 폰 화면].
 */
import type { ImageSourcePropType } from 'react-native';

export interface TileItem {
  id: string;
  name: string; // 화면 읽기 프로그램이 읽어 주는 이름
  image: ImageSourcePropType;
}

export const TILE_ITEMS: TileItem[] = [
  { id: 'key', name: '열쇠', image: require('../../../assets/key_sprite_v1.png') },
  { id: 'ledger', name: '장부', image: require('../../../assets/ledger_closed_sprite_v1.png') },
  { id: 'fan', name: '부채', image: require('../../../assets/fan_sprite_v1.png') },
  { id: 'dumpling', name: '만두', image: require('../../../assets/dumpling_sprite_v1.png') },
  { id: 'apple', name: '능금', image: require('../../../assets/apple_pixel.png') },
  { id: 'hara_wave', name: '손 흔드는 하랑이', image: require('../../../assets/harangi_sticker_01_wave.png') },
  { id: 'hara_thumbs', name: '엄지 척 하랑이', image: require('../../../assets/harangi_sticker_04_thumbs.png') },
  { id: 'water', name: '물병', image: require('../../../assets/item_water_v1.png') },
  { id: 'umbrella', name: '우산', image: require('../../../assets/item_umbrella_v1.png') },
  // 여기까지 9종이 쉬움 판
  { id: 'sunscreen', name: '선크림', image: require('../../../assets/item_sunscreen_v1.png') },
  { id: 'hara_fan', name: '부채 든 하랑이', image: require('../../../assets/harangi_sticker_02_fan.png') },
  { id: 'hara_apple', name: '능금 먹는 하랑이', image: require('../../../assets/harangi_sticker_03_apple.png') },
];

export const ITEM_IDS = TILE_ITEMS.map((item) => item.id);

export function itemById(id: string): TileItem | undefined {
  return TILE_ITEMS.find((item) => item.id === id);
}
