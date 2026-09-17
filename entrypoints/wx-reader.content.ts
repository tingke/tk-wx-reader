import { createApp } from 'vue';
import App from './wx-reader/App.vue';
import './wx-reader/style.css';
import { detectPageKind, type PageKind } from '@/utils/images';

/** 等待文章内容出现：普通图文直接有 #js_content；图片消息是 SPA，需要轮询 */
async function waitForPageKind(timeoutMs = 15000): Promise<PageKind> {
  const deadline = Date.now() + timeoutMs;
  let last: PageKind = null;
  while (Date.now() < deadline) {
    last = detectPageKind();
    if (last) return last;
    await new Promise((r) => setTimeout(r, 300));
  }
  return last;
}

export default defineContentScript({
  matches: ['*://mp.weixin.qq.com/*'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    // 非文章页（公众号主页、搜索页等）不注入
    const kind = await waitForPageKind();
    if (!kind) return;

    const ui = await createShadowRootUi(ctx, {
      name: 'wx-reader-ui',
      position: 'overlay',
      anchor: 'body',
      zIndex: 2147483500,
      onMount: (container) => {
        const app = createApp(App);
        app.provide('pageKind', kind);
        app.mount(container);
        return app;
      },
      onRemove: (app) => {
        app?.unmount();
      },
    });
    ui.mount();
  },
});
