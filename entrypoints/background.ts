import { browser } from 'wxt/browser';

export default defineBackground(() => {
  // 接收查看器的下载请求，走 chrome.downloads 落盘
  browser.runtime.onMessage.addListener(
    (msg: unknown, _sender, sendResponse) => {
      const m = msg as { type?: string; url?: string; filename?: string };
      if (m?.type !== 'wxr-download' || typeof m.url !== 'string') return;

      browser.downloads
        .download({ url: m.url, filename: m.filename, saveAs: false })
        .then(
          (id) => sendResponse({ ok: true, id }),
          (e) => sendResponse({ ok: false, error: String(e) }),
        );
      return true; // 保持消息通道，异步回包
    },
  );
});
