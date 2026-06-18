<template>
  <section class="famous-record-workspace">
    <header class="topbar">
      <div>
        <h2>{{ selectedRecord?.title || "棋谱详情" }}</h2>
        <p>{{ selectedRecord?.description || "查看完整对局过程和逐手回放。" }}</p>
      </div>
      <el-button :icon="ArrowLeft" plain @click="router.push('/famous-games')">返回</el-button>
    </header>

    <section v-if="selectedRecord && !canReadRecord" class="panel famous-record-placeholder">
      <strong>该棋谱为付费内容</strong>
      <span>{{ selectedRecord.blackPlayer }} vs {{ selectedRecord.whitePlayer }} · {{ priceText(selectedRecord) }}</span>
      <el-button type="primary" :loading="paying" @click="payForRecord">支付宝支付 {{ priceText(selectedRecord) }}</el-button>
      <span>{{ paymentMessage }}</span>
    </section>

    <section v-else-if="selectedRecord" class="panel famous-record-board-panel">
      <div class="famous-record-detail-head">
        <div>
          <h2>{{ selectedRecord.title }}</h2>
          <p>{{ selectedRecord.blackPlayer }} vs {{ selectedRecord.whitePlayer }}</p>
        </div>
        <el-tag effect="plain">{{ parsedRecord.size }} 路</el-tag>
      </div>

      <div class="famous-record-stage">
        <BoardGrid
          :board="replayBoard"
          :size="parsedRecord.size"
          :turn="replayTurn"
          :last-move="lastMoveIndex"
          :interactive="false"
        />

        <aside class="famous-record-side">
          <section class="famous-record-meta">
            <div><span>黑方</span><strong>{{ selectedRecord.blackPlayer || parsedRecord.meta.blackPlayer || "-" }}</strong></div>
            <div><span>白方</span><strong>{{ selectedRecord.whitePlayer || parsedRecord.meta.whitePlayer || "-" }}</strong></div>
            <div><span>赛事</span><strong>{{ selectedRecord.eventName || parsedRecord.meta.eventName || "-" }}</strong></div>
            <div><span>日期</span><strong>{{ selectedRecord.gameDate || parsedRecord.meta.gameDate || "-" }}</strong></div>
            <div><span>贴目</span><strong>{{ selectedRecord.komi ?? parsedRecord.meta.komi ?? "-" }}</strong></div>
            <div><span>结果</span><strong>{{ selectedRecord.result || parsedRecord.meta.result || "-" }}</strong></div>
          </section>

          <section class="famous-record-current">
            <span>第 {{ replayStep }} / {{ maxStep }} 手</span>
            <strong>{{ currentMoveText }}</strong>
            <p v-if="currentMove?.comment">{{ currentMove.comment }}</p>
          </section>

          <section class="famous-record-playback-panel">
            <div class="famous-record-controls">
              <el-button :icon="RefreshLeft" :disabled="replayStep <= 0" @click="goStart">开局</el-button>
              <el-button :icon="ArrowLeft" :disabled="replayStep <= 0" @click="prevMove">上一手</el-button>
              <el-button type="primary" :icon="playing ? VideoPause : VideoPlay" :disabled="maxStep === 0" @click="togglePlay">
                {{ playing ? "暂停" : "播放" }}
              </el-button>
              <el-button :icon="ArrowRight" :disabled="replayStep >= maxStep" @click="nextMove">下一手</el-button>
              <el-button :icon="RefreshRight" :disabled="replayStep >= maxStep" @click="goEnd">终局</el-button>
            </div>

            <input
              v-model.number="replayStep"
              class="famous-record-slider"
              type="range"
              min="0"
              :max="maxStep"
              @input="stopPlay"
            />
          </section>

          <section class="famous-record-move-panel">
            <h3>棋谱手顺</h3>
            <div ref="moveListRef" class="famous-record-moves">
              <button
                v-for="move in parsedRecord.moves"
                :key="move.number"
                type="button"
                :data-move-number="move.number"
                :class="{ active: move.number === replayStep }"
                @click="jumpTo(move.number)"
              >
                {{ move.number }}. {{ sgfMoveText(move) }}
              </button>
            </div>
          </section>
        </aside>
      </div>
    </section>

    <section v-else class="panel famous-record-placeholder">
      <strong>{{ loading ? "正在加载棋谱..." : "棋谱不存在或未发布" }}</strong>
      <span>返回列表后可以选择其他棋谱继续学习。</span>
    </section>
  </section>
</template>

<script setup>
import "../styles/famous-game-records.css";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  ArrowLeft,
  ArrowRight,
  RefreshLeft,
  RefreshRight,
  VideoPause,
  VideoPlay
} from "@element-plus/icons-vue";
import BoardGrid from "../components/BoardGrid.vue";
import { createAlipayPagePaymentOrder, getFamousGameRecord, getPaymentOrderByOutTradeNo } from "../api";
import { parseSgf, sgfMoveText } from "../utils/sgf";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const router = useRouter();
const selectedRecord = ref(null);
const loading = ref(false);
const paying = ref(false);
const paymentMessage = ref("");
const replayStep = ref(0);
const playing = ref(false);
const timer = ref(null);
const moveListRef = ref(null);

const canReadRecord = computed(() => Boolean(selectedRecord.value && (!selectedRecord.value.paid || selectedRecord.value.purchased)));
const parsedRecord = computed(() => parseSgf(canReadRecord.value ? selectedRecord.value?.sgfContent || "" : ""));
const maxStep = computed(() => parsedRecord.value.moves.length);
const replayState = computed(() => buildReplayState(parsedRecord.value, replayStep.value));
const replayBoard = computed(() => replayState.value.board);
const replayTurn = computed(() => replayState.value.turn);
const lastMoveIndex = computed(() => replayState.value.lastMove);
const currentMove = computed(() => replayStep.value > 0 ? parsedRecord.value.moves[replayStep.value - 1] : null);
const currentMoveText = computed(() => currentMove.value ? sgfMoveText(currentMove.value) : "开局局面");

watch(replayStep, (value) => {
  if (value < 0) {
    replayStep.value = 0;
    return;
  }
  if (value > maxStep.value) {
    replayStep.value = maxStep.value;
    return;
  }
  scrollCurrentMoveIntoView();
});

onMounted(async () => {
  await syncReturnedPayment();
  await loadRecord();
});
onBeforeUnmount(stopPlay);

async function loadRecord() {
  loading.value = true;
  try {
    selectedRecord.value = await getFamousGameRecord(route.params.id);
    replayStep.value = 0;
  } catch (error) {
    selectedRecord.value = null;
    paymentMessage.value = error.message || "";
  } finally {
    loading.value = false;
  }
}

async function payForRecord() {
  if (!selectedRecord.value || paying.value) return;
  if (!props.currentUser) {
    paymentMessage.value = "请先登录后再购买。";
    return;
  }
  paying.value = true;
  paymentMessage.value = "正在创建支付宝订单...";
  try {
    const order = await createAlipayPagePaymentOrder({
      subject: `棋谱学习：${selectedRecord.value.title}`,
      amountFen: selectedRecord.value.priceFen,
      resourceType: "FAMOUS_GAME",
      resourceId: selectedRecord.value.id
    });
    submitAlipayForm(order.paymentForm);
  } catch (error) {
    paymentMessage.value = error.message || "创建支付订单失败。";
  } finally {
    paying.value = false;
  }
}

async function syncReturnedPayment() {
  const outTradeNo = route.query.out_trade_no || route.query.outTradeNo;
  if (!outTradeNo) return;
  try {
    const order = await getPaymentOrderByOutTradeNo(String(outTradeNo));
    paymentMessage.value = order.status === "PAID" ? "支付成功，权限已刷新。" : `订单状态：${order.status}`;
  } catch (error) {
    paymentMessage.value = error.message || "同步支付状态失败。";
  }
}

function submitAlipayForm(paymentForm) {
  const container = window.document.createElement("div");
  container.style.display = "none";
  container.innerHTML = paymentForm;
  window.document.body.appendChild(container);
  const form = container.querySelector("form");
  if (!form) {
    throw new Error("支付宝支付表单无效");
  }
  form.submit();
}

function priceText(record) {
  const priceFen = Number(record?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}

function buildReplayState(record, step) {
  const board = [...record.initialBoard];
  let turn = "BLACK";
  let lastMove = -1;

  for (const move of record.moves.slice(0, step)) {
    if (move.type === "PLAY" && move.point) {
      const stone = move.color === "WHITE" ? 2 : 1;
      board[move.point.y * record.size + move.point.x] = stone;
      for (const captured of move.captured || []) {
        board[captured.y * record.size + captured.x] = 0;
      }
      lastMove = move.point.y * record.size + move.point.x;
    } else {
      lastMove = -1;
    }
    turn = move.color === "WHITE" ? "BLACK" : "WHITE";
  }

  return { board, turn, lastMove };
}

function prevMove() {
  stopPlay();
  replayStep.value = Math.max(0, replayStep.value - 1);
}

function nextMove() {
  replayStep.value = Math.min(maxStep.value, replayStep.value + 1);
  if (replayStep.value >= maxStep.value) {
    stopPlay();
  }
}

function goStart() {
  stopPlay();
  replayStep.value = 0;
}

function goEnd() {
  stopPlay();
  replayStep.value = maxStep.value;
}

function jumpTo(step) {
  stopPlay();
  replayStep.value = step;
}

function togglePlay() {
  if (playing.value) {
    stopPlay();
    return;
  }
  if (replayStep.value >= maxStep.value) {
    replayStep.value = 0;
  }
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

function scrollCurrentMoveIntoView() {
  if (replayStep.value <= 0) {
    if (moveListRef.value) {
      moveListRef.value.scrollTop = 0;
    }
    return;
  }
  nextTick(() => {
    const container = moveListRef.value;
    if (!container) return;
    const active = container.querySelector(`[data-move-number="${replayStep.value}"]`);
    if (!active) return;
    active.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: playing.value ? "smooth" : "auto"
    });
  });
}
</script>
