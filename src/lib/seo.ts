import { SITE } from './site';

// 搜尋引擎看的文字與結構化資料（schema.org JSON-LD）。純函式，不依賴 Astro；網址由呼叫端給完整網址。
// 只寫網站上查得到的事實：電話、營業時間、價位、評分、座標都沒有來源，所以不放（tests/unit/seo.test.ts 守住）。

export interface CoachName {
  name: string;
  role: string;
}

interface CourseText {
  title: string;
  summary: string;
  /** 搜尋用的課名（內容檔的 searchName）；沒有就用課名。 */
  searchName?: string;
}

/** 課程頁的 <title> 前半（站名由 BaseLayout 接上）。 */
export function coursePageTitle({ title, searchName }: Pick<CourseText, 'title' | 'searchName'>): string {
  return `${SITE.area}${searchName ?? title}課程`;
}

/** 拉丁字母的名字前後各空一格，中文名直接相連。 */
function coachText({ name, role }: CoachName): string {
  return /^[A-Za-z]/.test(name) ? ` ${name} ${role}` : `${name}${role}`;
}

export function courseDescription({ title, summary }: CourseText, coaches: readonly CoachName[]): string {
  const taughtBy = coaches.length > 0 ? `由${coaches.map(coachText).join('、')}授課，` : '';
  return `${title}：${summary}${taughtBy}地點在台北市大同區，捷運大橋頭站步行兩分鐘，可預約體驗。`;
}

const studioId = (home: string) => `${home}#studio`;

export function websiteLd(home: string) {
  return { '@type': 'WebSite', '@id': `${home}#website`, name: SITE.name, alternateName: SITE.shortName, url: home, inLanguage: SITE.lang };
}

export function studioLd({ home, image, logo }: { home: string; image: string; logo: string }) {
  const { postalCode, region, locality, street } = SITE.addressParts;
  return {
    '@type': 'SportsActivityLocation',
    '@id': studioId(home),
    name: SITE.name,
    alternateName: SITE.shortName,
    description: SITE.description,
    url: home,
    image,
    logo,
    email: SITE.email,
    address: {
      '@type': 'PostalAddress',
      postalCode,
      addressRegion: region,
      addressLocality: locality,
      streetAddress: street,
      addressCountry: 'TW',
    },
    hasMap: SITE.mapUrl,
    sameAs: [SITE.facebookUrl],
  };
}

export function courseLd({ home, url, name, description }: { home: string; url: string; name: string; description: string }) {
  return {
    '@type': 'Course',
    '@id': `${url}#course`,
    name,
    description,
    url,
    // 用 Organization：店家類型（LocalBusiness）必須附地址，完整的店家資料只放首頁與場地頁，這裡以 @id 指過去。
    provider: { '@type': 'Organization', '@id': studioId(home), name: SITE.name, url: home },
  };
}

/** 課程總覽頁的課程清單（每項指到該課程頁）。 */
export function courseListLd(urls: readonly string[]) {
  return { '@type': 'ItemList', itemListElement: urls.map((url, index) => ({ '@type': 'ListItem', position: index + 1, url })) };
}

/** 麵包屑；Google 要求至少兩層，不足就不輸出。 */
export function breadcrumbLd(items: readonly { name: string; url: string }[]) {
  if (items.length < 2) return undefined;
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, url }, index) => ({ '@type': 'ListItem', position: index + 1, name, item: url })),
  };
}

/** 秒數轉 ISO 8601 時長（影片都在一小時內）。 */
export function isoDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `PT${minutes > 0 ? `${minutes}M` : ''}${rest > 0 || minutes === 0 ? `${rest}S` : ''}`;
}

export function videoLd(video: { name: string; description: string; thumbnailUrl: string; contentUrl: string; uploadedAt: string; durationSeconds: number }) {
  return {
    '@type': 'VideoObject',
    name: video.name,
    description: video.description,
    thumbnailUrl: [video.thumbnailUrl],
    contentUrl: video.contentUrl,
    uploadDate: video.uploadedAt,
    duration: isoDuration(video.durationSeconds),
  };
}

/** 包成一份 @graph；`<` 轉成 \u003c，內容裡就算有 </script> 也不會提前結束標籤。 */
export function serializeLd(nodes: readonly (object | undefined)[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes.filter((node) => node !== undefined) }).replace(/</g, '\\u003c');
}
