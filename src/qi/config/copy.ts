/**
 * 首頁文案（設計 §7、決定 D24）。
 *
 * 這些是「提案」：課程名、教練、職稱來自內容集合，這裡只放首頁特有的短句——
 * 每一式的名稱與一行註解、三件兵器各一行、課表與預約的導引句。
 * 交付清單標「待業主確認」，八極與散手的招式名稱與說法尤其要業主看過。
 *
 * 守則（tests/unit/home-copy.test.ts 把關）：
 *   - 每行 ≤ 18 個字。
 *   - 不出現設計 §4 的反目標語彙。
 *   - 不放金額與時段（課表只有海報，不轉成文字，避免抄錯；收費方案不公開，只引導用 LINE 詢問）。
 */
import type { Audience, BeatId } from './poses';

type CourseBeatId = Extract<BeatId, 'toddler' | 'fist' | 'combat-a' | 'combat-b' | 'weapon-a' | 'weapon-b' | 'weapon-c'>;

/**
 * 課程段各 beat 的序號：各對象自己從一路數下來，中間不跳號（頁面上看到的是一、二、三……）。
 * 大人的格鬥只有護架一段（業主 2026-11-20 刪掉直拳，沒有 combat-b），所以大人是一到五；小孩最前面多了幼兒武術（業主 2026-12），是一到七。
 */
export const BEAT_NO: Record<Audience, Partial<Record<CourseBeatId, string>>> = {
  adult: {
    fist: '一',
    'combat-a': '二',
    'weapon-a': '三',
    'weapon-b': '四',
    'weapon-c': '五',
  },
  kid: {
    toddler: '一',
    fist: '二',
    'combat-a': '三',
    'combat-b': '四',
    'weapon-a': '五',
    'weapon-b': '六',
    'weapon-c': '七',
  },
};

export interface MoveCopy {
  /** 序號（與該對象的 BEAT_NO 一致）。 */
  no: string;
  /** 這一式的名稱。 */
  name: string;
  /** 一行註解，必要時第二行。 */
  lines: [string, string?];
}

export const COPY: {
  opening: { sub: string; hint: string };
  /** 鍵是姿勢 id（config/poses.ts 的 PoseId）。 */
  moves: Record<string, MoveCopy>;
  weapons: Record<'jian' | 'miaodao' | 'spear', string>;
  /** 課表段（鍵沿用 beat id `pricing`）。ask：費用改用 LINE 詢問的引導句。 */
  pricing: { lead: string; ask: string; facility: string };
  booking: { lead: string };
  others: { lead: string; all: string };
} = {
  opening: {
    sub: '八極拳・兵器・格鬥',
    hint: '往下捲',
  },

  moves: {
    // 大人
    dingzhou: { no: '一', name: '頂肘', lines: ['沉身擰腰，肘尖向前頂出。'] },
    // 散手技擊（格鬥）：拳擊／散打的實戰架式（業主附護架照片）；第二式直拳業主 2026-11-20 要求刪掉
    guard: { no: '二', name: '護架', lines: ['雙拳護頭，側身站穩。'] },
    // 小孩：課程內文有首句時，頁面優先用首句（src/lib/home.ts 的 firstSentence），這裡是備用與名稱
    // 幼兒武術例外：內文首句太長，固定用這裡的短句
    toddlers: { no: '一', name: '一起練', lines: ['跟著教練，動動手、伸伸腿。'] },
    'kid-wushu': { no: '二', name: '起手', lines: ['雙拳護身，站穩再出手。'] },
    'kid-defense-a': { no: '三', name: '推掌', lines: ['一掌推出，守住自己的空間。'] },
    'kid-defense-b': { no: '四', name: '出拳', lines: ['拳送出去，也要收得回來。'] },
    'kid-weapon': { no: '五', name: '持劍', lines: ['雙手握穩，劍尖向前。'] },
    'kid-miaodao': { no: '六', name: '持刀', lines: ['低弓步，雙手握刀向前指。'] },
    'kid-spear': { no: '七', name: '持槍', lines: ['雙手持槍，穩穩向前扎。'] },
  },

  weapons: {
    jian: '劍走輕靈，點、刺、削、撩。',
    miaodao: '雙手長刀，一刀一式，直來直往。',
    spear: '大槍丈二，扎、攔、拿，步步進身。',
  },

  pricing: {
    lead: '大人、兒童分班，各班時段請看課表。',
    ask: '費用與方案，歡迎用 LINE 詢問。',
    facility: '寬敞明亮的訓練場地，鏡面牆與地墊。',
  },

  booking: {
    lead: '先來上一堂，用 LINE 說一聲。',
  },

  others: {
    lead: '武術之外，也有這些課。',
    all: '所有課程',
  },
};
