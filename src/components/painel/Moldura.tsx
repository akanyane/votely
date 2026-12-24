import type { ReactNode } from 'react'

/** Fundo e largura das páginas do arquivo, no estilo do painel */
export function Moldura({ children }: { children: ReactNode }) {
  return (
    <div className="painel relative min-h-screen overflow-x-hidden">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(1000px 520px at 6% -12%, rgba(59,130,246,0.13), transparent 60%), radial-gradient(1000px 520px at 94% -12%, rgba(16,185,129,0.10), transparent 60%)',
        }}
      />
      <div className="relative z-[1] mx-auto flex max-w-[1240px] flex-col gap-4 px-[clamp(16px,3vw,36px)] pt-[22px] pb-12">
        {children}
      </div>
    </div>
  )
}
