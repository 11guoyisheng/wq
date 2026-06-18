<template>
  <section class="katago-demo workspace">
    <section class="stage demo-stage">
      <header class="topbar">
        <div>
          <h2>KataGo 接入演示</h2>
          <p>KataGo v1.15.3 通过后端 GTP 进程接入，页面用于验证真实 AI 对局。</p>
        </div>
        <div class="engine-badge" :class="{ running: status?.running }">
          <span>{{ engineText }}</span>
        </div>
      </header>

      <div class="demo-board-panel">
        <BoardGrid
          :board="board"
          :size="boardSize"
          :turn="game?.turn || 'BLACK'"
          :last-move="game?.lastMove ?? -1"
          :interactive="true"
          :territory="territoryOverlay"
          :can-play="canPlayAt"
          @play="place"
        />
      </div>
    </section>

    <aside class="side demo-side">
      <section class="panel">
        <h2>引擎状态</h2>
        <div class="status-grid">
          <div><span>启用</span><strong>{{ status?.enabled ? "是" : "否" }}</strong></div>
          <div><span>配置</span><strong>{{ status?.configured ? "完整" : "缺失" }}</strong></div>
          <div><span>进程</span><strong>{{ status?.running ? "运行中" : "未启动" }}</strong></div>
          <div><span>当前引擎</span><strong>{{ status?.activeEngine || "-" }}</strong></div>
        </div>
        <div class="path-list">
          <span>{{ status?.executable || "未配置 katago.exe" }}</span>
          <span>{{ status?.config || "未配置 gtp_custom.cfg" }}</span>
          <span>{{ status?.model || "未配置模型文件" }}</span>
        </div>
        <el-button type="primary" :icon="Connection" :loading="warming" @click="warmUp">
          预热 KataGo
        </el-button>
      </section>

      <section class="panel">
        <h2>测试对局</h2>
        <div class="controls">
          <label>
            棋盘
            <select v-model.number="size" :disabled="!!game">
              <option :value="9">9 路</option>
              <option :value="13">13 路</option>
              <option :value="19">19 路</option>
            </select>
          </label>
          <label>
            执子
            <select v-model="humanColor" :disabled="!!game">
              <option value="BLACK">我执黑</option>
              <option value="WHITE">我执白</option>
            </select>
          </label>
          <label>
            访问量
            <select v-model="difficulty">
              <option value="EASY">简单</option>
              <option value="NORMAL">普通</option>
              <option value="HARD">困难</option>
            </select>
          </label>
          <div class="action-grid">
            <el-button type="success" :icon="VideoPlay" :loading="starting" @click="startGame">
              创建 KataGo 对局
            </el-button>
            <el-button :icon="Refresh" :disabled="!game?.id" @click="refreshGame">
              刷新
            </el-button>
            <el-button :icon="Timer" :disabled="!canSendMove" @click="pass">
              停一手
            </el-button>
            <el-button type="danger" plain :icon="Warning" :disabled="!canSendMove" @click="resign">
              认输
            </el-button>
          </div>
          <div class="action-grid territory-actions">
            <el-button :icon="View" :disabled="!game?.id" @click="showTerritory('BLACK')">黑方预期领地</el-button>
            <el-button :icon="View" :disabled="!game?.id" @click="showTerritory('WHITE')">白方预期领地</el-button>
            <el-button plain :icon="CircleClose" :disabled="territoryMode === 'NONE'" @click="showTerritory('NONE')">
              清除领地
            </el-button>
          </div>
        </div>
        <p class="demo-message">{{ message }}</p>
      </section>

      <section class="panel">
        <h2>本局信息</h2>
        <div class="status-grid">
          <div><span>状态</span><strong>{{ gameStatusText }}</strong></div>
          <div><span>轮到</span><strong>{{ turnText }}</strong></div>
          <div><span>AI 用时</span><strong>{{ game?.aiLastDecisionMs ?? "-" }} ms</strong></div>
          <div><span>手数</span><strong>{{ game?.moves?.length || 0 }}</strong></div>
        </div>
      </section>

      <section class="panel log-panel">
        <h2>KataGo 日志</h2>
        <div class="log-lines">
          <span v-for="line in recentLogs" :key="line">{{ line }}</span>
          <span v-if="!recentLogs.length">暂无 stderr 日志。</span>
        </div>
      </section>
    </aside>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { CircleClose, Connection, Refresh, Timer, VideoPlay, View, Warning } from "@element-plus/icons-vue";
import BoardGrid from "../components/BoardGrid.vue";
import {
  createAiGame,
  getGame,
  getKataGoStatus,
  playMove,
  warmUpKataGo
} from "../api";
import { colorName } from "../utils/go";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const status = ref(null);
const game = ref(null);
const playerId = ref(null);
const size = ref(19);
const humanColor = ref("BLACK");
const difficulty = ref("NORMAL");
const warming = ref(false);
const starting = ref(false);
const message = ref("先检查 KataGo 状态，再创建一局测试对局。");
const territoryMode = ref("NONE");

const boardSize = computed(() => game.value?.size || size.value);
const board = computed(() => game.value?.board || Array(boardSize.value * boardSize.value).fill(0));
const engineText = computed(() => {
  if (!status.value) return "读取中";
  if (status.value.running) return "KataGo 运行中";
  return status.value.configured ? "KataGo 已配置" : "回退引擎";
});
const gameStatusText = computed(() => {
  if (!game.value) return "未开始";
  return game.value.status === "FINISHED" ? "已结束" : "进行中";
});
const turnText = computed(() => {
  if (!game.value) return "-";
  if (game.value.status === "FINISHED") return "对局结束";
  return colorName(game.value.turn);
});
const canSendMove = computed(() => game.value?.id && game.value.status === "PLAYING" && myColor() === game.value.turn);
const recentLogs = computed(() => status.value?.recentErrors?.slice(-8) || []);
const territoryOverlay = computed(() => {
  if (territoryMode.value === "NONE") return [];
  return estimateTerritory(board.value, boardSize.value).map(value => value === territoryMode.value ? value : 0);
});

function myColor() {
  if (!game.value || !playerId.value) return null;
  if (game.value.seats?.BLACK?.id === playerId.value) return "BLACK";
  if (game.value.seats?.WHITE?.id === playerId.value) return "WHITE";
  return null;
}

function canPlayAt(index) {
  if (!canSendMove.value) return false;
  return board.value[index] === 0;
}

async function loadStatus() {
  status.value = await getKataGoStatus();
}

async function warmUp() {
  warming.value = true;
  message.value = "正在启动 KataGo GTP 进程...";
  try {
    status.value = await warmUpKataGo();
    message.value = status.value.running ? "KataGo 已预热，可以开始测试。" : "KataGo 未启动，后端会自动回退到启发式 AI。";
  } catch (error) {
    message.value = error.message;
  } finally {
    warming.value = false;
  }
}

async function startGame() {
  starting.value = true;
  message.value = "正在创建 KataGo AI 对局...";
  try {
    const response = await createAiGame({
      playerName: props.currentUser?.username || "玩家",
      size: size.value,
      humanColor: humanColor.value,
      difficulty: difficulty.value
    });
    playerId.value = response.playerId;
    game.value = response.game;
    await loadStatus();
    message.value = `对局已创建，实际引擎：${game.value.aiEngine || status.value?.activeEngine || "未知"}。`;
  } catch (error) {
    message.value = error.message;
  } finally {
    starting.value = false;
  }
}

async function refreshGame() {
  if (!game.value?.id) return;
  game.value = await getGame(game.value.id);
  await loadStatus();
}

async function place(index) {
  const x = index % boardSize.value;
  const y = Math.floor(index / boardSize.value);
  const rollbackGame = previewLocalPlay(index);
  await sendMove({ type: "PLAY", x, y }, rollbackGame);
}

async function pass() {
  await sendMove({ type: "PASS" });
}

async function resign() {
  await sendMove({ type: "RESIGN" });
}

function showTerritory(color) {
  territoryMode.value = color;
  if (color === "NONE") {
    message.value = "已清除预期领地显示。";
    return;
  }
  const points = territoryOverlay.value.filter(value => value === color).length;
  message.value = `${color === "BLACK" ? "黑方" : "白方"}预期领地已显示，共 ${points} 个空点。`;
}

async function sendMove(move, rollbackGame = null) {
  if (!game.value?.id) return;
  message.value = "正在等待 KataGo 应手...";
  try {
    game.value = await playMove(game.value.id, move);
    await loadStatus();
    message.value = game.value.result?.text || `已同步，AI 用时 ${game.value.aiLastDecisionMs ?? "-"} ms。`;
  } catch (error) {
    if (rollbackGame) {
      game.value = rollbackGame;
    }
    message.value = error.message;
  }
}

function previewLocalPlay(index) {
  if (!game.value || game.value.status !== "PLAYING" || board.value[index] !== 0) return null;
  const previous = {
    ...game.value,
    board: [...game.value.board],
    captures: { ...game.value.captures },
    seats: { ...game.value.seats },
    moves: [...game.value.moves]
  };
  const color = game.value.turn;
  const nextBoard = [...board.value];
  nextBoard[index] = color === "WHITE" ? 2 : 1;
  game.value = {
    ...game.value,
    board: nextBoard,
    lastMove: index,
    turn: color === "WHITE" ? "BLACK" : "WHITE"
  };
  message.value = "已落子，正在等待 KataGo 应手...";
  return previous;
}

function estimateTerritory(currentBoard, currentSize) {
  const territory = Array(currentBoard.length).fill(0);

  for (let index = 0; index < currentBoard.length; index++) {
    if (currentBoard[index] !== 0) continue;

    let blackInfluence = 0;
    let whiteInfluence = 0;
    const x = index % currentSize;
    const y = Math.floor(index / currentSize);

    for (let stoneIndex = 0; stoneIndex < currentBoard.length; stoneIndex++) {
      const stone = currentBoard[stoneIndex];
      if (stone === 0) continue;

      const sx = stoneIndex % currentSize;
      const sy = Math.floor(stoneIndex / currentSize);
      const distance = Math.abs(x - sx) + Math.abs(y - sy);
      if (distance > Math.max(6, Math.floor(currentSize * 0.55))) continue;

      const edgeBonus = Math.min(x, y, currentSize - 1 - x, currentSize - 1 - y) <= 2 ? 1.15 : 1;
      const weight = edgeBonus / Math.pow(distance + 1, 1.75);
      if (stone === 1) {
        blackInfluence += weight;
      } else if (stone === 2) {
        whiteInfluence += weight;
      }
    }

    const total = blackInfluence + whiteInfluence;
    if (total === 0) continue;
    const confidence = Math.abs(blackInfluence - whiteInfluence) / total;
    if (confidence < 0.08) continue;
    territory[index] = blackInfluence > whiteInfluence ? "BLACK" : "WHITE";
  }

  return territory;
}

function neighbors(index, currentSize) {
  const x = index % currentSize;
  const y = Math.floor(index / currentSize);
  const result = [];
  if (x > 0) result.push(index - 1);
  if (x < currentSize - 1) result.push(index + 1);
  if (y > 0) result.push(index - currentSize);
  if (y < currentSize - 1) result.push(index + currentSize);
  return result;
}

onMounted(() => {
  loadStatus().catch(error => {
    message.value = error.message;
  });
});
</script>

<style scoped>
.demo-stage,
.demo-side {
  min-width: 0;
}

.demo-board-panel {
  padding: 10px 0 0;
}

.engine-badge {
  min-width: 132px;
  min-height: 42px;
  display: inline-grid;
  place-items: center;
  border: 1px solid rgba(166, 70, 50, 0.28);
  border-radius: 8px;
  background: rgba(166, 70, 50, 0.08);
  color: #8b392e;
  font-weight: 800;
}

.engine-badge.running {
  border-color: rgba(47, 105, 95, 0.36);
  background: rgba(47, 105, 95, 0.1);
  color: #2f695f;
}

.status-grid {
  display: grid;
  gap: 9px;
}

.status-grid div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid rgba(62, 48, 35, 0.1);
  padding-bottom: 8px;
}

.status-grid span,
.path-list,
.demo-message,
.log-lines {
  color: var(--muted);
}

.status-grid strong {
  color: var(--ink);
}

.path-list {
  display: grid;
  gap: 6px;
  margin: 14px 0;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.demo-message {
  margin-top: 12px;
  line-height: 1.6;
}

.log-panel {
  max-height: 260px;
}

.log-lines {
  display: grid;
  gap: 6px;
  max-height: 170px;
  overflow: auto;
  font-family: Consolas, "Courier New", monospace;
  font-size: 12px;
  line-height: 1.45;
}

@media (max-width: 1080px) {
  .katago-demo {
    grid-template-columns: 1fr;
  }
}
</style>
