import { Router } from 'express';
import { decideMode } from '../rules/decide_mode.js';
import { MODES } from '../rules/rule_config.js';

const MODE_VALUES = Object.values(MODES);

// 숫자이고 한국 부근 범위 안인지 검사한다. 문자열 "35.8"은 숫자가 아니므로 거부한다.
// [확인 필요] 범위는 한반도를 넉넉히 덮는 값으로 정했다.
export function isValidCoordinate(latitude, longitude) {
  return (
    typeof latitude === 'number' && Number.isFinite(latitude) &&
    typeof longitude === 'number' && Number.isFinite(longitude) &&
    latitude >= 33 && latitude <= 39 &&
    longitude >= 124 && longitude <= 132
  );
}

// weatherService를 받아서 /weather 라우터를 만든다.
export function createWeatherRouter(weatherService) {
  const router = Router();

  // POST /weather  본문: { "latitude": 35.87, "longitude": 128.60 }
  // 좌표는 쿼리스트링이 아니라 본문으로만 받는다 (주소는 로그에 남기 때문).
  router.post('/', async (req, res) => {
    // 본문이 아예 없으면 req.body가 undefined라서 ?? {} 로 빈 객체로 바꾼다.
    const { latitude, longitude } = req.body ?? {};

    if (!isValidCoordinate(latitude, longitude)) {
      // 입력값을 되돌려 주지 않고 고정된 코드만 보낸다.
      res.status(400).json({ error: 'INVALID_INPUT' });
      return;
    }

    // Express 5는 async 함수에서 난 예외를 자동으로 에러 처리기로 넘긴다.
    const result = await weatherService.getWeather({ latitude, longitude });
    res.json(result);
  });

  // POST /weather/mode  본문: { latitude, longitude, previousMode? }
  // 여행 중 날씨 재평가 (여행 지도 "날씨 변경 띠", 목업 travel_map_mockup_v1.html, 명세 F-08).
  // 모드는 길 추천과 같은 규칙(decideMode)으로 서버가 정한다. previousMode를 주면 같은 히스테리시스를 쓴다.
  // 응답: { mode, reason, hour, baseTime }  날씨를 못 읽으면 mode: 'UNKNOWN' (이전 값으로 추측하지 않음).
  // 좌표는 본문으로만 받고 저장·로그하지 않는다.
  router.post('/mode', async (req, res) => {
    const { latitude, longitude, previousMode } = req.body ?? {};
    if (!isValidCoordinate(latitude, longitude) || (previousMode !== undefined && !MODE_VALUES.includes(previousMode))) {
      res.status(400).json({ error: 'INVALID_INPUT' });
      return;
    }
    const weather = await weatherService.getWeather({ latitude, longitude });
    const decision = decideMode(weather, { previousMode });
    res.json({
      mode: decision.mode,
      reason: decision.reason,
      hour: weather?.status === 'ok' && Number.isInteger(weather.hour) ? weather.hour : null,
      baseTime: weather?.status === 'ok' ? (weather.baseTime ?? null) : null,
    });
  });

  return router;
}