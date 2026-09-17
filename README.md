# WXReader · 公众号阅读增强

Chrome 扩展（MV3，WXT + Vue 3 + TypeScript），增强 mp.weixin.qq.com 文章的阅读体验。

## 功能

1. **字号 / 行距调节** — 面板中开关后拖动滑杆，正文字号 14–24px、行距 1.4–2.6 可调；强制覆盖微信编辑器的内联样式，设置持久化（storage.local），所有设置一键重置。
2. **一键切换主题** — 默认 / 羊皮纸 / 护眼 / 暗黑 / 夜间。暗色主题会强制正文文字颜色并清除内联背景色；浅色主题只调整背景与标题色。
3. **结构化目录导航** — 左侧目录侧栏，支持滚动高亮（IntersectionObserver）+ 点击跳转。微信正文几乎没有 h1–h6，目录由启发式规则提取：真标题标签 + 章节序号文案（`一、` / `第X章` / `1.2` / `01 | 标题` 等）+ 大字号短行。
4. **图片查看增强（少数派风格）** — 点击文章 / 贴图区图片进入全屏查看器：
   - 滚轮 / 触控板捏合缩放（以光标为不动点），双击 1x ↔ 2.5x，放大后拖拽平移
   - 多图画廊：左右方向键、侧边箭头、适应比例下横向滑动切换；底部缩略图条（T 键开关）
   - 高清原图加载（`/640` 尺寸段自动替换为 `/0`）、下载（走 chrome.downloads）、新标签打开
   - 支持普通图文与新版「图片消息」贴文（数据源 `window.picture_page_info_list`）
   - 附带图片墙：网格浏览全文图片，点击进入查看器

## 使用

- 文章页右下角有紫色悬浮球（可上下拖拽调整位置），点击打开控制面板
- 面板内：字号 / 行距滑杆、主题切换、目录、图片墙、重置
- 查看器快捷键：`←` `→` 切换、`+` `-` 缩放、`0` 适应、`T` 缩略图、`Esc` 关闭

## 开发

```bash
pnpm install        # 依赖（需要 Node 20+）
pnpm dev            # 开发模式，自动打开浏览器
pnpm build          # 产物在 .output/chrome-mv3/
pnpm zip            # 打包 zip
pnpm compile        # vue-tsc 类型检查
```

安装：`chrome://extensions` → 开发者模式 → 加载已解压的扩展程序 → 选择 `.output/chrome-mv3`。

## 结构

```
entrypoints/
  wx-reader.content.ts   内容脚本：页面探测 + shadow DOM UI 挂载
  wx-reader/
    App.vue              悬浮球 / 设置面板 / 状态编排
    Toc.vue              目录侧栏
    Wall.vue             图片墙
    Viewer.vue           全屏图片查看器（缩放/平移/画廊）
    style.css            UI 样式（shadow DOM 内，深色主题）
  background.ts          chrome.downloads 下载代理
utils/
  prefs.ts               偏好设置（wxt storage）
  theme.ts               页面级排版/主题样式注入
  toc.ts                 目录启发式提取
  images.ts              图片采集（图文 + 图片消息）与高清地址升级
```
