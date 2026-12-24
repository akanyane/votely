/**
 * Cache em memória dos arquivos do TSE, com deduplicação de chamadas
 * simultâneas. Se a busca falhar, devolve o último dado válido marcado como
 * desatualizado.
 */

export type Entrada<T> = {
  dados: T
  /** Versão do arquivo (idg ou data/hora de geração); nunca retrocede */
  versao: number
  etag: string | null
  /** Última vez que conseguimos um dado válido do TSE (ms) */
  obtidoEm: number
  /** Última vez que conferimos o TSE, com ou sem mudança (ms) */
  conferidoEm: number
}

export type Resultado<T> = {
  dados: T
  obtidoEm: number
  desatualizado: boolean
}

export type Buscador<T> = (
  anterior: Entrada<T> | null,
) => Promise<
  { dados: T; versao: number; etag: string | null } | 'nao_modificado'
>

const memoria = new Map<string, Entrada<unknown>>()
const emAndamento = new Map<string, Promise<Resultado<unknown>>>()

const fresco = (e: Entrada<unknown> | null | undefined, ttlMs: number) =>
  !!e && Date.now() - e.conferidoEm < ttlMs

const comoResultado = <T>(
  e: Entrada<T>,
  desatualizado: boolean,
): Resultado<T> => ({
  dados: e.dados,
  obtidoEm: e.obtidoEm,
  desatualizado,
})

export async function obterComCache<T>(
  chave: string,
  ttlMs: number,
  buscar: Buscador<T>,
): Promise<Resultado<T>> {
  const local = memoria.get(chave) as Entrada<T> | undefined
  if (fresco(local, ttlMs)) return comoResultado(local as Entrada<T>, false)

  const pendente = emAndamento.get(chave)
  if (pendente) return pendente as Promise<Resultado<T>>

  const p = (async (): Promise<Resultado<T>> => {
    let atual = local ?? null
    try {
      const r = await buscar(atual)
      const agora = Date.now()
      if (r === 'nao_modificado') {
        if (!atual) throw new Error('304 sem entrada anterior')
        atual = { ...atual, conferidoEm: agora }
      } else if (atual && r.versao < atual.versao) {
        // Arquivo mais antigo que o que já temos (geração dessincronizada)
        atual = { ...atual, conferidoEm: agora }
      } else {
        atual = { ...r, obtidoEm: agora, conferidoEm: agora }
      }
      memoria.set(chave, atual)
      return comoResultado(atual, false)
    } catch (e) {
      console.error(
        `[cache] falha ao atualizar ${chave}:`,
        e instanceof Error ? e.message : e,
      )
      if (atual) {
        // Continua servindo o último dado válido; tenta de novo no próximo ciclo
        return comoResultado(atual, true)
      }
      throw e
    }
  })()

  emAndamento.set(chave, p)
  try {
    return await p
  } finally {
    emAndamento.delete(chave)
  }
}

/** Só para testes */
export function _limparCache() {
  memoria.clear()
  emAndamento.clear()
}
