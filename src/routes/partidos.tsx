import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { PaginaPartidos } from '@/components/partidos/PaginaPartidos'
import { buscaLive } from '@/lib/live/busca'

const TITULO = 'Quantos cada partido elegeu em 2026 · Votely'
const DESCRICAO =
  'Deputados, senadores e governadores eleitos em 2026 por partido, no Brasil e em cada estado, com a lista de eleitos e dados oficiais do TSE.'
const URL = 'https://votely.akanyane.dev/partidos'

export const Route = createFileRoute('/partidos')({
  validateSearch: z.object({
    casa: z
      .enum(['depfed', 'sen', 'gov', 'depest'])
      .optional()
      .catch(undefined),
    uf: buscaLive.shape.uf,
  }),
  head: () => ({
    meta: [
      { title: TITULO },
      { name: 'description', content: DESCRICAO },
      { property: 'og:title', content: TITULO },
      { property: 'og:description', content: DESCRICAO },
      { property: 'og:url', content: URL },
    ],
    links: [{ rel: 'canonical', href: URL }],
  }),
  component: Partidos,
})

function Partidos() {
  const { casa, uf } = Route.useSearch()
  const navigate = useNavigate({ from: '/partidos' })
  return (
    <PaginaPartidos
      casa={casa ?? 'depfed'}
      uf={uf ?? null}
      onBusca={(b) =>
        navigate({
          search: (s) => ({
            ...s,
            ...b,
            uf: b.uf === undefined ? s.uf : (b.uf ?? undefined),
          }),
          replace: true,
          resetScroll: false,
        })
      }
    />
  )
}
