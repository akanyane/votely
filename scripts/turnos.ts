/**
 * Compara o presidente no 1º e no 2º turno em todas as cidades e seções.
 *
 * Lê do Portal de Dados Abertos do TSE:
 * - votacao_secao_2026_BR: votos de cada candidato por seção, nos dois turnos;
 * - detalhe_votacao_secao_2026: comparecimento e modelo da urna.
 * E confere o total com os boletins de urna já somados por `bun run secoes`
 * (rode antes com --turno 1 e --turno 2).
 *
 * Uso: bun run turnos [--manter-zips]
 * Saída: public/data/turnos.json (página /analise) e
 *        src/config/resultado.json (números da página inicial)
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  type AnaliseTurnos,
  type Cidade,
  MIN_TROCA_SECAO,
  regressao,
  type SecaoTroca,
  trocaMinima,
  type Votacao,
  validos1,
  validos2,
  votantes1,
  votantes2,
} from '../src/lib/analise'
import type { AnaliseSecoes } from '../src/lib/secoes'
import { baixar, campos, linhas, recursos } from './lib/dadosAbertos'

const DIR = '.cache/analise'
const MIN_VOTANTES = 100
/** Candidatos do 1º turno com peso próprio na previsão (1%+ no país) */
const MIN_PCT_MODELO = 0.01

type Secao = Votacao & {
  uf: string
  municipio: string
  cidade: string
  zona: number
  secao: number
  porNumero: Map<string, number>
  comparecimento: [number, number]
  urna: [string, string]
}

const vazia = (): Votacao => ({
  a1: 0,
  b1: 0,
  outros1: 0,
  bn1: 0,
  a2: 0,
  b2: 0,
  bn2: 0,
})
const CAMPOS = Object.keys(vazia()) as (keyof Votacao)[]
const so = (v: Votacao) =>
  Object.fromEntries(CAMPOS.map((c) => [c, v[c]])) as Votacao
function somar(vs: Votacao[]) {
  const t = vazia()
  for (const v of vs) for (const c of CAMPOS) t[c] += v[c]
  return t
}

await mkdir(DIR, { recursive: true })
const lista = await recursos('resultados-2026')
async function obter(nome: string) {
  const url = lista.find((r) => r.url.endsWith(`/${nome}.zip`))?.url
  if (!url) throw new Error(`${nome} não achado no portal`)
  console.log(`${nome}: baixando…`)
  const zip = join(DIR, `${nome}.zip`)
  await baixar(url, zip)
  return zip
}
const boletins = await Promise.all(
  ([1, 2] as const).map(
    async (t) =>
      JSON.parse(
        await readFile(`public/data/secoes-t${t}.json`, 'utf8'),
      ) as AnaliseSecoes,
  ),
)
const A = boletins[1].a.numero
const B = boletins[1].b.numero

const zipVotos = await obter('votacao_secao_2026_BR')
const zipDetalhe = await obter('detalhe_votacao_secao_2026')

const secoes = new Map<string, Secao>()
let dataTse = ''

async function ler(
  zip: string,
  csv: string,
  usar: (s: Secao, turno: 1 | 2, v: (n: string) => string) => void,
) {
  let col: Record<string, number> = {}
  for await (const l of linhas(zip, csv, ';"Presidente";')) {
    const f = campos(l)
    if (f[0] === 'DT_GERACAO') {
      col = Object.fromEntries(f.map((n, i) => [n, i]))
      continue
    }
    const v = (n: string) => f[col[n]]
    if (v('CD_CARGO') !== '1') continue
    const k = `${v('SG_UF')}|${v('CD_MUNICIPIO')}|${v('NR_ZONA')}|${v('NR_SECAO')}`
    let s = secoes.get(k)
    if (!s) {
      s = {
        ...vazia(),
        uf: v('SG_UF'),
        municipio: v('CD_MUNICIPIO'),
        cidade: v('NM_MUNICIPIO'),
        zona: Number(v('NR_ZONA')),
        secao: Number(v('NR_SECAO')),
        porNumero: new Map(),
        comparecimento: [0, 0],
        urna: ['', ''],
      }
      secoes.set(k, s)
    }
    usar(s, v('NR_TURNO') === '1' ? 1 : 2, v)
  }
}

console.log('lendo os votos…')
await ler(zipVotos, 'votacao_secao_2026_BR.csv', (s, turno, v) => {
  if (!dataTse) dataTse = `${v('DT_GERACAO')} ${v('HH_GERACAO')}`
  const nr = v('NR_VOTAVEL')
  const n = Number(v('QT_VOTOS'))
  const base = nr === A ? 'a' : nr === B ? 'b' : null
  if (nr === '95' || nr === '96') s[`bn${turno}`] += n
  else if (base) s[`${base}${turno}`] += n
  else if (turno === 1) {
    s.outros1 += n
    s.porNumero.set(nr, (s.porNumero.get(nr) ?? 0) + n)
  } else throw new Error(`candidato ${nr} no 2º turno?`)
})
console.log('lendo comparecimento e urnas…')
await ler(zipDetalhe, 'detalhe_votacao_secao_2026_BR.csv', (s, turno, v) => {
  s.comparecimento[turno - 1] = Number(v('QT_COMPARECIMENTO'))
  s.urna[turno - 1] = v('CD_MODELO_URNA')
})

const todas = [...secoes.values()]
// Votos têm de fechar com o comparecimento em toda seção
const naoFecham = todas.filter(
  (s) =>
    votantes1(s) !== s.comparecimento[0] ||
    votantes2(s) !== s.comparecimento[1],
).length
if (naoFecham) throw new Error(`${naoFecham} seções com votos ≠ comparecimento`)

const brasil = somar(todas)
const conferencia = boletins.map((b) => {
  const t = b.turno
  return {
    turno: t,
    secoes: b.total.secoes,
    votos: b.total.comparecimento,
    diferenca: {
      a: b.total.a - brasil[`a${t}`],
      b: b.total.b - brasil[`b${t}`],
      outros: b.total.outros - (t === 1 ? brasil.outros1 : 0),
      bn: b.total.brancos + b.total.nulos - brasil[`bn${t}`],
    },
  }
})

// ---------- cidades (sem o exterior) ----------
const grupos = new Map<string, Secao[]>()
for (const s of todas) {
  const k = `${s.uf}|${s.municipio}`
  const g = grupos.get(k)
  if (g) g.push(s)
  else grupos.set(k, [s])
}
const porNumero = new Map<string, number>()
for (const s of todas)
  for (const [n, v] of s.porNumero)
    porNumero.set(n, (porNumero.get(n) ?? 0) + v)
const noModelo = [...porNumero]
  .filter(([, v]) => v / validos1(brasil) >= MIN_PCT_MODELO)
  .map(([n]) => n)

const linhasCidade = [...grupos.values()]
  .filter((g) => g[0].uf !== 'ZZ')
  .map((g) => {
    const v = somar(g)
    const t = validos1(v)
    const de = (n: string) =>
      g.reduce((soma, s) => soma + (s.porNumero.get(n) ?? 0), 0) / t
    return {
      g,
      v,
      x: [1, v.a1 / t, v.b1 / t, ...noModelo.map(de)],
      y: v.a2 / validos2(v),
      peso: validos2(v),
    }
  })
const beta = regressao(
  linhasCidade.map((c) => c.x),
  linhasCidade.map((c) => c.y),
  linhasCidade.map((c) => c.peso),
)
const prever = (x: number[]) => x.reduce((t, v, i) => t + v * beta[i], 0)
const pesoTotal = linhasCidade.reduce((t, c) => t + c.peso, 0)
const media = linhasCidade.reduce((t, c) => t + c.peso * c.y, 0) / pesoTotal
const erro = linhasCidade.reduce(
  (t, c) => t + c.peso * (c.y - prever(c.x)) ** 2,
  0,
)
const variacao = linhasCidade.reduce(
  (t, c) => t + c.peso * (c.y - media) ** 2,
  0,
)
const desvios = linhasCidade
  .map((c) => 100 * Math.abs(c.y - prever(c.x)))
  .sort((p, q) => p - q)

const cidades: Cidade[] = linhasCidade
  .map((c) => ({
    uf: c.g[0].uf,
    nome: c.g[0].cidade,
    ...c.v,
    esperado: Math.round(10_000 * prever(c.x)) / 100,
  }))
  .sort((p, q) => p.uf.localeCompare(q.uf) || p.nome.localeCompare(q.nome))

// ---------- modelo da urna, comparado com a própria cidade ----------
const urnas = new Map<
  string,
  { secoes: number; dif: [number, number]; val: [number, number] }
>()
for (const g of grupos.values()) {
  const v = somar(g)
  for (const t of [0, 1] as const) {
    const [a, val] = t ? [v.a2, validos2(v)] : [v.a1, validos1(v)]
    // Só cidades com mais de um modelo: senão não há o que comparar
    if (!val || new Set(g.map((s) => s.urna[t])).size < 2) continue
    for (const s of g) {
      const m = s.urna[t]
      if (!/^20\d\d$/.test(m)) continue
      const u = urnas.get(m) ?? { secoes: 0, dif: [0, 0], val: [0, 0] }
      const [sa, sv] = t ? [s.a2, validos2(s)] : [s.a1, validos1(s)]
      if (t) u.secoes++
      u.dif[t] += sa - (a / val) * sv
      u.val[t] += sv
      urnas.set(m, u)
    }
  }
}

// ---------- seções ----------
const comparadas = todas.filter(
  (s) =>
    s.comparecimento[0] >= MIN_VOTANTES && s.comparecimento[1] >= MIN_VOTANTES,
)
const trocasDe = (lado: 'a' | 'b') => {
  const t = comparadas.map((s) => trocaMinima(s, lado)).filter((n) => n > 0)
  return { secoes: t.length, votos: t.reduce((x, n) => x + n, 0) }
}
const secoesTroca: SecaoTroca[] = comparadas
  .filter(
    (s) =>
      Math.max(trocaMinima(s, 'a'), trocaMinima(s, 'b')) >= MIN_TROCA_SECAO,
  )
  .map((s) => ({
    uf: s.uf,
    cidade: s.cidade,
    zona: s.zona,
    secao: s.secao,
    ...so(s),
  }))

const [{ a, b }] = [boletins[1]]
const saida: AnaliseTurnos = {
  geradoEm: new Date().toISOString(),
  dataTse,
  a: {
    numero: a.numero,
    nome: a.nome,
    partido: a.partido,
    v1: brasil.a1,
    v2: brasil.a2,
  },
  b: {
    numero: b.numero,
    nome: b.nome,
    partido: b.partido,
    v1: brasil.b1,
    v2: brasil.b2,
  },
  brasil,
  conferencia,
  modelo: {
    r2: 1 - erro / variacao,
    desvioTipico: desvios[Math.floor(desvios.length / 2)],
  },
  urnas: [...urnas]
    .map(([modelo, u]) => ({
      modelo,
      secoes: u.secoes,
      t1: (100 * u.dif[0]) / u.val[0],
      t2: (100 * u.dif[1]) / u.val[1],
    }))
    .sort((p, q) => p.modelo.localeCompare(q.modelo)),
  secoesComparadas: comparadas.length,
  trocas: { a: trocasDe('a'), b: trocasDe('b') },
  cidades,
  secoes: secoesTroca,
}
await writeFile('public/data/turnos.json', JSON.stringify(saida))
await writeFile(
  'src/config/resultado.json',
  `${JSON.stringify({ a: saida.a, b: saida.b, brasil }, null, 2)}\n`,
)
if (!process.argv.includes('--manter-zips'))
  await Promise.all([rm(zipVotos), rm(zipDetalhe)])

console.log({
  cidades: cidades.length,
  modelo: saida.modelo,
  trocas: saida.trocas,
  secoes: secoesTroca.length,
  conferencia: JSON.stringify(conferencia),
  urnas: saida.urnas,
})
