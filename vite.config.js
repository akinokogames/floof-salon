import { defineConfig } from 'vite';

// npm run build          -> dist/         any static host, and Android later
// npm run build:youtube  -> dist-youtube/ loads the Playables SDK first
// npm run build:single   -> dist-single/  one self-contained HTML file
const youtube = {
  name: 'youtube-sdk',
  transformIndexHtml: () => [{ tag: 'script', attrs: { src: 'https://www.youtube.com/game_api/v1' }, injectTo: 'head-prepend' }],
};
// Icon and the picture shown when the link is sent in a chat. Website only.
const SITE = 'https://akinokogames.github.io/floof-salon/';
const share = {
  name: 'share-preview',
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'icon', href: './icon.png' } }, { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icon.png' } },
    ...Object.entries({ 'og:type': 'website', 'og:url': SITE, 'og:title': 'Floof Salon', 'og:description': 'Wash, brush, shave and cuddle fluffy dogs. Every single hair is real!', 'og:image': SITE + 'preview.jpg' }).map(([property, content]) => ({ tag: 'meta', attrs: { property, content } })),
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
  ],
};
const single = {
  name: 'single-file',
  enforce: 'post',
  generateBundle(_o, bundle) {
    const page = bundle['index.html'];
    let js = '', css = '';
    for (const [name, f] of Object.entries(bundle)) {
      if (name.endsWith('.js')) js += f.code;
      else if (name.endsWith('.css')) css += f.source;
      else continue;
      delete bundle[name];
    }
    page.source = String(page.source)
      .replace(/<script type="module"[^>]*><\/script>|<link rel="stylesheet"[^>]*>/g, '')
      .replace('</head>', () => `<style>${css}</style></head>`)
      .replace('</body>', () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script></body>`);
  },
};
export default defineConfig(({ mode }) => ({
  publicDir: mode === 'production' ? 'public' : false, // web pages only, not inside the app or YouTube build
  base: './', // relative paths are required by YouTube Playables
  plugins: mode === 'youtube' ? [youtube] : mode === 'single' ? [single] : mode === 'production' ? [share] : [],
  build: {
    target: 'es2022',
    outDir: mode === 'production' ? 'dist' : `dist-${mode}`,
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
    assetsInlineLimit: mode === 'single' ? 1e6 : 0,
  },
}));
