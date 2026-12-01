import { createHash } from 'node:crypto';

// 사진을 Gemini로 보내기 전에 코드가 준비한다 (plan/spec/agent_architecture_v2.md 4-2장 "사진·영수증 처리").
//   인증샷(photo): JPEG의 EXIF(위치·기기 정보가 든 APP1)와 APP13(IPTC)을 잘라 낸다. 그림 데이터는 건드리지 않는다.
//   영수증(receipt): 인증샷과 같이 EXIF를 잘라 낸다. 결제 정보(카드 번호 등)를 코드가 가리지는 못한다 [확인 필요: 가리는 방법].
//     그래서 앱이 "카드 번호는 가리고 찍어 주세요"라고 안내하고, 판정 LLM에는 결제 정보를 읽지 말라고 지시하며, 사진 원본은 저장하지 않는다 (해시만).
//   PNG도 받는다 (사용자 결정 2026-12-01): 그림에 꼭 필요한 조각(IHDR·PLTE·tRNS·IDAT·IEND)만 남기고
//     위치·촬영 정보가 들 수 있는 조각(eXIf·tEXt·iTXt·zTXt·tIME 등)은 모두 지운다.
//   JPEG·PNG가 아니면 거절한다 (IMAGE_FORMAT). 원본은 저장하지 않고, 같은 사진 중복 검사용 해시만 돌려준다.
//   반환: async (base64, { kind }) => { ok: true, base64, hash, mime } | { ok: false, code }
const STRIP = new Set([0xe1, 0xed]); // APP1(EXIF, XMP), APP13(IPTC)

export function stripJpegMetadata(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null; // JPEG 시작 표시(SOI)가 아니다
  const parts = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return null; // 구간 표시가 깨졌다
    const marker = buf[i + 1];
    if (marker === 0xd9) { parts.push(buf.subarray(i)); return Buffer.concat(parts); }
    if (marker === 0xda) { parts.push(buf.subarray(i)); return Buffer.concat(parts); } // 그림 데이터 시작: 나머지는 그대로
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) return null;
    if (!STRIP.has(marker)) parts.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return null;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_KEEP = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);

// PNG에서 남길 조각만 이어 붙인다. 구조가 깨졌거나 IHDR·IDAT·IEND가 없으면 null.
export function stripPngMetadata(buf) {
  if (buf.length < PNG_SIGNATURE.length || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  const parts = [buf.subarray(0, 8)];
  const seen = new Set();
  let i = 8;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.toString('latin1', i + 4, i + 8);
    const end = i + 12 + len; // 길이(4) + 종류(4) + 내용(len) + CRC(4)
    if (!/^[A-Za-z]{4}$/.test(type) || end > buf.length) return null;
    if (PNG_KEEP.has(type)) {
      parts.push(buf.subarray(i, end));
      seen.add(type);
    }
    i = end;
    if (type === 'IEND') break;
  }
  return seen.has('IHDR') && seen.has('IDAT') && seen.has('IEND') ? Buffer.concat(parts) : null;
}

export async function prepareImage(base64, { kind }) {
  let buf;
  try {
    buf = Buffer.from(base64, 'base64');
  } catch {
    return { ok: false, code: 'IMAGE_FORMAT' };
  }
  const jpeg = stripJpegMetadata(buf);
  const clean = jpeg ?? stripPngMetadata(buf);
  if (!clean) return { ok: false, code: 'IMAGE_FORMAT' };
  return { ok: true, base64: clean.toString('base64'), hash: createHash('sha256').update(clean).digest('hex'), mime: jpeg ? 'image/jpeg' : 'image/png' };
}
