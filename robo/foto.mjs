import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const s = await createServer({ server: { port: 5199 }, logLevel: 'error' }); await s.listen()
const b = await chromium.launch(); mkdirSync('fotos', { recursive: true })
for (const ap of ['aurora', 'cockpit', 'marca']) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  p.on('pageerror', (e) => console.log('erro', ap, e.message))
  await p.goto(`http://localhost:5199/foto.html?ap=${ap}`); await p.waitForSelector('.nc-jeito-op', { timeout: 30000 }); await p.waitForTimeout(800)
  await p.screenshot({ path: `fotos/${ap}-1.png` })
  await p.click('text=Dentro de um cliente ativo'); await p.waitForTimeout(500)
  await p.screenshot({ path: `fotos/${ap}-2.png` })
  await p.goto(`http://localhost:5199/foto.html?ap=${ap}&t=lixeira`); await p.waitForSelector('.cartao-cli', { timeout: 30000 }); await p.waitForTimeout(800)
  await p.screenshot({ path: `fotos/${ap}-3-lixeira.png` })
}
await b.close(); await s.close(); process.exit(0)
