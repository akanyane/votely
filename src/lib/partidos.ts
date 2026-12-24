/**
 * Eleitos de 2026 por partido, somando os 27 estados. Só conta quem o TSE
 * marca como eleito na totalização final. Gerado por scripts/partidos.ts em
 * public/resultados/partidos.json e lido pela página /partidos.
 */
import type { ResultadoCargo } from '@/lib/live/tipos'
import type { UF } from '@/lib/votely'

export const CASAS = {
  depfed: 'Câmara dos Deputados',
  sen: 'Senado',
  gov: 'Governadores',
  depest: 'Assembleias',
} as const

export type Casa = keyof typeof CASAS

/** [UF, sq, nome, votos, % dos votos válidos] */
export type Eleito = [UF, string, string, number, number]

export type EleitosPartido = {
  partido: string
  nome: string
  eleitos: Eleito[]
}

export type EleitosPorPartido = Record<Casa, EleitosPartido[]>

const ordenar = (ps: EleitosPartido[]) =>
  ps
    .filter((p) => p.eleitos.length > 0)
    .sort(
      (a, b) =>
        b.eleitos.length - a.eleitos.length ||
        a.partido.localeCompare(b.partido, 'pt-BR'),
    )

export function somarEleitos(
  resultados: (Pick<ResultadoCargo, 'candidatos'> & { uf: UF })[],
): EleitosPartido[] {
  const m = new Map<string, EleitosPartido>()
  for (const { uf, candidatos } of resultados)
    for (const c of candidatos) {
      if (c.status !== 'eleito') continue
      const p = m.get(c.partido) ?? {
        partido: c.partido,
        nome: c.partidoNome,
        eleitos: [],
      }
      p.eleitos.push([uf, c.sq, c.nome, c.votos, c.pct])
      m.set(c.partido, p)
    }
  return ordenar([...m.values()])
}

/** Recorta para um estado, mantendo a ordem por número de eleitos */
export const doEstado = (ps: EleitosPartido[], uf: UF | null) =>
  uf
    ? ordenar(
        ps.map((p) => ({
          ...p,
          eleitos: p.eleitos.filter(([u]) => u === uf),
        })),
      )
    : ps

export const totalEleitos = (ps: EleitosPartido[]) =>
  ps.reduce((t, p) => t + p.eleitos.length, 0)
