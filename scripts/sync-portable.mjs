import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const rootDir = path.resolve(import.meta.dirname, '..');
const distHtmlPath = path.join(rootDir, 'dist', 'index.html');
const rootHtmlPath = path.join(rootDir, 'index.html');

if (!fs.existsSync(distHtmlPath)) {
  console.error('dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

const distHtml = fs.readFileSync(distHtmlPath, 'utf8');
const styleMatch = distHtml.match(/<style>([\s\S]*?)<\/style>/i);
const scriptMatch = distHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);

if (!styleMatch || !scriptMatch) {
  console.error('Could not locate inline <style> or <script> inside dist/index.html');
  process.exit(1);
}

const rawCss = styleMatch[1].replace(/<\\\/style/gi, '</style');
const rawJs = scriptMatch[1].replace(/<\\\/script/gi, '</script');

const wrap120 = (s) => s.replace(/(.{120})/g, '$1\n');
const cssGzBase64 = wrap120(zlib.gzipSync(Buffer.from(rawCss, 'utf8'), { level: 9 }).toString('base64'));
const jsGzBase64 = wrap120(zlib.gzipSync(Buffer.from(rawJs, 'utf8'), { level: 9 }).toString('base64'));

const FALLBACK_BLOCK = `<!-- SOYA_PORTABLE_FALLBACK_START -->
    <script type="text/plain" id="soya-portable-css">${cssGzBase64}</script>
    <script type="text/plain" id="soya-portable-js">${jsGzBase64}</script>
    <script>
      (function () {
        var booted = false;
        async function decodeGzipBase64Utf8(id) {
          var el = document.getElementById(id);
          if (!el || !el.textContent) return '';
          var binary = atob(el.textContent.replace(/\\s+/g, ''));
          var bytes = new Uint8Array(binary.length);
          for (var i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          if (typeof DecompressionStream === 'function') {
            var ds = new DecompressionStream('gzip');
            var stream = new Blob([bytes]).stream().pipeThrough(ds);
            return await new Response(stream).text();
          }
          throw new Error("Brauzeringiz DecompressionStream (gzip) ni qo'llab-quvvatlamaydi.");
        }
        async function bootPortable() {
          if (booted || window.__SOYA_APP_BOOTED__) return;
          booted = true;
          try {
            var cssText = await decodeGzipBase64Utf8('soya-portable-css');
            if (cssText) {
              var style = document.createElement('style');
              style.textContent = cssText;
              document.head.appendChild(style);
            }
            var jsText = await decodeGzipBase64Utf8('soya-portable-js');
            if (jsText) {
              var script = document.createElement('script');
              script.textContent = jsText;
              document.body.appendChild(script);
            }
          } catch (err) {
            var root = document.getElementById('root');
            if (root) {
              root.textContent = "O'yinni yuklashda xatolik yuz berdi: " + String(err);
            }
          }
        }
        if (window.location.protocol === 'file:') {
          if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', bootPortable);
          } else {
            bootPortable();
          }
        } else {
          window.setTimeout(function () {
            if (!window.__SOYA_APP_BOOTED__) {
              bootPortable();
            }
          }, 550);
        }
      })();
    </script>
    <!-- SOYA_PORTABLE_FALLBACK_END -->`;

let rootHtml = fs.readFileSync(rootHtmlPath, 'utf8');
rootHtml = rootHtml.replace(
  /\s*<!--\s*SOYA_PORTABLE_FALLBACK_START\s*-->[\s\S]*?<!--\s*SOYA_PORTABLE_FALLBACK_END\s*-->\s*/g,
  '\n  '
);

if (!rootHtml.includes('</body>')) {
  console.error('Root index.html does not contain </body>');
  process.exit(1);
}

const nextRootHtml = rootHtml.replace('</body>', () => `  ${FALLBACK_BLOCK}\n  </body>`);
const currentRootHtml = fs.readFileSync(rootHtmlPath, 'utf8');
if (nextRootHtml !== currentRootHtml) {
  fs.writeFileSync(rootHtmlPath, nextRootHtml, 'utf8');
}

const sizeKb = Math.round(fs.statSync(rootHtmlPath).size / 1024);
console.log(`Synced compact portable root index.html (${sizeKb} KB) and standalone dist/index.html (${Math.round(distHtml.length / 1024)} KB).`);
