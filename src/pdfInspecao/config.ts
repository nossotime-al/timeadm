/*
 * Identidade usada no PDF da inspeção gerado pelo Time ADM. Mesmo formato do modelo.config.json do Time em Campo,
 * mas preenchida com os dados do cliente escolhido antes de gerar (definirCliente).
 */
export const CFG = {
  orgao: 'Prefeitura', orgao_logo_alt: '', cidade: '', uf: '', secretaria: 'Secretaria', vinculo: 'Secretaria', area: '',
  titulo: 'Time em Campo · Inspeção', nome_curto: 'Time em Campo', rede: 'rede', unidade_tipo: 'unidade', cor: '#103656', site_url: '', chave_local: 'timeadm', ia_ativa: false,
  /** Logo do cliente (Time ADM). Vazio = PDF sem logo. */
  logo_url: '',
}
export function definirCliente(c: { nome: string; prefeitura?: string; vinculo?: string; cidade?: string; uf?: string; area?: string; logo_url?: string }) {
  CFG.secretaria = c.nome
  CFG.vinculo = c.vinculo || c.nome
  CFG.orgao = c.prefeitura || c.nome
  CFG.cidade = c.cidade || ''
  CFG.uf = c.uf || ''
  CFG.area = c.area || ''
  CFG.logo_url = c.logo_url || ''
}
