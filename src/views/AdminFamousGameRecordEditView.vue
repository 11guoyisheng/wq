<template>
  <section class="famous-record-workspace">
    <header class="topbar">
      <div>
        <h2>编辑棋谱</h2>
        <p>{{ editForm.title || "通过棋盘落子或 SGF 内容维护棋谱。" }}</p>
      </div>
      <div class="famous-record-topbar-actions">
        <el-button :icon="ArrowLeft" plain @click="router.push('/admin/famous-games')">返回</el-button>
        <el-button type="primary" :loading="saving" @click="saveRecord">保存</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有棋谱管理权限。</div>

    <div v-else-if="loading" class="panel famous-record-placeholder">
      <strong>正在加载棋谱...</strong>
    </div>

    <form v-else class="panel famous-record-edit-form" @submit.prevent="saveRecord">
      <label>
        棋谱标题
        <input v-model.trim="editForm.title" type="text" maxlength="100" />
      </label>

      <div class="famous-record-form-row">
        <label>
          黑方棋手
          <input v-model.trim="editForm.blackPlayer" type="text" maxlength="60" />
        </label>
        <label>
          白方棋手
          <input v-model.trim="editForm.whitePlayer" type="text" maxlength="60" />
        </label>
      </div>

      <div class="famous-record-form-row">
        <label>
          赛事
          <input v-model.trim="editForm.eventName" type="text" maxlength="100" />
        </label>
        <label>
          日期
          <input v-model.trim="editForm.gameDate" type="text" maxlength="20" />
        </label>
      </div>

      <div class="famous-record-form-row compact">
        <label>
          棋盘
          <select v-model.number="editForm.boardSize" @change="resetManualEditorForSize">
            <option :value="19">19 路</option>
            <option :value="13">13 路</option>
            <option :value="9">9 路</option>
          </select>
        </label>
        <label>
          贴目
          <input v-model.number="editForm.komi" type="number" min="0" max="20" step="0.5" />
        </label>
        <label>
          结果
          <input v-model.trim="editForm.result" type="text" maxlength="80" />
        </label>
      </div>

      <label>
        棋谱说明
        <textarea v-model.trim="editForm.description" maxlength="800"></textarea>
      </label>

      <div class="resource-fee-box">
        <el-checkbox v-model="editForm.isPaid">设为收费棋谱</el-checkbox>
        <label>
          收费金额（元）
          <input
            v-model.number="editForm.priceYuan"
            type="number"
            min="0"
            max="9999.99"
            step="0.01"
            :disabled="!editForm.isPaid"
          />
        </label>
        <small>当前价格：{{ editForm.isPaid ? priceText({ priceFen: yuanToFen(editForm.priceYuan) }) : "免费" }}</small>
      </div>

      <section class="famous-record-manual-panel">
        <div class="famous-record-manual-head">
          <div>
            <h3>落子编辑</h3>
            <p>点击棋盘按当前手番追加落子，右侧手顺会同步生成 SGF。</p>
          </div>
          <el-tag effect="plain">下一手：{{ manualTurnText }}</el-tag>
        </div>

        <div class="famous-record-manual-stage">
          <BoardGrid
            :board="manualBoard"
            :size="editForm.boardSize"
            :turn="manualTurn"
            :last-move="manualLastMove"
            :interactive="true"
            compact
            @play="playManualMove"
          />

          <aside class="famous-record-manual-side">
            <div class="famous-record-manual-actions">
              <el-button plain size="small" @click="loadManualEditorFromSgf">从 SGF 载入</el-button>
              <el-button plain size="small" :disabled="!manualMoves.length" @click="undoManualMove">撤销一手</el-button>
              <el-button plain size="small" @click="passManualMove">停一手</el-button>
              <el-button plain size="small" @click="clearManualMoves">清空重录</el-button>
            </div>

            <div class="famous-record-manual-summary">
              <span>当前手数</span>
              <strong>{{ manualMoves.length }} 手</strong>
              <small>{{ manualMoveHint }}</small>
            </div>

            <div class="famous-record-manual-moves">
              <button v-for="move in manualMoves" :key="move.number" type="button">
                {{ move.number }}. {{ sgfMoveText(move) }}
              </button>
            </div>
          </aside>
        </div>
      </section>

      <label>
        SGF 内容（可继续手动调整）
        <textarea
          v-model.trim="editForm.sgfContent"
          class="famous-record-sgf-textarea"
          @input="manualDirty = false"
        ></textarea>
      </label>

      <el-checkbox v-model="editForm.published">发布给用户学习</el-checkbox>

      <div class="form-actions">
        <span>{{ editMessage }}</span>
        <el-button plain @click="router.push('/admin/famous-games')">返回</el-button>
        <el-button type="primary" native-type="submit" :loading="saving">保存</el-button>
      </div>
    </form>
  </section>
</template>

<script setup>
import "../styles/famous-game-records.css";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { ArrowLeft } from "@element-plus/icons-vue";
import { useRoute, useRouter } from "vue-router";
import BoardGrid from "../components/BoardGrid.vue";
import { getFamousGameRecord, updateFamousGameRecord } from "../api";
import { coord } from "../utils/go";
import { applySgfMove, buildSgfRecord, parseSgf, sgfMoveText } from "../utils/sgf";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const saving = ref(false);
const editMessage = ref("点击棋盘可直接追加手顺。");
const editForm = reactive(defaultForm());
const manualBoard = ref(emptyBoard(19));
const manualInitialBoard = ref(emptyBoard(19));
const manualMoves = ref([]);
const manualTurn = ref("BLACK");
const manualDirty = ref(false);

const manualLastMove = computed(() => {
  const lastMove = [...manualMoves.value].reverse().find((move) => move.type === "PLAY" && move.point);
  return lastMove?.point ? lastMove.point.y * editForm.boardSize + lastMove.point.x : -1;
});
const manualTurnText = computed(() => (manualTurn.value === "WHITE" ? "白方" : "黑方"));
const manualMoveHint = computed(() => {
  const lastMove = manualMoves.value.at(-1);
  return lastMove ? `最后一手：${sgfMoveText(lastMove)}` : "点击棋盘开始录入。";
});

onMounted(loadRecord);

watch(
  () => props.currentUser?.isAdmin,
  (isAdmin) => {
    if (isAdmin && !editForm.title && !loading.value) {
      loadRecord();
    }
  }
);

function defaultForm() {
  return {
    title: "",
    description: "",
    blackPlayer: "",
    whitePlayer: "",
    eventName: "",
    gameDate: "",
    boardSize: 19,
    komi: 6.5,
    result: "",
    sgfContent: "",
    isPaid: false,
    priceYuan: 0,
    published: true
  };
}

async function loadRecord() {
  if (!props.currentUser?.isAdmin) return;
  loading.value = true;
  try {
    const record = await getFamousGameRecord(route.params.id);
    Object.assign(editForm, defaultForm(), {
      title: record.title,
      description: record.description || "",
      blackPlayer: record.blackPlayer,
      whitePlayer: record.whitePlayer,
      eventName: record.eventName || "",
      gameDate: record.gameDate || "",
      boardSize: record.boardSize || 19,
      komi: Number(record.komi ?? 6.5),
      result: record.result || "",
      sgfContent: record.sgfContent || "",
      isPaid: Number(record.priceFen || 0) > 0,
      priceYuan: fenToYuan(record.priceFen),
      published: record.published
    });
    loadManualEditorFromSgf(false);
    editMessage.value = "点击棋盘可直接追加手顺。";
  } catch (error) {
    editMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

async function saveRecord() {
  if (manualDirty.value) {
    writeSgfFromManual();
  }
  if (!validateForm()) return;
  saving.value = true;
  try {
    await updateFamousGameRecord(route.params.id, {
      ...editForm,
      priceFen: editForm.isPaid ? yuanToFen(editForm.priceYuan) : 0
    });
    router.push("/admin/famous-games");
  } catch (error) {
    editMessage.value = error.message;
  } finally {
    saving.value = false;
  }
}

function loadManualEditorFromSgf(showMessage = true) {
  const parsedRecord = parseSgf(editForm.sgfContent);
  editForm.boardSize = parsedRecord.size || editForm.boardSize || 19;
  manualInitialBoard.value = normalizedBoard(parsedRecord.initialBoard, editForm.boardSize);
  manualMoves.value = parsedRecord.moves.map((move) => ({
    ...move,
    point: move.point ? { ...move.point } : null,
    captured: (move.captured || []).map((point) => ({ ...point }))
  }));
  rebuildManualState();
  manualDirty.value = false;
  if (showMessage) {
    editMessage.value = `已从 SGF 载入 ${manualMoves.value.length} 手。`;
  }
}

function resetManualEditorForSize() {
  manualInitialBoard.value = emptyBoard(editForm.boardSize);
  manualMoves.value = [];
  rebuildManualState();
  writeSgfFromManual("棋盘路数已变更，已清空手顺并更新 SGF。");
}

function playManualMove(index) {
  if (manualBoard.value[index] !== 0) return;
  const size = Number(editForm.boardSize || 19);
  const point = {
    x: index % size,
    y: Math.floor(index / size)
  };
  manualMoves.value = [
    ...manualMoves.value,
    {
      number: manualMoves.value.length + 1,
      color: manualTurn.value,
      type: "PLAY",
      point,
      coord: coord(index, size),
      captured: [],
      comment: ""
    }
  ];
  rebuildManualState();
  writeSgfFromManual(`已添加第 ${manualMoves.value.length} 手。`);
}

function passManualMove() {
  manualMoves.value = [
    ...manualMoves.value,
    {
      number: manualMoves.value.length + 1,
      color: manualTurn.value,
      type: "PASS",
      point: null,
      coord: "PASS",
      captured: [],
      comment: ""
    }
  ];
  rebuildManualState();
  writeSgfFromManual(`已添加第 ${manualMoves.value.length} 手停一手。`);
}

function undoManualMove() {
  if (!manualMoves.value.length) return;
  manualMoves.value = manualMoves.value.slice(0, -1);
  rebuildManualState();
  writeSgfFromManual("已撤销一手。");
}

function clearManualMoves() {
  manualInitialBoard.value = emptyBoard(editForm.boardSize);
  manualMoves.value = [];
  rebuildManualState();
  writeSgfFromManual("已清空手顺，可以重新落子编辑。");
}

function rebuildManualState() {
  const size = Number(editForm.boardSize || 19);
  let board = normalizedBoard(manualInitialBoard.value, size);
  const nextMoves = manualMoves.value.map((move, index) => {
    const normalizedMove = {
      ...move,
      number: index + 1,
      type: move.point ? "PLAY" : "PASS",
      coord: move.point ? coord(move.point.y * size + move.point.x, size) : "PASS"
    };
    const result = applySgfMove(board, size, normalizedMove.color, normalizedMove.point);
    board = result.board;
    return {
      ...normalizedMove,
      captured: result.captured
    };
  });
  manualMoves.value = nextMoves;
  manualBoard.value = board;
  manualTurn.value = nextMoves.at(-1)?.color === "BLACK" ? "WHITE" : "BLACK";
}

function writeSgfFromManual(message = "") {
  editForm.sgfContent = buildSgfRecord({
    ...editForm,
    initialBoard: manualInitialBoard.value,
    moves: manualMoves.value
  });
  manualDirty.value = true;
  if (message) {
    editMessage.value = message;
  }
}

function validateForm() {
  if (!editForm.title) {
    editMessage.value = "请填写棋谱标题。";
    return false;
  }
  if (!editForm.blackPlayer || !editForm.whitePlayer) {
    editMessage.value = "请填写黑白双方棋手。";
    return false;
  }
  if (!editForm.sgfContent) {
    editMessage.value = "请填写 SGF 内容。";
    return false;
  }
  if (editForm.isPaid && yuanToFen(editForm.priceYuan) <= 0) {
    editMessage.value = "收费棋谱请填写大于 0 的金额。";
    return false;
  }
  return true;
}

function emptyBoard(size) {
  const boardSize = Number(size || 19);
  return Array(boardSize * boardSize).fill(0);
}

function normalizedBoard(board, size) {
  const expectedLength = Number(size || 19) * Number(size || 19);
  if (Array.isArray(board) && board.length === expectedLength) {
    return [...board];
  }
  return emptyBoard(size);
}

function yuanToFen(value) {
  return Math.round(Number(value || 0) * 100);
}

function fenToYuan(value) {
  return Number((Number(value || 0) / 100).toFixed(2));
}

function priceText(record) {
  const priceFen = Number(record?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}
</script>
