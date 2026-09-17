/** 文章图片采集：普通图文 + 新版图片消息（贴图文章） */

export interface PageImage {
  /** 高清地址（查看器用） */
  url: string;
  /** 缩略地址（图片墙用），缺省同 url */
  thumb?: string;
  /** 是否动图 */
  animated?: boolean;
}

function sanitizeUrl(u: string): string {
  return u
    .replace(/\\x26/gi, '&')
    .replace(/&amp;/g, '&')
    .trim();
}

/** mmbiz 地址的 /640、/670 等尺寸段替换为 /0（原图） */
export function toHiRes(u: string): string {
  if (!/mmbiz\.qpic\.cn/.test(u)) return u;
  return u.replace(/\/\d+(?=\?)/, '/0');
}

export function extFromUrl(u: string): string {
  const m = /wx_fmt=(\w+)/.exec(u);
  const fmt = m?.[1] ?? 'jpeg';
  return fmt === 'svg+xml' ? 'svg' : fmt.replace('gif', 'gif');
}

function isEmojiImg(img: HTMLImageElement): boolean {
  return (
    img.classList.contains('we-emoji') ||
    /emoji/i.test(img.getAttribute('src') ?? '') ||
    /emoji/i.test(img.getAttribute('data-src') ?? '')
  );
}

function fromImgEl(img: HTMLImageElement): PageImage | null {
  const raw = sanitizeUrl(
    img.getAttribute('data-src') || img.currentSrc || img.src || '',
  );
  if (!raw || raw.startsWith('data:') || isEmojiImg(img)) return null;
  return { url: toHiRes(raw), thumb: raw };
}

/** 普通图文：#js_content 里的图片，按文章顺序 */
function collectArticleImages(): PageImage[] {
  const root = document.querySelector('#js_content');
  if (!root) return [];
  return [...root.querySelectorAll('img')]
    .map((n) => fromImgEl(n as HTMLImageElement))
    .filter((i): i is PageImage => !!i);
}

/** 图片消息：#img_list 已渲染的图片 */
function collectGalleryDomImages(): PageImage[] {
  const nodes = document.querySelectorAll(
    '#img_list img, .share_media img, .wx_image_page img',
  );
  return [...nodes]
    .map((n) => fromImgEl(n as HTMLImageElement))
    .filter((i): i is PageImage => !!i);
}

/** 图片消息：页面内嵌的 picture_page_info_list（含原图尺寸） */
function collectGalleryDataImages(): PageImage[] {
  const w = window as unknown as { picture_page_info_list?: unknown };
  if (!Array.isArray(w.picture_page_info_list)) return [];
  return w.picture_page_info_list
    .map((item): PageImage | null => {
      const it = item as { cdn_url?: string; is_gif?: string | number };
      const url = it?.cdn_url ? sanitizeUrl(String(it.cdn_url)) : '';
      if (!url) return null;
      return {
        url: toHiRes(url),
        thumb: url,
        animated: String(it.is_gif ?? '0') === '1',
      };
    })
    .filter((i): i is PageImage => !!i);
}

function dedupeKey(u: string): string {
  return u.split('?')[0] ?? u;
}

function merge(a: PageImage[], b: PageImage[]): PageImage[] {
  const seen = new Set(a.map((i) => dedupeKey(i.url)));
  return [...a, ...b.filter((i) => !seen.has(dedupeKey(i.url)))];
}

/** 全量采集（按优先级合并），返回文章顺序的图片列表 */
export function collectPageImages(): PageImage[] {
  const article = collectArticleImages();
  if (article.length) return article;
  const dom = collectGalleryDomImages();
  const data = collectGalleryDataImages();
  // DOM 顺序优先（与页面视觉一致），数据源补缺
  return dom.length ? merge(dom, data) : data;
}

/** 页面类型判定 */
export type PageKind = 'article' | 'gallery' | null;

export function detectPageKind(): PageKind {
  if (document.querySelector('#js_content')) return 'article';
  const w = window as unknown as { picture_page_info_list?: unknown };
  if (Array.isArray(w.picture_page_info_list)) return 'gallery';
  if (document.querySelector('#img_list, .share_media')) return 'gallery';
  return null;
}
