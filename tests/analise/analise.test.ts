import { describe, expect, test } from 'bun:test'
import {
  disponiveis,
  percentuais,
  regressao,
  salto,
  trocaMinima,
  type Votacao,
} from '../../src/lib/analise'

const v = (p: Partial<Votacao>): Votacao => ({
  a1: 0,
  b1: 0,
  outros1: 0,
  bn1: 0,
  a2: 0,
  b2: 0,
  bn2: 0,
  ...p,
})

describe('troca mínima de votos entre os turnos', () => {
  test('40/35/25 que vira 4/96: b ganhou além do que havia', () => {
    const c = v({ a1: 400, b1: 350, outros1: 250, a2: 40, b2: 960 })
    expect(salto(c, 'b')).toBeCloseTo(61)
    expect(disponiveis(c)).toBe(250)
    expect(trocaMinima(c, 'b')).toBe(360)
    expect(trocaMinima(c, 'a')).toBe(0)
  })

  test('herdar todos os votos dos demais não conta como troca', () => {
    const c = v({ a1: 400, b1: 350, outros1: 250, a2: 400, b2: 600 })
    expect(trocaMinima(c, 'b')).toBe(0)
  })

  test('novos votantes e queda de brancos e nulos são disponíveis', () => {
    const c = v({ a1: 100, b1: 100, bn1: 30, a2: 140, b2: 100, bn2: 10 })
    // 230 votantes → 250: 20 novos + 20 brancos/nulos a menos
    expect(disponiveis(c)).toBe(40)
    expect(trocaMinima(c, 'a')).toBe(0)
  })

  test('a régua é a mesma para os dois lados', () => {
    const c = v({ a1: 300, b1: 200, outros1: 50, bn1: 9, a2: 180, b2: 370 })
    const espelho = v({
      a1: 200,
      b1: 300,
      outros1: 50,
      bn1: 9,
      a2: 370,
      b2: 180,
    })
    expect(trocaMinima(c, 'b')).toBe(trocaMinima(espelho, 'a'))
    expect(salto(c, 'b')).toBeCloseTo(salto(espelho, 'a'))
  })

  test('lugar sem votos não divide por zero', () => {
    expect(percentuais(v({})).a2).toBe(0)
  })
})

test('regressão recupera os coeficientes', () => {
  const X = [
    [1, 0, 2],
    [1, 1, 0],
    [1, 2, 5],
    [1, 3, 1],
  ]
  const b = regressao(
    X,
    X.map(([, x, z]) => 3 + 2 * x - z),
    [1, 5, 2, 1],
  )
  expect(b[0]).toBeCloseTo(3)
  expect(b[1]).toBeCloseTo(2)
  expect(b[2]).toBeCloseTo(-1)
})
