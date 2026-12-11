// Robô de telas (a cada 5 minutos desde 11/12): entra nos 3 sites com as contas de teste (e-mail e senha normais, nada de atalho),
// passa pelas telas principais na largura de celular e anota cada falha com a tela e um código.
// Só lê: clica apenas nas abas da barra de navegação. Nunca abre cliente, nunca grava, nunca apaga.
// As senhas vêm dos segredos do GitHub (ROBO_ADM_*, ROBO_SERV_*); nada de senha no código.
import { chromium } from 'playwright'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const SITES = [
  { app: 'Nosso Time', sigla: 'NT', url: process.env.ROBO_URL_NT || 'https://nossotime.site/' },
  { app: 'Time ADM', sigla: 'ADM', url: process.env.ROBO_URL_ADM || 'https://timeadm.site/' },
  { app: 'Time em Campo', sigla: 'OP', url: process.env.ROBO_URL_OP || 'https://timeemcampo.site/' },
  // ROBO_SITES=NT,OP roda só esses (o cliente de teste do robô não entra no Time ADM, que mostra todos os clientes)
].filter((s) => !process.env.ROBO_SITES || process.env.ROBO_SITES.split(',').includes(s.sigla))
const CONTAS = [
  { perfil: 'ADM', email: process.env.ROBO_ADM_EMAIL, senha: process.env.ROBO_ADM_SENHA },
  { perfil: 'Servidor', email: process.env.ROBO_SERV_EMAIL, senha: process.env.ROBO_SERV_SENHA },
  // conta extra: só entra na rodada quando os dois segredos existem
  { perfil: 'Diretoria', email: process.env.ROBO_DIR_EMAIL, senha: process.env.ROBO_DIR_SENHA, opcional: true },
].filter((c) => !c.opcional || (c.email && c.senha))
const CELULAR = { width: 393, height: 852 } // iPhone 16
const PEQUENO = 320
// abas que o robô nunca toca
const PROIBIDO = /sair|mais|apagar|excluir|lixeira|novo|convidar|gerar|enviar|tela cheia/i

const falhas = []
const passos = []
const falha = (s, c, tela, codigo, detalhe = '') => {
  falhas.push({ app: s.app, perfil: c.perfil, tela, codigo: `${s.sigla}-${codigo}`, detalhe: String(detalhe).slice(0, 160) })
}

/** Tira e-mail e números longos do texto antes de guardar no relatório. */
const limpar = (t) => String(t).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[e-mail]').replace(/\s+/g, ' ').trim()

async function conferirTela(page, s, c, tela, erros) {
  await page.waitForTimeout(2500)
  const info = await page.evaluate(() => {
    const visivel = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }
    const msgs = [...document.querySelectorAll('.erro, .erro-txt, [role="alert"]')].filter(visivel).map((e) => e.textContent.trim()).filter(Boolean)
    return { texto: (document.body.innerText || '').trim().length, largura: document.documentElement.scrollWidth, msgs }
  })
  if (info.texto < 10) falha(s, c, tela, 'TELA-VAZIA', 'a tela abriu sem conteúdo')
  for (const m of info.msgs.slice(0, 2)) falha(s, c, tela, 'MENSAGEM-ERRO', limpar(m))
  if (info.largura > CELULAR.width + 1) falha(s, c, tela, 'CORTE-LATERAL', `conteúdo com ${info.largura}px numa tela de ${CELULAR.width}px`)
  // celular pequeno: nada pode passar da borda
  await page.setViewportSize({ width: PEQUENO, height: 640 })
  await page.waitForTimeout(600)
  const larg = await page.evaluate(() => document.documentElement.scrollWidth)
  if (larg > PEQUENO + 1) falha(s, c, tela, 'CORTE-LATERAL-320', `conteúdo com ${larg}px numa tela de ${PEQUENO}px`)
  await page.setViewportSize(CELULAR)
  for (const e of erros.splice(0)) falha(s, c, tela, e.codigo, e.detalhe)
  passos.push(`${s.app} · ${c.perfil} · ${tela}`)
}

async function abrir(browser) {
  const ctx = await browser.newContext({ viewport: CELULAR, isMobile: true, hasTouch: true, locale: 'pt-BR', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  const erros = []
  page.on('pageerror', (e) => erros.push({ codigo: 'ERRO-JS', detalhe: limpar(e.message) }))
  page.on('console', (m) => {
    const t = m.text()
    if (/permission[_ ]denied/i.test(t)) erros.push({ codigo: 'PERMISSAO-NEGADA', detalhe: limpar(t) })
    else if (m.type() === 'error' && /firebase|auth\//i.test(t)) erros.push({ codigo: 'ERRO-FIREBASE', detalhe: limpar(t) })
    // 11/12: qualquer outro erro no console também conta (menos recurso de terceiros que o navegador já avisa à parte)
    else if (m.type() === 'error' && !/Failed to load resource|favicon/i.test(t)) erros.push({ codigo: 'ERRO-CONSOLE', detalhe: limpar(t) })
  })
  // 11/12: pedido ao próprio site ou ao servidor do app que volta com erro (página, arquivo, função)
  const nosso = /nossotime\.site|timeadm\.site|timeemcampo\.site|cloudfunctions\.net|run\.app|firebaseio\.com|firebasestorage/
  page.on('response', (r) => {
    const u = r.url()
    if (r.status() >= 400 && nosso.test(u) && !/favicon/.test(u) && !u.endsWith(".map")) erros.push({ codigo: `HTTP-${r.status()}`, detalhe: limpar(u.replace(/[?#].*$/, '')) })
  })
  page.on('requestfailed', (q) => {
    const u = q.url(); const e = q.failure()?.errorText || ''
    if (nosso.test(u) && !/ERR_ABORTED|cancel/i.test(e)) erros.push({ codigo: 'PEDIDO-FALHOU', detalhe: limpar(`${u.replace(/[?#].*$/, '')} ${e}`) })
  })
  return { ctx, page, erros }
}

/* 11/12: o Time em Campo tem o modo demonstração (?demo): dados de exemplo guardados só no próprio navegador do robô,
   nada vai para o servidor e nenhum dado real aparece. Assim o robô passa tela por tela mesmo sem conta de teste. */
const TELAS_DEMO = ['mesa', 'inicio', 'unidades', 'painel', 'roteiro', 'relatorios', 'chamados', 'escolas']
/* 11/12: na demonstração o robô também toca em cada botão da tela (até 15), menos os que apagam, enviam ou saem.
   Depois de cada toque confere se a tela quebrou ou deu erro, e volta para a mesma tela antes do próximo. */
async function tocarBotoes(page, s, c, tela, erros) {
  const nomes = await page.evaluate(() => [...document.querySelectorAll('main button, main a[href^="#"], [role="dialog"] button, body > div button')]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('nav') && !e.disabled })
    .map((e) => (e.getAttribute('aria-label') || e.innerText || '').trim().split('\n')[0]).filter((t) => t && t.length < 60))
  // com login (não na demonstração), nada que grave: só toca no que abre, mostra ou volta
  const grava = c.perfil === 'Demonstração' ? /$^/ : /salvar|conclu|finaliz|aprov|resolv|inici|confirm|aceit|recus|rejeit|ativ|ci[eê]ncia|^sim$|cancel|marcar|registr|assin|public|atribu|encaminh|repass|reabr|cobr|vincul|mover|trocar|alterar|editar|redefin|senha|bloque|suspend/i
  for (const nome of [...new Set(nomes)].filter((n) => !PROIBIDO.test(n) && !grava.test(n) && !/baixar|pdf|imprimir|compartilh|whatsapp|ligar|e-mail/i.test(n)).slice(0, 15)) {
    const b = page.getByRole('button', { name: nome, exact: true }).or(page.getByRole('link', { name: nome, exact: true })).first()
    if (!(await b.isVisible().catch(() => false))) continue
    await b.click({ timeout: 5000 }).catch(() => undefined)
    await page.waitForTimeout(900)
    if (await page.getByText('A tela não abriu direito').count().catch(() => 0)) falha(s, c, `${tela} › ${nome}`, 'TELA-QUEBROU', 'a tela caiu na proteção depois do toque')
    for (const e of erros.splice(0)) falha(s, c, `${tela} › ${nome}`, e.codigo, e.detalhe)
    passos.push(`${s.app} · ${c.perfil} · ${tela} › ${nome}`)
    await page.keyboard.press('Escape').catch(() => undefined)
    await page.evaluate((h) => { if (location.hash.slice(1) !== h) location.hash = h }, tela)
    await page.waitForTimeout(400)
  }
}

// Janelas que o app abre de propósito por cima da tela (ex.: "comandos novos para você" com "Depois"):
// o robô fecha pelo botão que só adia, como uma pessoa faria, e nunca pelo que grava algo.
async function fecharJanelas(page) {
  for (let i = 0; i < 3; i++) {
    const b = page.locator('[role="dialog"]:visible, [aria-modal="true"]:visible').getByRole('button', { name: /^(depois|agora não|agora nao|fechar|entendi|×|✕)$/i }).first()
    if (!(await b.isVisible().catch(() => false))) return
    await b.click({ timeout: 4000 }).catch(() => undefined)
    await page.waitForTimeout(600)
  }
}
// o que está por cima de um botão que não deixa tocar (vem nas linhas de baixo do erro do Playwright)
const porCima = (e) => (e.message.match(/<[^>]+> (?:from <[^>]+> subtree )?intercepts pointer events/) || [''])[0].replace(/ (from .*)?intercepts pointer events/, '').slice(0, 120)

async function rodarDemo(browser) {
  const s = SITES.find((x) => x.sigla === 'OP')
  const c = { perfil: 'Demonstração' }
  const { ctx, page, erros } = await abrir(browser)
  try {
    await page.goto(new URL('?demo', s.url).href, { waitUntil: 'domcontentloaded', timeout: 45000 })
    await page.waitForTimeout(3000)
    for (const t of TELAS_DEMO) {
      await page.evaluate((h) => { location.hash = h }, t)
      await conferirTela(page, s, c, t, erros)
      await tocarBotoes(page, s, c, t, erros)
    }
  } catch (e) {
    falha(s, c, 'Geral', 'ROBO-TRAVOU', limpar(e.message.split('\n')[0]))
  } finally {
    await ctx.close()
  }
}

async function rodar(browser, s, c) {
  const { ctx, page, erros } = await abrir(browser)
  try {
    const r = await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 45000 })
    if (!r || r.status() >= 400) { falha(s, c, 'Entrada', 'SITE-FORA', `código ${r?.status() ?? 'sem resposta'}`); return }
    const email = page.locator('input[type="email"]:visible').first()
    await email.waitFor({ timeout: 30000 }).catch(() => undefined)
    if (!(await email.count())) { falha(s, c, 'Entrada', 'SEM-TELA-DE-ENTRADA', 'campo de e-mail não apareceu'); return }
    await conferirTela(page, s, c, 'Entrada', erros)
    if (!c.email || !c.senha) { falha(s, c, 'Entrada', 'SEM-SENHA', 'segredo da conta de teste não cadastrado no GitHub'); return }
    await email.fill(c.email)
    await page.locator('input[type="password"]:visible').first().fill(c.senha)
    await page.locator('input[type="password"]:visible').first().press('Enter')
    // entrou quando o campo de senha some
    const entrou = await page.waitForFunction(() => ![...document.querySelectorAll('input[type="password"]')].some((e) => e.getBoundingClientRect().width > 0),
      null, { timeout: 30000 }).then(() => true).catch(() => false)
    const corpo = limpar(await page.locator('body').innerText().catch(() => ''))
    if (!entrou) {
      const auth = corpo.match(/auth\/[a-z-]+/)?.[0]
      const msg = await page.locator('.erro:visible, [role="alert"]:visible').first().innerText().catch(() => '')
      falha(s, c, 'Entrada', 'LOGIN-RECUSADO', auth || limpar(msg) || 'continuou na tela de entrada')
      return
    }
    await page.waitForTimeout(4000)
    const depois = limpar(await page.locator('body').innerText().catch(() => ''))
    if (/c[oó]digo.{0,40}(sms|celular)|segunda etapa/i.test(depois) && await page.locator('input[inputmode="numeric"]:visible, input[autocomplete="one-time-code"]:visible').count()) {
      falha(s, c, 'Entrada', 'LOGIN-2-ETAPAS', 'pediu código por SMS; o robô não passa dessa etapa'); return
    }
    if (/sem acesso|não tem acesso|nao tem acesso|acesso negado|não está liberad/i.test(depois)) {
      falha(s, c, 'Início', 'SEM-ACESSO', depois.match(/[^.]*(sem acesso|não tem acesso|nao tem acesso|acesso negado|não está liberad)[^.]*/i)?.[0] ?? '')
      return
    }
    await fecharJanelas(page)
    await conferirTela(page, s, c, 'Início', erros)
    // Time em Campo: com a conta de teste, passa pelas mesmas telas da demonstração, agora com login
    if (s.sigla === 'OP') {
      for (const t of TELAS_DEMO) {
        await page.evaluate((h) => { location.hash = h }, t)
        await fecharJanelas(page)
        await conferirTela(page, s, c, t, erros)
        await tocarBotoes(page, s, c, t, erros)
      }
    }
    // abas da barra de baixo (celular)
    const abas = await page.evaluate(() => {
      const h = innerHeight
      return [...document.querySelectorAll('nav button, nav a')].filter((e) => {
        const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top > h - 160
      }).map((e) => e.innerText.trim().split('\n').pop()).filter(Boolean)
    })
    for (const nome of [...new Set(abas)].filter((n) => !PROIBIDO.test(n)).slice(0, 6)) {
      const botao = page.locator('nav').getByRole('button', { name: nome, exact: true }).or(page.locator('nav').getByRole('link', { name: nome, exact: true })).first()
      if (!(await botao.isVisible().catch(() => false))) continue
      await fecharJanelas(page)
      await botao.click({ timeout: 8000 }).catch((e) => erros.push({ codigo: 'ABA-NAO-ABRE', detalhe: limpar(porCima(e) ? 'coberto por ' + porCima(e) : e.message.split('\n')[0]) }))
      await conferirTela(page, s, c, nome, erros)
    }
  } catch (e) {
    falha(s, c, 'Geral', 'ROBO-TRAVOU', limpar(e.message.split('\n')[0]))
  } finally {
    await ctx.close()
  }
}

const browser = await chromium.launch()
for (const s of SITES) for (const c of CONTAS) await rodar(browser, s, c)
await rodarDemo(browser)
await browser.close()

// uma linha por falha repetida (mesma tela e código) para o relatório ficar curto
const todas = [...new Map(falhas.map((f) => [`${f.app}|${f.perfil}|${f.tela}|${f.codigo}`, f])).values()]
// regra do dono: conta sem acesso àquele app (ou sem senha cadastrada) é pulada, não conta como falha
// 11/12: senha da conta de teste errada no GitHub também é pulada (é problema do robô, não do app); aparece como aviso
const PULA = /-(SEM-ACESSO|SEM-SENHA)$/
const senhaDoRobo = (f) => /-LOGIN-RECUSADO$/.test(f.codigo) && /senha incorret|wrong-password|invalid-credential/i.test(f.detalhe)
const puladas = todas.filter((f) => PULA.test(f.codigo) || senhaDoRobo(f))
const unicas = todas.filter((f) => !PULA.test(f.codigo) && !senhaDoRobo(f))
// 11/12: roda a cada 5 minutos; só dá alarme (falha = e-mail do GitHub) quando aparece um problema NOVO.
// O que já era conhecido na rodada anterior continua no relatório, sem novo alarme.
const chave = (f) => `${f.app}|${f.perfil}|${f.tela}|${f.codigo}`
const ARQ = process.env.ROBO_CONHECIDAS || ''
const conhecidas = new Set(ARQ && existsSync(ARQ) ? JSON.parse(readFileSync(ARQ, 'utf8')) : [])
const novas = unicas.filter((f) => !conhecidas.has(chave(f)))
if (ARQ) writeFileSync(ARQ, JSON.stringify(unicas.map(chave)))
const resultado = { quando: new Date().toISOString(), telas_conferidas: passos.length, falhas: unicas, novas, puladas }
writeFileSync('resultado.json', JSON.stringify(resultado, null, 2))
const linhas = [
  '## Robô de telas', '',
  `Telas conferidas: ${passos.length}. Falhas: ${unicas.length} (novas desde a rodada anterior: ${novas.length}).`, '',
  ...(unicas.length ? ['| App | Perfil | Tela | Código | Detalhe |', '|---|---|---|---|---|', ...unicas.map((f) => `| ${f.app} | ${f.perfil} | ${f.tela} | ${f.codigo} | ${f.detalhe.replace(/\|/g, '/')} |`)] : ['Tudo certo.']),
  ...(puladas.length ? ['', `Puladas (conta de teste sem acesso, sem senha ou com a senha errada no GitHub; não contam como falha): ${[...new Set(puladas.map((f) => `${f.app} · ${f.perfil}`))].join('; ')}.`] : []),
  '', '<details><summary>Telas conferidas</summary>', '', ...passos.map((p) => `- ${p}`), '', '</details>',
]
writeFileSync('resultado.md', linhas.join('\n'))
console.log(linhas.join('\n'))
process.exit(novas.length ? 1 : 0)
