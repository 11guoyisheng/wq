<template>
  <section class="activity-workspace">
    <section class="activity-hero">
      <div class="activity-hero-copy">
        <span class="activity-eyebrow">弈城雅集</span>
        <h2>围棋活动</h2>
      </div>
      <p class="activity-hero-note">线上赛事、研修讲堂、闯关挑战和社区雅集集中展示，点击活动即可查看详情并完成报名。</p>
    </section>

    <section class="activity-filter-band">
      <div>
        <h3>活动大厅</h3>
        <p>{{ filteredActivities.length }} 场活动可查看，按类型和关键词快速筛选。</p>
      </div>
      <div class="activity-filter-tools">
        <div class="activity-tabs" role="radiogroup" aria-label="活动分类">
          <button
            v-for="tab in tabs"
            :key="tab.value"
            type="button"
            :class="{ active: activeType === tab.value }"
            @click="activeType = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>
        <input v-model.trim="keyword" type="search" placeholder="搜索活动名称、地点或说明" />
      </div>
    </section>

    <section class="activity-list-grid">
      <article
        v-for="activity in filteredActivities"
        :key="activity.id"
        class="activity-card"
        :class="{ featured: activity.featured }"
        @click="openActivity(activity)"
      >
        <div class="activity-card-banner">
          <span>{{ typeLabel(activity) }}</span>
          <strong>{{ formatMonthDay(activity.date) }}</strong>
          <small>{{ activity.time }}</small>
        </div>
        <div class="activity-card-body">
          <div class="activity-card-top">
            <span>{{ activity.status }}</span>
            <small>{{ activity.organizer }}</small>
          </div>
          <h3>{{ activity.title }}</h3>
          <p>{{ activity.summary }}</p>
          <div class="activity-meta-row">
            <span><el-icon><Calendar /></el-icon>{{ activity.date }}</span>
            <span><el-icon><Location /></el-icon>{{ activity.place }}</span>
            <span><el-icon><UserFilled /></el-icon>{{ getActivityJoined(activity) }}/{{ activity.capacity }}</span>
          </div>
          <el-progress :percentage="capacityPercent(activity)" :show-text="false" :stroke-width="8" />
          <div class="activity-card-footer">
            <span>{{ activity.featured ? "推荐参与" : "开放报名" }} · {{ priceText(activity) }}</span>
            <el-button text :icon="ArrowRight">查看详情</el-button>
          </div>
        </div>
      </article>
      <div v-if="activityState.loading" class="empty-state">活动加载中...</div>
      <div v-else-if="filteredActivities.length === 0" class="empty-state">
        {{ activityState.message || "没有匹配的活动。" }}
      </div>
    </section>
  </section>
</template>

<script setup>
import "../styles/activity.css";
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { ArrowRight, Calendar, Location, UserFilled } from "@element-plus/icons-vue";
import { activityState, activityTypes, getActivityJoined, listActivities, loadActivities, typeLabel } from "../activityStore";

defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const router = useRouter();
const activeType = ref("ALL");
const keyword = ref("");

const tabs = computed(() => [{ value: "ALL", label: "全部" }, ...activityTypes]);
const activities = computed(() => listActivities());
const filteredActivities = computed(() => {
  const term = keyword.value.toLowerCase();
  return activities.value.filter((activity) => {
    const typeMatched = activeType.value === "ALL" || activity.type === activeType.value;
    const textMatched = !term || [activity.title, activity.summary, activity.place, activity.organizer]
      .some((value) => String(value || "").toLowerCase().includes(term));
    return typeMatched && textMatched;
  });
});

onMounted(() => {
  loadActivities().catch(() => {});
});

function openActivity(activity) {
  router.push(`/activities/${activity.id}`);
}

function capacityPercent(activity) {
  if (!activity.capacity) return 0;
  return Math.min(100, Math.round((getActivityJoined(activity) / activity.capacity) * 100));
}

function priceText(activity) {
  const priceFen = Number(activity?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}

function formatMonthDay(date) {
  return String(date || "").slice(5).replace("-", "/");
}
</script>
