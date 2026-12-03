/*
 * [room_sky_pref.ts] 홈 3D 방 바깥 연출: 자동(날씨·시간) 또는 직접 고르기
 *
 * - 'auto'면 지금처럼 날씨·기준 시로 정한다. 그 밖의 값이면 그 연출로 고정한다.
 * - 이 기기(AsyncStorage)에만 저장한다. 서버에는 보내지 않는다 [결정 필요: 계정(PUT /room)에 저장할지].
 * - 방 연출만 바뀐다. 날씨 배지·폭염/호우 안내는 계속 실제 날씨를 따른다.
 * - 칩 이름은 임시 문구 [팀 확인 필요]
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { RoomWeather } from '../room3d/protocol';

export type RoomSkyPref = 'auto' | RoomWeather;

const STORAGE_KEY = 'room_sky_pref';

export const ROOM_SKY_OPTIONS: RoomSkyPref[] = ['auto', 'day', 'night', 'cloudy', 'rain', 'snow', 'heat', 'storm'];

export const ROOM_SKY_LABEL: Record<RoomSkyPref, string> = {
  auto: '자동',
  day: '낮',
  night: '밤',
  cloudy: '흐림',
  rain: '비',
  snow: '눈',
  heat: '더위',
  storm: '폭풍',
};

export function useRoomSkyPref(): [RoomSkyPref, (p: RoomSkyPref) => void] {
  const [pref, setPrefState] = useState<RoomSkyPref>('auto');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v && (ROOM_SKY_OPTIONS as string[]).includes(v)) setPrefState(v as RoomSkyPref);
      })
      .catch(() => {});
  }, []);

  const setPref = useCallback((p: RoomSkyPref) => {
    setPrefState(p);
    AsyncStorage.setItem(STORAGE_KEY, p).catch(() => {});
  }, []);

  return [pref, setPref];
}
