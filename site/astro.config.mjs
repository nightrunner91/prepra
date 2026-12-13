import { fileURLToPath } from 'node:url';
import mdx from '@astrojs/mdx';
import node from '@astrojs/node';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwind from '@astrojs/tailwind';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import rehypeMarkdownLinks from './src/lib/rehype-markdown-links.mjs';
import rehypeWrapTables from './src/lib/rehype-wrap-tables.mjs';
import rehypeAsciiDiagrams from './src/lib/rehype-ascii-diagrams.mjs';
import rewriteRelativeLinks from './src/lib/rewrite-relative-links.mjs';
import legacyRedirects from './src/lib/legacy-redirects.mjs';

const BASE = '/';
const SITE = 'https://prepra.up.railway.app';

// Vite кладёт переменные из .env файлов только в import.meta.env, а серверный
// код (auth, база) читает process.env. В dev такого моста у Astro нет: без
// этого блока GOOGLE_CLIENT_ID из .env.local не виден и кнопка Google скрыта.
const root = fileURLToPath(new URL('.', import.meta.url));
const mode =
  process.env.NODE_ENV === 'production' || process.argv.includes('build')
    ? 'production'
    : 'development';

for (const [key, value] of Object.entries(loadEnv(mode, root, ''))) {
  process.env[key] ??= value;
}

export default defineConfig({
  output: 'static',
  adapter: node({ mode: 'standalone' }),
  site: SITE,
  base: BASE,
  server: {
    port: 8305,
    fs: {
      allow: [".."],
    },
  },
  integrations: [
    mdx(),
    react(),
    tailwind({
      applyBaseStyles: false,
    }),
    sitemap(),
    rewriteRelativeLinks({ base: BASE }),
    legacyRedirects({ base: BASE }),
  ],
  markdown: {
    rehypePlugins: [rehypeMarkdownLinks, rehypeWrapTables, rehypeAsciiDiagrams],
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      wrap: true,
      langs: [
        'ts',
        'typescript',
        'js',
        'javascript',
        'jsx',
        'tsx',
        'vue',
        'css',
        'bash',
        'shell',
        'html',
        'yaml',
        'http',
        'json',
        'text',
        'dockerfile',
        'nginx',
        'graphql',
        'sql',
        'markdown',
        'toml',
        'ini',
        'dotenv',
      ],
      langAlias: {
        env: 'dotenv',
        gitignore: 'ini',
      },
    },
  },
});
