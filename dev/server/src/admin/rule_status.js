// 운영자 웹 "규칙 상태 (읽기 전용)" (목업 storyboard/operator_web_mockup_v1.html S-12, 명세 F-19)
//   - 지금 날씨 모드를 길 추천과 같은 규칙(decideMode)으로 계산해 보여 준다. 관리자 화면에서는 바꾸지 않는다.
//   - 기준점은 MVP 지역인 중구의 기준점이다 (앱 dev/app/src/lib/districts.ts의 jung center와 같은 값).
//   - 특보(폭염특보 등)는 서버에 아직 연결되지 않아 알 수 없다 → alert: null (추측하지 않음) [확인 필요]
import { decideMode } from '../rules/decide_mode.js';

export const RULE_STATUS_POINT = Object.freeze({ district: '중구', latitude: 35.8714, longitude: 128.6014 });

export function createRuleStatus({ weatherService, point = RULE_STATUS_POINT }) {
  return async function ruleStatus() {
    const weather = await weatherService.getWeather({ latitude: point.latitude, longitude: point.longitude });
    const decision = decideMode(weather);
    const ok = weather?.status === 'ok';
    return {
      district: point.district,
      mode: decision.mode,
      reason: decision.reason,
      hour: ok && Number.isInteger(weather.hour) ? weather.hour : null,
      baseTime: ok ? (weather.baseTime ?? null) : null,
      alert: null,
    };
  };
}
