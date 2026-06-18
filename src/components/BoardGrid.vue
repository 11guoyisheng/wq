<template>
  <div
    class="board-shell"
    :class="{ compact, 'image-board-shell': useImageBoard }"
    :style="shellStyle"
  >
    <div
      class="go-board"
      :class="[`turn-${turn?.toLowerCase() || 'none'}`, { compact }]"
      :style="boardStyle"
    >
      <svg class="grid-lines" :viewBox="`0 0 ${size - 1} ${size - 1}`" preserveAspectRatio="none">
        <template v-for="i in size" :key="`line-${i}`">
          <line x1="0" :y1="i - 1" :x2="size - 1" :y2="i - 1" />
          <line :x1="i - 1" y1="0" :x2="i - 1" :y2="size - 1" />
        </template>
      </svg>

      <button
        v-for="(_, index) in normalizedBoard"
        :key="index"
        type="button"
        class="go-point"
        :class="{
          star: starSet.has(index),
          last: lastMove === index,
          empty: normalizedBoard[index] === 0,
          answer: answerIndex === index,
          hint: hintIndex === index,
          dead: deadSet.has(index)
        }"
        :style="pointStyle(index)"
        :disabled="!isPlayable(index)"
        :aria-label="coord(index, size)"
        @click="$emit('play', index)"
      >
        <span v-if="normalizedBoard[index] === 1" class="stone black"></span>
        <span v-else-if="normalizedBoard[index] === 2" class="stone white"></span>
        <span
          v-else-if="answerIndex === index"
          :class="['stone', 'answer-stone', answerColor === 'WHITE' ? 'white' : 'black']"
        ></span>
        <span
          v-if="normalizedBoard[index] === 0 && territoryColor(index)"
          :class="['territory-mark', territoryColor(index)]"
        ></span>
        <span v-if="normalizedBoard[index] === 0 && hintIndex === index" class="ai-hint-mark"></span>
        <span v-if="deadSet.has(index)" class="dead-stone-mark"></span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import boardImage9Url from "../assets/qipan-9.png";
import boardImage13Url from "../assets/qipan-13.png";
import boardImage19Url from "../assets/qipan-19.png";
import { coord, starPoints } from "../utils/go";

const props = defineProps({
  board: {
    type: Array,
    default: () => []
  },
  size: {
    type: Number,
    default: 19
  },
  turn: {
    type: String,
    default: "BLACK"
  },
  lastMove: {
    type: Number,
    default: -1
  },
  interactive: {
    type: Boolean,
    default: false
  },
  compact: {
    type: Boolean,
    default: false
  },
  answerIndex: {
    type: Number,
    default: -1
  },
  hintIndex: {
    type: Number,
    default: -1
  },
  answerColor: {
    type: String,
    default: "BLACK"
  },
  territory: {
    type: Array,
    default: () => []
  },
  canPlay: {
    type: Function,
    default: () => true
  },
  allowOccupiedPlay: {
    type: Boolean,
    default: false
  },
  deadStones: {
    type: Array,
    default: () => []
  }
});

defineEmits(["play"]);

const normalizedBoard = computed(() => {
  if (props.board.length) return props.board;
  return Array(props.size * props.size).fill(0);
});

const imageBoards = {
  9: {
    image: boardImage9Url,
    left: 104 / 1254,
    right: 1146 / 1254,
    top: 106 / 1254,
    bottom: 1143 / 1254
  },
  13: {
    image: boardImage13Url,
    left: 92 / 1254,
    right: 1163 / 1254,
    top: 92 / 1254,
    bottom: 1154 / 1254
  },
  19: {
    image: boardImage19Url,
    left: 64 / 1254,
    right: 1187 / 1254,
    top: 68 / 1254,
    bottom: 1176 / 1254
  }
};

const imageBoard = computed(() => imageBoards[props.size] || null);
const useImageBoard = computed(() => Boolean(imageBoard.value));

const shellStyle = computed(() => (
  useImageBoard.value
    ? { "--board-image": `url("${imageBoard.value.image}")` }
    : {}
));

const boardStyle = computed(() => {
  const style = {
    "--size": props.size,
    "--edge": `${50 / props.size}%`,
    gridTemplateColumns: `repeat(${props.size}, 1fr)`,
    gridTemplateRows: `repeat(${props.size}, 1fr)`
  };

  if (imageBoard.value) {
    const board = imageBoard.value;
    const cell = Math.min(
      (board.right - board.left) / (props.size - 1),
      (board.bottom - board.top) / (props.size - 1)
    );
    style["--point-size"] = `${cell * 100}%`;
  }

  return style;
});

const starSet = computed(() => new Set(starPoints(props.size).map(([x, y]) => y * props.size + x)));
const deadSet = computed(() => new Set(props.deadStones || []));

function isPlayable(index) {
  if (!props.interactive) return false;
  if (!props.allowOccupiedPlay && normalizedBoard.value[index] !== 0) return false;
  return props.canPlay(index);
}

function pointStyle(index) {
  if (!useImageBoard.value) return null;
  const row = Math.floor(index / props.size);
  const col = index % props.size;
  const board = imageBoard.value;
  const x = board.left + ((board.right - board.left) * col) / (props.size - 1);
  const y = board.top + ((board.bottom - board.top) * row) / (props.size - 1);
  return {
    left: `${x * 100}%`,
    top: `${y * 100}%`
  };
}

function territoryColor(index) {
  const value = props.territory[index];
  if (value === 1 || value === "BLACK") return "black";
  if (value === 2 || value === "WHITE") return "white";
  return "";
}
</script>
