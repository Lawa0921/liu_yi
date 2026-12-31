// 切換「大人｜小孩」時的捲動定位。
//
// 有些 beat 只屬於某一個對象（poses.ts 的 BEAT_ONLY_FOR：幼兒武術只有小孩）。
// 切到另一個對象時那一段整段收起（display: none，高度 0）。幼兒武術是課程段的第一段，往前只剩開場：
// 切換後把畫面移到往後最近、仍顯示的那一段（拳）的中央，留在課程段、切換鈕也還在畫面上。
// 反過來，大人停在課程段的第一段（拳，切換鈕第一次出現的地方）切到小孩：小孩版的第一段是上方的幼兒武術，移到那裡，
// 不然捲動錨定會停在兒童武術，使用者不會知道上面還有一段。
// 其他情況（停在兩個對象都有的段落）不動：段落在畫面上方收起或出現時，瀏覽器的捲動錨定會讓目前這一段留在原處。
//
// 不依賴光點引擎：減少動態、沒有 WebGL 的靜態圖模式也要有同樣的行為。
// 必須在 init-home 之前掛上：MutationObserver 依建立順序回呼，引擎的對象切換處理要讀到移動後的捲動位置。
// 這個檔案會被打進首頁的腳本：程式字串只用英文。

import { BEATS, type BeatId } from '../../qi/config/poses';
import type { BeatRect } from '../../qi/engine/scroll-model';
import { observeAudience } from './audience-sync';
import { readBeatRects } from './beats';

const KNOWN = new Set<string>(BEATS);

/**
 * 切換後要捲到哪裡（文件座標的 scrollY）；不需要移動時回 undefined。
 * `beats` 是切換「之後」的版面（只屬於原對象的段落高度已是 0），`was` 是切換之前視窗中央的那一段。
 */
export function anchorScrollY(beats: readonly BeatRect[], was: BeatId | undefined, viewportH: number): number | undefined {
  if (was === undefined) return undefined;
  const at = beats.findIndex((beat) => beat.id === was);
  if (at < 0) return undefined;
  const center = (beat: BeatRect): number => Math.max(0, Math.round(beat.top + beat.height / 2 - viewportH / 2));
  if (beats[at]!.height > 0) {
    const lead = was === 'fist' ? beats.find((beat) => beat.id === 'toddler' && beat.height > 0) : undefined;
    return lead && center(lead);
  }
  const target = beats.slice(at + 1).find((beat) => beat.height > 0);
  return target && center(target);
}

export function initAudienceAnchor(): void {
  const main = document.querySelector<HTMLElement>('main[data-home]');
  if (!main || typeof IntersectionObserver === 'undefined') return;

  // 視窗正中央目前是哪一段（同 depth.ts 的作法：根區域縮成正中央一條線）
  let centered: BeatId | undefined;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.beat;
        if (entry.isIntersecting && id !== undefined && KNOWN.has(id)) centered = id as BeatId;
      }
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  for (const beat of main.querySelectorAll('[data-beat]')) observer.observe(beat);

  observeAudience(() => {
    const top = anchorScrollY(readBeatRects(main, window.scrollY), centered, window.innerHeight);
    if (top !== undefined) window.scrollTo({ top, behavior: 'instant' });
  });
}
