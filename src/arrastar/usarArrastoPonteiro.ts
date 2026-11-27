// Arrastar e soltar com Pointer Events, sem biblioteca. Um código só pra mouse, caneta e dedo.
//
// Como funciona:
//   - pointerdown só anota o começo. O arrasto começa depois de 5px no mouse ou depois de segurar
//     parado um instante no toque (antes disso o dedo rola a tela normalmente). A alça ⠿ arrasta na hora.
//   - Durante o arrasto, uma cópia do cartão segue o ponteiro e o cartão original fica apagado no lugar.
//   - O alvo (coluna e posição) é recalculado a cada movimento e a cada quadro da rolagem automática,
//     lendo a posição real dos cartões: assim não importa se a coluna rolou ou se a tela mudou de tamanho.
//   - Soltar chama `aoSoltar`; Esc ou pointercancel cancelam.
import { onBeforeUnmount, type Ref } from 'vue'
import { colunaPorX, decidirInicio, ESPERA_TOQUE, indicePorAltura, velocidadeNaBorda, type Tipo } from './geometria.ts'

export interface OpcoesArrasto {
  /** Elemento que contém as colunas. */
  raiz: Ref<HTMLElement | null>
  /** Elemento que rola na horizontal (o trilho das colunas). */
  trilho: Ref<HTMLElement | null>
  aoIniciar(cartaoId: string): void
  aoMover(colunaId: string, indice: number): void
  aoSoltar(): void
  aoCancelar(): void
}

interface Gesto {
  cartaoId: string
  el: HTMLElement
  pointerId: number
  tipo: Tipo
  peloPuxador: boolean
  x0: number
  y0: number
  t0: number
  x: number
  y: number
  ativo: boolean
  dx: number
  dy: number
  fantasma: HTMLElement | null
  quadro: number
  espera: ReturnType<typeof setTimeout> | null
}

function engolirClique(e: MouseEvent) {
  e.stopPropagation()
  e.preventDefault()
}

export function usarArrastoPonteiro(o: OpcoesArrasto) {
  let g: Gesto | null = null

  function calcularAlvo() {
    if (!g || !o.raiz.value) return
    const colunas = [...o.raiz.value.querySelectorAll<HTMLElement>('[data-coluna-id]')]
    const faixas = colunas.map((c) => {
      const r = c.getBoundingClientRect()
      return { esquerda: r.left, direita: r.right }
    })
    const i = colunaPorX(faixas, g.x)
    const coluna = colunas[i]
    if (!coluna) return
    const id = g.cartaoId
    const meios = [...coluna.querySelectorAll<HTMLElement>('[data-cartao-id]')]
      .filter((c) => c.dataset.cartaoId !== id)
      .map((c) => {
        const r = c.getBoundingClientRect()
        return r.top + r.height / 2
      })
    o.aoMover(coluna.dataset.colunaId!, indicePorAltura(meios, g.y))
  }

  function criarFantasma(gesto: Gesto) {
    const r = gesto.el.getBoundingClientRect()
    const f = gesto.el.cloneNode(true) as HTMLElement
    f.removeAttribute('id')
    f.removeAttribute('data-cartao-id')
    f.setAttribute('aria-hidden', 'true')
    f.classList.add('fantasma')
    Object.assign(f.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, margin: '0' })
    document.body.appendChild(f)
    gesto.dx = gesto.x0 - r.left
    gesto.dy = gesto.y0 - r.top
    gesto.fantasma = f
  }

  function posicionarFantasma() {
    if (!g?.fantasma) return
    const r = g.el.getBoundingClientRect()
    // Desloca a partir de onde o cartão está agora (a coluna pode ter rolado) até o ponteiro.
    g.fantasma.style.left = '0px'
    g.fantasma.style.top = '0px'
    g.fantasma.style.width = `${r.width}px`
    g.fantasma.style.transform = `translate(${g.x - g.dx}px, ${g.y - g.dy}px) rotate(2deg)`
  }

  // Rolagem automática: enquanto o ponteiro está perto da borda, rola um pouco a cada quadro.
  function rolar() {
    if (!g?.ativo) return
    let rolou = false
    const trilho = o.trilho.value
    if (trilho && trilho.scrollWidth > trilho.clientWidth) {
      const r = trilho.getBoundingClientRect()
      const vx = velocidadeNaBorda(g.x, r.left, r.right)
      if (vx) {
        const antes = trilho.scrollLeft
        trilho.scrollLeft += vx
        rolou ||= trilho.scrollLeft !== antes
      }
    }
    const vy = velocidadeNaBorda(g.y, 0, window.innerHeight)
    if (vy && document.documentElement.scrollHeight > window.innerHeight) {
      const antes = window.scrollY
      window.scrollBy(0, vy)
      rolou ||= window.scrollY !== antes
    }
    if (rolou) calcularAlvo()
    g.quadro = requestAnimationFrame(rolar)
  }

  function iniciar() {
    if (!g || g.ativo) return
    g.ativo = true
    if (g.espera) clearTimeout(g.espera)
    if (g.tipo === 'touch') navigator.vibrate?.(8)
    criarFantasma(g)
    posicionarFantasma()
    document.body.classList.add('arrastando')
    o.aoIniciar(g.cartaoId)
    calcularAlvo()
    g.quadro = requestAnimationFrame(rolar)
  }

  function aoMover(e: PointerEvent) {
    if (!g || e.pointerId !== g.pointerId) return
    g.x = e.clientX
    g.y = e.clientY
    if (!g.ativo) {
      const d = decidirInicio(g.tipo, g.peloPuxador, Math.hypot(g.x - g.x0, g.y - g.y0), performance.now() - g.t0)
      if (d === 'desistir') return limpar()
      if (d === 'iniciar') iniciar()
      return
    }
    e.preventDefault()
    posicionarFantasma()
    calcularAlvo()
  }

  function aoSoltar(e: PointerEvent) {
    if (!g || e.pointerId !== g.pointerId) return
    if (g.ativo) {
      // O navegador ainda vai disparar um click no cartão: engole esse, senão o detalhe abriria.
      window.addEventListener('click', engolirClique, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', engolirClique, { capture: true }), 0)
      o.aoSoltar()
    }
    limpar()
  }

  function aoCancelarPonteiro(e: PointerEvent) {
    if (!g || e.pointerId !== g.pointerId) return
    if (g.ativo) o.aoCancelar()
    limpar()
  }

  function aoTecla(e: KeyboardEvent) {
    if (e.key === 'Escape' && g?.ativo) {
      e.preventDefault()
      o.aoCancelar()
      limpar()
    }
  }

  // Com o arrasto ativo no toque, o dedo não pode rolar a página. Precisa ser listener não passivo.
  function travarRolagem(e: TouchEvent) {
    if (g?.ativo) e.preventDefault()
  }

  function semMenu(e: Event) {
    if (g) e.preventDefault()
  }

  function limpar() {
    if (!g) return
    if (g.espera) clearTimeout(g.espera)
    cancelAnimationFrame(g.quadro)
    g.fantasma?.remove()
    document.body.classList.remove('arrastando')
    window.removeEventListener('pointermove', aoMover)
    window.removeEventListener('pointerup', aoSoltar)
    window.removeEventListener('pointercancel', aoCancelarPonteiro)
    window.removeEventListener('keydown', aoTecla, true)
    window.removeEventListener('touchmove', travarRolagem)
    window.removeEventListener('contextmenu', semMenu)
    g = null
  }

  /** Ligar no @pointerdown do cartão. */
  function comecar(e: PointerEvent, cartaoId: string) {
    if (g || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    const el = e.currentTarget as HTMLElement
    const tipo = (e.pointerType || 'mouse') as Tipo
    const agora = performance.now()
    g = {
      cartaoId,
      el,
      pointerId: e.pointerId,
      tipo,
      peloPuxador: !!(e.target as HTMLElement).closest('[data-puxador]'),
      x0: e.clientX,
      y0: e.clientY,
      t0: agora,
      x: e.clientX,
      y: e.clientY,
      ativo: false,
      dx: 0,
      dy: 0,
      fantasma: null,
      quadro: 0,
      espera: null,
    }
    // No toque, o arrasto começa segurando parado, mesmo sem mexer o dedo.
    if (tipo !== 'mouse' && !g.peloPuxador) {
      g.espera = setTimeout(() => {
        if (g && decidirInicio(g.tipo, false, Math.hypot(g.x - g.x0, g.y - g.y0), performance.now() - g.t0) === 'iniciar') iniciar()
      }, ESPERA_TOQUE)
    }
    window.addEventListener('pointermove', aoMover, { passive: false })
    window.addEventListener('pointerup', aoSoltar)
    window.addEventListener('pointercancel', aoCancelarPonteiro)
    window.addEventListener('keydown', aoTecla, true)
    window.addEventListener('touchmove', travarRolagem, { passive: false })
    window.addEventListener('contextmenu', semMenu)
  }

  onBeforeUnmount(limpar)

  return { comecar, arrastando: () => !!g?.ativo }
}
