// Quadro de exemplo: a semana de um time de produto. As chaves de ordem saem do mesmo gerador
// que o app usa, então o exemplo já nasce no formato real.
import { varias } from '../dominio/ordem.ts'
import type { Cartao, Coluna, Etiqueta, Pessoa, Quadro } from '../dominio/tipos.ts'

export const PESSOAS: Pessoa[] = [
  { id: 'ana', nome: 'Ana Ribeiro', cor: '#b4441f' },
  { id: 'bruno', nome: 'Bruno Lima', cor: '#1f6f8b' },
  { id: 'carla', nome: 'Carla Souza', cor: '#6b4fb3' },
  { id: 'diego', nome: 'Diego Alves', cor: '#2f7a3f' },
]

export const ETIQUETAS: Etiqueta[] = [
  { id: 'bug', nome: 'Bug', cor: '#c0392b' },
  { id: 'front', nome: 'Front', cor: '#2563c9' },
  { id: 'api', nome: 'API', cor: '#7c3aed' },
  { id: 'design', nome: 'Design', cor: '#b45309' },
  { id: 'urgente', nome: 'Urgente', cor: '#be185d' },
]

const COLUNAS: Coluna[] = [
  { id: 'fazer', titulo: 'A fazer', limiteWip: null },
  { id: 'fazendo', titulo: 'Fazendo', limiteWip: 3 },
  { id: 'revisao', titulo: 'Revisão', limiteWip: 2 },
  { id: 'feito', titulo: 'Feito', limiteWip: null },
]

type Semente = [titulo: string, etiquetas: string[], responsavel: string | null]

const SEMENTES: Record<string, Semente[]> = {
  fazer: [
    ['Filtro de pedidos por data na listagem', ['front'], 'bruno'],
    ['Paginação por cursor no endpoint de pedidos', ['api'], 'diego'],
    ['Estado vazio da tela de relatórios', ['design', 'front'], 'carla'],
    ['Botão de exportar some no Safari', ['bug', 'front'], null],
    ['Revisar textos do e-mail de boas-vindas', [], 'ana'],
  ],
  fazendo: [
    ['Login com código por e-mail', ['front', 'api'], 'ana'],
    ['Total do carrinho arredonda errado', ['bug', 'urgente'], 'diego'],
    ['Tela de planos no celular', ['design'], 'carla'],
  ],
  revisao: [['Cache dos relatórios no servidor', ['api'], 'bruno']],
  feito: [
    ['Trocar a fonte do painel', ['design'], 'carla'],
    ['Corrigir fuso horário dos agendamentos', ['bug', 'api'], 'diego'],
    ['Atalho Ctrl+K pra busca', ['front'], 'bruno'],
  ],
}

export function quadroDeExemplo(): Quadro {
  const cartoes: Record<string, Cartao> = {}
  let n = 1
  for (const coluna of COLUNAS) {
    const sementes = SEMENTES[coluna.id] ?? []
    const chaves = varias(null, null, sementes.length)
    sementes.forEach(([titulo, etiquetas, responsavel], i) => {
      const id = `c${n++}`
      cartoes[id] = { id, titulo, etiquetas, responsavel, colunaId: coluna.id, ordem: chaves[i]! }
    })
  }
  return { colunas: COLUNAS.map((c) => ({ ...c })), cartoes }
}
