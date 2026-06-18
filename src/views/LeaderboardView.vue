<template>
  <section class="leaderboard-workspace">
    <section class="leaderboard-main">
      <header class="leaderboard-hero">
        <h2>群贤毕至 · 排行榜</h2>
        <p>按等级和累计经验排序，经验越高排名越靠前。</p>
        <div class="leaderboard-tabs" aria-label="排行榜范围">
          <button
            v-for="tab in rankTabs"
            :key="tab"
            type="button"
            :class="{ active: activeRankTab === tab }"
            @click="activeRankTab = tab"
          >
            {{ tab }}
          </button>
        </div>
      </header>

      <div v-if="loading" class="empty-state">排行榜加载中...</div>
      <div v-else-if="errorMessage" class="empty-state">{{ errorMessage }}</div>
      <div v-else-if="!entries.length" class="empty-state">暂无排行数据。</div>

      <template v-else>
        <section class="leaderboard-podium" aria-label="前三名">
          <article
            v-for="entry in podiumEntries"
            :key="entry.userId"
            class="podium-card"
            :class="[`rank-${entry.rank}`, { mine: currentUser?.id === entry.userId }]"
          >
            <div class="podium-avatar">
              <img
                v-if="avatarImageUrl(entry)"
                :src="avatarImageUrl(entry)"
                :alt="`${entry.username} 头像`"
                @error="markAvatarBroken(entry)"
              />
              <span v-else>{{ avatarText(entry) }}</span>
              <b>{{ entry.rank }}</b>
            </div>
            <h3>{{ entry.username }}</h3>
            <p>{{ levelName(entry.level) }}</p>
            <strong>{{ entry.exp }} 积分</strong>
          </article>
        </section>

        <div class="leaderboard-panel">
          <div class="leaderboard-head">
            <span>排名</span>
            <span>棋手</span>
            <span>段位</span>
            <span>积分</span>
            <span>升级进度</span>
          </div>

          <div
            v-for="entry in tableEntries"
            :key="entry.userId"
            class="leaderboard-row"
            :class="{ mine: currentUser?.id === entry.userId }"
          >
            <strong class="rank-badge">{{ entry.rank }}</strong>
            <div class="leaderboard-user">
              <span class="leaderboard-avatar">
                <img
                  v-if="avatarImageUrl(entry)"
                  :src="avatarImageUrl(entry)"
                  :alt="`${entry.username} 头像`"
                  @error="markAvatarBroken(entry)"
                />
                <span v-else>{{ avatarText(entry) }}</span>
              </span>
              <div>
                <strong>{{ entry.username }}</strong>
                <small v-if="currentUser?.id === entry.userId">当前用户</small>
              </div>
            </div>
            <span>{{ levelName(entry.level) }}</span>
            <span class="leaderboard-score">{{ entry.exp }}</span>
            <div class="leaderboard-progress">
              <span>{{ entry.currentLevelExp }}/{{ entry.nextLevelExp }}</span>
              <el-progress
                :percentage="progressPercent(entry)"
                :show-text="false"
                :stroke-width="8"
              />
            </div>
          </div>
        </div>
      </template>
    </section>
  </section>
</template>

<script setup>
import "../styles/leaderboard.css";
import { computed, onMounted, ref } from "vue";
import { getLeaderboard, userAvatarUrl } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const entries = ref([]);
const loading = ref(false);
const errorMessage = ref("");
const brokenAvatars = ref(new Set());
const rankTabs = ["总榜", "月榜", "周榜"];
const activeRankTab = ref("总榜");
const podiumEntries = computed(() => {
  const top = entries.value.slice(0, 3);
  if (top.length < 3) return top;
  return [top[1], top[0], top[2]];
});
const tableEntries = computed(() => entries.value.filter((entry) => entry.rank > 3 || props.currentUser?.id === entry.userId));

function progressPercent(entry) {
  if (!entry.nextLevelExp) return 0;
  return Math.min(100, Math.round((entry.currentLevelExp / entry.nextLevelExp) * 100));
}

function levelName(level) {
  return `业余 ${level} 段`;
}

function avatarText(entry) {
  if (props.currentUser?.id === entry.userId) return "我";
  return entry.username?.slice(0, 1) || "弈";
}

function avatarImageUrl(entry) {
  if (!entry.avatarUrl || brokenAvatars.value.has(entry.userId)) {
    return "";
  }
  return userAvatarUrl(entry);
}

function markAvatarBroken(entry) {
  brokenAvatars.value = new Set([...brokenAvatars.value, entry.userId]);
}

async function loadLeaderboard() {
  loading.value = true;
  errorMessage.value = "";
  try {
    entries.value = await getLeaderboard();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

onMounted(loadLeaderboard);
</script>
