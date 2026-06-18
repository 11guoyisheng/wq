<template>
  <section class="famous-record-workspace">
    <header class="topbar">
      <div>
        <h2>名人棋谱</h2>
        <p>浏览高手对局，免费或购买后进入完整复盘。</p>
      </div>
      <el-button :icon="Refresh" plain @click="loadRecords">刷新</el-button>
    </header>

    <section class="panel famous-record-list-panel">
      <div class="famous-record-search">
        <input v-model.trim="keyword" type="search" placeholder="搜索棋手、赛事或标题" />
      </div>

      <div class="famous-record-library">
        <article v-for="record in filteredRecords" :key="record.id" class="famous-record-card">
          <div class="famous-record-card-main">
            <h3>{{ record.title }}</h3>
            <p>{{ record.description || "暂无棋谱说明" }}</p>
          </div>
          <dl class="famous-record-card-meta">
            <div><dt>黑方</dt><dd>{{ record.blackPlayer || "-" }}</dd></div>
            <div><dt>白方</dt><dd>{{ record.whitePlayer || "-" }}</dd></div>
            <div><dt>赛事</dt><dd>{{ record.eventName || "-" }}</dd></div>
            <div><dt>日期</dt><dd>{{ record.gameDate || "-" }}</dd></div>
            <div><dt>棋盘</dt><dd>{{ record.boardSize || 19 }} 路</dd></div>
            <div><dt>价格</dt><dd>{{ priceText(record) }}</dd></div>
          </dl>
          <div class="famous-record-card-actions">
            <el-button type="primary" plain @click="router.push(`/famous-games/${record.id}`)">
              {{ record.paid && !record.purchased ? "查看并购买" : "查看对局" }}
            </el-button>
          </div>
        </article>
        <div v-if="!filteredRecords.length" class="empty-state">
          {{ loading ? "正在加载棋谱..." : "暂无可展示的棋谱。" }}
        </div>
      </div>
    </section>
  </section>
</template>

<script setup>
import "../styles/famous-game-records.css";
import { computed, onMounted, ref } from "vue";
import { Refresh } from "@element-plus/icons-vue";
import { useRouter } from "vue-router";
import { listFamousGameRecords } from "../api";

const router = useRouter();
const records = ref([]);
const keyword = ref("");
const loading = ref(false);

const filteredRecords = computed(() => {
  const key = keyword.value.toLowerCase();
  if (!key) return records.value;
  return records.value.filter((record) =>
    [record.title, record.description, record.blackPlayer, record.whitePlayer, record.eventName, record.gameDate, record.result]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(key))
  );
});

onMounted(loadRecords);

async function loadRecords() {
  loading.value = true;
  try {
    records.value = await listFamousGameRecords();
  } finally {
    loading.value = false;
  }
}

function priceText(record) {
  const priceFen = Number(record?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}
</script>
