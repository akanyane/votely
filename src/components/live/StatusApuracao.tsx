import { InfoIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { turnoAtual } from '@/config/election'
import { fmtPct } from '@/lib/live/formato'
import type { ResultadoCargo } from '@/lib/live/tipos'
import { Barra, Chip } from './partes'

export function StatusApuracao({
  resultado: r,
}: {
  resultado: ResultadoCargo
}) {
  const data = new Date(r.totalizadoEm ?? r.geradoEm).toLocaleDateString(
    'pt-BR',
    { timeZone: 'America/Sao_Paulo' },
  )

  // O status fica fixo no topo: elementos rolados para a tela (por foco de
  // teclado ou âncora) precisam parar abaixo dele, e não escondidos atrás.
  const fixoRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = fixoRef.current
    if (!el) return
    const raiz = document.documentElement
    const obs = new ResizeObserver(() => {
      raiz.style.scrollPaddingTop = `${el.offsetHeight + 12}px`
    })
    obs.observe(el)
    return () => {
      obs.disconnect()
      raiz.style.scrollPaddingTop = ''
    }
  }, [])
  const pct = fmtPct(r.secoes.pct)

  return (
    <div ref={fixoRef} className="sticky top-0 z-10 bg-background pb-3">
      <section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card px-[18px] py-4">
        {r.turno === 2 && (
          <Chip className="self-start">{turnoAtual(r.turno).rotulo}</Chip>
        )}
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="text-[40px] leading-[1.05] font-bold tracking-[-0.01em] tabular-nums">
            {pct}
          </span>
          <span className="text-[19px] font-bold">das seções apuradas</span>
        </div>
        <Barra valor={r.secoes.pct} rotulo="Seções apuradas" alta />
        <div className="flex items-start gap-2 border-t border-border pt-2.5 text-[15px] text-muted-foreground">
          <InfoIcon
            className="mt-0.5 size-[18px] flex-none"
            strokeWidth={2.2}
          />
          <span>Resultado final, totalizado em {data}. Fonte: TSE.</span>
        </div>
      </section>
    </div>
  )
}
