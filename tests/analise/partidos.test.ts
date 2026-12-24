import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import type { CandidatoLive, StatusCandidato } from '@/lib/live/tipos'
import {
  doEstado,
  type EleitosPorPartido,
  somarEleitos,
  totalEleitos,
} from '@/lib/partidos'

const cand = (
  partido: string,
  status: StatusCandidato | null,
): CandidatoLive => ({
  sq: `${partido}-${status}`,
  numero: '1',
  nome: 'Fulano',
  partido,
  partidoNome: `Partido ${partido}`,
  agremiacao: null,
  votos: 10,
  pct: 1,
  status,
  emPosicao: false,
})

test('conta só eleitos, soma os estados e recorta por UF', () => {
  const ps = somarEleitos([
    { uf: 'SP', candidatos: [cand('PB', 'eleito'), cand('PC', 'suplente')] },
    {
      uf: 'RJ',
      candidatos: [
        cand('PA', 'eleito'),
        cand('PB', 'eleito'),
        cand('PA', 'segundo_turno'),
      ],
    },
  ])
  expect(ps.map((p) => [p.partido, p.eleitos.length])).toEqual([
    ['PB', 2],
    ['PA', 1],
  ])
  expect(doEstado(ps, 'SP').map((p) => p.partido)).toEqual(['PB'])
})

describe('public/resultados/partidos.json', () => {
  const d: EleitosPorPartido = JSON.parse(
    readFileSync('public/resultados/partidos.json', 'utf8'),
  )
  test('todas as vagas de 2026 preenchidas', () => {
    expect(totalEleitos(d.depfed)).toBe(513)
    expect(totalEleitos(d.sen)).toBe(54)
    expect(totalEleitos(d.gov)).toBe(27)
    expect(totalEleitos(d.depest)).toBe(1059)
  })
  test('ninguém repetido; um governador e dois senadores por estado', () => {
    for (const casa of Object.values(d)) {
      const sqs = casa.flatMap((p) => p.eleitos.map(([, sq]) => sq))
      expect(new Set(sqs).size).toBe(sqs.length)
    }
    const porUf = (c: 'gov' | 'sen') =>
      Object.values(
        Object.groupBy(
          d[c].flatMap((p) => p.eleitos),
          ([uf]) => uf,
        ),
      ).map((l) => l?.length)
    expect(porUf('gov')).toEqual(Array(27).fill(1))
    expect(porUf('sen')).toEqual(Array(27).fill(2))
  })
})
