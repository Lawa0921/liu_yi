/**
 * 姿勢與 beat 的對應（D17）：首頁每個 `[data-beat]` 段落在大人／小孩模式下各自聚成哪個形體，
 * 以及換到該姿勢時光點往哪裡炸（衝量）。
 *
 * `PoseId` 大多就是 `config/shapes.ts` 的 `SHAPES` 鍵（也是 `.bin` 檔名）。例外：
 *   - `flow`：緩緩飄浮的氣（全部光點都是低亮度的環境煙），程序化產生，沒有形體配方、沒有 `.bin`。
 *     Task 25 起不再屬於任何 beat（課表段，beat id `pricing`，改成 `scroll`），只在入館閘門期間當背景：閘門後的光點在這裡飄，按下「入館」才吸氣聚成拳師。
 *   - `lift`：只屬於開場時間軸（吸氣聚成抬腳），不對應任何 beat。
 *   - `seal`：朱印（Task 25 起預約段改成光點館徽 `crest`，朱印縮成按鈕旁的小型靜態印章）；形體檔保留但沒有任何 beat 載入它。
 *   - `chengchui`、`kao`：八極的撐捶、貼山靠。大人格鬥段改成散手的 `guard`（護架）之後不再屬於任何 beat；
 *     姿勢與形體檔保留（剪影仍給「其他課程」的四小人形與課程子頁用，引擎測試也拿它們當一般姿勢）。
 *     散手原本還有第二式 `jab`（直拳），業主 2026-11-20 要求刪掉：大人的格鬥只剩護架一段（見 `BEAT_ONLY_FOR`）。
 *
 * 純資料與查表，不碰 three／DOM。
 */

export type Audience = 'adult' | 'kid';

export type BeatId =
  | 'opening'
  | 'toddler'
  | 'fist'
  | 'combat-a'
  | 'combat-b'
  | 'weapon-a'
  | 'weapon-b'
  | 'weapon-c'
  | 'others'
  | 'coaches'
  | 'pricing'
  | 'booking';

export type PoseId =
  | 'lift'
  | 'land'
  | 'dingzhou'
  | 'chengchui'
  | 'kao'
  | 'guard'
  | 'jian'
  | 'miaodao'
  | 'spear'
  | 'others'
  | 'salute'
  | 'flow'
  | 'seal'
  | 'scroll'
  | 'crest'
  | 'kid-wushu'
  | 'kid-defense-a'
  | 'kid-defense-b'
  | 'kid-weapon'
  | 'kid-miaodao'
  | 'kid-spear'
  | 'toddlers';

/** 首頁 beat 的先後順序（即頁面由上而下）。 */
export const BEATS: readonly BeatId[] = [
  'opening',
  'toddler',
  'fist',
  'combat-a',
  'combat-b',
  'weapon-a',
  'weapon-b',
  'weapon-c',
  'others',
  'coaches',
  'pricing',
  'booking',
];

/**
 * 只屬於某一個對象的 beat：另一個對象的頁面上整段不顯示（`CourseBeat` 不輸出那個對象的面板，段落在該對象下 `display: none`，
 * 高度 0，捲動模型會跳過它；切換對象時若正停在這一段，`audience-anchor.ts` 把畫面移到課程段裡最近的一段）。
 * 業主 2026-11-20：大人「散手技擊」只留護架、刪掉直拳，所以 `combat-b` 只剩小孩（防身格鬥的出拳）。
 * 業主 2026-12：首頁小孩版的第一門課是幼兒武術（`toddler`），大人沒有這一段。
 */
export const BEAT_ONLY_FOR: Partial<Record<BeatId, Audience>> = { toddler: 'kid', 'combat-b': 'kid' };

export function beatShownFor(beat: BeatId, audience: Audience): boolean {
  const only = BEAT_ONLY_FOR[beat];
  return only === undefined || only === audience;
}

/** 各對象頁面上實際出現的 beat（依頁面順序）。 */
export const BEATS_FOR: Record<Audience, readonly BeatId[]> = {
  adult: BEATS.filter((beat) => beatShownFor(beat, 'adult')),
  kid: BEATS.filter((beat) => beatShownFor(beat, 'kid')),
};

/**
 * 小孩版的課程段（幼兒、拳、格鬥、兵器）都是小孩的姿勢；開場、其他課程、師資、課表、預約與大人版相同。
 * 大人沒有 `combat-b`（見 `BEAT_ONLY_FOR`）；表上仍要有值（型別是完整的 Record，預取也會查到），給 `guard`：
 * 萬一被捲到（例如樣式還沒套上），姿勢延續護架，不換形體也不炸開。`toddler` 同理，給下一段的 `dingzhou`。
 */
export const POSE_BY_BEAT: Record<Audience, Record<BeatId, PoseId>> = {
  adult: {
    opening: 'land',
    toddler: 'dingzhou',
    fist: 'dingzhou',
    'combat-a': 'guard',
    'combat-b': 'guard',
    'weapon-a': 'jian',
    'weapon-b': 'miaodao',
    'weapon-c': 'spear',
    others: 'others',
    coaches: 'salute',
    pricing: 'scroll',
    booking: 'crest',
  },
  kid: {
    opening: 'land',
    toddler: 'toddlers',
    fist: 'kid-wushu',
    'combat-a': 'kid-defense-a',
    'combat-b': 'kid-defense-b',
    'weapon-a': 'kid-weapon',
    'weapon-b': 'kid-miaodao',
    'weapon-c': 'kid-spear',
    others: 'others',
    coaches: 'salute',
    pricing: 'scroll',
    booking: 'crest',
  },
};

/**
 * 換招衝量：換到這一式時光點往哪裡炸。
 *   - `dir`：方向（引擎會 normalize，所以不可為零向量）。
 *   - `power`：力道。
 *   - `mode`：0 順著方向；1 左右分開（撐捶；竹簡攤開也用它）；2 從腳下往四周（震腳）；3 向內收（朱印、光點館徽）。
 *   - `hold`：彈簧鬆開的時間尺度（預設 1）；0 表示不鬆彈簧（落地要「啪」一下就定住）。
 */
export interface Burst {
  dir: [number, number, number];
  power: number;
  mode: 0 | 1 | 2 | 3;
  hold?: number;
}

export const BURSTS: Record<PoseId, Burst> = {
  // 試作 STEPS 的值，原樣搬入
  dingzhou: { dir: [1, 0.15, 0.1], power: 3.2, mode: 0 },
  chengchui: { dir: [1, 0.1, 0], power: 3.0, mode: 1 },
  kao: { dir: [1, 0.35, 0.15], power: 3.4, mode: 0 },
  jian: { dir: [1, 0.25, 0], power: 3.0, mode: 0 },
  miaodao: { dir: [0.6, -0.8, 0], power: 3.2, mode: 0 },
  spear: { dir: [1, 0, 0], power: 3.6, mode: 0 },
  land: { dir: [0, -1, 0], power: 2.2, mode: 2 },
  lift: { dir: [0, 1, 0], power: 1.8, mode: 2, hold: 0.5 },
  // 散手技擊：護架左右分開（同撐捶、小孩格鬥）
  guard: { dir: [1, 0.1, 0], power: 3.0, mode: 1 },
  // 新姿勢：others 四個小人形同時升起、salute 抱拳收勢（力道取 1.4–1.8，不搶戲）
  others: { dir: [0, 1, 0], power: 1.8, mode: 2 },
  // 幼兒武術的三個小小孩，同 others 一起升起
  toddlers: { dir: [0, 1, 0], power: 1.8, mode: 2 },
  salute: { dir: [0, -1, 0], power: 1.4, mode: 2 },
  flow: { dir: [1, 0, 0], power: 1.0, mode: 0 },
  seal: { dir: [0, -1, 0], power: 2.0, mode: 3 },
  // Task 25：課表段的竹簡「攤開」（左右分開，力道輕——光點退成背景的氣）；預約段的光點館徽向內收（同朱印）
  scroll: { dir: [1, 0.05, 0], power: 1.6, mode: 1 },
  crest: { dir: [0, -1, 0], power: 2.0, mode: 3 },
  // 小孩的四式沿用 chengchui 的左右分開
  'kid-wushu': { dir: [1, 0.1, 0], power: 3.0, mode: 1 },
  'kid-defense-a': { dir: [1, 0.1, 0], power: 3.0, mode: 1 },
  'kid-defense-b': { dir: [1, 0.1, 0], power: 3.0, mode: 1 },
  'kid-weapon': { dir: [1, 0.1, 0], power: 3.0, mode: 1 },
  // Task 27 追加：小孩持刀、持槍（兵器三段都有小孩版），同其他小孩段
  'kid-miaodao': { dir: [1, 0.1, 0], power: 3.0, mode: 1 },
  'kid-spear': { dir: [1, 0.1, 0], power: 3.0, mode: 1 },
};

export function poseFor(beat: BeatId, audience: Audience): PoseId {
  return POSE_BY_BEAT[audience][beat];
}
