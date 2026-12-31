import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';
import { basePath } from './helpers';

const PAGES = [
  { path: './', title: /^六藝武術工作室｜台北大同區武術教室$/ },
  { path: './courses/', title: /^台北大同區武術課程｜六藝武術工作室$/ },
  { path: './courses/bajiquan/', title: /^台北大同區八極拳專修課程｜/ },
  { path: './courses/kids-self-defense/', title: /^台北大同區兒童防身格鬥課程｜/ },
  { path: './coaches/', title: /^武術教練師資｜/ },
  { path: './coaches/monkey/', title: /^猴子/ },
  { path: './facility/', title: /^場地與交通：台北大同區武術教室｜/ },
  { path: './schedule/', title: /^台北大同區武術課程課表｜/ },
];

for (const { path, title } of PAGES) {
  test(`SEO meta：${path}`, async ({ page, request, baseURL }) => {
    await page.goto(path);
    const base = basePath(baseURL);
    const expectedCanonical = `https://lawa0921.github.io${base}${path.slice(2)}`;

    await expect(page).toHaveTitle(title);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant-TW');
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', 'width=device-width, initial-scale=1');

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description?.length ?? 0).toBeGreaterThan(5);

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', expectedCanonical);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', expectedCanonical);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description!);

    // og:image 是完整網址；換成本機的同一路徑確認檔案存在。
    const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(ogImage).toMatch(new RegExp(`^https://lawa0921\\.github\\.io${base}`));
    const local = await request.get(new URL(baseURL!).origin + new URL(ogImage!).pathname);
    expect(local.status()).toBe(200);
    expect(local.headers()['content-type']).toContain('image/jpeg');

    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });
}

test('每頁的 title 都不同', async ({ page }) => {
  const titles: string[] = [];
  for (const { path } of PAGES) {
    await page.goto(path);
    titles.push(await page.title());
  }
  expect(new Set(titles).size).toBe(titles.length);
});

/** 頁面的結構化資料（一頁最多一份 JSON-LD）。 */
async function graphOf(page: Page): Promise<Record<string, any>[]> {
  const scripts = page.locator('script[type="application/ld+json"]');
  await expect(scripts).toHaveCount(1);
  return JSON.parse((await scripts.textContent())!)['@graph'];
}
const typesOf = (graph: Record<string, any>[]) => graph.map((node) => node['@type']);

test('結構化資料：各頁的種類', async ({ page }) => {
  for (const [path, types] of [
    ['./', ['WebSite', 'SportsActivityLocation']],
    ['./courses/', ['BreadcrumbList', 'ItemList']],
    ['./courses/kids-martial-arts/', ['BreadcrumbList', 'Course', 'VideoObject']],
    ['./courses/bjj/', ['BreadcrumbList', 'Course']],
    ['./coaches/monkey/', ['BreadcrumbList']],
    ['./facility/', ['BreadcrumbList', 'SportsActivityLocation']],
    ['./schedule/', ['BreadcrumbList']],
  ] as const) {
    await page.goto(path);
    expect(typesOf(await graphOf(page)), path).toEqual(types);
  }
});

test('結構化資料：找不到頁面不輸出', async ({ page }) => {
  await page.goto('./404.html');
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
});

test('結構化資料：麵包屑、影片與圖片的網址都打得開，最後一層是本頁', async ({ page, request, baseURL }) => {
  const base = basePath(baseURL);
  await page.goto('./courses/kids-martial-arts/');
  const graph = await graphOf(page);
  const crumbs = graph[0]!.itemListElement;
  expect(crumbs.map((c: any) => c.name)).toEqual(['首頁', '課程', '兒童武術']);
  expect(crumbs.at(-1).item).toBe(await page.locator('link[rel="canonical"]').getAttribute('href'));
  const video = graph[2]!;
  await page.goto('./');
  const studio = (await graphOf(page))[1]!;
  for (const target of [...crumbs.map((c: any) => c.item), video.contentUrl, video.thumbnailUrl[0], studio.url, studio.image, studio.logo]) {
    expect(target).toMatch(new RegExp(`^https://lawa0921\\.github\\.io${base}`));
    const res = await request.get(new URL(baseURL!).origin + new URL(target).pathname);
    expect(res.status(), target).toBe(200);
  }
});
