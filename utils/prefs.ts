import { storage } from 'wxt/utils/storage';

export type ThemeName = 'default' | 'sepia' | 'green' | 'dark' | 'night';

export interface Prefs {
  /** 正文字号 px，0 = 跟随原文 */
  fontSize: number;
  /** 正文行距（无单位倍数），0 = 跟随原文 */
  lineHeight: number;
  /** 阅读主题 */
  theme: ThemeName;
  /** 悬浮球距窗口底部距离 px */
  fabY: number;
  /** 查看器是否显示缩略图条 */
  showThumbs: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  fontSize: 0,
  lineHeight: 0,
  theme: 'default',
  fabY: 120,
  showThumbs: true,
};

export const THEME_LABELS: Array<{ key: ThemeName; label: string }> = [
  { key: 'default', label: '默认' },
  { key: 'sepia', label: '羊皮纸' },
  { key: 'green', label: '护眼' },
  { key: 'dark', label: '暗黑' },
  { key: 'night', label: '夜间' },
];

const prefsItem = storage.defineItem<Prefs>('local:wxr-prefs', {
  fallback: DEFAULT_PREFS,
});

export async function loadPrefs(): Promise<Prefs> {
  try {
    const saved = await prefsItem.getValue();
    return { ...DEFAULT_PREFS, ...saved };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(p: Prefs): Promise<void> {
  return prefsItem.setValue(p).catch(() => {});
}
