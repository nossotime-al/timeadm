// Correção de 13/12 (dono, print do iPhone com o app instalado): tela inicial embaralhada.
const certo = (cond, msg) => { if (!cond) throw new Error(msg) }

export const travas = {
  'Tela inicial: os 4 números aparecem uma vez só, em cada aparência': async (c) => {
    const { Inicio4 } = await c.carregar('/src/Inicio4.tsx')
    for (const ap of ['marca', 'aurora', 'cockpit']) {
      const html = c.desenhar(Inicio4, { clientes: [], abrir() {}, ir() {}, dono: true, ap })
      const n = (html.match(/class="i4-nums"/g) || []).length
      certo(n === 1, `na aparência ${ap} os números aparecem ${n} vezes`)
    }
  },
  'Cabeçalhos dentro das telas não ficam presos por cima do conteúdo': (c) => {
    // A regra geral "header{position:sticky}" é só do cabeçalho do app (.topo). Todo outro <header> precisa dizer como fica.
    const permitidos = { topo: 'cabeçalho do app', 'as-topo': 'cabeçalho da janela do Assistente, no alto de propósito' }
    const css = c.css().replace(/\s+/g, '')
    const todos = c.telas()
    for (const [, classe] of todos.matchAll(/<header className="([\w-]+)"/g)) {
      if (permitidos[classe]) continue
      const regra = new RegExp(`\\.${classe}[^{}]*\\{[^}]*position:static`)
      certo(regra.test(css), `o <header className="${classe}"> herda o cabeçalho preso no alto e cobre a tela ao rolar`)
    }
  },
  'iPhone: a tela volta para o lugar quando o teclado fecha': async (c) => {
    certo(/corrigirTecladoIos\(\)/.test(c.ler('src/main.tsx')), 'o main.tsx não liga mais a correção do teclado do iPhone')
    // simula um iPhone: teclado abre (tela encolhe), fecha (volta) e a tela ficou deslocada para cima
    const ouvintes = {}, rolagens = []
    const vv = { height: 800, offsetTop: 0, scale: 1, addEventListener: (e, f) => { ouvintes['vv' + e] = f } }
    const antes = { window: globalThis.window, document: globalThis.document, navigator: globalThis.navigator }
    globalThis.window = { visualViewport: vv, scrollX: 0, scrollY: 300, scrollTo: (x, y) => rolagens.push(y) }
    globalThis.document = { activeElement: null, hidden: false, addEventListener: (e, f) => { ouvintes[e] = f } }
    Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }, configurable: true })
    try {
      const { corrigirTecladoIos } = await c.carregar('/src/tecladoIos.ts')
      corrigirTecladoIos()
      vv.height = 480; ouvintes.vvresize()
      vv.height = 800; vv.offsetTop = 280; ouvintes.vvresize()
      await new Promise((r) => setTimeout(r, 200))
      certo(rolagens.length >= 2 && rolagens[rolagens.length - 1] === 300, 'depois que o teclado fecha a tela não é devolvida ao lugar')
    } finally {
      globalThis.window = antes.window; globalThis.document = antes.document
      Object.defineProperty(globalThis, 'navigator', { value: antes.navigator, configurable: true })
    }
  },
}
