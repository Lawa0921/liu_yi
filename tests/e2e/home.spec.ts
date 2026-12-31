import { expect, test, type Page } from './fixtures';
import {
  AUDIENCE_STORAGE_KEY,
  COACHES,
  HOME_ADULT_ORDER,
  HOME_KID_ORDER,
  PUBLISHED_COURSES,
  basePath,
  hiddenByStyle,
  homeTitles,
} from './helpers';

// 首頁（「氣聚成人」）的 DOM 骨架：開場、課程七個 beat、其他課程、師資、課表、預約，以及大人／小孩切換。
// 光點引擎在後面的任務才接上，這裡只驗 DOM 與版面；每段的內容都是 DOM 文字，不依賴 canvas。

const DEVICES = [
  { name: '桌機 1440×900', viewport: { width: 1440, height: 900 } },
  { name: '手機 390×844', viewport: { width: 390, height: 844 } },
];

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** 小孩四門課在首頁的先後：幼兒 → 拳 → 格鬥 → 兵器（與 HOME_KID_ORDER 的課名一一對應）。 */
const HOME_KID_SLUGS = ['toddler-martial-arts', 'kids-martial-arts', 'kids-self-defense', 'kids-weapons'];

for (const device of DEVICES) {
  test.describe(`首頁內容：${device.name}`, () => {
    test.use({ viewport: device.viewport });

    test('恰有一個 h1「六藝武術」，副標含八極拳・兵器・格鬥', async ({ page }) => {
      await page.goto('./');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText('六藝武術');
      await expect(page.locator('#opening .opening__sub')).toContainText('八極拳・兵器・格鬥');
      await expect(page.locator('main#main[data-home]')).toHaveCount(1);
      await expect(page.locator('#opening[data-beat="opening"]')).toHaveCount(1);
    });

    test('開場有靜態海報（高優先載入）、略過按鈕與往下捲提示', async ({ page }) => {
      await page.goto('./');
      const poster = page.locator('#opening .opening__poster img');
      await expect(poster).toHaveCount(1);
      await expect(poster).toHaveAttribute('fetchpriority', 'high');
      await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
      await expect(page.locator('#opening [data-skip-intro]')).toHaveCount(1);
      await expect(page.locator('#opening')).toContainText('往下捲');
    });

    test('每門已發布課程都有 DOM 標題與連結（不要求可見）；未發布的課程名 0 筆', async ({ page }) => {
      await page.goto('./');
      for (const course of PUBLISHED_COURSES) {
        const article = page.locator(`article[data-course="${course.slug}"]`);
        await expect(article, course.slug).toHaveCount(1);
        await expect(article.locator('h3'), course.slug).toHaveText(course.title);
        await expect(article.locator(`a[href$="courses/${course.slug}/"]`), course.slug).toHaveCount(1);
      }
      for (const title of ['內家養身功', '街舞一對一', '青少年格鬥基礎班']) {
        await expect(page.getByText(title)).toHaveCount(0);
      }
    });

    test('兵器：兩個對象各有三個子項（中國劍、苗刀、大槍），「看真兵器」連到該對象自己的兵器課（大人＝中式兵器，小孩＝防身兵器）', async ({ page }) => {
      await page.goto('./');
      // 業主 2026-11-19 回報：小孩版點「看真兵器」進到大人課、看到詹教練，應該是小孩課（猴子老師）。
      const realWeaponSlug = { adult: 'chinese-weapons', kid: 'kids-weapons' } as const;
      for (const audience of ['adult', 'kid'] as const) {
        const items = page.locator(`#courses [data-audience-panel="${audience}"] [data-sub-item]`);
        await expect(items, audience).toHaveCount(3);
        const texts = await items.allInnerTexts();
        expect(texts[0], audience).toContain('中國劍');
        expect(texts[1], audience).toContain('苗刀');
        expect(texts[2], audience).toContain('大槍');

        // 非作用中的那組是隱藏的，getByRole 會略過它，所以用 CSS 選取（它仍是 DOM 裡可抓取的連結）。
        const real = page.locator(`[data-beat="weapon-c"] [data-audience-panel="${audience}"] a`, { hasText: '看真兵器' });
        await expect(real, audience).toHaveCount(1);
        await expect(real, audience).toHaveAttribute('href', new RegExp(`courses/${realWeaponSlug[audience]}/$`));
      }
    });

    test('小孩版「看真兵器」進到的課程頁是小孩的防身兵器：有三件兵器、授課教練是猴子而不是詹前賢', async ({ page }) => {
      await page.goto('./');
      const href = await page.locator('[data-beat="weapon-c"] [data-audience-panel="kid"] a', { hasText: '看真兵器' }).getAttribute('href');
      expect(href).toBeTruthy();
      await page.goto(href!);
      await expect(page.locator('h1')).toHaveText('防身兵器');
      await expect(page.locator('[data-weapon-kind]')).toHaveCount(3);
      await expect(page.getByText('猴子').first()).toBeVisible();
      await expect(page.getByText('詹前賢')).toHaveCount(0);
    });

    test('兵器三段：小孩版各有一句小孩語氣的說明（持劍、持刀、持槍，編號五、六、七），大人版仍是大人的說明（大人格鬥只有一段，編號接著是三、四、五）；名稱都是課程子項的名稱', async ({ page }) => {
      await page.goto('./');
      const expected = {
        kid: { 'weapon-a': '雙手握穩，劍尖向前。', 'weapon-b': '低弓步，雙手握刀向前指。', 'weapon-c': '雙手持槍，穩穩向前扎。' },
        adult: { 'weapon-a': '劍走輕靈，點、刺、削、撩。', 'weapon-b': '雙手長刀，一刀一式，直來直往。', 'weapon-c': '大槍丈二，扎、攔、拿，步步進身。' },
      } as const;
      const numbers = {
        kid: { 'weapon-a': '五', 'weapon-b': '六', 'weapon-c': '七' },
        adult: { 'weapon-a': '三', 'weapon-b': '四', 'weapon-c': '五' },
      } as const;
      for (const audience of ['kid', 'adult'] as const) {
        for (const beat of ['weapon-a', 'weapon-b', 'weapon-c'] as const) {
          const item = page.locator(`[data-beat="${beat}"] [data-audience-panel="${audience}"] [data-sub-item]`);
          await expect(item, `${audience} ${beat}`).toHaveCount(1);
          const text = await item.innerText();
          expect(text, `${audience} ${beat}`).toContain(expected[audience][beat]);
          expect(text, `${audience} ${beat} 編號`).toContain(numbers[audience][beat]);
        }
      }
    });

    test('散手技擊（業主 2026-11-20）：大人只有「二 護架」一段，沒有直拳；小孩的防身格鬥仍是兩段（三、四）', async ({ page }) => {
      await page.goto('./');
      // 大人：格鬥第二段沒有大人的面板，頁面上整段不出現（高度 0），全頁沒有「直拳」
      await expect(page.locator('[data-beat="combat-b"] [data-audience-panel="adult"]')).toHaveCount(0);
      await expect(page.locator('[data-beat="combat-b"]')).toBeHidden();
      await expect(page.locator('[data-beat="combat-a"] [data-audience-panel="adult"]')).toContainText('護架');
      await expect(page.getByText('直拳')).toHaveCount(0);

      await page.getByRole('button', { name: '小孩' }).click();
      await expect(page.locator('[data-beat="combat-a"] [data-audience-panel="kid"]')).toBeVisible();
      await expect(page.locator('[data-beat="combat-b"] [data-audience-panel="kid"]')).toBeVisible();
      await expect(page.locator('[data-beat="combat-b"] [data-audience-panel="kid"]')).toContainText('四');
    });

    test('幼兒武術（業主 2026-12）：小孩版的第一段，編號一、連到課程頁；大人版整段不出現', async ({ page }) => {
      await page.goto('./');
      const beat = page.locator('[data-beat="toddler"]');
      await expect(beat.locator('[data-audience-panel="adult"]')).toHaveCount(0);
      await expect(beat).toBeHidden();
      await page.getByRole('button', { name: '小孩' }).click();
      const panel = beat.locator('[data-audience-panel="kid"]');
      await expect(panel).toBeVisible();
      await expect(panel.locator('h3')).toHaveText('幼兒武術');
      await expect(panel).toContainText('一起練');
      await expect(panel.locator('a')).toHaveAttribute('href', /courses\/toddler-martial-arts\/$/);
      await expect(page.locator('#courses [data-beat]').first()).toHaveAttribute('data-beat', 'toddler');
    });

    test('其他課程：巴西柔術、核心瑜珈，另有「所有課程」連到課程總覽', async ({ page }) => {
      await page.goto('./');
      const section = page.locator('section#others[data-beat="others"]');
      await expect(section.getByRole('heading', { level: 2 })).toHaveText('其他課程');
      await expect(section.locator('h3')).toHaveText(['巴西柔術', '核心瑜珈']);
      await expect(section.getByRole('link', { name: '所有課程' })).toHaveAttribute('href', /courses\/$/);
    });

    test('師資：四位已發布教練，每位有看教練與專長；蕭蕭不出現', async ({ page }) => {
      await page.goto('./');
      const section = page.locator('section#coaches[data-beat="coaches"]');
      await expect(section.getByRole('heading', { level: 2 })).toHaveText('師資');
      await expect(page.locator('#coaches [data-coach] h3')).toHaveText(COACHES.map((c) => c.name));
      await expect(page.getByText('蕭蕭')).toHaveCount(0);
      for (const coach of COACHES) {
        const card = page.locator(`#coaches [data-coach="${coach.slug}"]`);
        await expect(card.getByRole('link', { name: '看教練' })).toHaveAttribute('href', new RegExp(`coaches/${coach.slug}/$`));
        await expect(card).toContainText(/專長：.+/);
      }
      // 專長是任教的已發布課程名。
      await expect(page.locator('#coaches [data-coach="chan"]')).toContainText('八極專修');
      await expect(page.locator('#coaches [data-coach="owen"]')).toContainText('巴西柔術');
    });

    test('課表：導引文案、看課表、費用洽詢（LINE）與看場地，沒有收費頁連結，不含任何金額或時段', async ({ page, baseURL }) => {
      await page.goto('./');
      // 網址錨點是 #schedule；引擎的 beat id 仍是 pricing（內部識別字）
      const section = page.locator('section#schedule[data-beat="pricing"]');
      await expect(section.getByRole('heading', { level: 2 })).toHaveText('課表');
      const base = basePath(baseURL);
      await expect(section.getByRole('link', { name: '看收費' })).toHaveCount(0);
      await expect(section.locator('a[href*="pricing"]')).toHaveCount(0);
      await expect(section.getByRole('link', { name: '看課表' })).toHaveAttribute('href', `${base}schedule/`);
      const ask = section.getByRole('link', { name: '費用洽詢' });
      await expect(ask).toHaveAttribute('href', '#line');
      await expect(ask).toHaveAttribute('data-line-open', '');
      await expect(section).toContainText('費用與方案，歡迎用 LINE 詢問。');
      await expect(section.getByRole('link', { name: '看場地' })).toHaveAttribute('href', `${base}facility/`);
      const text = await section.innerText();
      expect(text).not.toMatch(/NT|\$|元|\d{3,}/);
      expect(text).not.toContain('收費');
    });

    test('費用洽詢按鈕開啟 LINE 視窗', async ({ page }) => {
      await page.goto('./');
      const dialog = page.locator('#line-dialog');
      await expect(dialog).toBeHidden();
      const ask = page.locator('section#schedule').getByRole('link', { name: '費用洽詢' });
      await ask.scrollIntoViewIfNeeded();
      await ask.click();
      await expect(dialog).toBeVisible();
    });

    test('導覽與首頁沒有通往收費頁的連結', async ({ page }) => {
      await page.goto('./');
      await expect(page.locator('a[href*="pricing"]')).toHaveCount(0);
      await expect(page.getByRole('navigation', { name: '主要導覽' }).getByRole('link', { name: '收費' })).toHaveCount(0);
    });

    test('預約：按鈕開啟 LINE 視窗，Esc 關閉', async ({ page }) => {
      await page.goto('./');
      const booking = page.locator('section#booking[data-beat="booking"]');
      await expect(booking.getByRole('heading', { level: 2 })).toHaveText('預約');
      const button = booking.locator('a.button.button--solid');
      await expect(button).toHaveText('預約體驗');
      await expect(button).toHaveAttribute('href', '#line');
      await expect(button).toHaveAttribute('data-line-open', '');
      await expect(booking.locator('.crest-hit')).toHaveCount(1);
      await expect(booking.locator('.booking__seal'), '按鈕旁的小朱印（純裝飾）').toHaveCount(1);
      await expect(booking.locator('.booking__seal')).toHaveAttribute('aria-hidden', 'true');

      await button.scrollIntoViewIfNeeded();
      await button.click();
      await expect(page.locator('#line-dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#line-dialog')).toBeHidden();
    });

    test('沒有水平外溢（大人、小孩）；html 沒有強制捲動吸附', async ({ page }) => {
      await page.goto('./');
      expect(await overflow(page), '大人').toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType)).toBe('none');
      await page.locator('#courses').scrollIntoViewIfNeeded();
      await page.getByRole('button', { name: '小孩' }).click();
      expect(await overflow(page), '小孩').toBeLessThanOrEqual(0);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      expect(await overflow(page), '小孩（頁尾）').toBeLessThanOrEqual(0);
    });

    test('標題層級不跳級（h1 → h2 → h3）', async ({ page }) => {
      await page.goto('./');
      const skipped = await page.evaluate(() => {
        const levels = Array.from(document.querySelectorAll('main h1, main h2, main h3, main h4')).map((h) => ({
          level: Number(h.tagName[1]),
          text: (h.textContent ?? '').trim(),
        }));
        const problems: string[] = [];
        let previous = 0;
        for (const { level, text } of levels) {
          if (level > previous + 1) problems.push(`h${previous} → h${level}「${text}」`);
          previous = level;
        }
        return problems;
      });
      expect(skipped).toEqual([]);
    });
  });
}

test.describe('大人｜小孩切換', () => {
  test('預設顯示大人（拳 → 格鬥 → 兵器），小孩那組整個隱藏；首頁恰有一組切換鈕', async ({ page }) => {
    await page.goto('./');
    await expect(homeTitles(page, 'adult')).toHaveText(HOME_ADULT_ORDER);
    await expect(homeTitles(page, 'adult').first()).toBeVisible();
    for (const title of await homeTitles(page, 'kid').all()) await expect(title).toBeHidden();
    await expect(page.getByRole('button', { name: '大人' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: '小孩' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: '小孩' })).toHaveCount(1);
    await expect(page.locator('[data-audience-option]')).toHaveCount(2);
  });

  test('切到小孩後標題與連結一起換，重新整理後保留，切回大人也保留', async ({ page, baseURL }) => {
    await page.goto('./');
    await page.locator('#courses').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: '小孩' }).click();

    await expect(homeTitles(page, 'kid')).toHaveText(HOME_KID_ORDER);
    for (const title of await homeTitles(page, 'adult').all()) await expect(title).toBeHidden();
    const hrefs = await page
      .locator('#courses [data-audience-panel="kid"] article[data-course] a[href*="courses/"]')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    expect(hrefs).toEqual(HOME_KID_SLUGS.map((slug) => `${basePath(baseURL)}courses/${slug}/`));

    await page.reload();
    await expect(page.getByRole('button', { name: '小孩' })).toHaveAttribute('aria-pressed', 'true');
    await expect(homeTitles(page, 'kid').first()).toBeVisible();
    for (const title of await homeTitles(page, 'adult').all()) await expect(title).toBeHidden();

    await page.getByRole('button', { name: '大人' }).click();
    await expect(homeTitles(page, 'adult').first()).toBeVisible();
    await page.reload();
    for (const title of await homeTitles(page, 'kid').all()) await expect(title).toBeHidden();
  });

  test('localStorage 裡的值不合法時回到預設的大人', async ({ page }) => {
    await page.addInitScript((key) => window.localStorage.setItem(key, 'grown-up'), AUDIENCE_STORAGE_KEY);
    await page.goto('./');
    await expect(homeTitles(page, 'adult').first()).toBeVisible();
    for (const title of await homeTitles(page, 'kid').all()) await expect(title).toBeHidden();
  });
});

test.describe('段落跳轉', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('桌機：右緣 5 個連結，點「預約」後預約段進入視窗', async ({ page }) => {
    await page.goto('./');
    const rail = page.getByRole('navigation', { name: '首頁段落' });
    await expect(rail).toBeVisible();
    await expect(rail.getByRole('link')).toHaveText(['開場', '課程', '師資', '課表', '預約']);
    await expect(rail.getByRole('link', { name: '課表' })).toHaveAttribute('href', '#schedule');
    await rail.getByRole('link', { name: '預約' }).click();
    await expect(page.locator('#booking')).toBeInViewport();

    await rail.getByRole('link', { name: '師資' }).click();
    await expect(page.locator('#coaches')).toBeInViewport();
  });
});

test.describe('段落跳轉：手機', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('手機不顯示段落導覽（選單已有頁面連結）', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('nav.home-rail')).toBeHidden();
  });

  test('在大人版第一段（拳）按「小孩」：畫面移到小孩版的第一段幼兒武術；再按「大人」回到拳', async ({ page }) => {
    const centered = () =>
      page.evaluate(() => {
        const hit = [...document.querySelectorAll<HTMLElement>('[data-beat]')].find((el) => {
          const box = el.getBoundingClientRect();
          return box.height > 0 && box.top <= innerHeight / 2 && box.bottom > innerHeight / 2;
        });
        return hit?.dataset.beat;
      });
    await page.goto('./');
    await page.locator('[data-beat="fist"]').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(300); // 等 IntersectionObserver 回報目前這一段
    await page.getByRole('button', { name: '小孩' }).click();
    await expect.poll(centered).toBe('toddler');
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: '大人' }).click();
    await expect.poll(centered).toBe('fist');
  });

  test('先捲到課程段，切換小孩期間沒有水平外溢', async ({ page }) => {
    await page.goto('./');
    await page.locator('#courses').scrollIntoViewIfNeeded();
    expect(await overflow(page), '大人').toBeLessThanOrEqual(0);

    await page.getByRole('button', { name: '小孩' }).click();
    for (let i = 0; i < 6; i++) {
      expect(await overflow(page), `小孩 #${i}`).toBeLessThanOrEqual(0);
      await page.waitForTimeout(150);
    }
    await page.getByRole('button', { name: '大人' }).click();
    for (let i = 0; i < 4; i++) {
      expect(await overflow(page), `大人 #${i}`).toBeLessThanOrEqual(0);
      await page.waitForTimeout(150);
    }
  });

  test('記住小孩後重新整理也沒有水平外溢', async ({ page }) => {
    await page.addInitScript((key) => window.localStorage.setItem(key, 'kid'), AUDIENCE_STORAGE_KEY);
    await page.goto('./');
    for (let i = 0; i < 6; i++) {
      expect(await overflow(page), `#${i}`).toBeLessThanOrEqual(0);
      await page.waitForTimeout(150);
    }
  });
});

test.describe('課程段版面', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('切換鈕在課程段期間黏在畫面上方，離開課程段就收起；切換只多出（或收起）小孩才有的幼兒武術與格鬥第二段，其餘長度不變', async ({ page }) => {
    await page.goto('./');
    const toggle = page.locator('.audience-switch__inner');
    const scrollHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
    const heightBefore = await scrollHeight();

    await page.locator('[data-beat="combat-a"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await expect(toggle).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: '小孩' }).click();
    const extra = await page
      .locator('[data-beat-only="kid"]')
      .evaluateAll((els) => Math.round(els.reduce((sum, el) => sum + el.getBoundingClientRect().height, 0)));
    expect(extra).toBeGreaterThan(0);
    expect(Math.abs((await scrollHeight()) - heightBefore - extra)).toBeLessThanOrEqual(1);
    await page.getByRole('button', { name: '大人' }).click();
    expect(await scrollHeight()).toBe(heightBefore);

    await page.locator('#booking').scrollIntoViewIfNeeded();
    await expect(toggle).not.toBeInViewport();
  });

  test('每個課程 beat 的高度等於外框內可視高度；大人沒有幼兒武術與格鬥第二段（高度 0），小孩有', async ({ page }) => {
    await page.goto('./');
    const heights = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>('#courses [data-beat]')).map((el) => ({
          id: el.dataset.beat,
          height: Math.round(el.getBoundingClientRect().height),
        })),
      );
    const expected = {
      adult: ['fist', 'combat-a', 'weapon-a', 'weapon-b', 'weapon-c'],
      kid: ['toddler', 'fist', 'combat-a', 'combat-b', 'weapon-a', 'weapon-b', 'weapon-c'],
    };
    for (const audience of ['adult', 'kid'] as const) {
      if (audience === 'kid') await page.getByRole('button', { name: '小孩' }).click();
      const all = await heights();
      expect(all.map((h) => h.id), audience).toEqual(expected.kid); // DOM 裡七段都在
      const shown = all.filter((h) => h.height > 0);
      expect(shown.map((h) => h.id), audience).toEqual(expected[audience]);
      for (const { id, height } of shown) expect(height, `${audience} ${id}`).toBeGreaterThanOrEqual(900 - 72 - 56 - 1);
    }
  });
});

test.describe('減少動態', () => {
  test.use({ reducedMotion: 'reduce' });

  test('h1、各 h2 可見，沒有被樣式藏住的內容；兩組課程在小孩切換後可見', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const headings = page.locator('main h2');
    expect(await headings.count()).toBeGreaterThanOrEqual(5);
    for (const heading of await headings.all()) await expect(heading).toBeVisible();
    for (const title of await homeTitles(page, 'adult').all()) await expect(title).toBeVisible();

    expect(await hiddenByStyle(page, 'main')).toEqual([]);

    await page.getByRole('button', { name: '小孩' }).click();
    for (const title of await homeTitles(page, 'kid').all()) await expect(title).toBeVisible();
    expect(await hiddenByStyle(page, 'main')).toEqual([]);
  });
});
