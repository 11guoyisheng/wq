<template>
  <div class="match-strip">
    <div :class="['player-card', { active: game?.turn === 'BLACK' }]">
      <strong><span class="stone-mark black"></span>黑方</strong>
      <span>{{ blackName }}</span>
      <b>提子 {{ game?.captures?.BLACK ?? 0 }}</b>
    </div>
    <div :class="['player-card', { active: game?.turn === 'WHITE' }]">
      <strong><span class="stone-mark white"></span>白方</strong>
      <span>{{ whiteName }}</span>
      <b>提子 {{ game?.captures?.WHITE ?? 0 }}</b>
    </div>
    <div class="round-card">
      <span>状态</span>
      <strong>{{ statusText }}</strong>
    </div>
    <div class="round-card">
      <span>手数</span>
      <strong>{{ moveCount }}</strong>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  game: {
    type: Object,
    default: null
  },
  statusText: {
    type: String,
    required: true
  }
});

const blackName = computed(() => props.game?.seats?.BLACK?.name || "黑方");
const whiteName = computed(() => props.game?.seats?.WHITE?.name || "白方");
const moveCount = computed(() => props.game?.moves?.length || 0);
</script>
