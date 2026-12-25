// Sugestão 46 (dono 20/12, desenho C): Sala de demonstração. Só o dono abre; cria em 4 partes mostrando cada passo;
// dono 25/12: dois modelos prontos (Prefeitura e Governo do Estado); criar e apagar pedem a senha de 6 dígitos;
// apagar pede um segundo toque; cada pessoa abre pelo "Entrar como" (senha de 6 dígitos); a tela desenha sem quebrar.
const certo = (ok, msg) => { if (!ok) throw new Error(msg) }
export const travas = {
  'Sala de demonstração: só o dono, dois modelos, passo a passo, senha, apagar com segundo toque e "Entrar como"': async (c) => {
    const app = c.ler('src/App.tsx'), sala = c.ler('src/SalaDemo.tsx'), lib = c.ler('src/lib.ts'), casca = c.ler('src/Casca.tsx')
    certo(/aba === 'demo' && ehDono\(usuario\) && <SalaDemo /.test(app), 'a Sala de demonstração não está só para o dono')
    certo(/demo=\{ehDono\(usuario\) \? abrirDemo : undefined\}/.test(app) && (casca.match(/\{demo && <LinhaFolha ic="app" t="Demonstração para vendas"/g) ?? []).length === 2, 'sumiu a entrada da demonstração no Criar ou no Mais')
    certo(/for \(let i = 0; i < partes\.length; i\+\+\) \{ await pedirDemo\(\{ kit, acao: 'criar', parte: partes\[i\]\.id \}\); setFeitas\(i \+ 1\) \}/.test(sala), 'a criação não mostra mais cada passo de verdade')
    certo(/if \(apagando !== 'confirmar'\) \{ setApagando\('confirmar'\); return \}/.test(sala), 'apagar a demonstração não pede mais o segundo toque')
    certo(/<EntrarComo key=\{quem\.uid\} cli=\{clienteDemo\(quem, est\.inst, kit\)\}/.test(sala) && /demoCliente'/.test(lib), 'a pessoa da demonstração não abre mais pelo "Entrar como"')
    certo(/await pedirSenha\(`Criar a demonstração[^\n]*\n\s*setFeitas\(0\)/.test(sala) && /await pedirSenha\(`Apagar a demonstração[^\n]*acao: 'apagar'/.test(sala), 'criar ou apagar a demonstração não pede mais a senha de 6 dígitos')
    certo(/if \(atual\.current === kit\) setEst\(e\)/.test(sala), 'a resposta de um modelo pode aparecer no outro')
    certo(/id: 'estado', modelo: 'governo'/.test(lib) && /modelo: kitDemo\(kit\)\.modelo/.test(lib) && /aria-label="O que vai ser criado"/.test(sala), 'sumiu o modelo do Governo do Estado ou a lista do que vai ser criado')
    // dono 25/12: no notebook a Demonstração era só um desenho sem nome e não dava para achar
    const cine = c.ler('src/cine/cine.css')
    certo(/className="quieto btn-demo" title="Demonstração"/.test(app) && /button:not\(\.btn-demo\) span\{position:absolute/.test(cine), 'o botão Demonstração voltou a aparecer sem o nome no menu')
    certo(/const clientes = todos\.filter\(\(c\) => !c\.demo\)/.test(c.ler('src/Inicio4.tsx')), 'a demonstração voltou a entrar nos números do Início')
    // dono 20/12: com internet, a falha do pedido não pode dizer "sem internet"
    const pedir = lib.slice(lib.indexOf('export async function pedirDemo'), lib.indexOf('/** Cliente de demonstração no formato'))
    certo(/navigator\.onLine === false \? 'Sem internet agora\. Tente de novo\.' : 'O servidor da demonstração não respondeu agora\. A sua internet está funcionando\./.test(pedir)
      && (pedir.match(/Sem internet/g) ?? []).length === 1, 'a demonstração voltou a dizer "sem internet" quando quem não respondeu foi o servidor')
    const { SalaDemo } = await c.carregar('/src/SalaDemo.tsx')
    certo(c.desenhar(SalaDemo, { aoMudar: () => {} }).includes('Governo do Estado'), 'a Sala de demonstração não desenha')
  },
}
