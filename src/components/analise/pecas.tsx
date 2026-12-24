import type { ReactNode } from 'react'
import { num } from '@/components/painel/partes'
import { cn } from '@/lib/utils'

/** Peças comuns às partes da página /analise */
export const TEXTO = 'm-0 max-w-[820px] text-[15px] text-pretty text-[#B4B8C7]'

export function Tabela({
  colunas,
  largura,
  children,
}: {
  colunas: string[]
  largura?: string
  children: ReactNode
}) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-[14px]', largura)}>
        <thead>
          <tr className="text-[12px] text-[#8B90A3]">
            {colunas.map((c, i) => (
              <th
                key={c}
                className={cn(
                  'py-2 font-medium whitespace-nowrap',
                  i ? 'pl-4 text-right' : 'text-left',
                )}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function Linha({
  titulo,
  sub,
  celulas,
}: {
  titulo: string
  sub?: string
  celulas: ReactNode[]
}) {
  return (
    <tr className="border-t border-white/[0.06]">
      <th scope="row" className="py-2.5 text-left font-medium">
        {titulo}
        {sub && (
          <span className="block text-[12px] font-normal text-[#8B90A3]">
            {sub}
          </span>
        )}
      </th>
      {celulas.map((c, i) => (
        <td
          // biome-ignore lint/suspicious/noArrayIndexKey: colunas fixas
          key={i}
          className="py-2.5 pl-4 text-right whitespace-nowrap tabular-nums"
        >
          {c}
        </td>
      ))}
    </tr>
  )
}

export function Mais({
  mostrados,
  total,
  onMais,
}: {
  mostrados: number
  total: number
  onMais: () => void
}) {
  if (!total) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#8B90A3]">
      {num(mostrados)} de {num(total)}
      {mostrados < total && (
        <button
          type="button"
          onClick={onMais}
          className="min-h-11 cursor-pointer rounded-[10px] border border-white/10 bg-white/[0.03] px-4 text-[14px] font-medium text-[#F4F5F8] hover:bg-white/[0.08]"
        >
          Mostrar mais
        </button>
      )}
    </div>
  )
}

export const Titulo = ({ children }: { children: ReactNode }) => (
  <h3 className="m-0 text-[17px] font-bold text-pretty">{children}</h3>
)

export const Fonte = ({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-[#67E8F9]">
    {children}
  </a>
)
