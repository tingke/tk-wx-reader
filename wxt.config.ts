import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  manifest: {
    name: 'WXReader · 公众号阅读增强',
    version: '0.1.0',
    description:
      '公众号文章阅读增强：字号行距调节、一键主题切换、结构化目录导航、少数派风格图片查看器',
    permissions: ['storage', 'downloads'],
    icons: {
      '16': '/icon/16.png',
      '32': '/icon/32.png',
      '48': '/icon/48.png',
      '96': '/icon/96.png',
      '128': '/icon/128.png',
    },
  },
});
