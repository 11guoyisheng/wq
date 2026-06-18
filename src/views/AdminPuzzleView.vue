<template>
  <section class="workspace puzzle-admin-view">
    <section class="puzzle-main">
      <header class="topbar">
        <div>
          <h2>{{ editorTitle }}</h2>
          <p>{{ statusMessage }}</p>
        </div>
        <div class="puzzle-actions">
          <el-button plain @click="router.push('/admin/puzzles')">返回列表</el-button>
        </div>
      </header>

      <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有题目管理权限。</div>

      <div v-else class="puzzle-board-wrap admin-editor">
        <div class="puzzle-board-head">
          <div>
            <h3>{{ editorTitle }}</h3>
            <p>先摆初始局面，再在答案树模式下添加多条变化。</p>
          </div>
          <div class="puzzle-actions">
            <el-button type="success" plain :icon="Aim" :loading="aiGenerating" @click="generateWithAi">
              AI 出题
            </el-button>
            <el-button type="primary" :icon="Upload" :loading="publishing" @click="publishPuzzle">
              {{ isEditMode ? "保存题目" : "发布题目" }}
            </el-button>
            <el-button plain :icon="RefreshLeft" @click="resetAll">重置</el-button>
          </div>
        </div>

        <div class="admin-form">
          <label>
            题目名称
            <input v-model.trim="title" type="text" maxlength="80" placeholder="例如：黑先净杀" />
          </label>
          <label>
            题目说明
            <textarea v-model.trim="description" maxlength="255" placeholder="例如：黑先，找到所有可杀白的变化。"></textarea>
          </label>
          <label>
            棋盘
            <select v-model.number="size">
              <option :value="9">9 路</option>
              <option :value="13">13 路</option>
              <option :value="19">19 路</option>
            </select>
          </label>
          <label>
            解题方
            <select v-model="turn">
              <option value="BLACK">黑方</option>
              <option value="WHITE">白方</option>
            </select>
          </label>
          <label>
            经验
            <input v-model.number="rewardExp" type="number" min="1" max="999" />
          </label>
          <label>
            难度
            <select v-model.number="level">
              <option v-for="item in puzzleLevels" :key="item.value" :value="item.value">
                Lv.{{ item.value }} {{ item.name }}
              </option>
            </select>
          </label>
          <label>
            类型
            <select v-model="typeId">
              <option v-for="item in puzzleTypes" :key="item.id" :value="item.id">
                {{ item.name }}
              </option>
            </select>
          </label>
        </div>

        <div class="admin-workbench">
          <section class="editor-canvas">
            <div class="editor-toolbar" role="toolbar" aria-label="题目编辑工具">
              <el-radio-group v-model="editorMode">
                <el-radio-button label="SETUP">初始局面</el-radio-button>
                <el-radio-button label="TREE">答案树</el-radio-button>
              </el-radio-group>

              <el-radio-group v-if="editorMode === 'SETUP'" v-model="setupTool">
                <el-radio-button label="BLACK">黑棋</el-radio-button>
                <el-radio-button label="WHITE">白棋</el-radio-button>
                <el-radio-button label="ERASE">橡皮</el-radio-button>
              </el-radio-group>

              <template v-else>
                <label>
                  落子方
                  <select v-model="nodeColor">
                    <option value="BLACK">黑</option>
                    <option value="WHITE">白</option>
                  </select>
                </label>
                <label>
                  分支类型
                  <select v-model="nodeKind">
                    <option value="CORRECT">正确分支</option>
                    <option value="WRONG">错变</option>
                    <option value="RECOVERABLE">可补救错变</option>
                  </select>
                </label>
                <label class="inline-check">
                  <input v-model="nodeAuto" type="checkbox" />
                  自动应手
                </label>
                <label class="inline-check">
                  <input v-model="nodeSuccess" type="checkbox" />
                  到此做对
                </label>
              </template>
            </div>

            <div class="board-shell compact editor-board-shell">
              <div
                class="go-board compact editor-board"
                :class="[`turn-${boardTurn.toLowerCase()}`]"
                :style="boardStyle"
              >
                <svg class="grid-lines" :viewBox="`0 0 ${size - 1} ${size - 1}`" preserveAspectRatio="none">
                  <template v-for="i in size" :key="`line-${i}`">
                    <line x1="0" :y1="i - 1" :x2="size - 1" :y2="i - 1" />
                    <line :x1="i - 1" y1="0" :x2="i - 1" :y2="size - 1" />
                  </template>
                </svg>

                <button
                  v-for="(value, index) in displayBoard"
                  :key="index"
                  type="button"
                  class="go-point editor-point"
                  :class="{
                    star: starSet.has(index),
                    empty: value === 0,
                    last: selectedNode?.index === index
                  }"
                  :aria-label="coord(index, size)"
                  @click="handleBoardClick(index)"
                >
                  <span v-if="value === 1" class="stone black"></span>
                  <span v-else-if="value === 2" class="stone white"></span>
                </button>
              </div>
            </div>
          </section>

          <aside class="solution-tree-panel">
            <div class="solution-tree-head">
              <div>
                <h3>答案树</h3>
                <p>选中一个节点后，在棋盘点击可添加它的子变化。</p>
              </div>
              <el-button size="small" plain @click="selectRoot">根节点</el-button>
            </div>

            <div class="tree-path">
              当前父节点：<strong>{{ selectedNode ? nodeLabel(selectedNode) : "根节点" }}</strong>
            </div>

            <div class="tree-list">
              <button
                type="button"
                class="tree-node root"
                :class="{ active: !selectedNode }"
                @click="selectRoot"
              >
                根节点 / 初始局面
              </button>
              <TreeNode
                v-for="node in solutionTree.children"
                :key="node.id"
                :node="node"
                :selected-id="selectedNodeId"
                :level="0"
                @select="selectNode"
                @remove="removeNode"
              />
            </div>

            <div class="tree-actions">
              <el-button size="small" plain :disabled="!selectedNode" @click="markSelectedSuccess">
                标记做对
              </el-button>
              <el-button size="small" plain :disabled="!selectedNode" @click="removeNode(selectedNode.id)">
                删除节点
              </el-button>
              <el-button size="small" plain @click="captureTargetBoard">
                当前变化为目标
              </el-button>
            </div>

            <label class="node-note">
              节点提示
              <textarea v-model.trim="selectedNodeMessage" :disabled="!selectedNode" placeholder="可选，走到该节点后显示"></textarea>
            </label>
          </aside>
        </div>
      </div>
    </section>

    <aside class="side">
      <section class="panel admin-summary">
        <h2>发布信息</h2>
        <div class="score-box">
          <div><span>黑棋</span><strong>{{ blackCount }}</strong></div>
          <div><span>白棋</span><strong>{{ whiteCount }}</strong></div>
          <div><span>首手分支</span><strong>{{ solutionTree.children.length }}</strong></div>
          <div><span>总节点</span><strong>{{ totalNodeCount }}</strong></div>
          <div><span>类型</span><strong>{{ selectedTypeName }}</strong></div>
          <div><span>发布者</span><strong>{{ currentUser?.username || "-" }}</strong></div>
        </div>
      </section>
    </aside>
  </section>
</template>

<script setup>
import "../styles/puzzle.css";
import "../styles/admin-puzzle.css";
import { computed, defineComponent, h, nextTick, onMounted, ref, watch } from "vue";
import { Aim, RefreshLeft, Upload } from "@element-plus/icons-vue";
import { useRoute, useRouter } from "vue-router";
import { createPuzzle, generateAiPuzzleDraft, getAdminPuzzle, listPuzzleTypes, updatePuzzle } from "../api";
import { coord, letters, starPoints } from "../utils/go";

const TreeNode = defineComponent({
  name: "TreeNode",
  props: {
    node: { type: Object, required: true },
    selectedId: { type: String, default: "" },
    level: { type: Number, default: 0 }
  },
  emits: ["select", "remove"],
  setup(props, { emit }) {
    const label = computed(() => {
      const color = props.node.color === "WHITE" ? "白" : "黑";
      const tag = props.node.correct === false ? (props.node.recoverable ? "可补救" : "错变") : "正解";
      const auto = props.node.auto ? " / 应手" : "";
      const success = props.node.success ? " / 完成" : "";
      return `${color}${props.node.coord} · ${tag}${auto}${success}`;
    });
    return () =>
      h("div", { class: "tree-node-wrap", style: { "--depth": props.level } }, [
        h(
          "button",
          {
            type: "button",
            class: ["tree-node", { active: props.selectedId === props.node.id, wrong: props.node.correct === false }],
            onClick: () => emit("select", props.node.id)
          },
          label.value
        ),
        h(
          "button",
          {
            type: "button",
            class: "tree-remove",
            title: "删除",
            onClick: () => emit("remove", props.node.id)
          },
          "×"
        ),
        ...(props.node.children || []).map((child) =>
          h(TreeNode, {
            node: child,
            selectedId: props.selectedId,
            level: props.level + 1,
            onSelect: (id) => emit("select", id),
            onRemove: (id) => emit("remove", id)
          })
        ),
        ...(props.node.replies || []).map((child) =>
          h(TreeNode, {
            node: child,
            selectedId: props.selectedId,
            level: props.level + 1,
            onSelect: (id) => emit("select", id),
            onRemove: (id) => emit("remove", id)
          })
        )
      ]);
  }
});

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const router = useRouter();
const isEditMode = computed(() => route.name === "admin-puzzles-edit");
const editingPuzzleId = computed(() => route.params.id || "");
const editorTitle = computed(() => (isEditMode.value ? "编辑题目" : "新建题目"));

const title = ref("");
const description = ref("");
const size = ref(9);
const turn = ref("BLACK");
const rewardExp = ref(20);
const level = ref(1);
const typeId = ref("pt-life-and-death");
const puzzleTypes = ref([]);
const editorMode = ref("SETUP");
const setupTool = ref("BLACK");
const nodeColor = ref("BLACK");
const nodeKind = ref("CORRECT");
const nodeAuto = ref(false);
const nodeSuccess = ref(false);
const board = ref(emptyBoard(size.value));
const solutionTree = ref({ children: [] });
const selectedNodeId = ref("");
const publishing = ref(false);
const aiGenerating = ref(false);
const statusMessage = ref("填写题目信息后发布。");

const puzzleLevels = [
  { value: 1, name: "入门" },
  { value: 2, name: "基础" },
  { value: 3, name: "进阶" },
  { value: 4, name: "挑战" },
  { value: 5, name: "高手" }
];

const boardStyle = computed(() => ({
  "--size": size.value,
  "--edge": `${50 / size.value}%`,
  gridTemplateColumns: `repeat(${size.value}, 1fr)`,
  gridTemplateRows: `repeat(${size.value}, 1fr)`
}));

const starSet = computed(() => new Set(starPoints(size.value).map(([x, y]) => y * size.value + x)));
const blackCount = computed(() => board.value.filter((value) => value === 1).length);
const whiteCount = computed(() => board.value.filter((value) => value === 2).length);
const selectedTypeName = computed(() => puzzleTypes.value.find((item) => item.id === typeId.value)?.name || "-");
const selectedNode = computed(() => findNode(selectedNodeId.value));
const selectedNodeMessage = computed({
  get: () => selectedNode.value?.message || "",
  set: (value) => {
    if (selectedNode.value) selectedNode.value.message = value;
  }
});
const selectedPath = computed(() => (selectedNode.value ? pathToNode(selectedNode.value.id) : []));
const displayBoard = computed(() => replayPath(selectedPath.value).board);
const boardTurn = computed(() => (editorMode.value === "SETUP" ? setupTool.value : nodeColor.value));
const totalNodeCount = computed(() => countNodes(solutionTree.value.children));

watch(size, (value) => {
  board.value = emptyBoard(value);
  solutionTree.value = { children: [] };
  selectedNodeId.value = "";
});

watch(turn, (value) => {
  if (!solutionTree.value.children.length) {
    nodeColor.value = value;
  }
});

onMounted(async () => {
  await loadPuzzleTypes();
  if (isEditMode.value) {
    await loadEditingPuzzle();
  }
});

function emptyBoard(boardSize) {
  return Array(boardSize * boardSize).fill(0);
}

function handleBoardClick(index) {
  if (editorMode.value === "SETUP") {
    editInitialPoint(index);
  } else {
    addSolutionNode(index);
  }
}

function editInitialPoint(index) {
  const nextBoard = [...board.value];
  if (setupTool.value === "BLACK") {
    nextBoard[index] = 1;
  } else if (setupTool.value === "WHITE") {
    nextBoard[index] = 2;
  } else {
    nextBoard[index] = 0;
  }
  board.value = nextBoard;
}

function addSolutionNode(index) {
  const preview = replayPath(selectedPath.value);
  if (preview.board[index] !== 0) {
    statusMessage.value = "该点已有棋子，不能作为变化落点。";
    return;
  }
  const x = index % size.value;
  const y = Math.floor(index / size.value);
  const simulation = simulateMove(preview.board, nodeColor.value, x, y);
  if (!simulation.legal) {
    statusMessage.value = simulation.reason;
    return;
  }

  const node = {
    id: crypto.randomUUID?.() || `node-${Date.now()}-${Math.random()}`,
    x,
    y,
    index,
    coord: `${letters[x]}${size.value - y}`,
    color: nodeColor.value,
    correct: nodeKind.value !== "WRONG" && nodeKind.value !== "RECOVERABLE",
    recoverable: nodeKind.value === "RECOVERABLE",
    success: nodeSuccess.value,
    auto: nodeAuto.value,
    message: "",
    children: [],
    replies: []
  };

  const parent = selectedNode.value;
  if (!parent) {
    solutionTree.value.children.push(node);
  } else if (node.auto) {
    parent.replies = parent.replies || [];
    parent.replies.push(node);
  } else {
    parent.children = parent.children || [];
    parent.children.push(node);
  }
  selectedNodeId.value = node.id;
  nodeColor.value = nodeColor.value === "BLACK" ? "WHITE" : "BLACK";
  nodeAuto.value = false;
  nodeSuccess.value = false;
  statusMessage.value = `已添加 ${nodeLabel(node)}。`;
}

function selectRoot() {
  selectedNodeId.value = "";
}

function selectNode(id) {
  selectedNodeId.value = id;
}

function removeNode(id) {
  if (!id) return;
  solutionTree.value.children = removeNodeFromList(solutionTree.value.children, id);
  if (selectedNodeId.value === id || !findNode(selectedNodeId.value)) {
    selectedNodeId.value = "";
  }
}

function removeNodeFromList(nodes, id) {
  return (nodes || [])
    .filter((node) => node.id !== id)
    .map((node) => ({
      ...node,
      children: removeNodeFromList(node.children || [], id),
      replies: removeNodeFromList(node.replies || [], id)
    }));
}

function markSelectedSuccess() {
  if (!selectedNode.value) return;
  selectedNode.value.success = true;
  selectedNode.value.correct = true;
  selectedNode.value.recoverable = false;
}

function captureTargetBoard() {
  const preview = replayPath(selectedPath.value);
  if (selectedNode.value) {
    selectedNode.value.targetBoard = preview.board;
    selectedNode.value.success = true;
    selectedNode.value.correct = true;
  } else {
    solutionTree.value.targetBoard = preview.board;
  }
  statusMessage.value = "已记录当前变化的目标棋盘。";
}

async function publishPuzzle() {
  const error = validateForm();
  if (error) {
    statusMessage.value = error;
    return;
  }

  publishing.value = true;
  try {
    const payload = currentCreatePuzzleRequest();
    const response = isEditMode.value
      ? await updatePuzzle(editingPuzzleId.value, payload)
      : await createPuzzle(payload);
    statusMessage.value = `题目“${response.title}”${isEditMode.value ? "已保存" : "已发布"}。`;
    if (!isEditMode.value) {
      resetAll();
    }
  } catch (error) {
    statusMessage.value = error.message;
  } finally {
    publishing.value = false;
  }
}

async function generateWithAi() {
  if (!props.currentUser?.isAdmin) {
    statusMessage.value = "当前账号没有题目管理权限。";
    return;
  }
  aiGenerating.value = true;
  try {
    const draft = await generateAiPuzzleDraft(currentCreatePuzzleRequest());
    await applyDraft(draft);
    statusMessage.value = `AI 题目“${draft.title}”已生成，请补充答案树后发布。`;
  } catch (error) {
    statusMessage.value = error.message;
  } finally {
    aiGenerating.value = false;
  }
}

async function applyDraft(draft) {
  if (!draft || !Array.isArray(draft.board)) {
    throw new Error("AI 题目草稿格式不正确。");
  }
  title.value = draft.title || "";
  description.value = draft.description || "";
  size.value = draft.size || 19;
  turn.value = draft.turn || "BLACK";
  rewardExp.value = draft.rewardExp || 80;
  level.value = draft.level || 1;
  typeId.value = draft.typeId || typeId.value || "pt-life-and-death";
  await nextTick();
  board.value = [...draft.board];
  solutionTree.value = { children: [] };
  selectedNodeId.value = "";
  editorMode.value = "TREE";
  nodeColor.value = draft.answerColor || draft.turn || "BLACK";
}

function currentCreatePuzzleRequest() {
  const firstMove = firstSolutionMove();
  const answerX = firstMove?.x ?? 0;
  const answerY = firstMove?.y ?? 0;
  const answerColor = firstMove?.color || turn.value;
  return {
    title: title.value,
    description: description.value,
    size: size.value,
    board: board.value,
    turn: turn.value,
    answerColor,
    answerX,
    answerY,
    solution: serializeSolutionTree(),
    rewardExp: rewardExp.value || 80,
    level: level.value || 1,
    typeId: typeId.value || "pt-life-and-death"
  };
}

function validateForm() {
  if (!props.currentUser?.isAdmin) return "当前账号没有题目管理权限。";
  if (!title.value) return "请填写题目名称。";
  if (!description.value) return "请填写题目说明。";
  if (!typeId.value) return "请选择题目类型。";
  if (!["BLACK", "WHITE"].includes(turn.value)) return "解题方只能选择黑棋或白棋。";
  if (blackCount.value + whiteCount.value === 0) return "请先摆放初始局面。";
  if (!solutionTree.value.children.length) return "请至少添加一个首手分支。";
  if (!hasWinningNode(solutionTree.value)) return "答案树里至少要有一个“到此做对”的节点或目标棋盘。";
  if (rewardExp.value < 1 || rewardExp.value > 999) return "经验奖励必须在 1 到 999 之间。";
  if (level.value < 1 || level.value > 5) return "题目难度必须在 1 到 5 之间。";
  return "";
}

function resetAll() {
  title.value = "";
  description.value = "";
  board.value = emptyBoard(size.value);
  solutionTree.value = { children: [] };
  selectedNodeId.value = "";
  statusMessage.value = "已重置，可以重新出题。";
}

async function loadEditingPuzzle() {
  if (!editingPuzzleId.value || !props.currentUser?.isAdmin) return;
  try {
    const puzzle = await getAdminPuzzle(editingPuzzleId.value);
    title.value = puzzle.title || "";
    description.value = puzzle.description || "";
    size.value = puzzle.size || 9;
    turn.value = puzzle.turn || "BLACK";
    rewardExp.value = puzzle.rewardExp || 20;
    level.value = puzzle.level || 1;
    typeId.value = puzzle.typeId || typeId.value || "pt-life-and-death";
    await nextTick();
    board.value = Array.isArray(puzzle.board) ? [...puzzle.board] : emptyBoard(size.value);
    solutionTree.value = restoreSolutionTree(puzzle.solution);
    selectedNodeId.value = "";
    editorMode.value = "SETUP";
    nodeColor.value = puzzle.answerColor || puzzle.turn || "BLACK";
    statusMessage.value = `正在编辑题目“${puzzle.title}”。`;
  } catch (error) {
    statusMessage.value = error.message;
  }
}

function restoreSolutionTree(solution) {
  const root = { children: [] };
  if (!solution) return root;
  root.targetBoard = solution.targetBoard;
  root.children = (solution.children || []).map(restoreSolutionNode);
  return root;
}

function restoreSolutionNode(node) {
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  const index = y * size.value + x;
  return {
    id: crypto.randomUUID?.() || `node-${Date.now()}-${Math.random()}`,
    x,
    y,
    index,
    coord: `${letters[x] || ""}${size.value - y}`,
    color: node.color || "BLACK",
    correct: node.correct,
    recoverable: node.recoverable,
    success: node.success,
    auto: node.auto,
    message: node.message || "",
    targetBoard: node.targetBoard,
    children: (node.children || []).map(restoreSolutionNode),
    replies: (node.replies || []).map(restoreSolutionNode)
  };
}

function serializeSolutionTree() {
  const serialize = (node) => {
    const output = {
      x: node.x,
      y: node.y,
      color: node.color,
      correct: node.correct,
      recoverable: node.recoverable,
      success: node.success,
      auto: node.auto,
      message: node.message || undefined,
      targetBoard: node.targetBoard,
      children: (node.children || []).map(serialize),
      replies: (node.replies || []).map(serialize)
    };
    if (!output.children.length) delete output.children;
    if (!output.replies.length) delete output.replies;
    Object.keys(output).forEach((key) => output[key] === undefined && delete output[key]);
    return output;
  };
  const root = {
    children: solutionTree.value.children.map(serialize)
  };
  if (solutionTree.value.targetBoard) root.targetBoard = solutionTree.value.targetBoard;
  return root;
}

function firstSolutionMove() {
  return solutionTree.value.children[0] || null;
}

function findNode(id, nodes = solutionTree.value.children) {
  if (!id) return null;
  for (const node of nodes || []) {
    if (node.id === id) return node;
    const child = findNode(id, node.children || []);
    if (child) return child;
    const reply = findNode(id, node.replies || []);
    if (reply) return reply;
  }
  return null;
}

function pathToNode(id, nodes = solutionTree.value.children, path = []) {
  for (const node of nodes || []) {
    const nextPath = [...path, node];
    if (node.id === id) return nextPath;
    const childPath = pathToNode(id, node.children || [], nextPath);
    if (childPath.length) return childPath;
    const replyPath = pathToNode(id, node.replies || [], nextPath);
    if (replyPath.length) return replyPath;
  }
  return [];
}

function replayPath(path) {
  let currentBoard = [...board.value];
  for (const node of path) {
    const simulation = simulateMove(currentBoard, node.color, node.x, node.y);
    if (!simulation.legal) {
      return { board: currentBoard, legal: false, reason: simulation.reason };
    }
    currentBoard = simulation.board;
  }
  return { board: currentBoard, legal: true, reason: "" };
}

function simulateMove(sourceBoard, color, x, y) {
  if (x < 0 || x >= size.value || y < 0 || y >= size.value) {
    return { legal: false, reason: "落子位置超出棋盘范围。", board: sourceBoard };
  }
  const pos = y * size.value + x;
  if (sourceBoard[pos] !== 0) {
    return { legal: false, reason: "该交叉点已有棋子。", board: sourceBoard };
  }
  const nextBoard = [...sourceBoard];
  const colorValue = color === "WHITE" ? 2 : 1;
  const opponentValue = colorValue === 1 ? 2 : 1;
  nextBoard[pos] = colorValue;

  for (const neighbor of neighbors(pos)) {
    if (nextBoard[neighbor] === opponentValue) {
      const groupInfo = group(nextBoard, neighbor);
      if (!groupInfo.liberties.size) {
        for (const stone of groupInfo.stones) nextBoard[stone] = 0;
      }
    }
  }

  const ownGroup = group(nextBoard, pos);
  if (!ownGroup.liberties.size) {
    return { legal: false, reason: "本手不能自杀。", board: sourceBoard };
  }
  return { legal: true, reason: "", board: nextBoard };
}

function group(currentBoard, start) {
  const color = currentBoard[start];
  const seen = new Set([start]);
  const stones = [];
  const liberties = new Set();
  const queue = [start];
  while (queue.length) {
    const current = queue.pop();
    stones.push(current);
    for (const next of neighbors(current)) {
      if (currentBoard[next] === 0) {
        liberties.add(next);
      } else if (currentBoard[next] === color && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return { stones, liberties };
}

function neighbors(pos) {
  const x = pos % size.value;
  const y = Math.floor(pos / size.value);
  const values = [];
  if (x > 0) values.push(pos - 1);
  if (x < size.value - 1) values.push(pos + 1);
  if (y > 0) values.push(pos - size.value);
  if (y < size.value - 1) values.push(pos + size.value);
  return values;
}

function nodeLabel(node) {
  const color = node.color === "WHITE" ? "白" : "黑";
  const tag = node.correct === false ? (node.recoverable ? "可补救" : "错变") : "正解";
  return `${color}${node.coord} · ${tag}`;
}

function countNodes(nodes) {
  return (nodes || []).reduce((sum, node) => sum + 1 + countNodes(node.children) + countNodes(node.replies), 0);
}

function hasWinningNode(rootOrNode) {
  if (rootOrNode.targetBoard || rootOrNode.success) return true;
  return [...(rootOrNode.children || []), ...(rootOrNode.replies || [])].some(hasWinningNode);
}

async function loadPuzzleTypes() {
  try {
    puzzleTypes.value = await listPuzzleTypes();
    if (!puzzleTypes.value.some((item) => item.id === typeId.value)) {
      typeId.value = puzzleTypes.value[0]?.id || "pt-life-and-death";
    }
  } catch (error) {
    statusMessage.value = error.message;
  }
}
</script>
