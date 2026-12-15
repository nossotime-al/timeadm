/*
 * Cartão "Seu arquivo está pronto" (revisão de 14/12, mesmo do Time em Campo): no iPhone com o app na tela inicial,
 * baixar por link não faz nada; o toque no botão abre o Compartilhar ou o arquivo. Trava: travas/relatorios.trava.mjs
 */
/** Tira um elemento só da tela (não apaga dado nenhum). */
const tirarDaTela = (el: Element | null) => { el?.parentNode?.removeChild(el) }

type Nav = Navigator & { canShare?: (d: ShareData) => boolean }

/** iPhone/iPad (inclusive iPad que se diz Mac) aberto como app da tela inicial: ali o download por link não funciona. */
export function appDoIphone(): boolean {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const instalado = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia?.('(display-mode: standalone)').matches
  return ios && instalado
}

/** Cartão com um botão: o toque da pessoa libera o Compartilhar (ou abre o arquivo). */
export function cartaoArquivoPronto(blob: Blob, nome: string, arq: File | null = null) {
  tirarDaTela(document.getElementById('entrega-arquivo'))
  const fundo = document.createElement('div')
  fundo.id = 'entrega-arquivo'
  fundo.setAttribute('role', 'dialog'); fundo.setAttribute('aria-modal', 'true'); fundo.setAttribute('aria-label', 'Arquivo pronto')
  fundo.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;justify-content:center;padding:16px;padding-bottom:max(16px,env(safe-area-inset-bottom))'
  const caixa = document.createElement('div')
  caixa.style.cssText = 'background:#fff;color:#0f172a;border-radius:16px;padding:18px;max-width:420px;width:100%;box-shadow:0 10px 30px rgba(0,0,0,.3);font:15px/1.4 system-ui,sans-serif'
  const t = document.createElement('p'); t.textContent = 'Seu arquivo está pronto'; t.style.cssText = 'margin:0 0 4px;font-weight:700;font-size:17px'
  const n = document.createElement('p'); n.textContent = nome; n.style.cssText = 'margin:0 0 14px;color:#475569;word-break:break-word;font-size:13px'
  const salvar = document.createElement('button'); salvar.type = 'button'; salvar.textContent = 'Salvar ou enviar'
  salvar.style.cssText = 'display:block;width:100%;min-height:48px;border:0;border-radius:12px;background:#103656;color:#fff;font-weight:700;font-size:16px;cursor:pointer'
  const fechar = document.createElement('button'); fechar.type = 'button'; fechar.textContent = 'Fechar'
  fechar.style.cssText = 'display:block;width:100%;min-height:44px;margin-top:8px;border:0;border-radius:12px;background:#f1f5f9;color:#0f172a;font-size:15px;cursor:pointer'
  if (!arq) { try { arq = new File([blob], nome, { type: blob.type || 'application/octet-stream' }) } catch { arq = null } }
  const sair = () => tirarDaTela(fundo)
  fechar.onclick = sair
  salvar.onclick = async () => {
    const nav = navigator as Nav
    if (arq && nav.canShare?.({ files: [arq] })) {
      try { await nav.share({ files: [arq], title: nome }); sair(); return } catch (e) { if ((e as Error)?.name === 'AbortError') return }
    }
    // sem Compartilhar: abre o arquivo numa aba (no iPhone, dali dá para salvar em Arquivos)
    const url = URL.createObjectURL(blob)
    if (!window.open(url, '_blank')) location.assign(url)
    setTimeout(() => URL.revokeObjectURL(url), 300_000)
    sair()
  }
  caixa.append(t, n, salvar, fechar); fundo.append(caixa); document.body.append(fundo)
  salvar.focus()
}

