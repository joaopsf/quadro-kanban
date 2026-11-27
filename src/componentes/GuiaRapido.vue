<script setup lang="ts">
import Icone from './Icone.vue'
// Caixa "Teste em 1 minuto": diz pra quem chega pelo link o que o app faz e o que testar.
// Quem decide se ela aparece é o App (lembra no aparelho e reabre pelo "Como testar").
defineEmits<{ fechar: [] }>()
</script>

<template>
  <section class="guia" aria-labelledby="guia-titulo">
    <div class="cabeca">
      <h2 id="guia-titulo">Teste em 1 minuto</h2>
      <button type="button" class="fechar" aria-label="Fechar o guia" @click="$emit('fechar')">×</button>
    </div>
    <p class="oque">
      Quadro Kanban com arrastar e soltar feito à mão. A tela muda na hora e o servidor confirma depois; se ele recusar, o cartão volta
      sozinho.
    </p>
    <ol>
      <li>Arraste um cartão pra outra coluna (no celular, segure o cartão um instante ou use a alça <b>⠿</b>).</li>
      <li>Pelo teclado: dê <b>Tab</b> até um cartão, <b>espaço</b> pega, <b>setas</b> movem, <b>espaço</b> solta. <b>Ctrl+Z</b> desfaz.</li>
      <li>Em <b>Simular</b>, ponha a falha em 100% e mova de novo: o cartão volta e aparece <b>Tentar de novo</b>.</li>
      <li>Clique em <b>Nova aba</b> e mova um cartão numa delas: a outra acompanha.</li>
    </ol>
    <p class="reparar">
      <b>Repare:</b> mover um cartão envia só a chave de ordem dele, sem reescrever a coluna (veja em <b>Simular</b>, nos últimos envios). E
      a coluna Revisão avisa quando passa do limite de 2.
    </p>
    <button type="button" class="botao primario" @click="$emit('fechar')"><Icone nome="concluir" />Entendi</button>
  </section>
</template>

<style scoped>
.guia {
  margin: 1rem var(--margem) 0;
  padding: 1rem 1.15rem 1.15rem;
  background: var(--papel);
  border: 1px solid var(--linha-forte);
  border-left: 4px solid var(--brasa);
  border-radius: var(--raio);
  max-width: 46rem;
  box-shadow: var(--sombra-leve);
}
.cabeca {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
h2 {
  font-size: 1rem;
}
.fechar {
  width: 2.5rem;
  height: 2.5rem;
  border: 0;
  background: none;
  font-size: 1.5rem;
  line-height: 1;
  color: var(--texto-2);
  cursor: pointer;
  border-radius: 8px;
}
.fechar:hover {
  color: var(--texto);
  background: var(--coluna);
}
.oque {
  color: var(--texto-2);
  margin-top: 0.15rem;
  font-size: 0.92rem;
}
ol {
  margin: 0.7rem 0 0 1.25rem;
  display: grid;
  gap: 0.3rem;
  font-size: 0.92rem;
}
.reparar {
  margin-top: 0.7rem;
  font-size: 0.88rem;
  color: var(--texto-2);
}
.botao {
  margin-top: 0.85rem;
}
</style>
