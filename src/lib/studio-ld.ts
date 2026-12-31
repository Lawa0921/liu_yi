import { getImage } from 'astro:assets';
import interior from '../assets/images/facility-interior-1.jpg';
import logo from '../assets/images/logo_large.jpg';
import { studioLd } from './seo';
import { absoluteUrl } from './url';

/** 店家的結構化資料（首頁與場地頁共用）：照片用場地全景，網址都是完整網址。 */
export async function buildStudioLd(site: URL | undefined) {
  const [photo, mark] = await Promise.all([
    getImage({ src: interior, width: 1200, height: 900, fit: 'cover', format: 'jpeg' }),
    getImage({ src: logo, width: 512, height: 512, fit: 'cover', format: 'jpeg' }),
  ]);
  return studioLd({ home: absoluteUrl('/', site), image: new URL(photo.src, site).href, logo: new URL(mark.src, site).href });
}
