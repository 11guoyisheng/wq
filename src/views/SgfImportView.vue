<template>
  <section class="replay-workspace">
    <header class="topbar replay-title">
      <div>
        <h2>SGF 导入学习</h2>
        <p>{{ message }}</p>
      </div>
      <div class="turn-pill">
        <span>第 {{ replayStep }} / {{ maxReplayStep }} 手</span>
      </div>
    </header>

    <section class="panel replay-picker-panel">
      <label>
        SGF 内容
        <textarea v-model="sgfText" rows="7" placeholder="粘贴 SGF 内容，或选择 .sgf 文件"></textarea>
      </label>
      <div class="action-grid result-actions">
        <input type="file" accept=".sgf,application/x-go-sgf,text/plain" @change="readFile" />
        <el-button type="primary" @click="loadSgf">载入回放</el-button>
      </div>
    </section>

    <div class="replay-layout">
      <div class="replay-board-panel">
        <BoardGrid :board="replayBoard" :size="boardSize" :turn="replayTurn" :last-move="replayLastMove" />
        <div class="replay-controls">
          <el-button :disabled="replayStep <= 0" @click="replayStep = 0">起始</el-button>
          <el-button :disabled="replayStep <= 0" @click="replayStep--">上一手</el-button>
          <el-button type="primary" :disabled="replayStep >= maxReplayStep" @click="replayStep++">下一手</el-button>
          <el-button :disabled="replayStep >= maxReplayStep" @click="replayStep = maxReplayStep">终局</el-button>
        </div>
        <input v-model.number="replayStep" class="replay-slider" type="range" min="0" :max="maxReplayStep" />
      </div>

      <aside class="replay-side">
        <section class="panel replay-summary-panel">
          <h2>棋局信息</h2>
          <div class="score-box">
            <div><span>黑方</span><span>{{ record.meta.blackPlayer || "-" }}</span></div>
            <div><span>白方</span><span>{{ record.meta.whitePlayer || "-" }}</span></div>
            <div><span>棋盘</span><span>{{ boardSize }} 路</span></div>
            <div><span>结果</span><span>{{ record.meta.result || "-" }}</span></div>
          </div>
        </section>
        <GameHistory :moves="visibleMoves" />
      </aside>
    </div>
  </section>
</template>

<script setup>
import "../styles/game-replay.css";
import { computed, ref, watch } from "vue";
import BoardGrid from "../components/BoardGrid.vue";
import GameHistory from "../components/GameHistory.vue";
import { parseSgf } from "../utils/sgf";

const sgfText = ref("");
const record = ref(parseSgf(""));
const replayStep = ref(0);
const message = ref("导入 SGF 后可逐手回放主线。");

const boardSize = computed(() => record.value.size || 19);
const maxReplayStep = computed(() => record.value.moves?.length || 0);
const replayState = computed(() => buildReplayState(record.value, replayStep.value));
const replayBoard = computed(() => replayState.value.board);
const replayTurn = computed(() => replayState.value.turn);
const replayLastMove = computed(() => replayState.value.lastMove);
const visibleMoves = computed(() => [...(record.value.moves || []).slice(0, replayStep.value)].reverse());

watch(replayStep, (value) => {
  if (value < 0) replayStep.value = 0;
  if (value > maxReplayStep.value) replayStep.value = maxReplayStep.value;
});

function loadSgf() {
  record.value = parseSgf(sgfText.value);
  replayStep.value = 0;
  message.value = `已载入 ${record.value.moves.length} 手。`;
}

function readFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  file.text().then((text) => {
    sgfText.value = text;
    loadSgf();
  });
}

function buildReplayState(source, step) {
  const size = source?.size || 19;
  const replayBoard = [...(source?.initialBoard || Array(size * size).fill(0))];
  let turn = "BLACK";
  let lastMove = -1;
  for (const move of (source?.moves || []).slice(0, step)) {
    if (move.type === "PLAY" && move.point) {
      const index = move.point.y * size + move.point.x;
      replayBoard[index] = move.color === "WHITE" ? 2 : 1;
      for (const captured of move.captured || []) {
        replayBoard[captured.y * size + captured.x] = 0;
      }
      lastMove = index;
    } else {
      lastMove = -1;
    }
    turn = move.color === "WHITE" ? "BLACK" : "WHITE";
  }
  return { board: replayBoard, turn, lastMove };
}
</script>
