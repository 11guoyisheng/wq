<template>
  <section class="panel history-panel">
    <h2>棋谱</h2>
    <div class="history">
      <div v-for="move in moves" :key="move.number">
        <span>{{ move.number }}. {{ colorName(move.color) }}</span>
        <span>{{ moveText(move) }}</span>
      </div>
      <div v-if="!moves.length">
        <span>暂无落子</span>
        <span></span>
      </div>
    </div>
  </section>
</template>

<script setup>
import { colorName, moveText } from "../utils/go";

defineProps({
  moves: {
    type: Array,
    default: () => []
  }
});
</script>
