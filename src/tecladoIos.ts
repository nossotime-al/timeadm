/* 13/12 (dono, iPhone com o app instalado): depois que o teclado fecha (por exemplo ao entrar com a senha e o código),
   o iOS às vezes deixa a tela deslocada: a barra de baixo fica no meio da tela e o topo some para cima.
   Quando o teclado fecha e a tela ficou fora do lugar, isto devolve tudo ao lugar sem mudar a rolagem da pessoa. */
const temCampo = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) }

export function corrigirTecladoIos() {
  const vv = window.visualViewport
  if (!vv || !/iPhone|iPad|iPod/.test(navigator.userAgent)) return
  const ajeitar = () => {
    if (temCampo() || vv.scale > 1.01 || vv.offsetTop < 1) return
    const x = window.scrollX, y = window.scrollY
    window.scrollTo(x, y + 1)
    window.scrollTo(x, y)
  }
  let alto = vv.height
  vv.addEventListener('resize', () => {
    if (vv.height > alto + 80) setTimeout(ajeitar, 80) // o teclado fechou
    alto = vv.height
  })
  document.addEventListener('focusout', () => setTimeout(ajeitar, 150))
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(ajeitar, 150) })
}
