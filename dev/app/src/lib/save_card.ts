/*
 * [save_card.ts] 여행 카드 한 장을 이미지로 저장·공유한다 (trip_card.tsx의 [저장]과 공유 칩)
 *  - 저장, 휴대폰: 카드 칸을 PNG로 찍어(react-native-view-shot) 사진첩에 넣는다(expo-media-library). 사진 추가 권한만 묻는다.
 *  - 저장, 웹: 카드 칸을 PNG로 찍어 파일로 내려받는다 (html2canvas-pro가 있어야 찍힌다).
 *  - 공유, 휴대폰: 카드 PNG를 붙여 휴대폰 기본 공유창을 연다(expo-sharing). 어느 앱으로 보낼지는 공유창에서 고른다.
 *  - 공유, 웹: 브라우저가 파일 공유를 지원하면(navigator.share) 공유창을 연다. 지원하지 않으면 카드 이미지를
 *    클립보드에 복사하고 'copied' (2026-12-03 사용자 결정). 복사도 안 되면 'unsupported'.
 *  - shareCardImage는 게임 순위 카드 공유(games/shared/rank_share.tsx)도 같이 쓴다 (파일 이름·공유창 제목만 다르게).
 *  - 앞뒤 저장(saveCardImages): 사진첩 'daeprica' 앨범에 넣는다. 앨범을 찾거나 만들 수 없으면(예: 아이폰에서 사진 추가 권한만 있을 때)
 *    앨범 없이 사진첩에 저장하고 'saved_no_album'을 돌려준다. 저장 자체가 실패하지 않게 하려는 것이다 [확인 필요: 실제 기기].
 *  - 사진에는 위치 정보(EXIF)를 넣지 않는다. 화면을 찍은 PNG라 위치가 없다.
 */
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Platform, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

type CardRef = RefObject<ComponentRef<typeof View> | null>;
export type SaveResult = 'saved' | 'saved_no_album' | 'downloaded' | 'denied' | 'failed';
export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'unsupported' | 'failed';

/** 파일 이름: trip_card_20261127.png (오늘 날짜). base로 앞부분을 바꿀 수 있다 (예: game_rank) */
function fileName(base = 'trip_card'): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${base}_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.png`;
}

export async function saveCardImage(target: CardRef): Promise<SaveResult> {
  try {
    if (Platform.OS === 'web') {
      const uri = await captureRef(target, { format: 'png', result: 'data-uri' });
      const a = document.createElement('a');
      a.href = uri;
      a.download = fileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      return 'downloaded';
    }
    const perm = await MediaLibrary.requestPermissionsAsync(true); // 사진 추가만 (읽기 권한은 묻지 않음)
    if (!perm.granted) return 'denied';
    const uri = await captureRef(target, { format: 'png', result: 'tmpfile', fileName: fileName().replace('.png', '') });
    await MediaLibrary.saveToLibraryAsync(uri);
    return 'saved';
  } catch (e) {
    if (__DEV__) console.warn('[save_card] 저장 실패', e);
    return 'failed';
  }
}

// opts: 다른 화면이 같은 방식으로 공유할 때 파일 이름 앞부분(base)과 공유창 제목(title)을 바꾼다 (예: 게임 순위 카드)
export async function shareCardImage(target: CardRef, opts: { base?: string; title?: string } = {}): Promise<ShareResult> {
  const base = opts.base ?? 'trip_card';
  try {
    if (Platform.OS === 'web') {
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      const canCopy = !!nav?.clipboard?.write && typeof ClipboardItem !== 'undefined';
      if (!(nav?.share && nav.canShare) && !canCopy) return 'unsupported';
      const uri = await captureRef(target, { format: 'png', result: 'data-uri' });
      const blob = await (await fetch(uri)).blob();
      const file = new File([blob], fileName(base), { type: 'image/png' });
      if (nav?.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file] });
        return 'shared';
      }
      // 공유창이 없는 브라우저(PC, 앱 안 브라우저 등): 카드 이미지를 클립보드에 복사한다. 보낼 곳에 붙여 넣으면 된다
      // 클립보드 쓰기를 막은 브라우저(권한 거부)도 있어서, 실패하면 'unsupported'로 돌려 [저장]을 안내한다
      if (canCopy) {
        try {
          await nav!.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          return 'copied';
        } catch {
          return 'unsupported';
        }
      }
      return 'unsupported';
    }
    if (!(await Sharing.isAvailableAsync())) return 'unsupported';
    const uri = await captureRef(target, { format: 'png', result: 'tmpfile', fileName: fileName(base).replace('.png', '') });
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: opts.title ?? '여행 카드 공유' });
    return 'shared';
  } catch (e) {
    // 웹에서 사용자가 공유창을 닫으면 AbortError가 난다
    if (e instanceof Error && e.name === 'AbortError') return 'cancelled';
    if (__DEV__) console.warn('[save_card] 공유 실패', e);
    return 'failed';
  }
}

const ALBUM = 'daeprica'; // 사진첩 앨범 이름 (대구 프리카 폴더)

/** 앞면·뒷면을 각각 PNG로 찍어 사진첩 'daeprica' 앨범에 넣는다. 웹에서는 두 파일을 내려받는다. */
export async function saveCardImages(front: CardRef, back: CardRef): Promise<SaveResult> {
  try {
    if (Platform.OS === 'web') {
      for (const [target, side] of [[front, 'front'], [back, 'back']] as const) {
        const uri = await captureRef(target, { format: 'png', result: 'data-uri' });
        const a = document.createElement('a');
        a.href = uri;
        a.download = fileName().replace('.png', `_${side}.png`);
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      return 'downloaded';
    }
    const perm = await MediaLibrary.requestPermissionsAsync(true); // 사진 추가만 (읽기 권한은 묻지 않음)
    if (!perm.granted) return 'denied';
    let noAlbum = false;
    for (const [target, side] of [[front, 'front'], [back, 'back']] as const) {
      const uri = await captureRef(target, { format: 'png', result: 'tmpfile', fileName: fileName().replace('.png', `_${side}`) });
      let asset: MediaLibrary.Asset;
      try {
        asset = await MediaLibrary.createAssetAsync(uri);
      } catch (e) {
        // 사진 정보를 받을 권한이 없으면 여기서 막힌다 → 앨범 없이 사진첩에만 넣는다 (사진 추가 권한으로 된다)
        if (__DEV__) console.warn('[save_card] 앨범용 저장 실패, 사진첩에 저장', e);
        await MediaLibrary.saveToLibraryAsync(uri);
        noAlbum = true;
        continue;
      }
      try {
        const album = await MediaLibrary.getAlbumAsync(ALBUM);
        if (album) await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
        else await MediaLibrary.createAlbumAsync(ALBUM, asset, false);
      } catch (e) {
        // 사진은 이미 사진첩에 들어갔다. 앨범에만 못 넣었다
        if (__DEV__) console.warn('[save_card] daeprica 앨범에 넣지 못함', e);
        noAlbum = true;
      }
    }
    return noAlbum ? 'saved_no_album' : 'saved';
  } catch (e) {
    if (__DEV__) console.warn('[save_card] 앞뒤 저장 실패', e);
    return 'failed';
  }
}
