<template>
  <section class="panel">
    <h2>题目列表</h2>
    <p class="puzzle-list-filter">当前显示：Lv.{{ selectedLevel }} {{ levelName(selectedLevel) }} / {{ selectedTypeName }}</p>
    <div v-if="!puzzles.length" class="puzzle-list-empty">当前条件暂无题目。</div>
    <div class="puzzle-list">
      <button
        v-for="puzzle in puzzles"
        :key="puzzle.id"
        type="button"
        :class="{ active: puzzle.id === activePuzzleId, solved: solvedPuzzleIds.has(puzzle.id) }"
        @click="$emit('select', puzzle.id)"
      >
        <span class="puzzle-list-main">
          <span>{{ puzzle.title }}</span>
          <small>
            Lv.{{ puzzle.level }} {{ puzzle.levelName }} / {{ puzzle.typeName || "未分类" }} / {{ puzzle.size }} 路 / {{ colorName(puzzle.turn) }}先行
          </small>
        </span>
        <strong>{{ solvedPuzzleIds.has(puzzle.id) ? "已通过" : `+${puzzle.rewardExp} EXP` }}</strong>
      </button>
    </div>
  </section>
</template>

<script setup>
import { colorName } from "../utils/go";

defineProps({
  puzzles: {
    type: Array,
    default: () => []
  },
  activePuzzleId: {
    type: String,
    default: ""
  },
  solvedPuzzleIds: {
    type: Set,
    default: () => new Set()
  },
  selectedLevel: {
    type: Number,
    default: 1
  },
  selectedTypeName: {
    type: String,
    default: "全部类型"
  }
});

defineEmits(["select"]);

function levelName(level) {
  return {
    1: "入门",
    2: "基础",
    3: "进阶",
    4: "挑战",
    5: "高手"
  }[level] || "自定义";
}
</script>
