import { createFileRoute } from '@tanstack/react-router'
import { PaginaInicial } from '@/components/arquivo/PaginaInicial'

export const Route = createFileRoute('/')({
  component: PaginaInicial,
})
