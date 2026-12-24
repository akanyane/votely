/**
 * Confere, seção por seção, o boletim de urna com a votação oficial de
 * presidente: cada candidato, brancos e nulos, nos dois turnos.
 *
 * Uso: bun run conferencia [--manter-zips]
 * Saída: src/config/conferencia.json (página /analise)
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  type ConferenciaTurno,
  diferencas,
  type VotosSecao,
} from '../src/lib/conferencia'
import { baixar, campos, linhas, recursos } from './lib/dadosAbertos'

const DIR = '.cache/analise'
const manter = process.argv.includes('--manter-zips')
/** 27 estados e o exterior (ZZ) */
const ARQUIVOS_POR_TURNO = 28

type Secao = { cidade: string; votos: VotosSecao }
type Linha = (coluna: string) => string

async function ler(zip: string, csv: string, usar: (v: Linha) => void) {
  let col: Record<string, number> = {}
  for await (const l of linhas(zip, csv, ';"Presidente";')) {
    const f = campos(l)
    if (f[0] === 'DT_GERACAO') {
      col = Object.fromEntries(f.map((n, i) => [n, i]))
      continue
    }
    usar((coluna) => {
      const i = col[coluna]
      if (i === undefined) throw new Error(`sem a coluna ${coluna} em ${csv}`)
      return f[i]
    })
  }
}

function somar(m: Map<string, Secao>, v: Linha, numero: string) {
  const k = `${v('SG_UF')}|${Number(v('CD_MUNICIPIO'))}|${Number(v('NR_ZONA'))}|${Number(v('NR_SECAO'))}`
  let s = m.get(k)
  if (!s) {
    s = { cidade: v('NM_MUNICIPIO'), votos: new Map() }
    m.set(k, s)
  }
  const n = Number(v('QT_VOTOS'))
  if (!Number.isInteger(n)) throw new Error(`votos inválidos em ${k}`)
  s.votos.set(numero, (s.votos.get(numero) ?? 0) + n)
}
const total = (s: Secao) => [...s.votos.values()].reduce((t, n) => t + n, 0)

await mkdir(DIR, { recursive: true })

// ---------- votação oficial ----------
const NOME = 'votacao_secao_2026_BR'
const urlOficial = (await recursos('resultados-2026')).find((r) =>
  r.url.endsWith(`/${NOME}.zip`),
)?.url
if (!urlOficial) throw new Error(`${NOME} não achado no portal`)
const zipOficial = join(DIR, `${NOME}.zip`)
await baixar(urlOficial, zipOficial)
const oficial = { 1: new Map<string, Secao>(), 2: new Map<string, Secao>() }
await ler(zipOficial, `${NOME}.csv`, (v) => {
  if (v('CD_CARGO') !== '1') return
  somar(oficial[v('NR_TURNO') === '1' ? 1 : 2], v, v('NR_VOTAVEL'))
})
console.log(`oficial: ${oficial[1].size} e ${oficial[2].size} seções`)

// ---------- boletins ----------
const bus = await recursos('resultados-2026-boletim-de-urna')
const turnos: ConferenciaTurno[] = []
for (const turno of [1, 2] as const) {
  const r: ConferenciaTurno = {
    turno,
    comparadas: 0,
    iguais: 0,
    votos: 0,
    diferentes: [],
    soNoBoletim: 0,
    soNoOficial: 0,
  }
  const arquivos = bus.filter(
    (x) => x.url.endsWith('.zip') && x.url.includes(`/bweb_${turno}t_`),
  )
  if (arquivos.length !== ARQUIVOS_POR_TURNO)
    throw new Error(`${turno}º turno: ${arquivos.length} arquivos de boletim`)
  for (const { url } of arquivos) {
    const nome = url.split('/').pop() as string
    const zip = join(DIR, nome)
    await baixar(url, zip)
    const boletins = new Map<string, Secao>()
    await ler(zip, nome.replace(/\.zip$/, '.csv'), (v) => {
      if (v('CD_CARGO_PERGUNTA') !== '1') return
      const tipo = v('DS_TIPO_VOTAVEL')
      somar(
        boletins,
        v,
        tipo === 'Branco' ? '95' : tipo === 'Nulo' ? '96' : v('NR_VOTAVEL'),
      )
    })
    for (const [k, b] of boletins) {
      const o = oficial[turno].get(k)
      if (!o) {
        if (total(b) > 0) r.soNoBoletim++
        continue
      }
      oficial[turno].delete(k)
      r.comparadas++
      r.votos += total(b)
      const votos = diferencas(b.votos, o.votos)
      if (!votos.length) {
        r.iguais++
        continue
      }
      const [uf, , zona, secao] = k.split('|')
      r.diferentes.push({
        uf,
        cidade: b.cidade,
        zona: Number(zona),
        secao: Number(secao),
        votos,
      })
    }
    if (!manter) await rm(zip)
    console.log(
      `${nome}: ${boletins.size} seções · ${r.diferentes.length} diferentes até aqui`,
    )
  }
  // O que sobrou na oficial não tem boletim
  for (const s of oficial[turno].values()) if (total(s) > 0) r.soNoOficial++
  turnos.push(r)
}
if (!manter) await rm(zipOficial)
await writeFile(
  'src/config/conferencia.json',
  `${JSON.stringify(turnos, null, 2)}\n`,
)
console.log(
  turnos.map((t) => ({ ...t, diferentes: t.diferentes.slice(0, 20) })),
)
