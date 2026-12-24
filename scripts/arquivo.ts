/**
 * Cópia fixa dos resultados, para o site não depender do TSE nem de banco.
 *
 * - Cargos por estado e % apurado das cidades: arquivos de divulgação do TSE;
 * - votos por cidade: votacao_candidato_munzona e detalhe_votacao_munzona do
 *   Portal de Dados Abertos.
 *
 * O histórico da apuração (historico-*.json) não sai daqui: o TSE não o
 * publica. Foi gravado pelo Votely durante a apuração e copiado uma vez.
 *
 * Uso: bun run arquivo [--manter-zips]
 * Saída: public/resultados/t<turno>/*.json
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  CargoLive,
  MapaCidades,
  VotosMunicipios,
} from '../src/lib/live/tipos'
import { UFS } from '../src/lib/votely'
import { baixar, campos, linhas, recursos } from './lib/dadosAbertos'
import { mapaPresidente, resultadoLive } from './tse/live'
import { apuracaoMunicipios } from './tse/municipios'

process.env.TSE_AMBIENTE = 'oficial'

const DIR = '.cache/analise'
const SAIDA = 'public/resultados'
/** Quantos candidatos cada cidade guarda (o que o mapa mostra) */
const POR_CIDADE = 5
const TURNOS = [1, 2] as const
const CARGO: Record<string, CargoLive> = {
  '1': 'pres',
  '3': 'gov',
  '5': 'sen',
  '6': 'depfed',
  '7': 'depest',
  '8': 'depest',
}

async function gravar(turno: 1 | 2, nome: string, dados: unknown) {
  await writeFile(
    join(SAIDA, `t${turno}`, `${nome}.json`),
    JSON.stringify(dados),
  )
}

await Promise.all(
  TURNOS.map((t) => mkdir(join(SAIDA, `t${t}`), { recursive: true })),
)

// ---------- cargos ----------
const brasil = new Map<number, Awaited<ReturnType<typeof resultadoLive>>>()
for (const turno of TURNOS) {
  const alvos: [CargoLive, (typeof UFS)[number][0] | 'br'][] = [
    ['pres', 'br'],
    ...UFS.flatMap(([uf]) =>
      (turno === 1
        ? (['gov', 'sen', 'depfed', 'depest'] as const)
        : (['gov'] as const)
      ).map((c): [CargoLive, typeof uf] => [c, uf]),
    ),
  ]
  await Promise.all(
    alvos.map(async ([cargo, abr]) => {
      const r = await resultadoLive(cargo, abr, turno)
      const valido =
        r.estado === 'ok'
          ? r.dados.final && !r.dados.simulado
          : r.estado === 'sem_segundo_turno'
      if (!valido) throw new Error(`${cargo} ${abr} t${turno}: ${r.estado}`)
      if (abr === 'br') brasil.set(turno, r)
      await gravar(turno, `${cargo}-${abr}`, r)
    }),
  )
  const mapa = await mapaPresidente(turno)
  if (mapa.estado !== 'ok' || mapa.dados.length !== UFS.length)
    throw new Error(`mapa t${turno} incompleto`)
  await gravar(turno, 'mapa', mapa)
  await Promise.all(
    UFS.map(async ([uf]) => {
      const r = await apuracaoMunicipios(uf, turno)
      if (r.estado !== 'ok')
        throw new Error(`cidades ${uf} t${turno}: ${r.estado}`)
      await gravar(turno, `apuracao-${uf}`, r)
    }),
  )
  console.log(`${turno}º turno: ${alvos.length} arquivos de cargo`)
}

// ---------- votos por cidade ----------
const lista = await recursos('resultados-2026')
async function obter(nome: string) {
  const url = lista.find((r) => r.url.endsWith(`/${nome}.zip`))?.url
  if (!url) throw new Error(`${nome} não achado no portal`)
  const zip = join(DIR, `${nome}.zip`)
  await baixar(url, zip)
  return zip
}
await mkdir(DIR, { recursive: true })
const zipVotos = await obter('votacao_candidato_munzona_2026')
const zipDetalhe = await obter('detalhe_votacao_munzona_2026')

type Cand = { sq: string; nome: string; partido: string; numero: string }
const cands = new Map<string, Cand>()
/** turno|cargo|uf|cidade → votos por candidato e total de votos a candidatos e partidos */
const cidades = new Map<
  string,
  { votos: Map<string, number>; concorrentes: number }
>()

async function* ler(zip: string, csv: string) {
  let col: Record<string, number> = {}
  // O filtro só precisa deixar passar tudo: todo registro tem o ano
  for await (const l of linhas(zip, csv, ';2026;')) {
    const f = campos(l)
    if (f[0] === 'DT_GERACAO') {
      col = Object.fromEntries(f.map((n, i) => [n, i]))
      continue
    }
    const v = (n: string) => f[col[n]]
    const cargo = CARGO[v('CD_CARGO')]
    if (!cargo || v('SG_UF') === 'ZZ') continue
    const k = [
      v('NR_TURNO'),
      cargo,
      v('SG_UF'),
      v('CD_MUNICIPIO').padStart(5, '0'),
    ].join('|')
    let c = cidades.get(k)
    if (!c) {
      c = { votos: new Map(), concorrentes: 0 }
      cidades.set(k, c)
    }
    yield { v, c }
  }
}
for await (const { v, c } of ler(
  zipVotos,
  'votacao_candidato_munzona_2026_BRASIL.csv',
)) {
  const sq = v('SQ_CANDIDATO')
  if (!cands.has(sq))
    cands.set(sq, {
      sq,
      nome: v('NM_URNA_CANDIDATO'),
      partido: v('SG_PARTIDO'),
      numero: v('NR_CANDIDATO'),
    })
  c.votos.set(sq, (c.votos.get(sq) ?? 0) + Number(v('QT_VOTOS_NOMINAIS')))
}
// Mesmo divisor da divulgação do TSE: inclui os votos anulados e sub judice
for await (const { v, c } of ler(
  zipDetalhe,
  'detalhe_votacao_munzona_2026_BRASIL.csv',
))
  c.concorrentes += Number(v('QT_VOTOS_CONCORRENTES'))

const pct = (n: number, d: number) => (d ? Math.round((1e4 * n) / d) / 100 : 0)
const porArquivo = new Map<string, VotosMunicipios>()
const mapas = new Map<number, MapaCidades>()
for (const t of TURNOS) {
  const br = brasil.get(t)
  if (br?.estado !== 'ok') throw new Error('sem resultado nacional')
  mapas.set(t, {
    geradoEm: br.dados.geradoEm,
    simulado: false,
    pctBrasil: br.dados.secoes.pct,
    totalizadoEm: br.dados.totalizadoEm,
    candidatos: br.dados.candidatos.map(({ sq, nome, partido, numero }) => ({
      sq,
      nome,
      partido,
      numero,
    })),
    cidades: {},
  })
}
for (const [k, c] of cidades) {
  const [turno, cargo, uf, cd] = k.split('|')
  const top = [...c.votos].sort((a, b) => b[1] - a[1]).slice(0, POR_CIDADE)
  const nome = `t${turno}/cidades-${cargo}-${uf}`
  let arq = porArquivo.get(nome)
  if (!arq) {
    arq = { candidatos: {}, cidades: {} }
    porArquivo.set(nome, arq)
  }
  for (const [sq] of top) {
    const { nome: n, partido } = cands.get(sq) as Cand
    arq.candidatos[sq] = [n, partido]
  }
  arq.cidades[cd] = top.map(([sq, n]) => [sq, n, pct(n, c.concorrentes)])
  if (cargo === 'pres') {
    const m = mapas.get(Number(turno)) as MapaCidades
    const i = (sq?: string) => m.candidatos.findIndex((x) => x.sq === sq)
    const [a, b] = top
    m.cidades[cd] = [
      i(a?.[0]),
      pct(a?.[1] ?? 0, c.concorrentes),
      i(b?.[0]),
      pct(b?.[1] ?? 0, c.concorrentes),
      100,
    ]
  }
}
for (const [nome, arq] of porArquivo)
  await writeFile(join(SAIDA, `${nome}.json`), JSON.stringify(arq))
for (const t of TURNOS) await gravar(t, 'mapa-cidades', mapas.get(t))
if (!process.argv.includes('--manter-zips'))
  await Promise.all([rm(zipVotos), rm(zipDetalhe)])
console.log(
  `${porArquivo.size} arquivos de cidades · ${TURNOS.map((t) => Object.keys(mapas.get(t)?.cidades ?? {}).length).join(' e ')} cidades no mapa`,
)
