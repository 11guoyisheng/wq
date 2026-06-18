<template>
  <section class="replay-workspace">
    <section class="replay-stage">
      <header class="topbar replay-title">
        <div>
          <h2>个人棋谱</h2>
          <p>{{ titleText }}</p>
        </div>
        <div class="turn-pill">
          <span :class="['stone-mark', replayTurn === 'WHITE' ? 'white' : 'black']"></span>
          <span>第 {{ replayStep }} / {{ maxReplayStep }} 手</span>
        </div>
      </header>

      <section class="panel replay-picker-panel">
        <label>
          历史棋谱
          <select v-model="selectedGameId" :disabled="historyLoading" @change="loadSelectedGame">
            <option value="">选择棋谱</option>
            <option v-for="archive in archives" :key="archive.id" :value="archive.id">
              {{ archiveLabel(archive) }}
            </option>
          </select>
        </label>
      </section>

      <div class="replay-layout">
        <div class="replay-board-panel">
          <BoardGrid
            :board="replayBoard"
            :size="boardSize"
            :turn="replayTurn"
            :last-move="replayLastMove"
            :interactive="false"
            :hint-index="analysisHintIndex"
          />

          <div class="replay-controls">
            <el-button :icon="RefreshLeft" :disabled="!game || replayStep <= 0" @click="goStart">起始</el-button>
            <el-button :icon="ArrowLeft" :disabled="!game || replayStep <= 0" @click="prevMove">上一手</el-button>
            <el-button type="primary" :icon="playing ? VideoPause : VideoPlay" :disabled="!game || maxReplayStep === 0" @click="togglePlay">
              {{ playing ? "暂停" : "播放" }}
            </el-button>
            <el-button :icon="ArrowRight" :disabled="!game || replayStep >= maxReplayStep" @click="nextMove">下一手</el-button>
            <el-button :icon="RefreshRight" :disabled="!game || replayStep >= maxReplayStep" @click="goEnd">终局</el-button>
          </div>

          <input
            v-model.number="replayStep"
            class="replay-slider"
            type="range"
            min="0"
            :max="maxReplayStep"
            :disabled="!game"
            @input="stopPlay"
          />
        </div>

        <aside class="replay-side">
          <section class="panel replay-summary-panel">
            <h2>棋局信息</h2>
            <div class="score-box">
              <div><span>黑方</span><span>{{ seatName("BLACK") }}</span></div>
              <div><span>白方</span><span>{{ seatName("WHITE") }}</span></div>
              <div><span>棋盘</span><span>{{ boardSize }} 路</span></div>
              <div><span>贴目</span><span>白 +{{ game?.komi ?? 6.5 }}</span></div>
              <div><span>结果</span><span>{{ game?.result?.text || "未终局" }}</span></div>
            </div>
          </section>

          <section class="panel replay-current-panel">
            <h2>当前手</h2>
            <div class="score-box">
              <div><span>手数</span><span>{{ replayStep === 0 ? "开局" : `${replayStep} 手` }}</span></div>
              <div><span>行棋方</span><span>{{ colorName(replayTurn) || "-" }}</span></div>
              <div><span>落点</span><span>{{ currentMoveText }}</span></div>
              <div v-if="currentAnalysis"><span>推荐</span><span>{{ currentAnalysis.recommendedCoord || "-" }}</span></div>
              <div v-if="currentAnalysis"><span>损失</span><span>{{ formatPercent(currentAnalysis.winRateLoss) }}</span></div>
            </div>
          </section>

          <section class="panel replay-analysis-panel">
            <h2>KataGo 复盘</h2>
            <div class="action-grid result-actions">
              <el-button type="primary" :loading="analysisLoading" :disabled="!game" @click="generateAnalysis">生成复盘</el-button>
            </div>
            <div class="message">{{ analysisMessage }}</div>
            <div class="analysis-chart" v-if="analysisReport.moves?.length">
              <span
                v-for="item in analysisReport.moves"
                :key="item.moveNumber"
                class="analysis-bar"
                :title="`${item.moveNumber}手 黑胜率 ${formatPercent(item.blackWinRate)}`"
                :style="{ height: `${Math.max(4, Number(item.blackWinRate) || 0)}%` }"
              ></span>
            </div>
            <div class="history analysis-list" v-if="keyMoves.length">
              <div v-for="item in keyMoves" :key="item.moveNumber" @click="jumpToMove(item.moveNumber)">
                <span>{{ item.moveNumber }}. {{ item.actualCoord }}</span>
                <span>{{ mistakeText(item) }}</span>
              </div>
            </div>
          </section>

          <GameHistory :moves="visibleMoves" />
        </aside>
      </div>
    </section>
  </section>
</template>

<script setup>
import "../styles/game-replay.css";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRoute } from "vue-router";
import {
  ArrowLeft,
  ArrowRight,
  RefreshLeft,
  RefreshRight,
  VideoPause,
  VideoPlay
} from "@element-plus/icons-vue";
import BoardGrid from "../components/BoardGrid.vue";
import GameHistory from "../components/GameHistory.vue";
import { generateKataGoAnalysis, getGame, listGameHistory } from "../api";
import { colorName, moveText } from "../utils/go";

const route = useRoute();
const game = ref(null);
const archives = ref([]);
const selectedGameId = ref("");
const historyLoading = ref(false);
const replayStep = ref(0);
const playing = ref(false);
const timer = ref(null);
const message = ref("请选择一盘历史棋谱。");
const analysisLoading = ref(false);
const analysisReport = ref({ status: "EMPTY", moves: [] });
const analysisMessage = ref("复盘报告显示在个人棋谱内，不单独存放。");

const boardSize = computed(() => game.value?.size || 19);
const maxReplayStep = computed(() => game.value?.moves?.length || 0);
const replayState = computed(() => buildReplayState(game.value, replayStep.value));
const replayBoard = computed(() => replayState.value.board);
const replayTurn = computed(() => replayState.value.turn);
const replayLastMove = computed(() => replayState.value.lastMove);
const visibleMoves = computed(() => [...(game.value?.moves || []).slice(0, replayStep.value)].reverse());
const currentMove = computed(() => replayStep.value > 0 ? game.value?.moves?.[replayStep.value - 1] : null);
const currentMoveText = computed(() => currentMove.value ? moveText(currentMove.value) : "尚未落子");
const currentAnalysis = computed(() => {
  return (analysisReport.value.moves || []).find((item) => item.moveNumber === replayStep.value) || null;
});
const analysisHintIndex = computed(() => {
  const coord = currentAnalysis.value?.recommendedCoord;
  if (!coord || coord === "PASS") return -1;
  return coordToIndex(coord, boardSize.value);
});
const keyMoves = computed(() => {
  return [...(analysisReport.value.moves || [])]
    .filter((item) => ["INACCURACY", "MISTAKE", "BLUNDER"].includes(item.mistakeLevel))
    .sort((a, b) => Number(b.winRateLoss || 0) - Number(a.winRateLoss || 0))
    .slice(0, 10);
});
const titleText = computed(() => {
  if (!game.value) return message.value;
  return `${seatName("BLACK")} vs ${seatName("WHITE")}，共 ${maxReplayStep.value} 手`;
});

watch(
  () => route.params.gameId,
  (gameId) => {
    selectedGameId.value = typeof gameId === "string" ? gameId : "";
    if (gameId) {
      loadGame(String(gameId)).then(() => {
        if (route.query.analysis === "1") generateAnalysis();
      });
    } else {
      resetGame();
    }
  },
  { immediate: true }
);

watch(
  () => route.fullPath,
  () => loadArchives(),
  { immediate: true }
);

watch(replayStep, (value) => {
  if (value < 0) replayStep.value = 0;
  if (value > maxReplayStep.value) replayStep.value = maxReplayStep.value;
});

async function loadGame(gameId) {
  stopPlay();
  try {
    game.value = await getGame(gameId);
    replayStep.value = 0;
    analysisReport.value = { status: "EMPTY", moves: [] };
    analysisMessage.value = "复盘报告显示在个人棋谱内，不单独存放。";
    message.value = "棋谱已载入。";
  } catch (error) {
    resetGame();
    message.value = error.message;
  }
}

async function loadArchives() {
  historyLoading.value = true;
  try {
    archives.value = await listGameHistory();
  } catch (error) {
    archives.value = [];
    message.value = error.message;
  } finally {
    historyLoading.value = false;
  }
}

function loadSelectedGame() {
  if (!selectedGameId.value) {
    resetGame();
    return;
  }
  loadGame(selectedGameId.value);
}

function resetGame() {
  stopPlay();
  game.value = null;
  replayStep.value = 0;
  analysisReport.value = { status: "EMPTY", moves: [] };
  message.value = "请选择一盘历史棋谱。";
}

async function generateAnalysis() {
  if (!game.value?.id) return;
  analysisLoading.value = true;
  analysisMessage.value = "KataGo 正在分析这盘棋...";
  try {
    analysisReport.value = await generateKataGoAnalysis(game.value.id);
    analysisMessage.value = analysisReport.value.status === "READY"
      ? "复盘已生成，仅显示在当前个人棋谱页。"
      : (analysisReport.value.errorMessage || "复盘生成失败。");
  } catch (error) {
    analysisMessage.value = error.message;
  } finally {
    analysisLoading.value = false;
  }
}

function archiveLabel(archive) {
  const created = formatDate(archive.createdAt);
  const size = archive.size ? `${archive.size} 路` : "棋局";
  const moves = Number.isInteger(archive.moveCount) ? `${archive.moveCount} 手` : "0 手";
  const black = archive.blackName || "-";
  const white = archive.whiteName || "-";
  const result = archive.resultText ? ` ${archive.resultText}` : "";
  return `${created} ${size} ${black} vs ${white} ${moves}${result}`;
}

function formatDate(value) {
  if (!value) return "未知时间";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "未知时间";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function buildReplayState(sourceGame, step) {
  const size = sourceGame?.size || 19;
  const replayBoard = Array(size * size).fill(0);
  let turn = "BLACK";
  let lastMove = -1;
  for (const move of (sourceGame?.moves || []).slice(0, step)) {
    if (move.type === "PLAY" && move.point) {
      const colorValue = move.color === "WHITE" ? 2 : 1;
      const index = move.point.y * size + move.point.x;
      replayBoard[index] = colorValue;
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

function prevMove() {
  stopPlay();
  replayStep.value = Math.max(0, replayStep.value - 1);
}

function nextMove() {
  replayStep.value = Math.min(maxReplayStep.value, replayStep.value + 1);
  if (replayStep.value >= maxReplayStep.value) stopPlay();
}

function goStart() {
  stopPlay();
  replayStep.value = 0;
}

function goEnd() {
  stopPlay();
  replayStep.value = maxReplayStep.value;
}

function togglePlay() {
  if (!game.value || maxReplayStep.value === 0) return;
  if (playing.value) {
    stopPlay();
    return;
  }
  if (replayStep.value >= maxReplayStep.value) replayStep.value = 0;
  playing.value = true;
  timer.value = window.setInterval(nextMove, 800);
}

function stopPlay() {
  if (timer.value) {
    window.clearInterval(timer.value);
    timer.value = null;
  }
  playing.value = false;
}

function seatName(color) {
  return game.value?.seats?.[color]?.name || "-";
}

function formatPercent(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(1)}%` : "--";
}

function mistakeText(item) {
  const label = {
    INACCURACY: "缓手",
    MISTAKE: "疑问手",
    BLUNDER: "恶手"
  }[item.mistakeLevel] || "正常";
  return `${label}，损失 ${formatPercent(item.winRateLoss)}，推荐 ${item.recommendedCoord || "-"}`;
}

function jumpToMove(number) {
  replayStep.value = Math.max(0, Math.min(maxReplayStep.value, Number(number) || 0));
}

function coordToIndex(value, size) {
  const letters = "ABCDEFGHJKLMNOPQRST";
  const normalized = String(value).trim().toUpperCase();
  const x = letters.indexOf(normalized[0]);
  const row = Number.parseInt(normalized.slice(1), 10);
  const y = size - row;
  if (x < 0 || y < 0 || x >= size || y >= size) return -1;
  return y * size + x;
}

onBeforeUnmount(stopPlay);
</script>
