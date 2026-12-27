import { useEffect, useState } from 'react'
import { get, ref, serverTimestamp, set } from 'firebase/database'
import { auth, db, sair } from '../lib'
import { exigirAceite, instalarPermissoes, ligarRotaDoTermo } from './termo-app'

/** O termo no Time ADM: aviso antes de cada permissão, o endereço #termo e o aceite depois do login (cópia de nossotime/src/termo). */
const banco = {
  ler: async (c: string) => (await get(ref(db, c))).val() as unknown,
  gravar: (c: string, d: Record<string, unknown>) => set(ref(db, c), { ...d, em: serverTimestamp() }),
}
const uid = () => auth.currentUser?.uid ?? null
// o Time ADM não abre em "Entrar como": quem entra aqui é sempre o dono ou a equipe, com a própria conta
const semEspelho = () => false
export function ligarTermo() {
  instalarPermissoes({ app: 'timeadm', uid, espelho: semEspelho, gravar: banco.gravar })
  ligarRotaDoTermo('timeadm', uid, banco)
}
/** true quando a pessoa já aceitou a versão atual. Enquanto false, o painel não abre. */
export function useAceiteDoTermo(u?: string): boolean {
  const [ok, setOk] = useState<string | null>(null)
  useEffect(() => {
    if (!u) return
    let vivo = true
    void exigirAceite({ ...banco, app: 'timeadm', uid: u, espelho: false, sair: () => { void sair() } }).then(() => { if (vivo) setOk(u) })
    return () => { vivo = false }
  }, [u])
  return Boolean(u) && ok === u
}
