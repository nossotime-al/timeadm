/*
 * Dono 27/12: "Instalar app no Android não está funcionando... Corrija e já pode publicar... Trave tbm".
 * O Time ADM não tinha manifesto nem service worker: o Android (Chrome, Samsung, Edge) não deixava instalar.
 * Confere manifesto, ícones, service worker e que nada troca o manifesto (conferir-instalacao.mjs, igual nos três apps).
 */
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { conferirAbrir, conferirInstalacao } from './conferir-instalacao.mjs'
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
export const travas = {
  'Instalar o app: Android (Chrome, Samsung, Edge), iPhone e computador': () => {
    const p = conferirInstalacao(raiz)
    if (p.length) throw new Error(p.join('; '))
  },
  // dono 27/12: "Quando a gente clica no aplicativo baixado, ele fica assim branco, ele não entra"
  'App instalado abre sem tela branca (aviso "Tentar de novo")': () => {
    const p = conferirAbrir(raiz)
    if (p.length) throw new Error(p.join('; '))
  },
}
