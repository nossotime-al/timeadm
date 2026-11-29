# Time ADM · timeadm.site

Painel mestre do dono (só o e-mail do dono entra) para os clientes do ecossistema Nosso Time:
cadastrar cliente a partir de modelo (Secretaria Única, Prefeitura), logo oficial, módulos ativos,
convite master do 1º ADM, suspender/reativar, auditoria. Zero IA.

Usa o mesmo Firebase (timeoperacao-eb6d2). As regras do banco ficam em
`nossotime-al/timeoperacao/firebase/database.rules.json` (nó `timeadm`) e são publicadas
pelo arquivo juntado em `nossotime-al/nossotime/firebase/database.rules.json`.
Publicação: GitHub Actions → GitHub Pages (domínio timeadm.site em Settings → Pages).
