import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const read = (path) => readFileSync(path, 'utf8')
const packages = JSON.parse(read('package.json')).dependencies
let notices = read('LICENSE')
for (const key of Object.keys(packages)) {
  notices +=
    '\n\n' +
    key +
    ' ' +
    packages[key] +
    '\n' +
    read('node_modules/' + key + '/LICENSE' + (key === 'gifenc' ? '.md' : ''))
}
const index = read('dist/index.html')
const css = index.match(/<link rel="stylesheet"[^>]*href="(.+?)"[^>]*>/)
const js = index.match(/<script type="module"[^>]*src="(.+?)"><\/script>/)
assert(css && js, 'Unexpected Vite output')
const styles = read('dist/' + css[1])
const script = read('dist/' + js[1])
assert(!styles.match(/url\(["']?(?!data:)[^"')]+\)/), 'Styles contain a non-inline URL')
assert(!/<\/script/i.test(script))
const icon = readFileSync('dist/icon.svg').toString('base64')
const csp =
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; font-src data:; img-src data: blob:; media-src blob:; frame-src 'self' about:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'\">"
const portable = index
  .replace(css[0], () => '<style>' + styles + '</style>')
  .replace(js[0], () => '<script type="module">' + script + '</script>')
  .replace('./icon.svg', 'data:image/svg+xml;base64,' + icon)
  .replace('<head>', '<head>\n' + csp)
  .replace(
    '</body>',
    () => '<pre hidden>' + notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</pre></body>',
  )
writeFileSync('dist/reelstep.html', portable)
writeFileSync('dist/licenses.txt', notices)
writeFileSync('dist/.nojekyll', '')
console.log('Offline editor: ' + (Buffer.byteLength(portable) / 1024).toFixed(1) + ' KiB')

// Allow only the shipped script, data fonts and local image/video blobs.
// The srcdoc preview needs its own inline script under the inherited policy.
const hosted = csp
  .replace("script-src 'unsafe-inline'", "script-src 'self' 'unsafe-inline'")
  .replace("style-src 'unsafe-inline'", "style-src 'self' 'unsafe-inline'")
  .replace('img-src data:', "img-src 'self' data:")
writeFileSync('dist/index.html', index.replace('<head>', '<head>\n' + hosted))
