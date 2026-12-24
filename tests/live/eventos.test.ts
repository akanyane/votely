import { expect, test } from 'bun:test'
import type { ResultadoCargo } from '@/lib/live/tipos'
import { duelo, eventosDoHistorico } from '@/lib/painel/dados'

test('linha do tempo usa o % real e põe a virada antes do marco', () => {
  const d = duelo({
    candidatos: [
      { numero: '13', nome: 'FULANO' },
      { numero: '22', nome: 'BELTRANO' },
    ],
  } as ResultadoCargo)
  if (!d) throw new Error('sem duelo')
  const ev = eventosDoHistorico(
    [
      { t: 1, p: 12.4, a: 49, b: 51, votos: 1 },
      { t: 2, p: 67.06, a: 51, b: 49, votos: 2 },
    ],
    d,
  )
  expect(ev.map((e) => e.texto)).toEqual([
    '12% das urnas apuradas: Beltrano à frente por 2,00 p.p.',
    'Fulano passou Beltrano com 67,06% das urnas apuradas.',
    '67% das urnas apuradas: Fulano à frente por 2,00 p.p.',
  ])
})
