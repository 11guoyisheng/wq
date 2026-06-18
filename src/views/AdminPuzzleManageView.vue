<template>
  <section class="workspace puzzle-admin-view admin-puzzle-manage-view">
    <section class="puzzle-main">
      <header class="topbar">
        <div>
          <h2>题目管理</h2>
          <p>{{ statusMessage }}</p>
        </div>
        <div class="puzzle-actions">
          <el-button plain :icon="Refresh" :loading="loading" @click="loadPuzzles">刷新</el-button>
          <el-button type="primary" :icon="Plus" @click="router.push('/admin/puzzles/new')">新建题目</el-button>
        </div>
      </header>

      <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有题目管理权限。</div>

      <section v-else class="panel admin-puzzle-list-panel">
        <h2>题目列表</h2>
        <div class="admin-puzzle-list">
          <article v-for="puzzle in puzzles" :key="puzzle.id" class="admin-puzzle-card">
            <div class="admin-puzzle-card-main">
              <h3>{{ puzzle.title }}</h3>
              <p>{{ puzzle.description }}</p>
              <small>
                {{ puzzle.typeName || "未分类" }} / Lv.{{ puzzle.level }} {{ levelName(puzzle.level) }} /
                {{ puzzle.size }} 路 / {{ colorName(puzzle.turn) }}先行 / +{{ puzzle.rewardExp }} EXP
              </small>
            </div>
            <div class="admin-puzzle-card-tags">
              <el-tag :type="puzzle.published ? 'success' : 'info'" effect="plain">
                {{ puzzle.published ? "已发布" : "未发布" }}
              </el-tag>
              <el-tag :type="puzzle.solution ? 'primary' : 'warning'" effect="plain">
                {{ puzzle.solution ? "多步题" : "单步题" }}
              </el-tag>
            </div>
            <div class="admin-puzzle-card-actions">
              <el-button size="small" type="primary" plain :icon="Edit" @click="editPuzzle(puzzle)">编辑</el-button>
            </div>
          </article>
          <div v-if="!puzzles.length && !loading" class="empty-state">暂无题目。</div>
        </div>
      </section>
    </section>
  </section>
</template>

<script setup>
import "../styles/puzzle.css";
import "../styles/admin-puzzle.css";
import { onMounted, ref } from "vue";
import { Edit, Plus, Refresh } from "@element-plus/icons-vue";
import { useRouter } from "vue-router";
import { listAdminPuzzles } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const router = useRouter();
const puzzles = ref([]);
const loading = ref(false);
const statusMessage = ref("查看题目列表，可编辑已有题目或新建题目。");

onMounted(loadPuzzles);

async function loadPuzzles() {
  if (!props.currentUser?.isAdmin) return;
  loading.value = true;
  try {
    puzzles.value = await listAdminPuzzles();
    statusMessage.value = `共 ${puzzles.value.length} 道题目。`;
  } catch (error) {
    statusMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

function editPuzzle(puzzle) {
  router.push(`/admin/puzzles/${encodeURIComponent(puzzle.id)}/edit`);
}

function colorName(color) {
  return color === "WHITE" ? "白棋" : "黑棋";
}

function levelName(level) {
  return (
    {
      1: "入门",
      2: "基础",
      3: "进阶",
      4: "挑战",
      5: "高手"
    }[level] || "自定义"
  );
}
</script>
