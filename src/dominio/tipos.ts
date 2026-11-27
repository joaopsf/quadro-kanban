// Formato dos dados do quadro. Tudo serializável: vai pro localStorage e pelo BroadcastChannel.

/** Quem escreveu por último. Serve pra duas abas mexendo no mesmo cartão terminarem iguais. */
export interface Carimbo {
  t: number
  aba: string
}

export interface Pessoa {
  id: string
  nome: string
  cor: string
}

export interface Etiqueta {
  id: string
  nome: string
  cor: string
}

export interface Coluna {
  id: string
  titulo: string
  /** Máximo de cartões em andamento. `null` é sem limite. */
  limiteWip: number | null
  carimbo?: Carimbo
}

export interface DadosCartao {
  titulo: string
  etiquetas: string[]
  responsavel: string | null
}

export interface Cartao extends DadosCartao {
  id: string
  colunaId: string
  /** Chave do índice fracionário (ver dominio/ordem.ts). */
  ordem: string
  /**
   * Último carimbo de cada parte do cartão. Posição e dados são separados: senão uma edição
   * de título mais nova faria a outra aba ignorar um movimento mais velho que ela ainda não tinha visto.
   */
  carimbos?: { posicao?: Carimbo; dados?: Carimbo }
}

export interface Quadro {
  colunas: Coluna[]
  cartoes: Record<string, Cartao>
}

export interface Posicao {
  colunaId: string
  ordem: string
}

export interface Movimento {
  cartaoId: string
  de: Posicao
  para: Posicao
}

// Toda mudança no quadro é uma operação. Ela sabe se aplicar e gerar o próprio inverso,
// e é a mesma coisa que vai pra API, pro histórico e pras outras abas.
export type Mudanca =
  | { tipo: 'mover'; movimentos: Movimento[] }
  | { tipo: 'editar'; cartaoId: string; antes: DadosCartao; depois: DadosCartao }
  | { tipo: 'criar'; cartao: Cartao }
  | { tipo: 'remover'; cartao: Cartao }
  | { tipo: 'limite'; colunaId: string; antes: number | null; depois: number | null }

export type Operacao = Mudanca & { id: string; carimbo: Carimbo }
