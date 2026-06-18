<template>
  <section class="workspace puzzle-view">
    <section class="puzzle-main">
      <header class="topbar">
        <div>
          <h2>闯关</h2>
          <p>完成围棋题目获得经验，提升用户等级。</p>
        </div>
        <div class="level-card">
          <span>当前等级</span>
          <strong>Lv.{{ currentUser?.level ?? 1 }}</strong>
          <span>{{ currentUser?.exp ?? 0 }} EXP</span>
        </div>
      </header>

      <section class="puzzle-filter-panel" aria-label="题目筛选">
        <div class="puzzle-filter-head">
          <span>题目类型</span>
          <label v-if="selectedTypeId" class="puzzle-level-select">
            <span>等级</span>
            <select :value="selectedLevel" @change="selectLevel(Number($event.target.value))">
              <option v-for="level in puzzleLevels" :key="level.value" :value="level.value">
                Lv.{{ level.value }} {{ level.name }}
              </option>
            </select>
          </label>
        </div>

        <div class="puzzle-type-row" role="radiogroup" aria-label="题目类型">
          <button
            v-for="type in puzzleTypes"
            :key="type.id"
            type="button"
            :class="{ active: selectedTypeId === type.id }"
            :title="type.description || type.name"
            @click="selectType(type.id)"
          >
            {{ type.name }}
          </button>
        </div>
      </section>

      <div v-if="activePuzzle" class="puzzle-board-wrap">
        <div class="puzzle-board-head">
          <div>
            <h3>{{ activePuzzle.title }}</h3>
            <p>{{ activePuzzle.description }}</p>
            <div class="puzzle-meta">
              <span>{{ activePuzzle.size }} 路</span>
              <span>{{ colorName(activePuzzle.turn) }}先行</span>
              <span>答案{{ colorName(activePuzzle.answerColor) }}</span>
              <span>Lv.{{ activePuzzle.level }} {{ activePuzzle.levelName }}</span>
              <span>{{ activePuzzle.typeName || "未分类" }}</span>
              <span>+{{ activePuzzle.rewardExp }} EXP</span>
              <strong v-if="solvedPuzzleIds.has(activePuzzle.id)">已通过</strong>
            </div>
          </div>
          <div class="puzzle-actions">
            <el-button type="primary" plain :icon="Aim" :disabled="puzzleAnswerVisible" @click="showPuzzleAnswer">
              显示答案
            </el-button>
          </div>
        </div>

        <BoardGrid
          compact
          :board="displayBoard"
          :size="activePuzzle.size"
          :turn="activeTurn"
          :interactive="!puzzleAnswerVisible && !puzzleSubmitted"
          :last-move="submittedMoveIndex"
          :answer-index="puzzleAnswerIndex"
          :answer-color="activeTurn || activePuzzle.answerColor"
          @play="submitPuzzleAnswer"
        />

        <div v-if="playedMoves.length" class="puzzle-line">
          <span
            v-for="(move, index) in playedMoves"
            :key="`${move.x}-${move.y}-${index}`"
            :class="{ auto: move.automatic, wrong: move.correct === false }"
          >
            {{ index + 1 }}.{{ colorName(move.color) }}{{ moveCoord(move) }}{{ move.automatic ? "应" : "" }}
          </span>
        </div>

        <div v-if="puzzleAnswerVisible" class="answer-tip answer-tip-action">
          <span>答案：{{ puzzleAnswerCoord }}，{{ colorName(activePuzzle.answerColor) }}下在标记交叉点。</span>
          <el-button size="small" plain :icon="RefreshLeft" @click="restartPuzzleAttempt">
            重新做题
          </el-button>
        </div>
        <div v-if="puzzleSubmitted" class="answer-tip neutral answer-tip-action">
          <span>已落子：{{ submittedMoveCoord }}，提子 {{ submittedCapturedCount }}。</span>
          <el-button size="small" plain :icon="RefreshLeft" @click="restartPuzzleAttempt">
            重新做题
          </el-button>
        </div>
        <div class="message">{{ puzzleMessage }}</div>
      </div>

      <div v-else class="empty-state">当前条件下暂无题目，请切换难度或类型。</div>
    </section>

    <aside class="side">
      <PuzzleList
        :puzzles="puzzles"
        :active-puzzle-id="activePuzzleId"
        :solved-puzzle-ids="solvedPuzzleIds"
        :selected-level="selectedLevel"
        :selected-type-name="selectedTypeName"
        @select="selectPuzzle"
      />
    </aside>
  </section>
</template>

<script setup>
import "../styles/puzzle.css";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Aim, RefreshLeft } from "@element-plus/icons-vue";
import BoardGrid from "../components/BoardGrid.vue";
import PuzzleList from "../components/PuzzleList.vue";
import { getPuzzle, getPuzzleAnswer, listPuzzles, listPuzzleTypes, submitPuzzle } from "../api";
import { colorName, letters } from "../utils/go";

defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(["user-updated"]);

const route = useRoute();
const puzzles = ref([]);
const puzzleTypes = ref([]);
const activePuzzleId = ref("");
const selectedLevel = ref(1);
const selectedTypeId = ref("pt-life-and-death");
const puzzleAnswer = ref(null);
const puzzleMessage = ref("选择题目后点击棋盘交叉点提交答案。");
const solvedPuzzleIds = ref(new Set());
const submittedBoard = ref(null);
const submittedMove = ref(null);
const submittedCapturedCount = ref(0);
const playedMoves = ref([]);
const activeTurnOverride = ref("");
const attemptLocked = ref(false);

const puzzleLevels = [
  { value: 1, name: "入门", description: "单手提子、补气、基础落点" },
  { value: 2, name: "基础", description: "连接、断点、逃出打吃" },
  { value: 3, name: "进阶", description: "死活要点、局部攻防转换" },
  { value: 4, name: "挑战", description: "多步读棋、先手与后手判断" },
  { value: 5, name: "高手", description: "复杂变化、实战级综合判断" }
];

const activePuzzle = computed(() => puzzles.value.find((item) => item.id === activePuzzleId.value));
const selectedTypeName = computed(() => {
  return puzzleTypes.value.find((item) => item.id === selectedTypeId.value)?.name || "未分类";
});

const puzzleAnswerIndex = computed(() => {
  if (!activePuzzle.value || !puzzleAnswer.value) return -1;
  return puzzleAnswer.value.y * activePuzzle.value.size + puzzleAnswer.value.x;
});

const puzzleAnswerVisible = computed(() => puzzleAnswerIndex.value >= 0);
const puzzleSubmitted = computed(() => attemptLocked.value);
const displayBoard = computed(() => submittedBoard.value || activePuzzle.value?.board || []);
const activeTurn = computed(() => activeTurnOverride.value || activePuzzle.value?.answerColor || activePuzzle.value?.turn || "BLACK");

const submittedMoveIndex = computed(() => {
  if (!activePuzzle.value || !submittedMove.value) return -1;
  return submittedMove.value.y * activePuzzle.value.size + submittedMove.value.x;
});

const submittedMoveCoord = computed(() => {
  if (!activePuzzle.value || !submittedMove.value) return "";
  return `${letters[submittedMove.value.x]}${activePuzzle.value.size - submittedMove.value.y}`;
});

const puzzleAnswerCoord = computed(() => {
  if (!activePuzzle.value || !puzzleAnswer.value) return "";
  return `${letters[puzzleAnswer.value.x]}${activePuzzle.value.size - puzzleAnswer.value.y}`;
});

async function loadPuzzles() {
  try {
    puzzles.value = await listPuzzles({
      level: selectedLevel.value,
      typeId: selectedTypeId.value
    });
    activePuzzleId.value = puzzles.value[0]?.id || "";
    puzzleAnswer.value = null;
    resetPuzzleAttempt();
  } catch (error) {
    puzzleMessage.value = error.message;
  }
}

async function loadPuzzleById(puzzleId) {
  if (!puzzleId) return false;
  try {
    const puzzle = await getPuzzle(puzzleId);
    puzzles.value = [puzzle];
    activePuzzleId.value = puzzle.id;
    selectedLevel.value = puzzle.level || selectedLevel.value;
    selectedTypeId.value = puzzle.typeId || selectedTypeId.value;
    puzzleAnswer.value = null;
    resetPuzzleAttempt();
    puzzleMessage.value = "已加载推荐题目，点击棋盘交叉点提交答案。";
    return true;
  } catch (error) {
    puzzleMessage.value = error.message;
    return false;
  }
}

async function loadTypes() {
  try {
    puzzleTypes.value = await listPuzzleTypes();
    if (!puzzleTypes.value.some((item) => item.id === selectedTypeId.value)) {
      selectedTypeId.value = defaultPuzzleTypeId();
    }
  } catch (error) {
    puzzleMessage.value = error.message;
  }
}

function defaultPuzzleTypeId() {
  return (
    puzzleTypes.value.find((item) => item.id === "pt-life-and-death" || item.name?.includes("死活"))?.id ||
    puzzleTypes.value[0]?.id ||
    ""
  );
}

function selectLevel(level) {
  if (selectedLevel.value === level) return;
  selectedLevel.value = level;
  puzzleMessage.value = "正在加载当前难度题目。";
  loadPuzzles();
}

function selectType(typeId) {
  if (selectedTypeId.value === typeId) return;
  selectedTypeId.value = typeId;
  puzzleMessage.value = "正在加载当前类型题目。";
  loadPuzzles();
}

function selectPuzzle(id) {
  activePuzzleId.value = id;
  puzzleAnswer.value = null;
  resetPuzzleAttempt();
  puzzleMessage.value = "选择题目后点击棋盘交叉点提交答案。";
}

async function showPuzzleAnswer() {
  if (!activePuzzle.value || puzzleAnswerVisible.value) return;
  try {
    resetPuzzleAttempt();
    puzzleAnswer.value = await getPuzzleAnswer(activePuzzle.value.id);
    puzzleMessage.value = "已显示答案，本题可用于复盘理解。";
  } catch (error) {
    puzzleMessage.value = error.message;
  }
}

async function submitPuzzleAnswer(index) {
  if (!activePuzzle.value || puzzleAnswerVisible.value || puzzleSubmitted.value) return;
  const puzzleSize = activePuzzle.value.size;
  try {
    const response = await submitPuzzle(activePuzzle.value.id, {
      x: index % puzzleSize,
      y: Math.floor(index / puzzleSize),
      history: activePuzzle.value.multiStep
        ? playedMoves.value.filter((move) => !move.automatic).map(({ x, y, color }) => ({ x, y, color }))
        : []
    });
    submittedBoard.value = response.board || null;
    submittedMove.value = response.move || null;
    submittedCapturedCount.value = response.capturedCount || 0;
    playedMoves.value = activePuzzle.value.multiStep ? response.moves || playedMoves.value : response.moves || [];
    activeTurnOverride.value = response.nextTurn || "";
    attemptLocked.value = !activePuzzle.value.multiStep || response.complete || (response.correctPath === false && !response.recoverable);
    puzzleMessage.value = response.message;
    if (response.passed) {
      solvedPuzzleIds.value = new Set([...solvedPuzzleIds.value, activePuzzle.value.id]);
    }
    if (activePuzzle.value.multiStep && !response.complete && response.correctPath !== false) {
      submittedMove.value = response.moves?.at(-1) || response.move || null;
      return;
    }
    if (response.user) {
      emit("user-updated", response.user);
    }
  } catch (error) {
    puzzleMessage.value = error.message;
  }
}

function resetPuzzleAttempt() {
  submittedBoard.value = null;
  submittedMove.value = null;
  submittedCapturedCount.value = 0;
  playedMoves.value = [];
  activeTurnOverride.value = "";
  attemptLocked.value = false;
}

function restartPuzzleAttempt() {
  resetPuzzleAttempt();
  puzzleAnswer.value = null;
  puzzleMessage.value = "已重置，可以重新选择答案。";
}

function moveCoord(move) {
  if (!activePuzzle.value || !move) return "";
  return `${letters[move.x]}${activePuzzle.value.size - move.y}`;
}

watch(
  () => route.query.puzzleId,
  async (puzzleId) => {
    if (puzzleId && puzzleId !== activePuzzleId.value) {
      await loadPuzzleById(String(puzzleId));
    }
  }
);

onMounted(async () => {
  await loadTypes();
  const loadedById = await loadPuzzleById(route.query.puzzleId ? String(route.query.puzzleId) : "");
  if (!loadedById) {
    await loadPuzzles();
  }
});
</script>
