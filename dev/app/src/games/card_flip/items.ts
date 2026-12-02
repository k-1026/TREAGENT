/*
 * [items.ts] 카드 뒤집기: 카드 그림 표
 *
 *  - CARD_COVER: 처음 보이는 면. 모든 카드에 같은 하랑이 스티커(이미 있는 그림)를 쓴다.
 *  - CARD_ITEMS: 뒤집으면 보이는 면. 판 크기에 따라 앞에서부터 6종(4×3) 또는 8종(4×4)을 쓴다.
 *
 * 아이템 고른 기준: 서로 닮지 않은 것만 (우산·양산, 펼친·닫힌 장부, 사과·사과 배지는 같이 넣지 않는다).
 * 물병·모자 원본은 96px라 카드에서 조금 흐릴 수 있다 [확인 필요: 실제 기기 화면].
 */
import type { ImageSourcePropType } from 'react-native';

export const CARD_COVER: ImageSourcePropType = require('../../../assets/harangi_sticker_06_idle.png');

export interface CardItem {
  id: string;
  name: string; // 화면 읽기 프로그램이 읽어 주는 이름
  image: ImageSourcePropType;
}

export const CARD_ITEMS: CardItem[] = [
  { id: 'key', name: '열쇠', image: require('../../../assets/key_sprite_v1.png') },
  { id: 'ledger', name: '장부', image: require('../../../assets/ledger_closed_sprite_v1.png') },
  { id: 'fan', name: '부채', image: require('../../../assets/fan_sprite_v1.png') },
  { id: 'dumpling', name: '만두', image: require('../../../assets/dumpling_sprite_v1.png') },
  { id: 'apple', name: '능금', image: require('../../../assets/apple_pixel.png') },
  { id: 'water', name: '물병', image: require('../../../assets/item_water_v1.png') },
  { id: 'handkerchief', name: '손수건', image: require('../../../assets/handkerchief_sprite_v1.png') },
  { id: 'cap', name: '모자', image: require('../../../assets/item_cap_v1.png') },
];

export const ITEM_IDS = CARD_ITEMS.map((item) => item.id);

export function itemById(id: string): CardItem | undefined {
  return CARD_ITEMS.find((item) => item.id === id);
}
