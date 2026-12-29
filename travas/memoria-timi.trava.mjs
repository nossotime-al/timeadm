/* Dono 28/12 11h39: "Crie no Time ADM, na parte de IA, memória do Timi... quantas % de perguntas ele já consegue responder... e tudo que o Gemini
 * responder por ele... em PDF para ambos". A conta não pode mentir, os dois cartões e os dois PDFs não podem sumir. */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
const agora = Date.parse('2026-12-28T15:00:00Z')
const treino = [{ em: '2026-12-28T06:17:00-03:00', criar: [7, 10], agir: [2, 10], perguntar: [6, 10], conversar: [5, 10], ofensa: [4, 9] }]
const placar = { treino, clientes: {
  a: { dias: { '2026-12-28': { sozinho: 40, lembrou: 10, gemini: 30, nao: 20, fora: 7 }, '2026-10-01': { sozinho: 900 } }, aprendeu: [{ pergunta: 'O que é empenho?', resposta: 'Reserva do dinheiro.', em: agora }] },
  b: { dias: { '2026-12-27': { sozinho: 100 } }, aprendeu: [] } } }
export const travas = {
  'Memória do Timi: a porcentagem bate, por cliente e no total': async (c) => {
    const { resumoDoTimi } = await c.carregar('/src/memoriaTimi.ts')
    const a = resumoDoTimi(placar, ['a'], agora), t = resumoDoTimi(placar, ['a', 'b', 'x'], agora)
    certo(a.uso && a.total === 100 && a.sabe === 50 && a.doGemini === 30 && a.semResposta === 20 && a.jaAprendeu === 25, 'a conta de um cliente está errada, ou a pergunta de fora entrou nela')
    certo(t.total === 200 && t.sabe === 75 && t.aprendeu.length === 1, 'a soma dos clientes está errada')
    const v = resumoDoTimi({ treino, clientes: {} }, ['a'], agora)
    certo(!v.uso && v.sabe === 49 && v.prova.certas === 24 && v.prova.total === 49, 'sem uso ainda, tem que valer a última prova')
  },
  'Memória do Timi: os dois cartões, as duas listas e os dois PDFs, só para o dono': async (c) => {
    const { MemoriaTimi, tudoQueSabe } = await c.carregar('/src/MemoriaTimi.tsx')
    const sabe = { perguntas: [{ nome: 'Dia a dia', itens: [{ p: 'Como começo?', r: 'Por mim.' }, { p: 'O que tenho hoje?', de: 'a sua agenda' }] }], pedidos: [{ nome: 'Saúde', itens: [{ p: 'Ana, conferir', r: 'Conferir' }] }], funcoes: [{ nome: 'Chat', itens: [{ p: 'áudio', r: 'Toque no microfone.' }] }], acoes: ['cobrar'] }
    const h = c.desenhar(MemoriaTimi, { clientes: [{ id: 'a', nome: 'Maceió', modulos: { nosso_time: true } }], exemplo: { placar, sabe } })
    certo(/O que ele já sabe/.test(h) && /O que aprendeu com o Gemini/.test(h) && (h.match(/Baixar PDF/g) ?? []).length === 2 && (h.match(/Ver tudo/g) ?? []).length === 2, 'sumiu um cartão, uma lista ou um PDF')
    // dono 29/12: "Timi sozinho" e "Timi com o Gemini" lado a lado; prova antiga, sem a segunda nota, não inventa número
    const nova = { ...placar, treino: [...treino, { em: '2026-12-29T06:17:00-03:00', criar: [6, 10], agir: [3, 10], perguntar: [3, 10], conversar: [6, 10], ofensa: [1, 10], juntos: [35, 50] }] }
    const d = c.desenhar(MemoriaTimi, { clientes: [{ id: 'a', nome: 'Maceió', modulos: { nosso_time: true } }], exemplo: { placar: nova, sabe } })
    certo(/Timi sozinho<\/strong><b>38%/.test(d.replace(/<!-- -->/g, '')) && /Timi com o Gemini<\/strong><b>70%/.test(d.replace(/<!-- -->/g, '')), 'as duas notas da prova não estão lado a lado')
    certo(!/Timi com o Gemini/.test(h), 'prova sem a nota com o Gemini mostrou uma nota inventada')
    certo(tudoQueSabe(sabe).reduce((n, g) => n + g.itens.length, 0) === 5, 'a lista do que ele sabe perdeu itens')
    certo(/<MemoriaTimi clientes=\{clientes\} \/>/.test(c.ler('src/IaDosApps.tsx')) && /aba === 'ia' && ehDono\(usuario\) && <IaDosApps/.test(c.ler('src/App.tsx')), 'a memória do Timi saiu da tela do dono')
  },
  'Memória do Timi: o PDF sai com muita resposta, e também vazio': async (c) => {
    const { pdfMemoria, quebrar } = await c.carregar('/src/pdfMemoria.ts'), { PDFDocument, StandardFonts } = await import('pdf-lib')
    const f = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica)
    certo(quebrar(f, 'x'.repeat(900), 10, 200).every((l) => f.widthOfTextAtSize(l, 10) <= 200), 'palavra comprida sai da folha')
    const paginas = async (itens) => (await PDFDocument.load(await pdfMemoria({ titulo: 'T', sub: 's', vazio: 'Nada ainda.', numeros: [{ v: '49%', t: 'x' }], grupos: [{ nome: 'G', itens }] }))).getPageCount()
    certo(await paginas([]) === 1 && await paginas(Array.from({ length: 200 }, (_, k) => ({ p: `Pergunta ${k} é ção 🙂 ≥?`, r: 'Resposta. '.repeat(20), nota: 'n' }))) > 10, 'o PDF não coube nas folhas')
  },
}
