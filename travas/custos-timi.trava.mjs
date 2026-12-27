/* Dono 26/12 23h27: "Crie no Time ADM um monitoramento dos custos do Timi", e 23h28 a conexão com o Muse da Meta. Só o dono vê. */
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Custos do Timi: soma certa por dia, por cliente e por pessoa': async (c) => {
    const { juntarTimi, mesDoTimi } = await c.carregar('/src/CustosTimi.tsx')
    const j = juntarTimi([{ dolares: 0.5, reais: 3, chamadas: 3, dias: { d01: { reais: 1, chamadas: 1 }, d28: { reais: 2, chamadas: 2 } }, orgs: { a: { reais: 3, chamadas: 3 } }, pessoas: { u: { reais: 1, chamadas: 1, org: 'a' }, v: { reais: 2, chamadas: 2, org: 'a' } } }, { reais: 1, chamadas: 1, dias: { d01: { reais: 1, chamadas: 1 } }, orgs: { b: { reais: 1, chamadas: 1 } } }], '2026-02')
    certo(j.total.dolares === 0.5 && j.total.reais === 4 && j.dias.length === 28 && j.dias[0].reais === 2 && j.dias[27].reais === 2 && j.orgs.a.reais === 3 && j.orgs.b.chamadas === 1 && j.pessoas[0].uid === 'v', 'o total do Timi não bate')
    certo(mesDoTimi(1, Date.parse('2026-01-01T02:00:00Z')) === '2025-11' && mesDoTimi(0, Date.parse('2026-01-01T12:00:00Z')) === '2026-01', 'o mês do Timi saiu do horário de Maceió')
  },
  'Custos do Timi: só o dono vê, e ligar ou desligar o Muse pede a senha': (c) => {
    const t = c.ler('src/CustosTimi.tsx'), ia = c.ler('src/IaDosApps.tsx'), app = c.ler('src/App.tsx')
    certo(/<CustosTimi clientes=\{clientes\} \/>/.test(ia) && /aba === 'ia' && ehDono\(usuario\) && <IaDosApps/.test(app), 'o quadro do Timi saiu da tela do dono')
    certo(/void pedirSenha\([^\n]*\n\s*\.then\(\(\) => update\(ref\(db\), Object\.fromEntries\(l\.map\(\(c\) => \[`orgaos\/\$\{c\.id\}\/config\/ia_modelo\/timi`/.test(t), 'a chave da IA da Meta muda sem a senha')
  },
  // dono 27/12 0h17: "eu quero configurado conforme a minha conta, tudo certinho"
  'Custos do Timi: mostra o valor em dólar que confere com a conta da Meta': (c) => {
    const t = c.ler('src/CustosTimi.tsx')
    certo(/Na conta da Meta<\/span><b>US\$ \{j\.total\.dolares/.test(t) && !/dólar a R\$ 6/.test(t), 'o valor para conferir com a Meta sumiu')
  },
  // dono 27/12 0h30 e 0h54: botão de ligar e desligar a IA da Meta; "configurada, mas desligada", só volta com ele
  'IA da Meta: um botão para todos os clientes, e sem escolha é desligada': (c) => {
    const t = c.ler('src/CustosTimi.tsx')
    certo(/onClick=\{\(\) => mudar\(comNt, !ligada, 'todos os clientes'\)\}/.test(t), 'o botão geral da IA da Meta sumiu')
    certo(/comNt\.filter\(\(c\) => conexao\[c\.id\] === 'meta'\)/.test(t) && /aria-checked=\{conexao\[c\.id\] === 'meta'\}/.test(t) && !/!== 'gemini'/.test(t), 'cliente sem escolha aparece com a IA da Meta ligada')
  },
}
