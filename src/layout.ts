/*
 * Layouts do Time ADM na tela de computador (dono, 24/12/2026): o visual de hoje continua ("Visual de hoje", com as três
 * aparências) e entram 9 layouts cinematográficos, os mesmos do Nosso Time. A escolha fica neste aparelho.
 * No celular e no tablet nada muda: vale sempre o visual de hoje.
 */
import { useEffect, useState } from 'react'

export type Cine = 'nascente' | 'historia' | 'numeros' | 'origem' | 'mural' | 'orbita' | 'degraus' | 'cidade' | 'capa'
export type Layout = 'hoje' | Cine
export const LAYOUTS: { id: Layout; nome: string; dica: string }[] = [
  { id: 'nascente', nome: 'Nascente', dica: 'O total se abre em cada caso' },
  { id: 'historia', nome: 'História', dica: 'Um caminho passa por tudo' },
  { id: 'numeros', nome: 'Números', dica: 'Cada cliente é uma linha' },
  { id: 'origem', nome: 'Origem', dica: 'Os clientes chegam ao centro' },
  { id: 'mural', nome: 'Mural', dica: 'O mais grave no maior bloco' },
  { id: 'orbita', nome: 'Órbita', dica: 'Os clientes giram em volta' },
  { id: 'degraus', nome: 'Degraus', dica: 'Do mais grave ao mais leve' },
  { id: 'cidade', nome: 'Cidade', dica: 'Cada cliente é um prédio' },
  { id: 'capa', nome: 'Capa', dica: 'O principal vira manchete' },
  { id: 'hoje', nome: 'Visual de hoje', dica: 'Como sempre foi, com as 3 aparências' },
]
export const LAYOUT_PADRAO: Layout = 'nascente'
const CHAVE = 'adm-layout'
const COMPUTADOR = '(min-width: 1100px)'

/** O layout guardado neste aparelho. */
export function lerLayout(): Layout {
  try { const l = localStorage.getItem(CHAVE); if (LAYOUTS.some((x) => x.id === l)) return l as Layout } catch { /* */ }
  return LAYOUT_PADRAO
}
/** O layout que vale agora: fora do computador é sempre o visual de hoje. */
export const layoutEmUso = (): Layout => (typeof matchMedia === 'function' && matchMedia(COMPUTADOR).matches ? lerLayout() : 'hoje')

export function escolherLayout(l: Layout) {
  try { localStorage.setItem(CHAVE, l) } catch { /* */ }
  window.dispatchEvent(new Event('adm-layout'))
}
/** Avisa quando a pessoa troca o layout ou quando a janela passa de computador para tela pequena. */
export function aoMudarLayout(f: () => void) {
  if (typeof matchMedia !== 'function') return () => undefined
  const m = matchMedia(COMPUTADOR)
  window.addEventListener('adm-layout', f); m.addEventListener('change', f)
  return () => { window.removeEventListener('adm-layout', f); m.removeEventListener('change', f) }
}
export function useLayout(): Layout {
  const [l, setL] = useState<Layout>(layoutEmUso)
  useEffect(() => aoMudarLayout(() => setL(layoutEmUso())), [])
  return l
}
