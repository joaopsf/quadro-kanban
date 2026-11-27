<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ETIQUETAS, PESSOAS } from '../dados/exemplo.ts'
import { cartoesDaColuna } from '../dominio/quadro.ts'
import { useQuadro } from '../estado/quadro.ts'
import Avatar from './Avatar.vue'
import Icone from './Icone.vue'

// Detalhes do cartão num <dialog> nativo: showModal já prende o foco, fecha no Esc e devolve o foco
// pra quem abriu. Mexer aqui gera uma operação "editar" que passa pelo mesmo caminho otimista do arrasto.
const props = defineProps<{ cartaoId: string | null }>()
const emit = defineEmits<{ fechar: [] }>()

const loja = useQuadro()
const dialogo = ref<HTMLDialogElement | null>(null)
const cartao = computed(() => (props.cartaoId ? loja.quadro.cartoes[props.cartaoId] : undefined))
const coluna = computed(() => loja.quadro.colunas.find((c) => c.id === cartao.value?.colunaId))

const titulo = ref('')
const etiquetas = ref<string[]>([])
const responsavel = ref<string | null>(null)

watch(
  () => props.cartaoId,
  async (id) => {
    if (!id) return dialogo.value?.open && dialogo.value.close()
    const c = loja.quadro.cartoes[id]
    if (!c) return emit('fechar')
    titulo.value = c.titulo
    etiquetas.value = [...c.etiquetas]
    responsavel.value = c.responsavel
    await nextTick()
    if (dialogo.value && !dialogo.value.open) dialogo.value.showModal?.()
  },
)

// Outra aba excluiu o cartão com ele aberto aqui.
watch(cartao, (c) => {
  if (props.cartaoId && !c) emit('fechar')
})

function alternarEtiqueta(id: string) {
  etiquetas.value = etiquetas.value.includes(id) ? etiquetas.value.filter((e) => e !== id) : [...etiquetas.value, id]
}

const tituloValido = computed(() => titulo.value.trim().length > 0)

function salvar() {
  if (!props.cartaoId || !tituloValido.value) return
  const ordemDasEtiquetas = ETIQUETAS.map((e) => e.id).filter((e) => etiquetas.value.includes(e))
  void loja.editar(props.cartaoId, { titulo: titulo.value.trim(), etiquetas: ordemDasEtiquetas, responsavel: responsavel.value })
  emit('fechar')
}

function moverPara(colunaId: string) {
  const c = cartao.value
  if (!c || c.colunaId === colunaId) return
  const ultimo = cartoesDaColuna(loja.quadro, colunaId).at(-1)
  void loja.mover(c.id, colunaId, { anterior: ultimo?.id ?? null, proximo: null })
}

function excluir() {
  if (!props.cartaoId) return
  void loja.remover(props.cartaoId)
  emit('fechar')
}
</script>

<template>
  <dialog ref="dialogo" class="detalhes" aria-labelledby="detalhes-titulo" @close="emit('fechar')" @cancel="emit('fechar')">
    <form v-if="cartao" method="dialog" class="corpo" @submit.prevent="salvar">
      <header class="cabeca">
        <h2 id="detalhes-titulo">Cartão em {{ coluna?.titulo }}</h2>
        <button type="button" class="fechar" aria-label="Fechar sem salvar" @click="emit('fechar')"><Icone nome="fechar" /></button>
      </header>

      <label class="campo">
        <span class="rotulo">Título</span>
        <textarea v-model="titulo" rows="2" maxlength="140" required></textarea>
      </label>

      <fieldset class="campo">
        <legend class="rotulo">Etiquetas</legend>
        <div class="opcoes">
          <button
            v-for="e in ETIQUETAS"
            :key="e.id"
            type="button"
            class="chip"
            :style="{ '--cor': e.cor }"
            :aria-pressed="etiquetas.includes(e.id)"
            @click="alternarEtiqueta(e.id)"
          >
            <Icone v-if="etiquetas.includes(e.id)" nome="concluir" :tamanho="14" />{{ e.nome }}
          </button>
        </div>
      </fieldset>

      <fieldset class="campo">
        <legend class="rotulo">Responsável</legend>
        <div class="opcoes">
          <label v-for="p in PESSOAS" :key="p.id" class="pessoa">
            <input v-model="responsavel" type="radio" name="responsavel" :value="p.id" />
            <Avatar :pessoa="p" />
            <span aria-hidden="true">{{ p.nome.split(' ')[0] }}</span>
          </label>
          <label class="pessoa">
            <input v-model="responsavel" type="radio" name="responsavel" :value="null" />
            <span>Ninguém</span>
          </label>
        </div>
      </fieldset>

      <fieldset class="campo">
        <legend class="rotulo">Mover para o fim de</legend>
        <div class="opcoes">
          <button
            v-for="c in loja.quadro.colunas"
            :key="c.id"
            type="button"
            class="chip neutro"
            :aria-current="c.id === cartao.colunaId ? 'true' : undefined"
            :disabled="c.id === cartao.colunaId"
            @click="moverPara(c.id)"
          >
            <Icone nome="mover" :tamanho="14" />{{ c.titulo }}
          </button>
        </div>
      </fieldset>

      <p class="tecnico">
        Chave de ordem: <code>{{ cartao.ordem }}</code> · id <code>{{ cartao.id }}</code>
        <span v-if="loja.salvando.has(cartao.id)"> · salvando…</span>
      </p>

      <footer class="acoes">
        <button type="button" class="botao perigo" @click="excluir"><Icone nome="lixo" />Excluir</button>
        <span class="espaco"></span>
        <button type="button" class="botao fantasma-btn" @click="emit('fechar')">Cancelar</button>
        <button type="submit" class="botao primario" :disabled="!tituloValido"><Icone nome="salvar" />Salvar</button>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.detalhes {
  margin: auto;
  width: min(34rem, calc(100vw - 1.5rem));
  max-height: calc(100dvh - 1.5rem);
  border: 0;
  border-radius: 16px;
  padding: 0;
  background: var(--papel);
  color: var(--texto);
  box-shadow: var(--sombra);
}
.detalhes::backdrop {
  background: rgb(20 33 61 / 0.45);
}
.corpo {
  display: grid;
  gap: 1rem;
  padding: 1.1rem 1.2rem 1.2rem;
}
.cabeca {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2 {
  font-size: 1rem;
}
.fechar {
  width: 2.5rem;
  height: 2.5rem;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 8px;
  background: none;
  cursor: pointer;
  color: var(--texto-2);
}
.fechar:hover {
  background: var(--coluna);
}
.campo {
  display: grid;
  gap: 0.4rem;
  border: 0;
  min-width: 0;
}
.rotulo {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--texto-2);
  padding: 0;
}
textarea {
  width: 100%;
  resize: vertical;
  padding: 0.6rem 0.7rem;
  border: 1px solid var(--linha-forte);
  border-radius: 10px;
  font-size: 0.95rem;
  background: var(--papel);
}
.opcoes {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  min-height: 2.25rem;
  padding: 0 0.75rem;
  border-radius: 999px;
  border: 1.5px solid color-mix(in srgb, var(--cor, var(--tinta)) 35%, white);
  background: var(--papel);
  color: var(--cor, var(--texto));
  font-weight: 650;
  font-size: 0.83rem;
  cursor: pointer;
}
.chip[aria-pressed='true'] {
  background: var(--cor);
  border-color: var(--cor);
  color: #fff;
}
.chip.neutro {
  color: var(--texto);
  border-color: var(--linha-forte);
}
.chip.neutro:disabled {
  background: var(--coluna);
  color: var(--texto-3);
  cursor: default;
}
.pessoa {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.25rem;
  padding: 0 0.7rem 0 0.35rem;
  border: 1.5px solid var(--linha-forte);
  border-radius: 999px;
  font-size: 0.85rem;
  cursor: pointer;
}
.pessoa:has(input:checked) {
  border-color: var(--tinta);
  background: var(--coluna);
  font-weight: 650;
}
.pessoa:has(input:focus-visible) {
  outline: 3px solid var(--foco);
  outline-offset: 2px;
}
.pessoa input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.tecnico {
  font-size: 0.78rem;
  color: var(--texto-2);
}
code {
  font-family: var(--mono);
  background: var(--coluna);
  padding: 0.05rem 0.3rem;
  border-radius: 4px;
}
.acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}
.espaco {
  flex: 1;
}
</style>
