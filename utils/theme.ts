import type { Prefs, ThemeName } from '@/utils/prefs';

const STYLE_ID = 'wxr-page-style';

interface Palette {
  bg: string;
  fg: string;
  title: string;
  meta: string;
}

/** 暗色主题需要强制覆盖正文内联颜色；浅色主题只动背景 */
const DARK_THEMES: ThemeName[] = ['dark', 'night'];

const PALETTES: Record<Exclude<ThemeName, 'default'>, Palette> = {
  sepia: { bg: '#f6eed7', fg: '#3f3222', title: '#4a3b2a', meta: '#8a7a5c' },
  green: { bg: '#c7edcc', fg: '#28351f', title: '#22301e', meta: '#5c7355' },
  dark: { bg: '#1c1c1e', fg: '#cfcfd4', title: '#ececf1', meta: '#8e8e96' },
  night: { bg: '#0d0d0d', fg: '#b9b9c0', title: '#e6e6ea', meta: '#7a7a82' },
};

const TEXT_NODES = [
  'p',
  'section',
  'span',
  'li',
  'td',
  'th',
  'dd',
  'dt',
  'figcaption',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
]
  .map((t) => `#js_content ${t}`)
  .join(',');

function buildCss(p: Prefs): string {
  const rules: string[] = [];

  // ---- 字号 / 行距 ----
  if (p.fontSize > 0 || p.lineHeight > 0) {
    if (p.fontSize > 0)
      rules.push(`#js_content{font-size:${p.fontSize}px !important;}`);
    if (p.lineHeight > 0)
      rules.push(`#js_content{line-height:${p.lineHeight} !important;}`);
    // 段内文本继承容器设定，压过微信编辑器的内联字号/行距；h1-h6 保持层级
    const inherit = [
      'p',
      'section',
      'span',
      'li',
      'blockquote',
      'strong',
      'b',
      'em',
      'i',
      'td',
      'th',
      'figcaption',
    ]
      .map((t) => `#js_content ${t}`)
      .join(',');
    const decls = [
      p.fontSize > 0 ? 'font-size: inherit !important;' : '',
      p.lineHeight > 0 ? 'line-height: inherit !important;' : '',
    ]
      .filter(Boolean)
      .join('');
    rules.push(`${inherit}{${decls}}`);
  }

  // ---- 主题 ----
  if (p.theme !== 'default') {
    const { bg, fg, title, meta } = PALETTES[p.theme];
    const dark = DARK_THEMES.includes(p.theme);

    rules.push(`
body,
.rich_media_area_primary,
.rich_media_area_primary_inner,
.rich_media_area_extra,
.rich_media_area_extra_inner,
#page_content,
.share_content_page,
#js_base_container{background-color:${bg} !important;}
.rich_media_title,#activity-name{color:${title} !important;}
#meta_content,.rich_media_meta_text,.rich_media_meta__text,.rich_media_meta_link,
.rich_media_meta_nickname,#js_name,#publish_time,.wx_follow_nickname{color:${meta} !important;}
#js_content{color:${fg} !important;}
`);

    if (dark) {
      // 暗色下强制正文文字颜色并清掉内联背景（微信编辑器大量内联样式）
      rules.push(`
${TEXT_NODES}{color:${fg} !important;}
#js_content strong,#js_content b{color:${title} !important;}
#js_content a,#js_content a *{color:#b48cf2 !important;}
#js_content *:not(img):not(svg):not(path){background-color:transparent !important;}
#js_content blockquote{border-left-color:rgba(255,255,255,.22) !important;}
#js_content hr{border-color:rgba(255,255,255,.14) !important;background:transparent !important;}
.rich_media_tool_area,#js_tags,.rich_media_tool_tips{color:${meta} !important;}
.rich_media_tool_area *{color:${meta} !important;}
`);
    } else {
      rules.push(`
#js_content blockquote{border-left-color:rgba(0,0,0,.18) !important;}
`);
    }
  }

  // 目录锚点定位偏移
  rules.push(`[data-wxr-anchor]{scroll-margin-top:56px;}`);

  return rules.join('\n');
}

/** 把主题/排版样式注入页面（shadow DOM 外，作用于文章本身） */
export function applyPageStyle(p: Prefs): void {
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    document.documentElement.appendChild(el);
  }
  el.textContent = buildCss(p);
}
