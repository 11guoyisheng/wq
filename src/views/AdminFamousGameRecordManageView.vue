<template>
  <section class="famous-record-workspace">
    <header class="topbar">
      <div>
        <h2>棋谱管理</h2>
        <p>维护高手对局棋谱，支持发布、下架、定价和编辑。</p>
      </div>
      <div class="famous-record-topbar-actions">
        <el-button :icon="Refresh" plain @click="loadRecords">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="router.push('/admin/famous-games/new')">新增棋谱</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有棋谱管理权限。</div>

    <section v-else class="panel famous-record-admin-list-panel">
      <h2>棋谱列表</h2>
      <div class="famous-record-admin-list">
        <article v-for="record in records" :key="record.id" class="famous-record-admin-card">
          <div>
            <h3>{{ record.title }}</h3>
            <p>{{ record.blackPlayer }} vs {{ record.whitePlayer }} · {{ record.eventName || "未填写赛事" }}</p>
            <small>{{ record.originalFilename }} · {{ record.boardSize }} 路 · {{ record.createdByName }} · {{ priceText(record) }}</small>
          </div>
          <div class="resource-admin-tags">
            <el-tag :type="record.published ? 'success' : 'info'" effect="plain">
              {{ record.published ? "已发布" : "未发布" }}
            </el-tag>
            <el-tag :type="record.priceFen > 0 ? 'warning' : 'info'" effect="plain">
              {{ record.priceFen > 0 ? `收费 ${priceText(record)}` : "免费" }}
            </el-tag>
          </div>
          <div class="famous-record-admin-actions">
            <el-button size="small" @click="editRecord(record)">编辑</el-button>
            <el-button size="small" :type="record.published ? 'warning' : 'success'" plain @click="togglePublish(record)">
              {{ record.published ? "下架" : "发布" }}
            </el-button>
            <el-button size="small" type="danger" plain @click="removeRecord(record)">删除</el-button>
          </div>
        </article>
        <div v-if="!records.length" class="empty-state">暂无棋谱。</div>
      </div>
    </section>
  </section>
</template>

<script setup>
import "../styles/famous-game-records.css";
import { onMounted, ref } from "vue";
import { Plus, Refresh } from "@element-plus/icons-vue";
import { useRouter } from "vue-router";
import {
  deleteFamousGameRecord,
  listAdminFamousGameRecords,
  updateFamousGameRecord
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const router = useRouter();
const records = ref([]);

onMounted(loadRecords);

async function loadRecords() {
  if (!props.currentUser?.isAdmin) return;
  records.value = await listAdminFamousGameRecords();
}

function editRecord(record) {
  router.push(`/admin/famous-games/${encodeURIComponent(record.id)}/edit`);
}

async function togglePublish(record) {
  await updateFamousGameRecord(record.id, {
    ...record,
    published: !record.published,
    priceFen: record.priceFen || 0
  });
  await loadRecords();
}

async function removeRecord(record) {
  if (!window.confirm(`确认删除棋谱“${record.title}”？`)) return;
  await deleteFamousGameRecord(record.id);
  await loadRecords();
}

function priceText(record) {
  const priceFen = Number(record?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}
</script>
