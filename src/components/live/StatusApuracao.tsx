import { turnoAtual } from '@/config/election'
import { fmtNum } from '@/lib/live/formato'
import type { ResultadoCargo } from '@/lib/live/tipos'

/** De quando é o resultado e quantas seções ele cobre */
export function StatusApuracao({
  resultado: r,
}: {
  resultado: ResultadoCargo
}) {
  const data = new Date(r.totalizadoEm ?? r.geradoEm).toLocaleDateString(
    'pt-BR',
    { timeZone: 'America/Sao_Paulo' },
  )
  return (
    <section className="mb-4 flex flex-col gap-1 rounded-xl border border-border bg-card px-[18px] py-4">
      <strong className="text-[21px] font-extrabold">
        Resultado final · {turnoAtual(r.turno).rotulo}
      </strong>
      <span className="text-[16px] text-muted-foreground">
        {fmtNum(r.secoes.total)} seções, totalizadas em {data}. Fonte: TSE.
      </span>
    </section>
  )
}
