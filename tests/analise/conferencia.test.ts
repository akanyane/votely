import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import conferencia from '@/config/conferencia.json'
import { diferencas } from '@/lib/conferencia'

const votos = (v: Record<string, number>) => new Map(Object.entries(v))

describe('diferencas()', () => {
  const oficial = votos({ '13': 100, '22': 90, '95': 3, '96': 4 })
  test('iguais, em qualquer ordem', () => {
    expect(
      diferencas(votos({ '96': 4, '95': 3, '22': 90, '13': 100 }), oficial),
    ).toEqual([])
  })
  test('pega um voto trocado de lado mesmo com o total igual', () => {
    expect(
      diferencas(votos({ '13': 99, '22': 91, '95': 3, '96': 4 }), oficial),
    ).toEqual([
      ['13', 99, 100],
      ['22', 91, 90],
    ])
  })
  test('pega votável que só existe em uma das fontes', () => {
    expect(
      diferencas(votos({ '13': 100, '22': 90, '95': 3 }), oficial),
    ).toEqual([['96', 0, 4]])
  })
})

test('conferencia.json cobre as mesmas seções e votos da análise', () => {
  const d = JSON.parse(readFileSync('public/data/turnos.json', 'utf8'))
  expect(conferencia.map((c) => [c.turno, c.comparadas, c.votos])).toEqual(
    d.conferencia.map((c: { turno: number; secoes: number; votos: number }) => [
      c.turno,
      c.secoes,
      c.votos,
    ]),
  )
  for (const c of conferencia)
    expect(c.iguais + c.diferentes.length).toBe(c.comparadas)
})
