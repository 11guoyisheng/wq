<template>
  <section class="workspace battle-workspace">
    <section class="stage battle-stage">
      <header class="topbar battle-title">
        <div>
          <h2>对局室 <span class="cloud-mark" aria-hidden="true"></span></h2>
          <p>选择棋盘和对手后开局，在棋盘交叉点落子。</p>
        </div>
        <div class="turn-pill">
          <span :class="['stone-mark', turnClass]"></span>
          <span>{{ turnText }}</span>
        </div>
      </header>

      <MatchSummary :game="game" :status-text="statusText" />

      <div class="board-scene">
        <div class="stone-bowls" aria-hidden="true">
          <div class="bowl black-bowl">
            <span v-for="n in 18" :key="`black-${n}`"></span>
          </div>
          <div class="bowl white-bowl">
            <span v-for="n in 18" :key="`white-${n}`"></span>
          </div>
          <div class="brush"></div>
        </div>
        <BoardGrid
          :board="board"
          :size="boardSize"
          :turn="game?.turn || 'BLACK'"
          :last-move="game?.lastMove ?? -1"
          :interactive="true"
          :territory="territoryOverlay"
          :hint-index="hintIndex"
          :can-play="canPlayAt"
          :allow-occupied-play="game?.status === 'SCORING' && deadMode"
          :dead-stones="game?.deadStones || []"
          @play="place"
        />
      </div>
    </section>

    <aside class="side battle-side">
      <section class="panel setup-panel ink-corner">
        <h2>开局设置</h2>
        <div class="controls">
          <label>
            棋盘
            <select v-model.number="size" :disabled="!!game">
              <option :value="9">9 路快棋</option>
              <option :value="13">13 路</option>
              <option :value="19">19 路标准</option>
            </select>
          </label>

          <label>
            AI 对战执子
            <select v-model="humanColor" :disabled="!!game">
              <option value="BLACK">执黑</option>
              <option value="WHITE">执白</option>
            </select>
          </label>

          <label>
            AI 难度
            <select v-model="aiDifficulty">
              <option value="EASY">简单</option>
              <option value="NORMAL">普通</option>
              <option value="HARD">困难</option>
            </select>
          </label>

          <div class="time-setting-grid">
            <label>
              主时间（分钟）
              <input v-model.number="mainTimeMinutes" type="number" min="1" max="1440" :disabled="!!game" />
            </label>
            <label>
              读秒（秒）
              <input v-model.number="byoyomiSeconds" type="number" min="5" max="600" :disabled="!!game" />
            </label>
            <label>
              次数
              <input v-model.number="byoyomiPeriods" type="number" min="0" max="10" :disabled="!!game" />
            </label>
          </div>

          <div class="action-grid primary-actions">
            <el-button type="primary" :icon="VideoPlay" :loading="startingAi" @click="startAiGame">开始 AI 对局</el-button>
            <el-button class="self-play-btn" :icon="UserFilled" @click="startSelfGame">自己对局</el-button>
            <el-button type="success" :icon="Search" @click="startMatch">匹配玩家</el-button>
            <el-button plain :icon="CircleClose" :disabled="!ticketId || !!game" @click="cancelWaitingMatch">
              取消匹配
            </el-button>
          </div>
        </div>
      </section>

      <section class="panel action-panel">
        <h2>行棋操作</h2>
        <div class="action-grid move-actions">
          <el-button :icon="Timer" :disabled="!game?.id || game?.status !== 'PLAYING'" @click="pass">停一手</el-button>
          <el-button type="success" plain :icon="Aim" :loading="hintLoading" :disabled="!canRequestHint" @click="requestAiHint">
            AI 提示
          </el-button>
          <el-button :icon="Coin" :disabled="!game?.id" @click="score">
            {{ game?.status === "SCORING" ? "确认数子" : "数子" }}
          </el-button>
          <el-button plain :icon="Aim" :disabled="!game?.id || game?.status !== 'SCORING'" @click="toggleDeadMode">
            {{ deadMode ? "退出标死" : "标记死子" }}
          </el-button>
          <el-button plain :icon="Refresh" :disabled="!game?.id || game?.status !== 'SCORING'" @click="resumeGame">
            恢复对局
          </el-button>
          <el-button :icon="Refresh" :disabled="!game?.id" @click="refreshGame">刷新</el-button>
          <el-button type="danger" plain :icon="Warning" :disabled="!game?.id || game?.status !== 'PLAYING'" @click="resign">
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
        <div class="message">{{ message }}</div>
      </section>

      <section class="panel winrate-panel">
        <h2>实时胜率</h2>
        <div class="winrate-content">
          <div class="winrate-head">
            <span><span class="stone-mark black"></span>黑 {{ winRate.blackText }}</span>
            <span>白 {{ winRate.whiteText }}<span class="stone-mark white"></span></span>
          </div>
          <div :class="['winrate-track', { muted: !winRateReady }]">
            <span class="winrate-black" :style="{ width: `${winRate.black}%` }"></span>
          </div>
          <div class="winrate-meta">
            <span>{{ winRateSourceText }}</span>
            <span>{{ winRateLeadText }}</span>
          </div>
        </div>
      </section>

      <section class="panel clock-panel">
        <h2>棋钟</h2>
        <div class="clock-grid">
          <div :class="['clock-card', { active: game?.turn === 'BLACK' && game?.status === 'PLAYING' }]">
            <span><span class="stone-mark black"></span>黑方</span>
            <strong>{{ blackClockText }}</strong>
            <small>{{ blackByoyomiText }}</small>
          </div>
          <div :class="['clock-card', { active: game?.turn === 'WHITE' && game?.status === 'PLAYING' }]">
            <span><span class="stone-mark white"></span>白方</span>
            <strong>{{ whiteClockText }}</strong>
            <small>{{ whiteByoyomiText }}</small>
          </div>
        </div>
      </section>

      <section class="panel result-panel">
        <h2>结果</h2>
        <div class="score-box">
          <div><span>状态</span><span>{{ statusText }}</span></div>
          <div><span>贴目</span><span>白 +{{ game?.komi ?? 6.5 }}</span></div>
          <div><span>胜负</span><span>{{ game?.result?.text || "未终局" }}</span></div>
          <div><span>死子</span><span>黑 {{ scoreInfo.blackDead }} / 白 {{ scoreInfo.whiteDead }}</span></div>
          <div><span>确认</span><span>{{ scoreConfirmText }}</span></div>
        </div>
        <div class="action-grid result-actions">
          <el-button plain :disabled="!game?.id" @click="downloadSgf">导出 SGF</el-button>
          <el-button type="primary" plain :disabled="!game?.id" @click="goAnalysis">KataGo 复盘</el-button>
        </div>
      </section>

      <GameHistory :moves="reversedMoves" />
    </aside>
  </section>
</template>

<script setup>
import "../styles/battle.css";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  Aim,
  CircleClose,
  Coin,
  Refresh,
  Search,
  Timer,
  UserFilled,
  View,
  VideoPlay,
  Warning
} from "@element-plus/icons-vue";
import BoardGrid from "../components/BoardGrid.vue";
import GameHistory from "../components/GameHistory.vue";
import MatchSummary from "../components/MatchSummary.vue";
import {
  cancelMatch,
  confirmScore,
  createAiGame,
  createSelfGame,
  exportGameSgf,
  gameEventUrl,
  getAiHint,
  getGame,
  getTicket,
  joinMatch,
  markDeadStone,
  matchTicketEventUrl,
  playMove,
  resumeScoringGame,
  warmUpKataGo
} from "../api";
import { colorName } from "../utils/go";
import { buildSgfFromGame } from "../utils/sgf";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const router = useRouter();
const size = ref(19);
const humanColor = ref("BLACK");
const aiDifficulty = ref("NORMAL");
const mainTimeMinutes = ref(30);
const byoyomiSeconds = ref(30);
const byoyomiPeriods = ref(3);
const playerId = ref(props.currentUser?.id || null);
const ticketId = ref(null);
const game = ref(null);
const refreshing = ref(false);
const startingAi = ref(false);
const hintLoading = ref(false);
const hint = ref(null);
const message = ref("请选择 AI 对战或匹配玩家。");
const pollTimer = ref(null);
const gameStream = ref(null);
const ticketStream = ref(null);
const territoryMode = ref("NONE");
const deadMode = ref(false);
const nowTick = ref(Date.now());
const clockTimer = ref(null);
const boardSize = computed(() => game.value?.size || size.value);
const board = computed(() => game.value?.board || Array(boardSize.value * boardSize.value).fill(0));
const turnClass = computed(() => (game.value?.turn === "WHITE" ? "white" : "black"));
const reversedMoves = computed(() => [...(game.value?.moves || [])].reverse());
const territoryOverlay = computed(() => {
  if (territoryMode.value === "NONE") return [];
  return estimateTerritory(board.value, boardSize.value).map(value => value === territoryMode.value ? value : 0);
});
const hintIndex = computed(() => {
  if (!hint.value || hint.value.pass || !Number.isInteger(hint.value.x) || !Number.isInteger(hint.value.y)) return -1;
  const index = hint.value.y * boardSize.value + hint.value.x;
  return board.value[index] === 0 ? index : -1;
});
const canRequestHint = computed(() => {
  if (!game.value?.id || game.value.status !== "PLAYING" || hintLoading.value) return false;
  if (game.value.mode === "SELF") return true;
  return myColor() === game.value.turn;
});
const scoreInfo = computed(() => {
  const dead = new Set(game.value?.deadStones || []);
  let blackDead = 0;
  let whiteDead = 0;
  for (const index of dead) {
    if (board.value[index] === 1) blackDead++;
    if (board.value[index] === 2) whiteDead++;
  }
  return { blackDead, whiteDead };
});
const scoreConfirmText = computed(() => {
  const confirmations = game.value?.scoreConfirmations || {};
  const black = confirmations.BLACK ? "黑已确认" : "黑未确认";
  const white = confirmations.WHITE ? "白已确认" : "白未确认";
  return `${black}，${white}`;
});
const blackClock = computed(() => clockFor("BLACK"));
const whiteClock = computed(() => clockFor("WHITE"));
const blackClockText = computed(() => formatClock(blackClock.value.mainLeft));
const whiteClockText = computed(() => formatClock(whiteClock.value.mainLeft));
const blackByoyomiText = computed(() => byoyomiText(blackClock.value));
const whiteByoyomiText = computed(() => byoyomiText(whiteClock.value));
const winRateReady = computed(() => {
  return Number.isFinite(Number(game.value?.blackWinRate)) && Number.isFinite(Number(game.value?.whiteWinRate));
});
const winRate = computed(() => {
  if (!winRateReady.value) {
    return {
      black: 50,
      white: 50,
      blackText: "--",
      whiteText: "--"
    };
  }

  const rawBlack = clampPercent(Number(game.value.blackWinRate));
  const rawWhite = clampPercent(Number(game.value.whiteWinRate));
  const total = rawBlack + rawWhite;
  const black = total > 0 ? (rawBlack / total) * 100 : 50;
  const white = 100 - black;
  return {
    black,
    white,
    blackText: `${rawBlack.toFixed(1)}%`,
    whiteText: `${rawWhite.toFixed(1)}%`
  };
});
const winRateSourceText = computed(() => {
  const source = game.value?.winRateSource;
  const visits = Number(game.value?.winRateVisits);
  if (source === "KATAGO") {
    return Number.isFinite(visits) && visits > 0 ? `KataGo 分析 ${visits} 访` : "KataGo 分析";
  }
  if (source === "LOCAL_ESTIMATE") return "本地估值";
  if (source === "RESULT") return "终局结果";
  return "等待分析";
});
const winRateLeadText = computed(() => {
  if (!winRateReady.value) return "暂无胜率";
  if (game.value?.winRateSource === "RESULT") return game.value?.result?.text || "已终局";
  const lead = Number(game.value?.winRateScoreLead);
  if (!Number.isFinite(lead)) return "目差分析中";
  if (Math.abs(lead) < 0.05) return "局面接近";
  return `${lead > 0 ? "黑方" : "白方"}领先 ${Math.abs(lead).toFixed(1)} 目`;
});

onMounted(() => {
  clockTimer.value = window.setInterval(() => {
    nowTick.value = Date.now();
  }, 1000);
  const gameId = route.query.gameId;
  if (gameId) {
    loadGameFromRoute(String(gameId));
  }
});

const statusText = computed(() => {
  if (!game.value) return "未开始";
  if (game.value.status === "FINISHED") return "已结束";
  if (game.value.status === "SCORING") return "数子确认";
  return "进行中";
});

const turnText = computed(() => {
  if (!game.value) return "等待开局";
  if (game.value.status === "FINISHED") return "对局结束";
  if (game.value.mode === "SELF") return `${colorName(game.value.turn)}行棋`;
  const mine = myColor();
  const suffix = mine === game.value.turn ? "，轮到你" : "行棋";
  return `${colorName(game.value.turn)}${suffix}`;
});

function myColor() {
  if (!game.value || !playerId.value) return null;
  if (game.value.seats?.BLACK?.id === playerId.value) return "BLACK";
  if (game.value.seats?.WHITE?.id === playerId.value) return "WHITE";
  return null;
}

function canPlayAt(index) {
  if (!game.value) return false;
  if (game.value.status === "SCORING") return deadMode.value && board.value[index] !== 0;
  if (game.value.status !== "PLAYING") return false;
  if (board.value[index] !== 0) return false;
  if (game.value.mode === "SELF") return true;
  return myColor() === game.value.turn;
}

function syncGame(nextGame) {
  const previousKey = game.value ? `${game.value.id}:${game.value.turn}:${game.value.moves?.length || 0}:${game.value.lastMove ?? -1}` : "";
  game.value = nextGame;
  if (nextGame?.size) {
    size.value = nextGame.size;
  }
  const nextKey = nextGame ? `${nextGame.id}:${nextGame.turn}:${nextGame.moves?.length || 0}:${nextGame.lastMove ?? -1}` : "";
  if (previousKey !== nextKey) {
    hint.value = null;
  }
}

async function startAiGame() {
  stopPolling();
  startingAi.value = true;
  message.value = "正在启动 KataGo...";
  try {
    const status = await warmUpKataGo();
    if (!status.configured || !status.running) {
      throw new Error(`KataGo 未就绪：${status.lastFailure || "请检查 katago.enabled、可执行文件、配置文件和模型路径。"}`);
    }
    const response = await createAiGame({
      playerName: props.currentUser?.username || "玩家",
      size: size.value,
      humanColor: humanColor.value,
      difficulty: aiDifficulty.value,
      requireKataGo: true,
      mainTimeSeconds: Math.max(1, Number(mainTimeMinutes.value) || 30) * 60,
      byoyomiSeconds: Math.max(5, Number(byoyomiSeconds.value) || 30),
      byoyomiPeriods: Math.max(0, Number(byoyomiPeriods.value) || 0)
    });
    playerId.value = response.playerId;
    syncGame(response.game);
    ticketId.value = null;
    message.value = `KataGo AI 对局已开始，AI 用时 ${response.game.aiLastDecisionMs ?? "-"} ms。`;
    startGamePolling();
  } catch (error) {
    message.value = error.message;
  } finally {
    startingAi.value = false;
  }
}

async function startSelfGame() {
  stopPolling();
  try {
    const response = await createSelfGame({
      playerName: props.currentUser?.username || "玩家",
      size: size.value,
      mainTimeSeconds: Math.max(1, Number(mainTimeMinutes.value) || 30) * 60,
      byoyomiSeconds: Math.max(5, Number(byoyomiSeconds.value) || 30),
      byoyomiPeriods: Math.max(0, Number(byoyomiPeriods.value) || 0)
    });
    playerId.value = response.playerId;
    syncGame(response.game);
    ticketId.value = null;
    message.value = "自己对局已开始，黑方先行。";
    startGamePolling();
  } catch (error) {
    message.value = error.message;
  }
}

async function startMatch() {
  stopPolling();
  try {
    const response = await joinMatch({
      playerName: props.currentUser?.username || "玩家",
      size: size.value,
      mainTimeSeconds: Math.max(1, Number(mainTimeMinutes.value) || 30) * 60,
      byoyomiSeconds: Math.max(5, Number(byoyomiSeconds.value) || 30),
      byoyomiPeriods: Math.max(0, Number(byoyomiPeriods.value) || 0)
    });
    playerId.value = response.playerId;
    ticketId.value = response.ticket.id;
    if (response.game) {
      syncGame(response.game);
      message.value = "匹配成功，你执白。";
      startGamePolling();
      return;
    }
    game.value = null;
    message.value = "正在等待另一名玩家...";
    startTicketStream();
    startTicketPolling();
  } catch (error) {
    message.value = error.message;
  }
}

async function pollTicket() {
  if (!ticketId.value) return;
  const ticket = await getTicket(ticketId.value);
  if (ticket.status === "CANCELLED") {
    stopPolling();
    ticketId.value = null;
    message.value = "已取消匹配。";
    return;
  }
  if (ticket.status === "MATCHED" && ticket.gameId) {
    syncGame(await getGame(ticket.gameId));
    message.value = "匹配成功，你执黑。";
    stopPolling();
    startGamePolling();
  }
}

async function cancelWaitingMatch() {
  if (!ticketId.value || game.value) {
    message.value = "当前没有等待中的匹配。";
    return;
  }
  try {
    await cancelMatch(ticketId.value);
    stopPolling();
    ticketId.value = null;
    message.value = "已取消匹配。";
  } catch (error) {
    message.value = error.message;
  }
}

async function refreshGame(options = {}) {
  const silent = options.silent === true;
  if (!game.value?.id) {
    if (!silent) message.value = "请先开始一局棋。";
    return;
  }

  if (!silent) {
    refreshing.value = true;
    message.value = "正在刷新棋局...";
  }

  try {
    const latest = await getGame(game.value.id);
    syncGame(latest);
    if (!silent) {
      message.value = `棋局已刷新，当前 ${latest.moves?.length || 0} 手。`;
    }
  } catch (error) {
    if (silent) throw error;
    message.value = error.message;
  } finally {
    if (!silent) {
      refreshing.value = false;
    }
  }
}

async function loadGameFromRoute(gameId) {
  stopPolling();
  message.value = "正在加载赛事对局...";
  try {
    const latest = await getGame(gameId);
    playerId.value = props.currentUser?.id || playerId.value;
    syncGame(latest);
    ticketId.value = null;
    message.value = "赛事对局已加载。";
    startGamePolling();
  } catch (error) {
    message.value = error.message || "赛事对局加载失败。";
  }
}

async function place(index) {
  if (game.value?.status === "SCORING" && deadMode.value) {
    const x = index % boardSize.value;
    const y = Math.floor(index / boardSize.value);
    try {
      syncGame(await markDeadStone(game.value.id, x, y));
      message.value = "死子标记已更新，双方需要重新确认数子。";
    } catch (error) {
      message.value = error.message;
    }
    return;
  }
  hint.value = null;
  const x = index % boardSize.value;
  const y = Math.floor(index / boardSize.value);
  const rollbackGame = game.value?.mode === "AI" ? previewLocalPlay(index) : null;
  await sendMove({ type: "PLAY", x, y }, rollbackGame);
}

async function pass() {
  hint.value = null;
  await sendMove({ type: "PASS" });
}

async function resign() {
  hint.value = null;
  await sendMove({ type: "RESIGN" });
}

async function requestAiHint() {
  if (!game.value?.id) {
    message.value = "请先开始一局棋。";
    return;
  }
  hintLoading.value = true;
  message.value = "KataGo 正在计算最佳走法...";
  try {
    const response = await getAiHint(game.value.id);
    hint.value = response;
    if (response.pass) {
      message.value = `${colorName(response.color)}当前最佳建议：停一手。`;
      return;
    }
    message.value = `${colorName(response.color)}最佳走法：${response.coord}，已用绿色圆点标出。`;
  } catch (error) {
    message.value = error.message;
  } finally {
    hintLoading.value = false;
  }
}

async function score() {
  if (!game.value?.id) {
    message.value = "请先开始一局棋。";
    return;
  }
  if (game.value.status === "SCORING") {
    try {
      syncGame(await confirmScore(game.value.id));
      message.value = game.value.status === "FINISHED" ? (game.value.result?.text || "终局已确认。") : "已确认数子，等待对方确认。";
    } catch (error) {
      message.value = error.message;
    }
    return;
  }
  try {
    syncGame(await confirmScore(game.value.id));
    message.value = "已进入数子确认，请标记死子后双方确认。";
    return;
  } catch (error) {
    message.value = error.message;
  }
}

function toggleDeadMode() {
  deadMode.value = !deadMode.value;
  message.value = deadMode.value ? "点击棋盘上的棋子可切换死子标记。" : "已退出死子标记。";
}

async function resumeGame() {
  if (!game.value?.id) return;
  try {
    syncGame(await resumeScoringGame(game.value.id));
    deadMode.value = false;
    message.value = "已恢复对局。";
  } catch (error) {
    message.value = error.message;
  }
}

function localScoreEstimate() {
  const estimate = estimateScore(board.value, boardSize.value, game.value?.komi ?? 6.5);
  const winner = estimate.black > estimate.white ? "黑方" : "白方";
  const margin = Math.abs(estimate.black - estimate.white).toFixed(1);
  message.value = `当前数子：黑方 ${estimate.black.toFixed(1)}，白方 ${estimate.white.toFixed(1)}。${winner}暂时领先 ${margin} 目，对局未结束，可继续落子。`;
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
  if (!game.value?.id || !playerId.value) return;
  try {
    syncGame(await playMove(game.value.id, move));
    message.value = game.value.result?.text || "已同步。";
  } catch (error) {
    if (rollbackGame) {
      syncGame(rollbackGame);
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
  message.value = "已落子，正在等待 AI 应手...";
  return previous;
}

function estimateScore(currentBoard, currentSize, komi) {
  const visited = Array(currentBoard.length).fill(false);
  let black = 0;
  let white = Number(komi) || 0;

  for (const stone of currentBoard) {
    if (stone === 1) black++;
    if (stone === 2) white++;
  }

  for (let index = 0; index < currentBoard.length; index++) {
    if (currentBoard[index] !== 0 || visited[index]) continue;

    const queue = [index];
    const area = [];
    const borders = new Set();
    visited[index] = true;

    while (queue.length) {
      const current = queue.pop();
      area.push(current);
      for (const next of neighbors(current, currentSize)) {
        const value = currentBoard[next];
        if (value === 0 && !visited[next]) {
          visited[next] = true;
          queue.push(next);
        } else if (value !== 0) {
          borders.add(value);
        }
      }
    }

    if (borders.size === 1) {
      if (borders.has(1)) black += area.length;
      if (borders.has(2)) white += area.length;
    }
  }

  return { black, white };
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

function clampPercent(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function clockFor(color) {
  const source = game.value || {};
  let mainLeft = Number(color === "BLACK" ? source.blackTimeLeftSeconds : source.whiteTimeLeftSeconds);
  let periodsLeft = Number(color === "BLACK" ? source.blackByoyomiPeriodsLeft : source.whiteByoyomiPeriodsLeft);
  const byoSeconds = Math.max(1, Number(source.byoyomiSeconds) || byoyomiSeconds.value || 30);
  if (!Number.isFinite(mainLeft)) mainLeft = Number(source.mainTimeSeconds) || mainTimeMinutes.value * 60;
  if (!Number.isFinite(periodsLeft)) periodsLeft = Number(source.byoyomiPeriods) || byoyomiPeriods.value || 0;

  if (source.status === "PLAYING" && source.turn === color && source.lastTurnStartedAt) {
    const started = new Date(source.lastTurnStartedAt).getTime();
    const elapsed = Number.isFinite(started) ? Math.max(0, Math.floor((nowTick.value - started) / 1000)) : 0;
    if (mainLeft > 0) {
      const fromMain = Math.min(mainLeft, elapsed);
      mainLeft -= fromMain;
      const remainingElapsed = elapsed - fromMain;
      if (remainingElapsed > 0 && periodsLeft > 0) {
        periodsLeft = Math.max(0, periodsLeft - Math.ceil(remainingElapsed / byoSeconds));
      }
    } else if (periodsLeft > 0) {
      periodsLeft = Math.max(0, periodsLeft - Math.ceil(elapsed / byoSeconds));
    }
  }

  return { mainLeft: Math.max(0, mainLeft), periodsLeft: Math.max(0, periodsLeft), byoyomiSeconds: byoSeconds };
}

function formatClock(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

function byoyomiText(clock) {
  const configured = Number(game.value?.byoyomiPeriods ?? byoyomiPeriods.value) || 0;
  if (configured <= 0) return "无读秒";
  if (clock.mainLeft > 0) return `${clock.byoyomiSeconds} 秒 x ${clock.periodsLeft}`;
  return `读秒 ${clock.byoyomiSeconds} 秒 x ${clock.periodsLeft}`;
}

async function downloadSgf() {
  if (!game.value?.id) return;
  try {
    let content = "";
    try {
      content = await exportGameSgf(game.value.id);
    } catch {
      content = buildSgfFromGame(game.value);
    }
    const blob = new Blob([content], { type: "application/x-go-sgf;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `game-${game.value.id}.sgf`;
    link.click();
    URL.revokeObjectURL(url);
    message.value = "SGF 已导出。";
  } catch (error) {
    message.value = error.message || "SGF 导出失败。";
  }
}

function goAnalysis() {
  if (!game.value?.id) return;
  router.push(`/replay/${game.value.id}?analysis=1`);
}

function startTicketPolling() {
  pollTimer.value = window.setInterval(() => {
    pollTicket().catch(error => {
      message.value = error.message;
    });
  }, 1200);
}

function startGamePolling() {
  startGameStream();
  pollTimer.value = window.setInterval(() => {
    refreshGame({ silent: true }).catch(error => {
      message.value = error.message;
    });
  }, 5000);
}

function stopPolling() {
  if (pollTimer.value) {
    window.clearInterval(pollTimer.value);
    pollTimer.value = null;
  }
  stopGameStream();
  stopTicketStream();
}

function startGameStream() {
  stopGameStream();
  if (!game.value?.id) return;
  const source = new EventSource(gameEventUrl(game.value.id));
  source.addEventListener("game", event => {
    try {
      syncGame(JSON.parse(event.data));
    } catch {
      message.value = "实时同步数据解析失败，已保留轮询刷新。";
    }
  });
  source.onerror = () => {
    message.value = "实时连接暂不可用，正在使用轮询兜底。";
  };
  gameStream.value = source;
}

function startTicketStream() {
  stopTicketStream();
  if (!ticketId.value) return;
  const source = new EventSource(matchTicketEventUrl(ticketId.value));
  source.addEventListener("ticket", event => {
    try {
      const ticket = JSON.parse(event.data);
      if (ticket.status === "MATCHED" && ticket.gameId) {
        getGame(ticket.gameId).then(latest => {
          stopPolling();
          syncGame(latest);
          message.value = "匹配成功。";
          startGamePolling();
        }).catch(error => {
          message.value = error.message;
        });
      }
      if (ticket.status === "CANCELLED") {
        message.value = "匹配已取消。";
        stopTicketStream();
      }
    } catch {
      message.value = "匹配事件解析失败，保留轮询兜底。";
    }
  });
  source.onerror = () => {
    message.value = "匹配实时连接暂不可用，正在使用轮询兜底。";
  };
  ticketStream.value = source;
}

function stopGameStream() {
  if (gameStream.value) {
    gameStream.value.close();
    gameStream.value = null;
  }
}

function stopTicketStream() {
  if (ticketStream.value) {
    ticketStream.value.close();
    ticketStream.value = null;
  }
}

onBeforeUnmount(() => {
  stopPolling();
  if (clockTimer.value) {
    window.clearInterval(clockTimer.value);
    clockTimer.value = null;
  }
});
</script>
