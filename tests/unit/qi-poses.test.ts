import { describe, expect, it } from 'vitest';
import { SHAPES } from '../../src/qi/config/shapes';
import {
  BEATS,
  BEATS_FOR,
  BURSTS,
  POSE_BY_BEAT,
  beatShownFor,
  poseFor,
  type Audience,
  type BeatId,
  type PoseId,
} from '../../src/qi/config/poses';

const AUDIENCES: Audience[] = ['adult', 'kid'];

/**
 * 二十二個姿勢（依型別宣告順序）：計畫的十六個，加上 Task 25 的 scroll（竹簡）與 crest（光點館徽）、Task 27 的小孩持刀與持槍，
 * 散手改版的 guard（護架），以及幼兒武術的 toddlers（三個小小孩一起練）。chengchui／kao 仍是合法姿勢（其他課程的四小人形、引擎測試還在用），只是不再屬於首頁的 beat。
 * 散手的 jab（直拳）業主 2026-11-20 要求刪掉，已不是合法姿勢。
 */
const ALL_POSES: PoseId[] = [
  'lift',
  'land',
  'dingzhou',
  'chengchui',
  'kao',
  'guard',
  'jian',
  'miaodao',
  'spear',
  'others',
  'salute',
  'flow',
  'seal',
  'scroll',
  'crest',
  'kid-wushu',
  'kid-defense-a',
  'kid-defense-b',
  'kid-weapon',
  'kid-miaodao',
  'kid-spear',
  'toddlers',
];

describe('BEATS', () => {
  it('恰有 12 個，依序為開場、幼兒、拳、格鬥×2、兵器×3、其他、師資、課表、預約', () => {
    expect(BEATS).toEqual([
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
    ]);
    expect(BEATS).toHaveLength(12);
    expect(new Set(BEATS).size).toBe(12);
  });
});

describe('POSE_BY_BEAT', () => {
  it.each(AUDIENCES)('%s：涵蓋全部 beat，且沒有多餘的鍵', (audience) => {
    expect(Object.keys(POSE_BY_BEAT[audience]).sort()).toEqual([...BEATS].sort());
  });

  it('大人：依計畫的對應表', () => {
    expect(POSE_BY_BEAT.adult).toEqual({
      opening: 'land',
      // 大人沒有幼兒這一段（只屬於小孩）；保險值是下一段的頂肘
      toddler: 'dingzhou',
      fist: 'dingzhou',
      'combat-a': 'guard',
      // 大人沒有這一段（BEATS_FOR.adult 不含 combat-b，頁面上整段不顯示）；萬一被捲到也停在護架，不換姿勢、不炸開
      'combat-b': 'guard',
      'weapon-a': 'jian',
      'weapon-b': 'miaodao',
      'weapon-c': 'spear',
      others: 'others',
      coaches: 'salute',
      pricing: 'scroll',
      booking: 'crest',
    });
  });

  it('大人格鬥（散手技擊）只剩一式：combat-a 護架（guard）；業主 2026-11-20 要求刪掉直拳，不再是八極的撐捶、貼山靠', () => {
    expect(poseFor('combat-a', 'adult')).toBe('guard');
    expect(poseFor('combat-b', 'adult'), '大人沒有 combat-b；保險起見延續護架').toBe('guard');
    expect(Object.values(POSE_BY_BEAT.adult)).not.toContain('chengchui');
    expect(Object.values(POSE_BY_BEAT.adult)).not.toContain('kao');
    expect(Object.values(POSE_BY_BEAT.adult)).not.toContain('jab');
    // 小孩的格鬥兩式不變
    expect(poseFor('combat-a', 'kid')).toBe('kid-defense-a');
    expect(poseFor('combat-b', 'kid')).toBe('kid-defense-b');
  });

  it('小孩：幼兒、拳、格鬥與兵器都是小孩姿勢，其餘同大人；幼兒段的姿勢是它獨有的（引擎用姿勢反查段落）', () => {
    expect(POSE_BY_BEAT.kid.toddler).toBe('toddlers');
    expect(Object.values(POSE_BY_BEAT.kid).filter((pose) => pose === 'toddlers')).toHaveLength(1);
    expect(POSE_BY_BEAT.kid.fist).toBe('kid-wushu');
    expect(POSE_BY_BEAT.kid['combat-a']).toBe('kid-defense-a');
    expect(POSE_BY_BEAT.kid['combat-b']).toBe('kid-defense-b');
    expect(POSE_BY_BEAT.kid['weapon-a']).toBe('kid-weapon');
    expect(POSE_BY_BEAT.kid['weapon-b']).toBe('kid-miaodao');
    expect(POSE_BY_BEAT.kid['weapon-c']).toBe('kid-spear');
    const swapped: BeatId[] = ['toddler', 'fist', 'combat-a', 'combat-b', 'weapon-a', 'weapon-b', 'weapon-c'];
    for (const beat of BEATS) {
      if (swapped.includes(beat)) continue;
      expect(POSE_BY_BEAT.kid[beat], beat).toBe(POSE_BY_BEAT.adult[beat]);
    }
  });

  it('每個出現的 PoseId 都有 SHAPES 配方；flow（程序化、無配方）已不屬於任何 beat，只給入館閘門當背景', () => {
    for (const audience of AUDIENCES) {
      for (const beat of BEATS) {
        const pose = POSE_BY_BEAT[audience][beat];
        expect(pose, `${audience}/${beat} 不該是 flow`).not.toBe('flow');
        expect(SHAPES[pose], `${audience}/${beat} → ${pose}`).toBeDefined();
      }
    }
    expect(SHAPES.flow, 'flow 不該有配方').toBeUndefined();
    expect(BURSTS.flow, 'flow 仍是合法姿勢（setPose 需要衝量表）').toBeDefined();
  });

  it('課表段是竹簡（scroll）、預約是光點館徽（crest）；朱印（seal）不再屬於任何 beat', () => {
    for (const audience of AUDIENCES) {
      expect(POSE_BY_BEAT[audience].pricing).toBe('scroll');
      expect(POSE_BY_BEAT[audience].booking).toBe('crest');
      expect(Object.values(POSE_BY_BEAT[audience])).not.toContain('seal');
    }
  });

  it('開場落在 land，且 lift 不在任何 beat 上（它只屬於開場時間軸）', () => {
    for (const audience of AUDIENCES) {
      expect(POSE_BY_BEAT[audience].opening).toBe('land');
      expect(Object.values(POSE_BY_BEAT[audience])).not.toContain('lift');
    }
  });
});

describe('poseFor', () => {
  it('等同查表，兩種對象、全部 beat 都有姿勢', () => {
    for (const audience of AUDIENCES) {
      for (const beat of BEATS) {
        expect(poseFor(beat, audience)).toBe(POSE_BY_BEAT[audience][beat]);
      }
    }
  });

  it('同一個 beat 在大人與小孩可以給不同姿勢', () => {
    expect(poseFor('fist', 'adult')).toBe('dingzhou');
    expect(poseFor('fist', 'kid')).toBe('kid-wushu');
    expect(poseFor('booking', 'kid')).toBe('crest');
  });
});

describe('各對象實際出現的 beat（BEATS_FOR、beatShownFor）', () => {
  it('大人沒有 combat-b（業主 2026-11-20 只留護架）也沒有幼兒段（業主 2026-12）；小孩每一段都有', () => {
    expect(BEATS_FOR.adult).toEqual(BEATS.filter((beat) => beat !== 'combat-b' && beat !== 'toddler'));
    expect(BEATS_FOR.kid).toEqual(BEATS);
    expect(beatShownFor('toddler', 'adult')).toBe(false);
    expect(beatShownFor('toddler', 'kid')).toBe(true);
    expect(beatShownFor('combat-b', 'adult')).toBe(false);
    expect(beatShownFor('combat-b', 'kid')).toBe(true);
  });

  it('其餘 beat 兩個對象都有', () => {
    for (const beat of BEATS) {
      if (beat === 'combat-b' || beat === 'toddler') continue;
      for (const audience of AUDIENCES) expect(beatShownFor(beat, audience), `${audience}/${beat}`).toBe(true);
    }
  });
});

describe('BURSTS', () => {
  it('涵蓋全部 22 個 PoseId，且沒有多餘的鍵', () => {
    expect(ALL_POSES).toHaveLength(22);
    expect(Object.keys(BURSTS).sort()).toEqual([...ALL_POSES].sort());
  });

  it('每筆都合法：方向有限且非零向量、力道為正、mode 屬 0–3', () => {
    for (const pose of ALL_POSES) {
      const b = BURSTS[pose];
      expect(b.dir, pose).toHaveLength(3);
      expect(b.dir.every(Number.isFinite), pose).toBe(true);
      expect(Math.hypot(...b.dir), `${pose} 方向不可為零向量（引擎會 normalize）`).toBeGreaterThan(0);
      expect(b.power, pose).toBeGreaterThan(0);
      expect([0, 1, 2, 3], pose).toContain(b.mode);
      if (b.hold !== undefined) expect(b.hold, pose).toBeGreaterThan(0);
    }
  });

  it('試作 STEPS 的值原樣搬入', () => {
    expect(BURSTS.dingzhou).toEqual({ dir: [1, 0.15, 0.1], power: 3.2, mode: 0 });
    expect(BURSTS.chengchui).toEqual({ dir: [1, 0.1, 0], power: 3.0, mode: 1 });
    expect(BURSTS.kao).toEqual({ dir: [1, 0.35, 0.15], power: 3.4, mode: 0 });
    expect(BURSTS.jian).toEqual({ dir: [1, 0.25, 0], power: 3.0, mode: 0 });
    expect(BURSTS.miaodao).toEqual({ dir: [0.6, -0.8, 0], power: 3.2, mode: 0 });
    expect(BURSTS.spear).toEqual({ dir: [1, 0, 0], power: 3.6, mode: 0 });
    expect(BURSTS.land).toEqual({ dir: [0, -1, 0], power: 2.2, mode: 2 });
    expect(BURSTS.lift).toEqual({ dir: [0, 1, 0], power: 1.8, mode: 2, hold: 0.5 });
  });

  it('散手護架左右分開（同撐捶、小孩格鬥的 mode 1／3.0）；直拳已刪除，衝量表沒有 jab', () => {
    expect(BURSTS.guard).toEqual({ dir: [1, 0.1, 0], power: 3.0, mode: 1 });
    expect(Object.keys(BURSTS)).not.toContain('jab');
  });

  it('新姿勢：others／toddlers／salute 用 mode 2 且力道 1.4–1.8；flow 輕緩；seal 向內收（mode 3）', () => {
    for (const pose of ['others', 'toddlers', 'salute'] as const) {
      expect(BURSTS[pose].mode, pose).toBe(2);
      expect(BURSTS[pose].power, pose).toBeGreaterThanOrEqual(1.4);
      expect(BURSTS[pose].power, pose).toBeLessThanOrEqual(1.8);
    }
    expect(BURSTS.flow).toEqual({ dir: [1, 0, 0], power: 1.0, mode: 0 });
    expect(BURSTS.seal).toEqual({ dir: [0, -1, 0], power: 2.0, mode: 3 });
  });

  it('Task 25：scroll 攤開（左右分開 mode 1、力道輕）；crest 與朱印一樣向內收（mode 3）', () => {
    expect(BURSTS.scroll.mode).toBe(1);
    expect(BURSTS.scroll.power).toBeLessThanOrEqual(2);
    expect(BURSTS.crest).toEqual({ dir: [0, -1, 0], power: 2.0, mode: 3 });
  });

  it('kid-* 沿用 chengchui 的 mode 1／力道 3.0', () => {
    for (const pose of ['kid-wushu', 'kid-defense-a', 'kid-defense-b', 'kid-weapon', 'kid-miaodao', 'kid-spear'] as const) {
      expect(BURSTS[pose].mode, pose).toBe(1);
      expect(BURSTS[pose].power, pose).toBe(3.0);
    }
  });

  it('只有 lift 帶 hold（試作那一式「抬腳」鬆彈簧的時長）', () => {
    for (const pose of ALL_POSES) {
      if (pose === 'lift') expect(BURSTS[pose].hold).toBe(0.5);
      else expect(BURSTS[pose].hold, pose).toBeUndefined();
    }
  });
});
