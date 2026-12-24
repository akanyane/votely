import { expect, test } from 'bun:test'
import resultado from '@/config/resultado.json'
import dados from '@/config/transferencia.json'
import { acumular, ajustar, projetar, somasVazias } from '@/lib/transferencia'

test('projetar() devolve frações que somam 1', () => {
  expect(projetar([0.25, 0.25, 0.25, 0.25])).toEqual([0.25, 0.25, 0.25, 0.25])
  expect(projetar([2, 0, 0, -1])).toEqual([1, 0, 0, 0])
})

test('ajustar() recupera uma transferência conhecida', () => {
  const real = [
    [0.9, 0, 0.05, 0.05],
    [0.3, 0.5, 0.2, 0],
    [0, 0.1, 0, 0.9],
  ]
  const somas = somasVazias(3)
  for (let i = 1; i <= 200; i++) {
    const x = [
      50 + ((i * 37) % 101),
      20 + ((i * 53) % 67),
      30 + ((i * 29) % 83),
    ]
    acumular(
      somas,
      x,
      [0, 1, 2, 3].map((d) => x.reduce((t, v, o) => t + v * real[o][d], 0)),
    )
  }
  ajustar(somas).forEach((l, o) => {
    l.forEach((v, d) => {
      expect(v).toBeCloseTo(real[o][d], 4)
    })
  })
})

test('transferencia.json parte dos votos oficiais de 2026', () => {
  const a26 = dados.anos.find((a) => a.ano === 2026)
  expect(a26?.origens.slice(0, 2).map((o) => o.votos)).toEqual([
    resultado.a.v1,
    resultado.b.v1,
  ])
  for (const { origens } of dados.anos)
    for (const o of origens) {
      expect(o.a[0]).toBeLessThanOrEqual(o.a[1])
      expect(o.a[0] + o.b[0]).toBeLessThanOrEqual(100.01)
    }
})
