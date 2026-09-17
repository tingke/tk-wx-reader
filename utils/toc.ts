/**
 * 公众号文章目录提取。
 *
 * 微信编辑器产出的正文几乎没有 h1-h6，标题是带内联样式的 section/p。
 * 所以两层策略：真·标题标签 + 启发式规则（章节序号文案、大字号短行）。
 */

export interface TocItem {
  /** 锚点 id（元素上的 data-wxr-anchor 属性值） */
  id: string;
  text: string;
  /** 归一化后的层级，1 起始 */
  level: number;
}

interface Candidate {
  el: HTMLElement;
  /** 原始层级（标签序号或规则层级） */
  raw: number;
  text: string;
}

/** 启发式规则，按顺序匹配，先命中先用 */
const PATTERNS: Array<{ re: RegExp; level: number }> = [
  { re: /^第\s*[一二三四五六七八九十百千\d]+\s*[章节讲篇部分课回]/, level: 1 },
  { re: /^(?:chapter|part)\s+\d+/i, level: 1 },
  { re: /^\d{1,2}\s*[|｜／]\s*\S/, level: 1 },
  { re: /^[一二三四五六七八九十百]+\s*[、..．::：)）]\s*\S/, level: 1 },
  { re: /^[一二三四五六七八九十百]\s+\S/, level: 1 },
  { re: /^\d{1,2}$/, level: 1 },
  { re: /^\d+(\.\d+)+/, level: 2 },
  { re: /^[（(][一二三四五六七八九十百\d]+[)）]/, level: 2 },
  { re: /^\d{1,2}\s*[、..．::：)]\s*\S/, level: 2 },
  { re: /^\d{1,2}\s*[、..．]\s*\S/, level: 2 },
  { re: /^[a-zA-Z]\s*[、..．::：]\s*\S/, level: 3 },
  { re: /^[（(]\d{1,2}[)）]/, level: 3 },
];

const MAX_TEXT_LEN = 45;

function isBlockCandidate(el: HTMLElement): boolean {
  // 含媒体/表格的不算标题
  if (el.querySelector('img,video,table,iframe,svg')) return false;
  // 子节点过多的更像正文块
  if (el.children.length > 4) return false;
  return true;
}

function matchPattern(text: string): { level: number } | null {
  for (const p of PATTERNS) {
    if (p.re.test(text)) {
      // 序号式标题一般不含句号；长句带句号更像正文
      if (/[。；;]/.test(text) && text.length > 12) return null;
      return { level: p.level };
    }
  }
  return null;
}

function matchStyle(el: HTMLElement, text: string): { level: number } | null {
  if (text.length > 30) return null;
  if (/[，。！？；?!;]/.test(text) && text.length > 14) return null;
  const fs = Number.parseFloat(window.getComputedStyle(el).fontSize || '0');
  if (fs >= 26) return { level: 1 };
  if (fs >= 19) return { level: 2 };
  return null;
}

export function extractToc(root: HTMLElement | null): TocItem[] {
  if (!root) return [];

  const cands: Candidate[] = [];

  // 1) 真·标题标签
  root.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((node) => {
    const el = node as HTMLElement;
    const text = (el.textContent ?? '').trim();
    if (!text || text.length > MAX_TEXT_LEN) return;
    cands.push({ el, raw: Number(el.tagName[1]), text });
  });

  // 2) 启发式：p / section 块
  root.querySelectorAll('p,section').forEach((node) => {
    const el = node as HTMLElement;
    const text = (el.textContent ?? '').trim();
    if (!text || text.length > MAX_TEXT_LEN) return;
    if (!isBlockCandidate(el)) return;
    const m = matchPattern(text) ?? matchStyle(el, text);
    if (m) cands.push({ el, raw: m.level, text });
  });

  // 3) 按 DOM 顺序排序，去掉嵌套重复（外层保留）
  cands.sort((a, b) =>
    a.el === b.el ? 0 : a.el.compareDocumentPosition(b.el) & 2 ? 1 : -1,
  );
  const kept: Candidate[] = [];
  for (const c of cands) {
    const dupIdx = kept.findIndex(
      (k) => k.el.contains(c.el) || c.el.contains(k.el),
    );
    if (dupIdx === -1) {
      kept.push(c);
    } else if (c.el.contains(kept[dupIdx]!.el)) {
      kept[dupIdx] = c; // 外层替换内层
    }
  }

  // 4) 归一化层级：最小层级映射到 1，且不允许相对上一项跳级超过 +1
  const minRaw = Math.min(...kept.map((c) => c.raw), 6);
  const items: TocItem[] = [];
  kept.forEach((c, i) => {
    let level = c.raw - minRaw + 1;
    const prev = items[items.length - 1]?.level ?? 0;
    if (i > 0 && level > prev + 1) level = prev + 1;
    level = Math.max(1, Math.min(4, level));
    const id = `wxr-a-${i}`;
    c.el.setAttribute('data-wxr-anchor', id);
    items.push({ id, text: c.text, level });
  });

  return items;
}
