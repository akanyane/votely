import { createFileRoute } from '@tanstack/react-router'
import { PaginaAnalise } from '@/components/analise/PaginaAnalise'

const TITULO = 'Os números fecham? · 1º × 2º turno de 2026 · Votely'
const DESCRICAO =
  'Presidente no 1º e no 2º turno em cada cidade e seção do Brasil: saltos, trocas de voto e conferência dos boletins de urna, com dados do TSE.'
const URL = 'https://votely.akanyane.dev/analise'

export const Route = createFileRoute('/analise')({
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
  component: PaginaAnalise,
})
