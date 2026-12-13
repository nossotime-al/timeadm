/** Chamada no Time ADM: a equipe atende as chamadas do suporte e liga para o cliente. */
import { push, ref, set, update } from 'firebase/database'
import { auth, db } from '../lib'
import { configurar, escutarToques, quandoTerminar } from './nucleo'

const hora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Escreve na conversa do suporte, como o Time ADM (igual ao "Responder"). */
export async function escreverNoSuporte(uid: string, texto: string) {
  const agora = Date.now()
  const id = push(ref(db, `suporte_msgs/${uid}`)).key!
  await set(ref(db, `suporte_msgs/${uid}/${id}`), { autor: 'adm', texto, em: agora })
  await update(ref(db, `suporte/${uid}`), { ultimo_autor: 'adm', lido_adm: true, atualizado_em: agora, status: 'aberto' })
}

export function ligarChamadas(nome: string) {
  configurar({ db, uid: () => auth.currentUser?.uid ?? null, token: async () => (await auth.currentUser?.getIdToken()) ?? null, nome: () => nome, app: 'ADM', equipeAdm: true })
  quandoTerminar((c, status) => {
    // cliente não atendeu: fica anotado na conversa dele, para ele ver quando abrir
    if (!c.souQuemLigou || status !== 'perdida' || c.destino?.origem !== 'suporte' || c.destino.para === 'suporte') return
    void escreverNoSuporte(c.destino.para, `O Time ADM tentou te ligar por ${c.tipo === 'video' ? 'vídeo' : 'voz'} às ${hora()}. Se precisar, ligue pelo botão do suporte.`).catch(() => undefined)
  })
  const fim = escutarToques()
  return () => { fim(); quandoTerminar(null) }
}
