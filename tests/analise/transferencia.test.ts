import { expect, test } from 'bun:test'
import resultado from '@/config/resultado.json'
import dados from '@/config/transferencia.json'
import {
  acumular,
  ajustar,
  projetar,
  regredirNoGrupo,
  somasVazias,
} from '@/lib/transferencia'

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

test('regredirNoGrupo() acha o efeito mesmo com cidades bem diferentes', () => {
  // y = nível da cidade + 0,5·x1 + 0,02·x2, com um ruído que se cancela
  const obs = ['a', 'b', 'c', 'd'].flatMap((grupo, c) =>
    Array.from({ length: 16 }, (_, i) => {
      const x = [(i % 4) / 10 + c / 5, Number(i % 8 >= 4)]
      const ruido = i < 8 ? 0.001 : -0.001
      return { grupo, peso: 100, x, y: c + 0.5 * x[0] + 0.02 * x[1] + ruido }
    }),
  )
  const { b, erro } = regredirNoGrupo(obs)
  expect(b[0]).toBeCloseTo(0.5, 6)
  expect(b[1]).toBeCloseTo(0.02, 6)
  for (const e of erro) expect(e).toBeLessThan(0.001)
})

test('onde e urnas cobrem os três critérios e os modelos', () => {
  for (const g of Object.values(dados.onde)) {
    expect(g).toHaveLength(6)
    const m = g.map((x) => x.media)
    expect(m).toEqual([...m].sort((x, y) => x - y))
  }
  expect(dados.urnas.map((u) => u.modelo)).toEqual(['2013', '2015', '2022'])
})
