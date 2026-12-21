/*
 * Time ADM › Robôs (pacotão, dono 21/12: "coloque o aviso no time adm onde vc sugeriu"): em cima os Avisos dos robôs,
 * só para o dono; embaixo o Robô de arquivos como já era. Saiu das Configurações do Nosso Time.
 * O celular continua em dono_avisos/whatsapp e o envio dos avisos não mudou.
 */
import { useEffect, useState } from 'react'
import { AvisoDono } from './AvisoDono'
import { escutarAvisosDono, salvarCelularDono, testarAvisoDono, type AvisosDono } from './avisoDono'
import { Ic } from './icones'

export function AvisosRobos() {
  const [a, setA] = useState<AvisosDono | null>(null)
  useEffect(() => escutarAvisosDono(setA), [])
  return (
    <section className="ia-apps ad-tadm" aria-label="Avisos dos robôs">
      <div className="ar-cab"><span className="ar-cab-ic" aria-hidden="true"><Ic n="doc" t={20} /></span><div className="ar-cab-txt"><p className="ar-cap">WhatsApp do dono</p><h2>Avisos dos robôs</h2></div></div>
      <p className="dica">O celular que recebe no WhatsApp os avisos da coleta, dos vigias de erro e da publicação. Só você vê.</p>
      {a ? <AvisoDono fone={a.fone} ultimo={a.ultimo} salvar={salvarCelularDono} testar={testarAvisoDono} /> : <p className="dica">Carregando...</p>}
    </section>
  )
}
