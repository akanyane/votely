import { fmtPct } from '@/lib/live/formato'
import type { ResultadoCargo } from '@/lib/live/tipos'

/** Texto para o WhatsApp, com a data para ninguém tomar por apuração nova */
export function textoCompartilhar(titulo: string, r: ResultadoCargo): string {
  const data = new Date(r.totalizadoEm ?? r.geradoEm).toLocaleDateString(
    'pt-BR',
    { timeZone: 'America/Sao_Paulo' },
  )

  const linhas =
    r.cargo === 'depfed' || r.cargo === 'depest'
      ? r.cadeiras.map(
          (c) =>
            `${c.nome}: ${c.cadeiras} ${c.cadeiras === 1 ? 'cadeira' : 'cadeiras'}`,
        )
      : r.candidatos
          .slice(0, 5)
          .map((c, i) => `${i + 1}º ${c.nome} (${c.partido}) ${fmtPct(c.pct)}`)

  return [
    `${titulo}${r.turno === 2 ? ' (2º turno)' : ''}`,
    `Resultado final das Eleições 2026 (${data}).`,
    '',
    ...linhas,
    '',
    'Fonte: TSE · via Votely',
    `https://votely.akanyane.dev${r.turno === 2 ? '/live' : '/live/1-turno'}`,
  ].join('\n')
}

export function abrirWhatsApp(texto: string) {
  window.open(
    `https://wa.me/?text=${encodeURIComponent(texto)}`,
    '_blank',
    'noopener',
  )
}
