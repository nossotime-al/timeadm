/*
 * Início do Time ADM nos 9 layouts cinematográficos (dono, 24/12/2026; modelos 1A, 2B, 3C, 4B, 5A, 6B, 7C, 8A e 9A).
 * Todas contam a mesma coisa com os mesmos toques: o que precisa do dono, os quatro números e os clientes.
 */
import type { Cine } from '../layout'
import { Acao, CLARO, COR, Det, Em, FUNDO, Fitas, Mais, NOITE, Num, PAINEL, Palco, Regua, Tit, Toque, cabe, frase, fraseInteira, gente, lado, plural, type Caso, type Cena, type ClienteCena, type Fita, type Numero } from './pecas'

const L = 56
const listaNumeros = (numeros: Numero[], z = 42, minimo = 130) => <div className="cn-lista-n">{numeros.map((x) => <Toque key={x.t} fazer={x.fazer}><Num v={x.v} z={z} c={COR[x.tom]} style={{ minWidth: minimo }} /><Tit z={25}>{x.t}</Tit><Det z={20} l={2}>{x.c}</Det></Toque>)}</div>
/** Clientes que ainda não aparecem entre os casos, para completar o espaço sem repetir. */
const semRepetir = (s: Cena) => s.clientes.filter((c) => !s.casos.some((p) => p.quem === c.nome))
const maisCasos = (s: Cena, q: number) => <Mais q={s.casos.length - q} um="aviso" varios="avisos" fazer={s.verClientes} />
const maisClientes = (s: Cena, q: number) => <Mais q={s.clientes.length - q} um="cliente" varios="clientes" fazer={s.verClientes} />

/** 1 · O rio: o total à esquerda se abre em cada caso. */
function Nascente(s: Cena) {
  const { W, H } = s, P = s.casos.slice(0, 6), n = P.length, meio = H * .46, x = W * .557, passo = Math.min(170, (H - 150) / Math.max(n, 1)), topo = (H - 60 - passo * n) / 2
  const fitas: Fita[] = n ? P.map((p, i) => { const y0 = meio + (i - (n - 1) / 2) * 21, y = topo + i * passo + 40; return { d: `M-20,${y0}H${W * .33}C${W * .45},${y0} ${W * .43},${y} ${x - 32},${y}`, w: 15, tom: p.tom } })
    : [0, 1, 2].map((i) => ({ d: `M-20,${meio + i * 21 - 21}H${W + 20}`, w: 15, tom: (['g', 'c', 'a'] as const)[i] }))
  return <>
    <Fitas W={W} H={H} fitas={fitas} />
    <Em x={L} y={meio - 344}><Num v={s.carregando && !n ? '…' : String(s.casos.length)} z={300} /></Em>
    <Em x={L} y={meio + 80} w={W * .33}><Tit z={40}>{frase(n, s.carregando)}</Tit>{listaNumeros(s.numeros)}</Em>
    {P.map((p, i) => <Em key={p.k} x={x} y={topo + i * passo} w={W - x - L}><Toque fazer={p.fazer} className="cn-rio"><Num v={p.v} z={cabe(p.v, 178, 76)} c={COR[p.tom]} /><span className="cn-col"><Tit z={31}>{p.quem}</Tit><Det z={23}>{p.rot}</Det></span><Acao forte={!i}>{p.acao}</Acao></Toque></Em>)}
    <Em x={x} y={H - 72}>{maisCasos(s, 6)}</Em>
  </>
}

/** 2 · A volta: um caminho só passa por todos os casos e termina nos números. */
function Historia(s: Cena) {
  const { W, H } = s, P = s.casos.slice(0, 6), y1 = H * .255, y2 = H * .575, y3 = H * .905, r = (y2 - y1) / 2, q = (y3 - y2) / 2, xd = W - 400, xe = 330, passo = (xd - 100) / 3
  const d = `M-20,${y1}H${xd}C${xd + r * 1.75},${y1} ${xd + r * 1.75},${y2} ${xd},${y2}H${xe}C${xe - q * 1.6},${y2} ${xe - q * 1.6},${y3} ${xe},${y3}H${W + 20}`
  const lugar = (i: number) => (i < 3 ? { x: 100 + i * passo, y: y1 } : { x: xd - 200 - (i - 3) * 470, y: y2 })
  const passoN = (W - xe - 120) / 4
  return <>
    <Fitas W={W} H={H} fitas={[{ d, w: 24, tom: 'a' }]} />
    <Em x={L} y={H * .02}><Tit z={42}>{fraseInteira(s.casos.length, s.carregando)}</Tit></Em>
    <Em x={L} y={H * .02} d>{maisCasos(s, 6)}</Em>
    {P.map((p, i) => { const { x, y } = lugar(i), z = cabe(p.v, 150, 96); return <Em key={p.k} x={x - 24} y={y - 132} w={(i < 3 ? passo : 450) - 16}>
      <Toque fazer={p.fazer} className="cn-volta"><span className="cn-linha" style={{ height: 102 }}><Num v={p.v} z={z} c={COR[p.tom]} /><span className="cn-col"><Tit z={27} l={2} style={{ lineHeight: 1.08 }}>{p.quem}</Tit><Det z={20} style={{ marginTop: 2 }}>{p.rot}</Det></span></span><i className="cn-ponto" style={{ borderColor: COR[p.tom], margin: '7px 0 0 3px' }} /><Acao forte={!i} style={{ marginTop: 16 }}>{p.acao}</Acao></Toque></Em> })}
    {s.numeros.map((x, i) => <Em key={x.t} x={xe + 60 + i * passoN} y={y3 - 104} w={passoN - 20}><Toque fazer={x.fazer} className="cn-volta"><span className="cn-linha" style={{ height: 76 }}><Num v={x.v} z={cabe(x.v, 150, 68)} c={COR[x.tom]} /><span className="cn-col"><Tit z={25}>{x.t}</Tit><Det z={18} l={2}>{x.c}</Det></span></span><i className="cn-ponto m" style={{ marginTop: 15 }} /></Toque></Em>)}
  </>
}

/** 3 · A tabela: cada cliente é uma linha; o tamanho da fita é o número de pessoas. */
function Numeros(s: Cena) {
  const { W, H } = s, cabem = Math.max(1, Math.floor((H - 170) / 106)), C = s.clientes.slice(0, cabem), passo = Math.min(131, (H - 165) / Math.max(C.length, 1)), maior = Math.max(1, ...s.clientes.map((c) => c.p))
  const col = [.42, .545, .645, .76].map((x) => x * W)
  return <>
    <Fitas W={W} H={H} fitas={C.map((c, i) => ({ d: `M-20,${166 + i * passo}H${90 + (c.p / maior) * (W - 200)}`, w: 9, tom: c.tom }))} />
    <Em x={L} y={16}><Tit z={42}>Todos os clientes, linha a linha</Tit></Em>
    {['Pessoas', 'Online', 'Chamados', 'IA no mês'].map((t, i) => <Em key={t} x={col[i]} y={34}><Det z={24}>{t}</Det></Em>)}
    {C.map((c, i) => <Toque key={c.id} fazer={c.fazer} className="cn-tab" style={{ top: 78 + i * passo, height: passo - 34 }} rotulo={`${c.nome}: ${gente(c)} pessoas, ${c.o} online, ${c.h} chamados, ${c.ia} de IA. ${c.s}. ${c.acao}`}>
      <span className="cn-em cn-tab-n" style={{ left: L, width: col[0] - L - 30 }}><Tit z={c.nome.length > 18 ? 30 : 42} l={2} style={{ lineHeight: 1.05 }}>{c.nome}</Tit><Det z={22} style={{ color: COR[c.tom], flex: 'none' }}>{c.s}</Det></span>
      {[[gente(c), CLARO], [String(c.o), c.o ? COR.g : CLARO], [String(c.h), c.tom === 'r' && c.s.includes('urgente') ? COR.r : CLARO], [c.ia, c.s.startsWith('IA') ? COR.r : CLARO]].map(([v, cor], k) => <span key={k} className="cn-em" style={{ left: col[k] }}><Num v={v} z={cabe(v, k === 3 ? 250 : 200, Math.min(72, passo * .58))} c={cor} /></span>)}
      <span className="cn-em" style={{ right: L }}><Acao forte={c.tom === 'r'}>{c.acao}</Acao></span>
    </Toque>)}
    <Regua y={H - 62} numeros={s.numeros} mais={maisClientes(s, C.length)} />
  </>
}

/** 4 · O encontro: os clientes dos dois lados chegam ao total de pessoas. */
function Origem(s: Cena) {
  const { W, H } = s, C = s.clientes.slice(0, 8), esq = Math.ceil(C.length / 2), linhas = Math.max(esq, 1), w = Math.min(500, W * .26), alt = Math.min(200, (H - 110) / linhas - 26), passo = (H - 110) / linhas, maior = Math.max(1, ...C.map((c) => c.p)), meio = (H - 110) / 2 + 20
  const lugar = (i: number) => { const e = i < esq, k = e ? i : i - esq, tot = e ? esq : C.length - esq; return { e, k, tot, y: 20 + k * passo + (passo - alt) / 2 } }
  return <>
    <Fitas W={W} H={H} fitas={C.map((c, i) => { const { e, k, tot, y } = lugar(i), fim = meio + (k - (tot - 1) / 2) * 42, g = 6 + (c.p / maior) * 28; return { d: e ? lado(L + w, y + alt / 2, W / 2 - 250, fim) : lado(W - L - w, y + alt / 2, W / 2 + 250, fim), w: g, tom: c.tom } })} />
    {C.map((c, i) => { const { e, y } = lugar(i); return <Em key={c.id} x={L} d={!e} y={y} w={w} style={{ textAlign: 'left' }}><Toque fazer={c.fazer} className="cn-caixa" style={{ height: alt, borderColor: COR[c.tom] }}>
      <span className="cn-linha cn-entre"><Tit z={28} l={alt > 150 ? 2 : 1}>{c.nome}</Tit><Num v={gente(c)} z={60} c={COR[c.tom]} /></span><Det z={22}>{c.s}</Det><span data-t className="cn-peq">{`${plural(c.o, 'online', 'online')} · ${plural(c.h, 'chamado', 'chamados')}`}</span></Toque></Em> })}
    <Em x={W / 2} y={meio - 150} w={460} c><Num v={s.pessoas} z={cabe(s.pessoas, 440, 210)} /><Tit z={34} style={{ marginTop: 26 }}>{`pessoas em ${plural(s.clientes.length, 'cliente', 'clientes')}`}</Tit><Det z={26} style={{ margin: '8px 0 24px' }}>{`${s.online} online agora`}</Det><Toque fazer={s.convidar}><Acao forte>Convidar pessoas</Acao></Toque>
      {s.casos.length > 0 && <Toque fazer={s.casos[0].fazer} style={{ display: 'block', margin: '22px auto 0' }}><Det z={22} l={2} style={{ color: COR[s.casos[0].tom] }}>{s.casos[0].manchete}</Det></Toque>}</Em>
    <Regua y={H - 62} numeros={s.numeros} mais={maisClientes(s, 8)} />
  </>
}

/** 5 · O destaque: o caso mais grave ocupa o maior bloco. */
function Mural(s: Cena) {
  const { W, H } = s, g = 14, util = W - L * 2, wg = util * .4, A = H - 34, pri = s.casos[0], outros = s.casos.slice(1, 5), completa = semRepetir(s).slice(0, 4 - outros.length), xd = L + wg + g, wd = util - wg - g, hc = (A * .51 - g) / 2, wn = (wd - g * 3) / 4, yn = (hc + g) * 2
  const bloco = (k: string, i: number, v: string, t: string, d: string, acao: string, tom: Caso['tom'], fazer: () => void) => <Toque key={k} fazer={fazer} className="cn-bloco" style={{ left: xd + (i % 2) * ((wd - g) / 2 + g), top: Math.floor(i / 2) * (hc + g), width: (wd - g) / 2, height: hc, background: FUNDO[tom] }}><span className="cn-linha cn-entre"><Num v={v} z={92} c={COR[tom]} /><Acao>{acao}</Acao></span><span className="cn-col"><Tit z={30}>{t}</Tit><Det z={22}>{d}</Det></span></Toque>
  return <>
    <Toque fazer={pri?.fazer ?? s.verClientes} className="cn-bloco escuro" style={{ left: L, top: 0, width: wg, height: A, background: COR[pri?.tom ?? (s.carregando ? 'a' : 'g')] }}>
      <span className="cn-col"><Num v={pri?.v ?? (s.carregando ? '…' : '0')} z={cabe(pri?.v ?? '0', wg - 60, 320)} c={NOITE} /><Tit z={50} l={3} style={{ marginTop: 40 }}>{pri?.manchete ?? fraseInteira(0, s.carregando)}</Tit></span>
      <span className="cn-col">{s.casos.length > 1 && <Det z={26} l={2} style={{ color: NOITE, marginBottom: 22 }}>{`A mais grave das ${s.casos.length} coisas que precisam de você.`}</Det>}<Acao>{pri?.acao ?? 'Ver clientes'}</Acao></span></Toque>
    {outros.map((p, i) => bloco(p.k, i, p.v, p.quem, p.rot, p.acao, p.tom, p.fazer))}
    {completa.map((c, i) => bloco(c.id, outros.length + i, gente(c), c.nome, c.s, c.acao, c.tom, c.fazer))}
    {s.numeros.map((x, i) => <Toque key={x.t} fazer={x.fazer} className={'cn-bloco' + (i ? '' : ' escuro')} style={{ left: xd + i * (wn + g), top: yn, width: wn, height: A - yn, background: i ? FUNDO[x.tom] : COR.a }}><Num v={x.v} z={cabe(x.v, wn - 50, 108)} c={i ? COR[x.tom] : NOITE} /><span className="cn-col"><Tit z={30}>{x.t}</Tit><Det z={21} l={5} style={i ? undefined : { color: NOITE }}>{x.s}</Det></span></Toque>)}
  </>
}

/** 6 · Os planetas: cada cliente gira em volta do total. Tamanho = pessoas; pontos verdes = quem está online. */
const ORBITAS: [number, number][] = [[1, 181], [2, -32], [1, 27], [2, 138], [2, 104], [2, 71], [2, 203], [1, -72]]
function Orbita(s: Cena) {
  const { W, H } = s, cx = W / 2, cy = (H - 70) / 2 + 6, e = Math.min(1, H / 960), C = s.clientes.slice(0, 8), maior = Math.max(1, ...C.map((c) => c.p))
  const eixo: [number, number][] = [[W * .13, H * .185], [W * .25, H * .32], [W * .385, H * .395]]
  const P = C.map((c, i) => { const [o, g] = ORBITAS[i], a = (g * Math.PI) / 180; return { c, x: cx + eixo[o][0] * Math.cos(a), y: cy + eixo[o][1] * Math.sin(a), r: (32 + Math.sqrt(c.p / maior) * [80, 66, 60, 26, 20, 18, 14, 14][i]) * e, baixo: i < 3 } })
  return <>
    <Fitas W={W} H={H} fitas={[]}>
      {eixo.map(([a, b]) => <ellipse key={a} cx={cx} cy={cy} rx={a} ry={b} fill="none" stroke={COR.a} strokeWidth="3" opacity=".5" />)}
      <circle cx={cx} cy={cy} r={140 * e} fill={COR.a} opacity=".45" filter="url(#cn-luz)" /><circle cx={cx} cy={cy} r={112 * e} fill={COR.a} />
      {P.map(({ c, x, y, r }) => <g key={c.id}><circle cx={x} cy={y} r={r + 14} fill={COR[c.tom]} opacity=".3" filter="url(#cn-luz)" /><circle cx={x} cy={y} r={r} fill={NOITE} stroke={COR[c.tom]} strokeWidth="10" />{Array.from({ length: Math.min(c.o, 40) }, (_, j) => { const a = (j / Math.min(c.o, 40)) * Math.PI * 2; return <circle key={j} cx={x + (r + 21) * Math.cos(a)} cy={y + (r + 21) * Math.sin(a)} r="4.5" fill={COR.g} /> })}</g>)}
    </Fitas>
    <Em x={cx} y={cy - 58 * e} w={210 * e} c><Num v={s.pessoas} z={cabe(s.pessoas, 180 * e, 92 * e)} c={NOITE} /><Tit z={27} style={{ color: NOITE, marginTop: 8 }}>pessoas</Tit></Em>
    <Em x={L} y={4} w={W * .33}><Tit z={33}>{fraseInteira(s.casos.length, s.carregando)}</Tit><Det z={21} l={5} style={{ marginTop: 10, width: 300 }}>Cada planeta é um cliente. O tamanho é o número de pessoas e os pontos verdes estão online.</Det></Em>
    {P.map(({ c, x, y, r, baixo }) => { const w = baixo ? 300 : 270; return <Toque key={c.id} fazer={c.fazer} className={'cn-planeta' + (baixo ? ' baixo' : '')} rotulo={`${c.nome}: ${gente(c)} pessoas, ${c.o} online. ${c.s}. ${c.acao}`} style={baixo ? { left: x - w / 2, top: y - r, width: w } : { left: x - r, top: y - r, width: r * 2 + w }}>
      <span className="cn-disco" style={{ width: r * 2, height: r * 2 }}><Num v={gente(c)} z={cabe(gente(c), r * 1.35, r * .74)} /></span><span className="cn-nome"><Tit z={25} l={2} style={{ lineHeight: 1.1 }}>{c.nome}</Tit><Det z={20}>{c.s}</Det></span></Toque> })}
    <Regua y={H - 62} numeros={s.numeros} mais={maisClientes(s, 8)} />
  </>
}

/** 7 · As prateleiras: a faixa maior é a mais urgente. */
function Degraus(s: Cena) {
  const { W, H } = s, P = s.casos.slice(0, 5), util = W - L * 2, hn = 150, hc = Math.min(150, (H - hn - 70) / 5)
  return <>
    {!P.length && <Em x={L} y={H * .2}><Tit z={80}>{fraseInteira(0, s.carregando)}</Tit></Em>}
    <Fitas W={W} H={H} fitas={P.map((p, i) => ({ d: `M${L + 6},${16 + i * hc}H${L + util * (1 - i * .094) - 6}`, w: 11, tom: p.tom }))}>
      {P.map((p, i) => <rect key={p.k} x={L} y={16 + i * hc} width={util * (1 - i * .094)} height={hc} fill={FUNDO[p.tom]} />)}
    </Fitas>
    {P.map((p, i) => <Toque key={p.k} fazer={p.fazer} className="cn-degrau" style={{ left: L, top: 16 + i * hc, width: util * (1 - i * .094), height: hc }}><Num v={p.v} z={cabe(p.v, 230, Math.min(100, hc * .72))} c={COR[p.tom]} /><span className="cn-col"><Tit z={40}>{p.quem}</Tit><Det z={24}>{p.rot}</Det></span><Acao forte={!i}>{p.acao}</Acao></Toque>)}
    {s.casos.length > 5 && <Em x={L} y={16 + hc * 4 + (hc - 50) / 2} d>{maisCasos(s, 5)}</Em>}
    {s.numeros.map((x, i) => { const w = (util - 36) / 4; return <Toque key={x.t} fazer={x.fazer} className="cn-bloco cn-num-d" style={{ left: L + i * (w + 12), top: H - hn - 26, width: w, height: hn, background: FUNDO.a, borderTop: `8px solid ${COR[x.tom]}` }}><Num v={x.v} z={cabe(x.v, w * .44, 78)} c={COR[x.tom]} /><span className="cn-col"><Tit z={27}>{x.t}</Tit><Det z={19} l={2}>{x.s}</Det></span></Toque> })}
  </>
}

/** 8 · A avenida: cada cliente é um prédio; janela acesa é gente online. */
const acesa = (i: number, k: number) => ((i * 7919 + k * 104729 + ((k * k) % 97) * 31) % 100) / 100
function Predio({ c, x, y, w, h, i, maior }: { c: ClienteCena; x: number; y: number; w: number; h: number; i: number; maior: number }) {
  const cw = 30, ch = 34, nx = Math.floor((w - 20) / cw), ny = Math.max(1, Math.floor((h - 84) / ch)), luz = c.o ? .22 + (c.o / maior) * .72 : 0
  return <g><rect x={x} y={y} width={w} height={h} fill={PAINEL} /><rect x={x} y={y} width={w} height="8" fill={COR[c.tom]} />{Array.from({ length: nx * ny }, (_, k) => { const on = acesa(i + 1, k) < luz; return <rect key={k} x={x + (w - nx * cw) / 2 + (k % nx) * cw + 5} y={y + 24 + Math.floor(k / nx) * ch} width={cw - 10} height={ch - 13} rx="2" fill={on ? COR.y : '#1b3566'} opacity={on ? .6 + acesa(k, i + 3) * .4 : .6} /> })}</g>
}
function Cidade(s: Cena) {
  const { W, H } = s, C = s.clientes.slice(0, 7), pesos = [440, 290, 280, 270, 215, 215, 205].slice(0, C.length), vao = 22, util = W - L * 2, soma = pesos.reduce((a, b) => a + b, 0) || 1, rua = H - 84, teto = rua - 340, maior = Math.max(1, ...C.map((c) => c.p)), maisOn = Math.max(1, ...C.map((c) => c.o))
  const larg = pesos.map((p) => Math.min(p * 1.15, (p / soma) * (util - vao * (C.length - 1))))
  const P = C.map((c, i) => ({ c, i, w: larg[i], x: L + larg.slice(0, i).reduce((a, b) => a + b + vao, 0), h: 152 + (c.p / maior) * (teto - 152) }))
  const fundo = Array.from({ length: 20 }, (_, k) => ({ x: k * (W / 20), w: W / 20 - 10, h: 120 + acesa(k, 5) * 330 }))
  return <>
    <Fitas W={W} H={H} fitas={[]}>
      {fundo.map((f) => <rect key={f.x} x={f.x} y={rua - f.h} width={f.w} height={f.h} fill="#17396f" opacity=".32" />)}
      {P.map((p) => <Predio key={p.c.id} c={p.c} x={p.x} y={rua - p.h} w={p.w} h={p.h} i={p.i} maior={maisOn} />)}
      <rect y={rua} width={W} height={H - rua} fill={NOITE} /><rect y={rua} width={W} height="5" fill={COR.a} />
      <g className="cn-carros">{Array.from({ length: 26 }, (_, k) => <rect key={k} className={k % 2 ? 'volta' : ''} x={k * (W / 26)} y={rua + 26 + (k % 2) * 24} width={34 + (k % 3) * 14} height="5" rx="3" fill={k % 2 ? COR.r : CLARO} opacity=".85" />)}</g>
    </Fitas>
    <Em x={L} y={6} w={W * .5}><span className="cn-linha"><Num v={s.carregando && !s.casos.length ? '…' : String(s.casos.length)} z={128} /><span className="cn-col"><Tit z={40}>{frase(s.casos.length, s.carregando)}</Tit>
      {s.casos[0] ? <Toque fazer={s.casos[0].fazer}><Det z={24} style={{ color: COR[s.casos[0].tom] }}>{`${s.casos[0].manchete}. ${s.casos[0].acao}`}</Det></Toque> : <Det z={24}>Cada prédio é um cliente. Janela acesa é gente online.</Det>}</span></span></Em>
    <div className="cn-em cn-topo-n" style={{ right: L, top: 14, width: W * .43 }}>{s.numeros.map((x) => <Toque key={x.t} fazer={x.fazer}><Num v={x.v} z={cabe(x.v, 170, 60)} c={COR[x.tom]} /><Tit z={24} style={{ marginTop: 10 }}>{x.t}</Tit><Det z={18} l={2}>{x.c}</Det></Toque>)}</div>
    {P.map(({ c, i, x, w, h }) => <Toque key={c.id} fazer={c.fazer} className="cn-predio" style={{ left: x, top: rua - h - 172, width: w, height: h + 172 }} rotulo={`${c.nome}: ${gente(c)} pessoas, ${c.o} online. ${c.s}. ${c.acao}`}>
      {i ? <span className="cn-col" style={{ height: 160, justifyContent: 'flex-end' }}><Num v={gente(c)} z={56} c={COR[c.tom]} /><Tit z={23} l={2} style={{ marginTop: 6, lineHeight: 1.1 }}>{c.nome}</Tit><Det z={19} l={2}>{c.s}</Det></span>
        : <span className="cn-linha" style={{ alignItems: 'flex-end', height: 160 }}><Num v={gente(c)} z={cabe(gente(c), 200, 98)} c={COR[c.tom]} /><span className="cn-col"><Tit z={26} l={2} style={{ lineHeight: 1.1 }}>{c.nome}</Tit><Det z={19} l={2}>{c.s}</Det></span></span>}
      <Acao forte={c.tom === 'r'} style={{ alignSelf: 'center' }}>{c.acao}</Acao></Toque>)}
    {s.clientes.length > 7 && <Em x={L} y={rua + 20} d>{maisClientes(s, 7)}</Em>}
  </>
}

/** 9 · A manchete: o principal vira manchete e o resto entra em colunas. */
function Capa(s: Cena) {
  const { W, H } = s, pri = s.casos[0], P = s.casos.slice(1, 5), titulo = pri?.manchete ?? fraseInteira(0, s.carregando), wt = W - 420, z = Math.min(H * .158, 164, (wt * 2.45) / (titulo.length * .5)), yc = H * .53, wn = 520, wc = (W - L * 2 - wn) / 4
  const completa = semRepetir(s).slice(0, 4 - P.length)
  const coluna = (k: string, i: number, v: string, t: string, d: string, acao: string, tom: Caso['tom'], fazer: () => void) => <Em key={k} x={L + i * wc} y={yc} w={wc - 16}><Toque fazer={fazer} className="cn-coluna" style={{ height: H - yc - 40, paddingLeft: i ? 24 : 0, borderLeft: i ? '2px solid #3a62a5' : 0 }}><i style={{ background: COR[tom] }} /><Tit z={30} l={2}>{t}</Tit><Num v={v} z={cabe(v, wc - 60, 112)} c={COR[tom]} style={{ marginTop: 20 }} /><Det z={22} l={2} style={{ marginTop: 18 }}>{d}</Det><Acao style={{ marginTop: 'auto' }}>{acao}</Acao></Toque></Em>
  return <>
    <Em x={L} y={4} w={wt}><Toque fazer={pri?.fazer ?? s.verClientes}><h1 data-t className="cn-manchete" style={{ fontSize: z }}>{titulo}</h1></Toque></Em>
    <Em x={L} y={16} d w={290} style={{ textAlign: 'left' }}><div className="cn-edicao"><span data-t className="cn-m" style={{ fontSize: 24, WebkitLineClamp: 3 }}>{s.dia}</span><span data-t className="cn-t" style={{ fontSize: 24 }}>{fraseInteira(s.casos.length, s.carregando).replace(' hoje', '')}</span>{pri && <Toque fazer={pri.fazer} style={{ marginTop: 22 }}><Acao forte>{pri.acao}</Acao></Toque>}{s.casos.length > 5 && <div style={{ marginTop: 12 }}>{maisCasos(s, 5)}</div>}</div></Em>
    {P.map((p, i) => coluna(p.k, i, p.v, p.quem, p.rot, p.acao, p.tom, p.fazer))}
    {completa.map((c, i) => coluna(c.id, P.length + i, gente(c), c.nome, c.s, c.acao, c.tom, c.fazer))}
    <Em x={L} y={yc} d w={wn} style={{ textAlign: 'left' }}><div className="cn-indice" style={{ height: H - yc - 40 }}><Tit z={30}>Em números</Tit>{listaNumeros(s.numeros, Math.min(44, H * .05), 130)}</div></Em>
  </>
}

const CENAS: Record<Cine, (s: Cena) => React.ReactNode> = { nascente: Nascente, historia: Historia, numeros: Numeros, origem: Origem, mural: Mural, orbita: Orbita, degraus: Degraus, cidade: Cidade, capa: Capa }
export function CenaInicio({ layout, ...s }: Omit<Cena, 'W' | 'H'> & { layout: Cine }) {
  const Desenho = CENAS[layout]
  return <Palco key={layout} desenhar={(W, H) => <>{layout !== 'capa' && <h1 className="cn-so-leitor">{fraseInteira(s.casos.length, s.carregando)}</h1>}{Desenho({ ...s, W, H })}</>} />
}
