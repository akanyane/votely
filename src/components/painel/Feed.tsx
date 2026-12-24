import type { Evento, TagEvento } from '@/lib/painel/dados'
import { Cabeca, Cartao, hora } from './partes'

const COR_TAG: Record<TagEvento, [string, string]> = {
  VIRADA: ['rgba(245,181,74,0.14)', '#F5B54A'],
  NACIONAL: ['rgba(59,130,246,0.15)', '#93C5FD'],
}

/** 04 · Linha do tempo da apuração */
export function Feed({ eventos }: { eventos: Evento[] }) {
  return (
    <Cartao className="flex max-h-[700px] min-w-0 flex-[1_1_320px] flex-col gap-3.5 p-6">
      <Cabeca numero="04" rotulo="LINHA DO TEMPO" titulo="Como foi a apuração">
        <span className="f-mono text-[12px] text-[#8B90A3]">
          {eventos.length} {eventos.length === 1 ? 'evento' : 'eventos'}
        </span>
      </Cabeca>
      {eventos.length === 0 ? (
        <p className="text-[14px] text-[#8B90A3]">
          Não temos o registro desta apuração.
        </p>
      ) : (
        <ol className="-mx-2 flex flex-col overflow-x-hidden overflow-y-auto px-2 [mask-image:linear-gradient(180deg,#000_85%,transparent)]">
          {eventos.map((e) => {
            const [fundo, cor] = COR_TAG[e.tag]
            return (
              <li
                key={e.id}
                className="grid grid-cols-[54px_14px_minmax(0,1fr)] gap-2.5"
              >
                <span className="f-mono pt-3.5 text-[11px] text-[#8B90A3]">
                  {hora(e.t)}
                </span>
                <div className="relative flex justify-center">
                  <span className="absolute inset-y-0 w-px bg-white/[0.08]" />
                  <span
                    className="relative mt-4 size-[9px] rounded-full"
                    style={{
                      background: cor,
                      boxShadow: `0 0 0 3px #0D0F17, 0 0 10px ${cor}`,
                    }}
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-[5px] border-b border-white/[0.05] py-3">
                  <span
                    className="f-mono self-start rounded px-1.5 py-0.5 text-[10px] tracking-[0.08em]"
                    style={{ background: fundo, color: cor }}
                  >
                    {e.tag}
                  </span>
                  <span className="text-[14px] leading-[1.45] text-pretty text-[#E2E8F0]">
                    {e.texto}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </Cartao>
  )
}
