/*
 * Identidade usada no PDF da inspeção gerado pelo Time ADM. Mesmo formato do modelo.config.json do Time Operação,
 * mas preenchida com os dados do cliente escolhido antes de gerar (definirCliente).
 */
export const CFG = {
  orgao: 'Prefeitura', orgao_logo_alt: '', cidade: '', uf: '', secretaria: 'Secretaria', vinculo: 'Secretaria', area: '',
  titulo: 'Time Operação · Inspeção', nome_curto: 'Time Operação', rede: 'rede', unidade_tipo: 'unidade', cor: '#103656', site_url: '', chave_local: 'timeadm', ia_ativa: false,
}
export function definirCliente(c: { nome: string; prefeitura?: string; vinculo?: string; cidade?: string; uf?: string; area?: string }) {
  CFG.secretaria = c.nome
  CFG.vinculo = c.vinculo || c.nome
  CFG.orgao = c.prefeitura || c.nome
  CFG.cidade = c.cidade || ''
  CFG.uf = c.uf || ''
  CFG.area = c.area || ''
}
