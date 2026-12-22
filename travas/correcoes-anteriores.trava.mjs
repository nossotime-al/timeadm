// Correções feitas antes de 13/12 no Time ADM (dono, 13/12: "isso vale pra todas as correções já feitas e novas").
// Cada trava diz o erro que ela segura e quando ele foi corrigido.
const certo = (cond, msg) => { if (!cond) throw new Error(msg) }

export const travas = {
  // 10/12 (#78): pessoa apagada e liberada de novo: o acesso extra ia para a secretaria principal morta (foi o que deixou as escolas da SEMED sumidas).
  'Acessos: secretaria principal apagada não segura o acesso novo': (c) => {
    const ac = c.ler('src/Acessos.tsx'), lib = c.ler('src/lib.ts')
    certo(/\(await ativoOp\(base, pessoa\.uid\)\) === false\) base = ''/.test(ac) && /trocarPrincipalOp\(pessoa\.uid, inicio, ja\.id\)/.test(ac),
      'a tela de acessos voltou a mandar o acesso novo para a secretaria principal apagada')
    certo(/export async function trocarPrincipalOp/.test(lib) && /`usuarios_orgao\/\$\{uid\}`\]: nova/.test(lib), 'a troca da secretaria principal sumiu do lib.ts')
  },
  // 10/12 (#77): apagar pessoa deixava o e-mail preso ("Este e-mail já tem conta").
  'Apagar pessoa libera o e-mail para novo cadastro': (c) => {
    certo(/liberarEmailSeSemAcesso\(p\.uid\)/.test(c.ler('src/Torre.tsx')) && /tipo: 'apagar_conta'/.test(c.ler('src/lib.ts')),
      'apagar pessoa voltou a deixar o e-mail preso')
  },
  // 13/12 (#91): aparência guardada de antes (ou desconhecida) cai na padrão. Dono 22/12 (pacotão item 12): a padrão agora é o Cockpit.
  'Aparência padrão é o Cockpit e aparência antiga cai nela': (c) => {
    const a = c.ler('src/Aparencia.tsx')
    certo(/export const PADRAO: Aparencia = 'cockpit'/.test(a) && /APARENCIAS\.some\(\(x\) => x\.id === t\)\) return t/.test(a),
      'a aparência padrão deixou de ser o Cockpit ou a aparência antiga não cai mais nela')
  },
  // 11/12 (#79): erro numa tela deixava o Time ADM em branco.
  'Erro numa tela não deixa o app em branco (proteção e sentinela ligadas)': (c) => {
    const main = c.ler('src/main.tsx')
    certo(/<Protecao><App \/><\/Protecao>/.test(main) && /ligarSentinela\(\{ app: 'ADM'/.test(main), 'a proteção ou a sentinela saiu do main.tsx')
  },
  // O aviso "Nova versão disponível" tem de manter a classe que o robô reconhece (senão volta o alarme falso de 13/12).
  'Aviso de nova versão continua reconhecível pelo robô': (c) => {
    certo(/className="aviso-versao"/.test(c.ler('src/Atualizar.tsx')), 'o aviso de nova versão perdeu a classe aviso-versao')
  },
}
