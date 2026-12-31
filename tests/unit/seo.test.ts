import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  breadcrumbLd,
  courseDescription,
  courseLd,
  courseListLd,
  coursePageTitle,
  isoDuration,
  serializeLd,
  studioLd,
  videoLd,
  websiteLd,
} from '../../src/lib/seo';
import { SITE } from '../../src/lib/site';

const HOME = 'https://example.com/';

describe('課程頁的標題與描述', () => {
  it('標題帶地區；有 searchName 就用它，沒有就用課名', () => {
    expect(coursePageTitle({ title: '兒童武術' })).toBe('台北大同區兒童武術課程');
    expect(coursePageTitle({ title: '八極專修', searchName: '八極拳專修' })).toBe('台北大同區八極拳專修課程');
  });

  it('描述有簡介、教練、地點；沒有教練就不寫教練', () => {
    const text = courseDescription({ title: '兒童武術', summary: '以套路為主。' }, [{ name: '猴子', role: '館長' }]);
    expect(text).toBe('兒童武術：以套路為主。由猴子館長授課，地點在台北市大同區，捷運大橋頭站步行兩分鐘，可預約體驗。');
    expect(courseDescription({ title: '兒童武術', summary: '以套路為主。' }, [])).not.toContain('授課');
  });

  it('職稱已經含課名時照樣讀得通：名字與職稱是拉丁字母也不黏在一起', () => {
    expect(courseDescription({ title: '核心瑜珈', summary: '核心訓練。' }, [{ name: 'LISA', role: '核心瑜珈教練' }])).toContain('由 LISA 核心瑜珈教練授課');
  });
});

describe('結構化資料', () => {
  it('店家：只有網站上查得到的事實，不寫電話、營業時間、價位、評分、座標', () => {
    const ld = studioLd({ home: HOME, image: `${HOME}a.jpg`, logo: `${HOME}l.png` });
    expect(ld).toMatchObject({
      '@type': 'SportsActivityLocation',
      '@id': `${HOME}#studio`,
      name: SITE.name,
      url: HOME,
      email: SITE.email,
      hasMap: SITE.mapUrl,
      sameAs: [SITE.facebookUrl],
      address: { '@type': 'PostalAddress', postalCode: '103', addressRegion: '臺北市', addressLocality: '大同區', streetAddress: '伊寧街43號2樓', addressCountry: 'TW' },
    });
    for (const key of ['telephone', 'openingHours', 'openingHoursSpecification', 'priceRange', 'aggregateRating', 'geo']) expect(ld).not.toHaveProperty(key);
  });

  it('店家地址拆欄後拼回來等於頁面上的地址', () => {
    const { postalCode, addressRegion, addressLocality, streetAddress } = studioLd({ home: HOME, image: '', logo: '' }).address;
    expect(`${postalCode} ${addressRegion}${addressLocality}${streetAddress}`).toBe(SITE.address);
  });

  it('網站：站名與別名', () => {
    expect(websiteLd(HOME)).toMatchObject({ '@type': 'WebSite', name: SITE.name, alternateName: SITE.shortName, url: HOME });
  });

  it('課程：提供者指向店家', () => {
    expect(courseLd({ home: HOME, url: `${HOME}courses/x/`, name: '兒童武術', description: '以套路為主。' })).toEqual({
      '@type': 'Course',
      '@id': `${HOME}courses/x/#course`,
      name: '兒童武術',
      description: '以套路為主。',
      url: `${HOME}courses/x/`,
      provider: { '@type': 'SportsActivityLocation', '@id': `${HOME}#studio`, name: SITE.name, url: HOME },
    });
  });

  it('課程清單：從 1 編號，順序照傳入', () => {
    expect(courseListLd(['u1', 'u2']).itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, url: 'u1' },
      { '@type': 'ListItem', position: 2, url: 'u2' },
    ]);
  });

  it('麵包屑：從 1 編號；少於兩層就不輸出', () => {
    expect(breadcrumbLd([{ name: '首頁', url: 'a' }, { name: '課程', url: 'b' }])?.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: '首頁', item: 'a' },
      { '@type': 'ListItem', position: 2, name: '課程', item: 'b' },
    ]);
    expect(breadcrumbLd([{ name: '首頁', url: 'a' }])).toBeUndefined();
  });

  it('影片：Google 必填的名稱、縮圖、上傳時間都有，時長是 ISO 8601', () => {
    const ld = videoLd({ name: '兒童武術課程影片', description: 'd', thumbnailUrl: 't', contentUrl: 'c', uploadedAt: '2026-11-19T22:13:24+08:00', durationSeconds: 34 });
    expect(ld).toEqual({ '@type': 'VideoObject', name: '兒童武術課程影片', description: 'd', thumbnailUrl: ['t'], contentUrl: 'c', uploadDate: '2026-11-19T22:13:24+08:00', duration: 'PT34S' });
    expect(isoDuration(60)).toBe('PT1M');
    expect(isoDuration(95)).toBe('PT1M35S');
  });

  it('序列化：包成 @graph、略過空項，內容不能提前關掉 script', () => {
    const text = serializeLd([{ '@type': 'Thing', name: '</script><b>' }, undefined]);
    expect(text).not.toContain('<');
    expect(JSON.parse(text)).toEqual({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Thing', name: '</script><b>' }] });
  });
});

describe('課程內容檔', () => {
  const dir = new URL('../../src/content/courses/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')] as const);

  it('有站內影片的課都寫了上傳時間與秒數', () => {
    const withVideo = files.filter(([, text]) => /^video:/m.test(text));
    expect(withVideo.length).toBeGreaterThan(0);
    for (const [name, text] of withVideo) {
      expect(text, name).toMatch(/^ {2}uploadedAt: '\d{4}-\d{2}-\d{2}T[\d:]+\+08:00'$/m);
      expect(text, name).toMatch(/^ {2}durationSeconds: \d+$/m);
    }
  });

  it('小孩的防身課標題看得出是兒童課；八極專修搜得到「八極拳」', () => {
    const get = (f: string) => files.find(([name]) => name === f)![1];
    expect(get('kids-self-defense.md')).toMatch(/^searchName: 兒童防身格鬥$/m);
    expect(get('kids-weapons.md')).toMatch(/^searchName: 兒童防身兵器$/m);
    expect(get('bajiquan.md')).toMatch(/^searchName: 八極拳專修$/m);
  });
});
