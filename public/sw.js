// Time ADM: deixa o app ser instalado no Android, no computador e no iPhone (dono 27/12: "Instalar app no Android não está funcionando").
// Não guarda cópia de nada: toda tela vem sempre do site, para nunca abrir versão velha.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return
  e.respondWith(fetch(e.request).catch(() => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Time ADM</title><p style="font:16px system-ui;padding:24px">Sem internet. O Time ADM abre assim que a conexão voltar.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })))
})
