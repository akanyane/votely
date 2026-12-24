/**
 * Estima para onde foram os votos do 1º turno em 2022 e 2026, com o mesmo
 * método, e compara o eleitorado das duas eleições.
 *
 * Uso: bun run transferencia [--manter-zips]
 * Saída: src/config/transferencia.json (página /analise)
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  acumular,
  ajustar,
  type Criterio,
  DESTINOS,
  type Eleitorado,
  type Faixa,
  type GrupoOnde,
  regredirNoGrupo,
  type Somas,
  somasVazias,
  type Transferencia,
  type TransferenciaAno,
  URNA_BASE,
} from '../src/lib/transferencia'
import { baixar, campos, linhas, recursos } from './lib/dadosAbertos'

const DIR = '.cache/analise'
const manter = process.argv.includes('--manter-zips')
const MIN_APTOS = 100
/** Cidades com tantas seções ganham conta própria na terceira estimativa */
const MIN_SECOES_CIDADE = 300

const PT = '13'
const PL = '22'
const ELEICOES = [
  {
    ano: 2022,
    filtro: 'PRESIDENTE',
    grupos: [
      ['Lula', [PT]],
      ['Bolsonaro', [PL]],
      ['Simone Tebet', ['15']],
      ['Ciro Gomes', ['12']],
      ['Soraya Thronicke', ['44']],
      ["Felipe d'Avila", ['30']],
      ['UP, PSTU e PCB', ['80', '16', '21']],
      ['PTB e DC', ['14', '27']],
    ],
  },
  {
    ano: 2026,
    filtro: ';"Presidente";',
    grupos: [
      ['Lula', [PT]],
      ['Flávio Bolsonaro', [PL]],
      ['Augusto Cury', ['70']],
      ['Renan Santos', ['14']],
      ['Ronaldo Caiado', ['55']],
      ['Romeu Zema', ['30']],
      ['UP, PSTU, PCB e PCO', ['80', '16', '21', '29']],
      ['DC e Democrata', ['27', '35']],
    ],
  },
] as const satisfies {
  ano: number
  filtro: string
  grupos: [string, string[]][]
}[]

type Secao = {
  uf: string
  cidade: string
  /** Votos por grupo no 1º turno, depois brancos/nulos e quem não votou */
  x: number[]
  /** PT, PL, brancos/nulos e quem não votou, no 2º */
  y: number[]
  aptos: [number, number]
  comparecimento: [number, number]
  /** Modelo da urna no 2º turno */
  urna: string
}

async function ler(zip: string, csv: string, filtro: string, usar: Leitor) {
  let col: Record<string, number> = {}
  let n = 0
  for await (const l of linhas(zip, csv, filtro)) {
    const f = campos(l)
    if (f[0] === 'DT_GERACAO') {
      col = Object.fromEntries(f.map((c, i) => [c, i]))
      continue
    }
    const v = (c: string) => {
      if (col[c] === undefined) throw new Error(`sem a coluna ${c} em ${csv}`)
      return f[col[c]]
    }
    if (v('CD_CARGO') !== '1') continue
    n++
    usar(v, v('NR_TURNO') === '1' ? 0 : 1)
  }
  if (!n) throw new Error(`nenhuma linha de presidente em ${csv}`)
}
type Leitor = (v: (coluna: string) => string, turno: 0 | 1) => void

async function carregar({ ano, filtro, grupos }: (typeof ELEICOES)[number]) {
  const lista = await recursos(`resultados-${ano}`)
  const zips = [`votacao_secao_${ano}_BR`, `detalhe_votacao_secao_${ano}`].map(
    (nome) => {
      const url = lista.find((r) => r.url.endsWith(`/${nome}.zip`))?.url
      if (!url) throw new Error(`${nome} não achado no portal`)
      return { url, zip: join(DIR, `${nome}.zip`) }
    },
  )
  for (const z of zips) await baixar(z.url, z.zip)

  const BN = grupos.length
  const onde = new Map<string, number>([
    ['95', BN],
    ['96', BN],
    // 2026: candidato cujos 5.246 votos o TSE não contou como válidos
    ['28', BN],
  ])
  grupos.forEach(([, ns], i) => {
    for (const n of ns) onde.set(n, i)
  })
  const secoes = new Map<string, Secao>()
  const achar = (v: (c: string) => string) => {
    const cidade = `${v('SG_UF')}|${Number(v('CD_MUNICIPIO'))}`
    const k = `${cidade}|${Number(v('NR_ZONA'))}|${Number(v('NR_SECAO'))}`
    let s = secoes.get(k)
    if (!s) {
      s = {
        uf: v('SG_UF'),
        cidade,
        x: Array(BN + 2).fill(0),
        y: Array(DESTINOS).fill(0),
        aptos: [0, 0],
        comparecimento: [0, 0],
        urna: '',
      }
      secoes.set(k, s)
    }
    return s
  }
  await ler(zips[0].zip, `votacao_secao_${ano}_BR.csv`, filtro, (v, turno) => {
    const s = achar(v)
    const nr = v('NR_VOTAVEL')
    const i = onde.get(nr)
    if (i === undefined) throw new Error(`votável ${nr} fora dos grupos`)
    const votos = Number(v('QT_VOTOS'))
    if (turno === 0) s.x[i] += votos
    else s.y[i === BN ? 2 : i] += votos
  })
  await ler(
    zips[1].zip,
    `detalhe_votacao_secao_${ano}_BR.csv`,
    'residente',
    (v, turno) => {
      const s = achar(v)
      s.aptos[turno] = Number(v('QT_APTOS'))
      s.comparecimento[turno] = Number(v('QT_COMPARECIMENTO'))
      if (ano === 2026 && turno === 1) s.urna = v('CD_MODELO_URNA')
    },
  )
  const soma = (l: number[]) => l.reduce((t, n) => t + n, 0)
  for (const [k, s] of secoes) {
    if (soma(s.x) !== s.comparecimento[0] || soma(s.y) !== s.comparecimento[1])
      throw new Error(`${ano} ${k}: votos ≠ comparecimento`)
    s.x[BN + 1] = s.aptos[0] - s.comparecimento[0]
    s.y[3] = s.aptos[1] - s.comparecimento[1]
  }
  if (!manter) for (const z of zips) await rm(z.zip)
  return [...secoes.values()]
}

/** Uma conta por grupo de seções; devolve a fração média do país */
function estimar(secoes: Secao[], grupo: (s: Secao) => string) {
  const k = secoes[0].x.length
  const partes = new Map<string, { somas: Somas; votos: number[] }>()
  for (const s of secoes) {
    const g = grupo(s)
    let p = partes.get(g)
    if (!p) {
      p = { somas: somasVazias(k), votos: Array(k).fill(0) }
      partes.set(g, p)
    }
    acumular(p.somas, s.x, s.y)
    for (let i = 0; i < k; i++) p.votos[i] += s.x[i]
  }
  const total = Array.from({ length: k }, () => Array(DESTINOS).fill(0))
  const votos = Array(k).fill(0)
  for (const p of partes.values()) {
    ajustar(p.somas).forEach((linha, i) => {
      votos[i] += p.votos[i]
      linha.forEach((v, d) => {
        total[i][d] += v * p.votos[i]
      })
    })
  }
  return total.map((l, i) => l.map((v) => v / votos[i]))
}

function eleitorado(secoes: Secao[]): [Eleitorado, Eleitorado] {
  const t = [Array(5).fill(0), Array(5).fill(0)]
  for (const s of secoes) {
    if (s.uf === 'ZZ') continue
    const k = s.x.length
    const um = [s.x[0], s.x[1], s.x[k - 2], s.x[k - 1], s.aptos[0]]
    const dois = [...s.y, s.aptos[1]]
    um.forEach((v, i) => {
      t[0][i] += v
      t[1][i] += dois[i]
    })
  }
  const pct = (l: number[]): Eleitorado => ({
    a: (100 * l[0]) / l[4],
    b: (100 * l[1]) / l[4],
    bn: (100 * l[2]) / l[4],
    faltou: (100 * l[3]) / l[4],
  })
  return [pct(t[0]), pct(t[1])]
}

function porCidade(secoes: Secao[]) {
  const m = new Map<
    string,
    {
      a1: number
      bn1: number
      a2: number
      b2: number
      aptos: [number, number]
    }
  >()
  for (const s of secoes) {
    if (s.uf === 'ZZ') continue
    const c = m.get(s.cidade) ?? { a1: 0, bn1: 0, a2: 0, b2: 0, aptos: [0, 0] }
    c.a1 += s.x[0]
    c.bn1 += s.x[s.x.length - 2]
    c.a2 += s.y[0]
    c.b2 += s.y[1]
    c.aptos[0] += s.aptos[0]
    c.aptos[1] += s.aptos[1]
    m.set(s.cidade, c)
  }
  return m
}

/** Limites que dividem os valores em n grupos do mesmo tamanho */
function cortes(valores: number[], n: number) {
  const v = Float64Array.from(valores).sort()
  return Array.from({ length: n - 1 }, (_, i) => {
    const p = ((v.length - 1) * (i + 1)) / n
    const k = Math.floor(p)
    return v[k] + (p - k) * (v[Math.min(k + 1, v.length - 1)] - v[k])
  })
}

/** Refaz a estimativa em seis grupos de seções, pelo valor da cidade */
function porGrupo(
  secoes: Secao[],
  valor: (cidade: string) => number | undefined,
): GrupoOnde[] {
  const com = secoes.flatMap((s) => {
    const v = valor(s.cidade)
    return v === undefined ? [] : [{ s, v }]
  })
  const lim = cortes(
    com.map((c) => c.v),
    6,
  )
  return Array.from({ length: 6 }, (_, g) => {
    const grupo = com.filter((c) => lim.filter((l) => c.v >= l).length === g)
    const secs = grupo.map((c) => c.s)
    const bn = secs[0].x.length - 2
    let aptos = 0
    let soma = 0
    let queda = 0
    for (const { s, v } of grupo) {
      aptos += s.aptos[0]
      soma += v * s.aptos[0]
      queda += s.x[bn] - s.y[2]
    }
    return {
      media: (100 * soma) / aptos,
      bnLula: 100 * estimar(secs, () => 'BR')[bn][0],
      quedaBn: (100 * queda) / aptos,
    }
  })
}

/** Mesma cidade e mesma votação no 1º turno: a urna muda o voto em Lula? */
function porUrna(secoes: Secao[]) {
  const contagem = new Map<string, number>()
  for (const s of secoes) contagem.set(s.urna, (contagem.get(s.urna) ?? 0) + 1)
  const modelos = [...contagem.keys()]
    .filter((m) => /^20\d\d$/.test(m) && m !== URNA_BASE)
    .sort()
  if (!contagem.has(URNA_BASE) || !modelos.length)
    throw new Error('sem os modelos de urna')
  const { b, erro } = regredirNoGrupo(
    secoes
      .filter((s) => s.urna === URNA_BASE || modelos.includes(s.urna))
      .map((s) => ({
        grupo: s.cidade,
        peso: s.aptos[0],
        // Quem não votou fica de fora: é o que falta para 100%
        x: [
          ...s.x.slice(0, -1).map((v) => v / s.aptos[0]),
          ...modelos.map((m) => Number(s.urna === m)),
        ],
        y: s.y[0] / s.aptos[0],
      })),
  )
  const n = b.length - modelos.length
  return modelos.map((modelo, i) => ({
    modelo,
    secoes: contagem.get(modelo) ?? 0,
    dif: 100 * b[n + i],
    margem: 196 * erro[n + i],
  }))
}

await mkdir(DIR, { recursive: true })
const anos: TransferenciaAno[] = []
const cidades: ReturnType<typeof porCidade>[] = []
let secoes2026: Secao[] = []
for (const e of ELEICOES) {
  const todas = await carregar(e)
  cidades.push(porCidade(todas))
  // Só seções com praticamente o mesmo eleitorado nos dois turnos
  const usadas = todas.filter(
    (s) =>
      s.uf !== 'ZZ' &&
      Math.min(...s.aptos) >= MIN_APTOS &&
      Math.abs(s.aptos[0] / s.aptos[1] - 1) < 0.02 &&
      Math.min(...s.x, ...s.y) >= 0,
  )
  if (e.ano === 2026) secoes2026 = usadas
  const tamanho = new Map<string, number>()
  for (const s of usadas)
    tamanho.set(s.cidade, (tamanho.get(s.cidade) ?? 0) + 1)
  const contas = [
    estimar(usadas, () => 'BR'),
    estimar(usadas, (s) => s.uf),
    estimar(usadas, (s) =>
      (tamanho.get(s.cidade) ?? 0) >= MIN_SECOES_CIDADE ? s.cidade : s.uf,
    ),
  ]
  const faixa = (i: number, d: number): Faixa => {
    const vs = contas.map((c) => 100 * c[i][d])
    return [Math.min(...vs), Math.max(...vs)]
  }
  const nomes = [...e.grupos.map(([n]) => n), 'Branco ou nulo', 'Não votou']
  anos.push({
    ano: e.ano,
    secoes: usadas.length,
    origens: nomes.map((nome, i) => ({
      nome,
      votos: todas.reduce((t, s) => t + s.x[i], 0),
      a: faixa(i, 0),
      b: faixa(i, 1),
    })),
    turnos: eleitorado(todas),
  })
}

// ---------- 2º turno de 2022 × 2026, cidade por cidade ----------
const pares = [...cidades[1]].flatMap(([k, c]) => {
  const antes = cidades[0].get(k)
  if (!antes) return []
  const a1 = c.a1 / c.aptos[0]
  return [
    {
      peso: c.aptos[1],
      faltava: 100 * (antes.a2 / antes.aptos[1] - a1),
      ganho: 100 * (c.a2 / c.aptos[1] - a1),
      p: antes.a2 / (antes.a2 + antes.b2),
      q: c.a2 / (c.a2 + c.b2),
    },
  ]
})
const media = (f: (p: (typeof pares)[number]) => number) =>
  pares.reduce((t, p) => t + f(p), 0) / pares.length
const mp = media((c) => c.p)
const mq = media((c) => c.q)
const correlacao =
  media((c) => (c.p - mp) * (c.q - mq)) /
  Math.sqrt(media((c) => (c.p - mp) ** 2) * media((c) => (c.q - mq) ** 2))

const pesoTotal = pares.reduce((t, p) => t + p.peso, 0)
const grupos = Array.from({ length: 5 }, () => ({ peso: 0, f: 0, g: 0 }))
let acumulado = 0
for (const p of pares.sort((x, y) => x.faltava - y.faltava)) {
  const g = grupos[Math.min(4, Math.floor((5 * acumulado) / pesoTotal))]
  acumulado += p.peso
  g.peso += p.peso
  g.f += p.peso * p.faltava
  g.g += p.peso * p.ganho
}

// ---------- Onde os brancos e nulos foram para Lula, e em que urna ----------
const criterios: Record<Criterio, (cidade: string) => number | undefined> = {
  queda: (k) => {
    const [x, y] = [cidades[0].get(k), cidades[1].get(k)]
    return x && y && x.a1 / x.aptos[0] - y.a1 / y.aptos[0]
  },
  forca: (k) => {
    const y = cidades[1].get(k)
    return y && y.a1 / y.aptos[0]
  },
  protesto: (k) => {
    const [x, y] = [cidades[0].get(k), cidades[1].get(k)]
    return x && y && y.bn1 / y.aptos[0] - x.bn1 / x.aptos[0]
  },
}

const saida: Transferencia = {
  anos,
  correlacao,
  volta: grupos.map((g) => ({ faltava: g.f / g.peso, ganho: g.g / g.peso })),
  onde: {
    queda: porGrupo(secoes2026, criterios.queda),
    forca: porGrupo(secoes2026, criterios.forca),
    protesto: porGrupo(secoes2026, criterios.protesto),
  },
  urnas: porUrna(secoes2026),
}
await writeFile(
  'src/config/transferencia.json',
  `${JSON.stringify(saida, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v), 2)}\n`,
)
for (const a of anos) {
  console.log(a.ano, a.secoes, a.turnos)
  for (const o of a.origens)
    console.log(
      o.nome.padEnd(22),
      o.votos,
      ...[o.a, o.b].map((f) =>
        f
          .map((n) => n.toFixed(1))
          .join('–')
          .padStart(12),
      ),
    )
}
console.log({ cidades: pares.length, correlacao, volta: saida.volta })
console.log(saida.onde, saida.urnas)
