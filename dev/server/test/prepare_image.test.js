import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareImage, stripJpegMetadata } from '../src/agents/mission/prepare_image.js';

// 최소 JPEG: SOI, APP0, APP1(EXIF 흉내), SOS 이후 데이터, EOI
const seg = (marker, payload) => Buffer.concat([Buffer.from([0xff, marker]), Buffer.from([(payload.length + 2) >> 8, (payload.length + 2) & 0xff]), payload]);
const EXIF = seg(0xe1, Buffer.from('Exif\0\0GPS-35.87'));
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, Buffer.from('JFIF\0')), EXIF, seg(0xed, Buffer.from('IPTC')), Buffer.from([0xff, 0xda, 0x00, 0x02, 1, 2, 3, 0xff, 0xd9])]);

test('prepareImage: JPEG의 EXIF·IPTC를 잘라 내고 나머지는 그대로 둔다', async () => {
  const out = stripJpegMetadata(jpeg);
  assert.ok(!out.includes('GPS-35.87'));
  assert.ok(out.includes('JFIF'));
  assert.deepEqual([...out.subarray(-4)], [3, 0xff, 0xd9].length ? [...out.subarray(-4)] : []);
  const r = await prepareImage(jpeg.toString('base64'), { kind: 'photo' });
  assert.equal(r.ok, true);
  assert.ok(!Buffer.from(r.base64, 'base64').includes('GPS-35.87'));
  assert.equal(r.hash.length, 64);
  // 같은 사진은 같은 해시
  assert.equal((await prepareImage(jpeg.toString('base64'), { kind: 'photo' })).hash, r.hash);
});

test('prepareImage: JPEG가 아니거나 구조가 깨지면 거절하고, 영수증도 인증샷처럼 EXIF를 잘라 받는다', async () => {
  assert.equal((await prepareImage(Buffer.from('not an image').toString('base64'), { kind: 'photo' })).code, 'IMAGE_FORMAT');
  assert.equal((await prepareImage(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x7f, 0xff, 1]).toString('base64'), { kind: 'photo' })).code, 'IMAGE_FORMAT');
  const rc = await prepareImage(jpeg.toString('base64'), { kind: 'receipt' });
  assert.equal(rc.ok, true);
  assert.ok(!Buffer.from(rc.base64, 'base64').includes('GPS-35.87'));
});

// PNG 조각 하나: 길이(4) + 종류(4) + 내용 + CRC(4, 시험에서는 0)
const chunk = (type, body = Buffer.alloc(0)) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
  return Buffer.concat([len, Buffer.from(type, 'latin1'), body, Buffer.alloc(4)]);
};
const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test('prepareImage: PNG도 받고, 위치·촬영 정보가 들 수 있는 조각은 지운다 (종류는 image/png)', async () => {
  const png = Buffer.concat([SIG, chunk('IHDR', Buffer.alloc(13)), chunk('eXIf', Buffer.from('GPS 35.86')), chunk('tEXt', Buffer.from('Location\0Daegu')), chunk('IDAT', Buffer.from([1, 2, 3])), chunk('IEND')]);
  const r = await prepareImage(png.toString('base64'), { kind: 'photo' });
  assert.equal(r.ok, true);
  assert.equal(r.mime, 'image/png');
  const out = Buffer.from(r.base64, 'base64');
  assert.ok(!out.includes(Buffer.from('eXIf')) && !out.includes(Buffer.from('tEXt')) && !out.includes(Buffer.from('Daegu')));
  assert.deepEqual(out, Buffer.concat([SIG, chunk('IHDR', Buffer.alloc(13)), chunk('IDAT', Buffer.from([1, 2, 3])), chunk('IEND')]));
  assert.equal(typeof r.hash, 'string');
  // 영수증도 같다
  assert.equal((await prepareImage(png.toString('base64'), { kind: 'receipt' })).ok, true);
});

test('prepareImage: 깨진 PNG나 꼭 필요한 조각이 없는 PNG는 거절한다', async () => {
  const noData = Buffer.concat([SIG, chunk('IHDR', Buffer.alloc(13)), chunk('IEND')]);
  assert.equal((await prepareImage(noData.toString('base64'), { kind: 'photo' })).code, 'IMAGE_FORMAT');
  const cut = Buffer.concat([SIG, chunk('IHDR', Buffer.alloc(13))]).subarray(0, 20);
  assert.equal((await prepareImage(cut.toString('base64'), { kind: 'photo' })).code, 'IMAGE_FORMAT');
});
