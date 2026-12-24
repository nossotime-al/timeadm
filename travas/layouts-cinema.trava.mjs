/*
 * Dono, 24/12/2026: o Time ADM ganhou 9 layouts cinematográficos no computador e o visual de hoje continua como opção.
 * Regras: o visual de hoje não muda, o celular não muda, e nenhuma função some em layout nenhum.
 */
import assert from 'node:assert/strict'

const NOVE = ['nascente', 'historia', 'numeros', 'origem', 'mural', 'orbita', 'degraus', 'cidade', 'capa']
const nada = () => undefined
const casos = Array.from({ length: 6 }, (_, i) => ({ k: `u${i}`, v: String(i + 1), quem: `Cliente ${i + 1}`, rot: 'chamados urgentes', det: '', acao: 'Abrir', manchete: `Manchete ${i + 1}`, tom: 'r', fazer: nada }))
const numeros = ['Clientes', 'Pessoas', 'Chamados', 'IA no mês'].map((t, i) => ({ v: String(70 + i), t, s: 'explicação', c: 'curta', tom: 'a', fazer: nada }))
const clientes = casos.map((c, i) => ({ id: c.k, nome: c.quem, lido: true, p: 60 - i, o: 2, h: 1, tom: 'g', s: 'Tudo em dia', ia: 'R$ 1', acao: 'Abrir', fazer: nada }))
const base = { casos, numeros, clientes, carregando: false, pessoas: '345', online: '12', verClientes: nada, convidar: nada, dia: 'hoje' }

export const travas = {
  'Layout: o botão oferece os 9 cinematográficos e o visual de hoje': async ({ carregar, ler }) => {
    const { LAYOUTS } = await carregar('/src/layout.ts')
    assert.deepEqual(LAYOUTS.map((l) => l.id), [...NOVE, 'hoje'])
    assert.ok(ler('src/App.tsx').includes('<BotaoLayout />'), 'o botão Layout saiu do topo')
  },
  'Layout: fora do computador vale sempre o visual de hoje': async ({ carregar }) => {
    const { layoutEmUso } = await carregar('/src/layout.ts')
    const antes = globalThis.matchMedia
    try {
      globalThis.matchMedia = () => ({ matches: false }); assert.equal(layoutEmUso(), 'hoje')
      globalThis.matchMedia = () => ({ matches: true }); assert.notEqual(layoutEmUso(), 'hoje')
    } finally { globalThis.matchMedia = antes }
  },
  'Layout: a folha de estilo dos cinematográficos não alcança o visual de hoje': ({ ler }) => {
    const css = ler('src/cine/cine.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
    for (const [, sel] of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
      if (/[@]/.test(sel)) continue
      const partes = sel.replace(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g, '').split(',')
      for (const p of partes) assert.ok(/data-layout|\.cine|\.cn\b|\.cn-|\.cc\b|\.cc-|\.ly\b|\.ly-|\.btn-layout/.test(p), `regra solta: ${p.trim()}`)
    }
  },
  'Layout: os quatro números e os clientes ou casos aparecem nos 9 inícios': async ({ carregar, desenhar }) => {
    const { CenaInicio } = await carregar('/src/cine/CenaInicio.tsx')
    for (const layout of NOVE) {
      const html = desenhar(CenaInicio, { layout, ...base })
      for (const n of numeros) assert.ok(html.includes(`>${n.v}<`) && html.includes(n.t), `${layout}: sumiu ${n.t}`)
      for (let i = 1; i <= 5; i++) assert.ok(html.includes(`Cliente ${i}`) || html.includes(`Manchete ${i}`), `${layout}: sumiu o cliente ${i}`)
      assert.ok((html.match(/<button/g) ?? []).length >= 9, `${layout}: faltam toques`)
    }
  },
  'Layout: sem nada pendente a tela diz isso, sem número inventado': async ({ carregar, desenhar }) => {
    const { CenaInicio } = await carregar('/src/cine/CenaInicio.tsx')
    for (const layout of NOVE) {
      const html = desenhar(CenaInicio, { layout, ...base, casos: [], clientes: [], numeros: numeros.map((n) => ({ ...n, v: '0' })), pessoas: '0', online: '0' })
      assert.ok(/nada precisa de você agora/i.test(html), layout)
      assert.ok(!/NaN|Infinity|undefined/.test(html), `${layout}: conta quebrada`)
    }
  },
}
