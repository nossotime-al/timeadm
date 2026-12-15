// 14/12 (dono: "revise todos os pedidos de salvar ou gerar relatórios nos 4 sites... corrija e já crie uma trava"):
// - "Imprimir lista" imprimia o Time ADM inteiro (menu, botões, topo). Agora só a lista de relatórios vai para a folha.
// - No iPhone com o Time ADM na tela inicial, baixar por link não faz nada: lá aparece o cartão "Seu arquivo está pronto".
const certo = (cond, msg) => { if (!cond) throw new Error(msg) }

export const travas = {
  'Relatórios: Imprimir lista imprime só a lista (sem menu e botões)': (c) => {
    const r = c.ler('src/Relatorios.tsx'), css = c.ler('src/estilo.css')
    certo(/<button onClick=\{imprimirLista\}>Imprimir lista<\/button>/.test(r) && !/window\.print\(\)\}>/.test(r), 'o botão Imprimir lista voltou a imprimir a tela toda')
    certo(/document\.body\.classList\.add\('imprimir-relatorios'\)/.test(r), 'Imprimir lista não marca mais a página para imprimir só a lista')
    certo(/body\.imprimir-relatorios \.relatorios, body\.imprimir-relatorios \.relatorios \* \{ visibility:visible !important \}/.test(css) && /body\.imprimir-relatorios \* \{ visibility:hidden !important \}/.test(css), 'o estilo de impressão da lista sumiu')
  },
  'Relatórios: baixar PDF no app do iPhone mostra o cartão com botão': (c) => {
    const r = c.ler('src/Relatorios.tsx'), e = c.ler('src/entregarArquivo.ts')
    certo(/if \(appDoIphone\(\)\) \{ cartaoArquivoPronto\(blob, nome\); return \}/.test(r), 'salvar() deixou de tratar o app do iPhone')
    certo(/document\.body\.appendChild\(a\); a\.click\(\)/.test(r), 'o link de download saiu da página antes do clique')
    certo(/export function cartaoArquivoPronto/.test(e) && /nav\.share\(\{ files: \[arq\]/.test(e) && /'Seu arquivo está pronto'/.test(e), 'o cartão "Seu arquivo está pronto" mudou ou sumiu')
    const outros = c.telas().split('\n').filter((l) => /\.download\s*=/.test(l)).length
    certo(outros === 1, `há ${outros} lugares baixando arquivo por conta própria (só salvar() em Relatórios pode)`)
  },
}
