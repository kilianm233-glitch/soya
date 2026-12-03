import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { transformSync } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { defineConfig, Plugin } from 'vite';

const PORTABLE_BLOCK_RE =
  /\s*<!--\s*SOYA_PORTABLE_FALLBACK_START\s*-->[\s\S]*?<!--\s*SOYA_PORTABLE_FALLBACK_END\s*-->\s*/g;

function soyaSingleFileAndPortablePlugin(): Plugin {
  return {
    name: 'soya-singlefile-portable',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(PORTABLE_BLOCK_RE, '\n  ');
      },
    },
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(import.meta.dirname, 'dist');
      const distHtmlPath = path.join(distDir, 'index.html');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(distHtmlPath) || !fs.existsSync(assetsDir)) return;

      let html = fs.readFileSync(distHtmlPath, 'utf8');
      const assetFiles = fs.readdirSync(assetsDir);

      const cssFiles = assetFiles.filter((f) => f.endsWith('.css'));
      const jsFiles = assetFiles.filter((f) => f.endsWith('.js'));

      const cssParts = cssFiles.map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'));
      const jsParts = jsFiles.map((f) => {
        const rawJs = fs.readFileSync(path.join(assetsDir, f), 'utf8');
        const transformed = transformSync(rawJs, {
          format: 'iife',
          minify: true,
          legalComments: 'none',
        });
        return transformed.code;
      });

      if (cssParts.length > 0) {
        html = html.replace(/<link\b[^>]*href="\.\/assets\/[^"]+\.css"[^>]*>/gi, '');
        const safeCss = cssParts.join('\n').replace(/<\/style/gi, '<\\/style');
        html = html.replace('</head>', () => `  <style>${safeCss}</style>\n  </head>`);
      }

      if (jsParts.length > 0) {
        html = html.replace(/<script\b[^>]*src="\.\/assets\/[^"]+\.js"[^>]*><\/script>/gi, '');
        const safeJs = jsParts.join('\n').replace(/<\/script/gi, '<\\/script');
        html = html.replace('</body>', () => `  <script>${safeJs}</script>\n  </body>`);
      }

      for (const f of [...cssFiles, ...jsFiles]) {
        fs.rmSync(path.join(assetsDir, f), { force: true });
      }

      fs.writeFileSync(distHtmlPath, html, 'utf8');
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      soyaSingleFileAndPortablePlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    build: {
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      modulePreload: { polyfill: false },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
