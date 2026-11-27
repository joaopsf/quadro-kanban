// Índice fracionário (a ideia do lexorank, na versão simples).
//
// Cada cartão guarda uma chave de texto e a coluna é ordenada pela chave. Pra pôr um cartão entre
// A e B basta gerar uma chave que fique entre as duas: só o cartão movido muda, o resto da coluna
// fica como está. Isso deixa o envio pro servidor pequeno e evita conflito com quem está mexendo
// em outro cartão da mesma coluna ao mesmo tempo.
//
// A chave é lida como a parte depois da vírgula de um número na base 62: "V" é 0,5; "8" é ~0,13.
// Regras que mantêm tudo funcionando:
//   - nunca termina em "0" (sempre sobra espaço antes dela);
//   - a comparação é por código do caractere (a < b), nunca localeCompare, que ordena diferente.

export const DIGITOS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

export function comparar(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function chaveValida(chave: string): boolean {
  if (chave === '' || chave.endsWith('0')) return false
  for (const c of chave) if (!DIGITOS.includes(c)) return false
  return true
}

/** Chave entre `antes` e `depois`. `null` quer dizer "começo da coluna" e "fim da coluna". */
export function entre(antes: string | null, depois: string | null): string {
  const a = antes ?? ''
  if (a !== '' && !chaveValida(a)) throw new Error(`Chave inválida: "${a}"`)
  if (depois !== null && !chaveValida(depois)) throw new Error(`Chave inválida: "${depois}"`)
  if (depois !== null && comparar(a, depois) >= 0) throw new Error(`"${a}" precisa vir antes de "${depois}"`)
  return meio(a, depois)
}

function meio(a: string, b: string | null): string {
  if (b !== null) {
    // Prefixo comum fica igual; a conta é feita só no que sobra.
    let n = 0
    while ((a[n] ?? '0') === b[n]) n++
    if (n > 0) return b.slice(0, n) + meio(a.slice(n), b.slice(n))
  }
  const da = a ? DIGITOS.indexOf(a[0]!) : 0
  const db = b !== null ? DIGITOS.indexOf(b[0]!) : DIGITOS.length
  if (db - da > 1) return DIGITOS[Math.round((da + db) / 2)]!
  // Dígitos vizinhos: não cabe nada no meio com um caractere só.
  if (b !== null && b.length > 1) return b.slice(0, 1)
  return DIGITOS[da]! + meio(a.slice(1), null)
}

/** `n` chaves espalhadas entre `antes` e `depois`, em ordem. Divide ao meio pra manter as chaves curtas. */
export function varias(antes: string | null, depois: string | null, n: number): string[] {
  if (n <= 0) return []
  const m = entre(antes, depois)
  const esquerda = Math.floor((n - 1) / 2)
  return [...varias(antes, m, esquerda), m, ...varias(m, depois, n - 1 - esquerda)]
}
