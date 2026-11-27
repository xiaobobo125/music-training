import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter(file => file.isFile() && file.name !== 'sw.js')
const hash = createHash('sha256')
const urls = []
for (const file of files) {
  const path = file.parentPath.replaceAll('\\', '/') + '/' + file.name
  urls.push('./' + path.split('dist/').pop())
  hash.update(await readFile(path))
}
const cache = 'yinchang-' + hash.digest('hex').slice(0, 16)
await writeFile('dist/sw.js', `
const cacheName = ${JSON.stringify(cache)}
const files = ${JSON.stringify(urls)}
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('yinchang-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return
  event.respondWith(caches.open(cacheName).then(async cache => {
    const url = event.request.mode === 'navigate' ? './index.html' : event.request.url
    const hit = await cache.match(url, { ignoreVary: true })
    return hit || fetch(event.request)
  }))
})
`)
