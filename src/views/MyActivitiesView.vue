<template>
  <section class="profile-workspace">
    <div class="profile-main">
      <div class="topbar">
        <div>
          <h2>我的活动</h2>
          <p>查看当前账号已报名的活动，并管理报名状态、赛事安排和研修资料。</p>
        </div>
      </div>

      <section class="panel profile-course-panel my-activity-panel">
        <div class="profile-section-head">
          <div>
            <h2>报名活动</h2>
            <p>{{ filteredActivities.length }} 场活动</p>
          </div>
          <el-button plain :icon="RefreshLeft" :loading="activityState.loading" @click="refreshActivities">刷新</el-button>
        </div>

        <div class="my-activity-summary">
          <div>
            <strong>{{ registeredActivities.length }}</strong>
            <span>已报名</span>
          </div>
          <div>
            <strong>{{ upcomingActivities.length }}</strong>
            <span>待开始</span>
          </div>
          <div>
            <strong>{{ studyActivities.length }}</strong>
            <span>研修资料</span>
          </div>
        </div>

        <div class="my-activity-tools">
          <div class="activity-tabs" role="radiogroup" aria-label="我的活动分类">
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
          <input v-model.trim="keyword" type="search" placeholder="搜索活动名称、地点或主办方" />
        </div>

        <div v-if="activityState.loading" class="profile-course-empty">活动加载中...</div>
        <div v-else-if="!registeredActivities.length" class="profile-course-empty">
          <span>当前还没有报名活动。</span>
          <el-button type="primary" plain @click="router.push('/activities')">去活动大厅</el-button>
        </div>
        <div v-else-if="!filteredActivities.length" class="profile-course-empty">
          <span>没有匹配的报名活动。</span>
        </div>
        <div v-else class="profile-course-list">
          <article v-for="activity in filteredActivities" :key="activity.id" class="profile-course-card my-activity-card">
            <div class="profile-course-main">
              <div>
                <span>{{ typeLabel(activity) }} · {{ activity.status }}</span>
                <h3>{{ activity.title }}</h3>
                <p>{{ activity.summary || activity.description || "暂无活动介绍。" }}</p>
              </div>
              <el-button type="primary" plain @click="openDetail(activity)">详情</el-button>
            </div>

            <div class="profile-course-meta">
              <span>{{ activity.date }} {{ activity.time }}</span>
              <span>{{ activity.place || "线上活动" }}</span>
              <span>{{ getActivityJoined(activity) }}/{{ activity.capacity }} 人</span>
              <span>{{ priceText(activity) }}</span>
            </div>

            <div class="my-activity-actions">
              <el-button v-if="activity.type === 'MATCH'" plain :icon="Grid" @click="openSchedule(activity)">
                赛事安排
              </el-button>
              <el-button v-if="activity.type === 'STUDY'" plain :icon="Reading" @click="openDetail(activity)">
                学习资料
              </el-button>
              <el-button plain :icon="House" @click="router.push('/activities')">活动大厅</el-button>
              <el-button type="danger" plain :icon="Close" :loading="cancellingId === activity.id" @click="cancelRegistration(activity)">
                取消报名
              </el-button>
            </div>
          </article>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup>
import "../styles/profile.css";
import "../styles/activity.css";
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { Close, Grid, House, Reading, RefreshLeft } from "@element-plus/icons-vue";
import {
  activityState,
  activityTypes,
  getActivityJoined,
  listActivities,
  loadMyActivities,
  toggleActivityRegistration,
  typeLabel
} from "../activityStore";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const router = useRouter();
const activeType = ref("ALL");
const keyword = ref("");
const cancellingId = ref("");

const tabs = computed(() => [{ value: "ALL", label: "全部" }, ...activityTypes]);
const registeredActivities = computed(() => listActivities().filter((activity) => activity.registered));
const upcomingActivities = computed(() => registeredActivities.value.filter((activity) => !isPastActivity(activity)));
const studyActivities = computed(() => registeredActivities.value.filter((activity) => activity.type === "STUDY"));
const filteredActivities = computed(() => {
  const term = keyword.value.toLowerCase();
  return registeredActivities.value.filter((activity) => {
    const typeMatched = activeType.value === "ALL" || activity.type === activeType.value;
    const textMatched = !term || [activity.title, activity.summary, activity.place, activity.organizer]
      .some((value) => String(value || "").toLowerCase().includes(term));
    return typeMatched && textMatched;
  });
});

onMounted(refreshActivities);

watch(
  () => props.currentUser?.id,
  () => refreshActivities()
);

async function refreshActivities() {
  if (!props.currentUser) {
    activityState.activities = [];
    return;
  }
  try {
    await loadMyActivities();
  } catch (error) {
    ElMessage.error(error.message || "我的活动加载失败");
  }
}

async function cancelRegistration(activity) {
  if (!activity?.id || cancellingId.value) return;
  try {
    await ElMessageBox.confirm(`确认取消「${activity.title}」的报名吗？`, "取消报名", {
      confirmButtonText: "取消报名",
      cancelButtonText: "保留报名",
      type: "warning"
    });
  } catch {
    return;
  }

  cancellingId.value = activity.id;
  try {
    const registered = await toggleActivityRegistration(activity.id);
    if (!registered) {
      ElMessage.success("已取消报名");
      await refreshActivities();
    } else {
      ElMessage.info("报名状态未变化");
    }
  } catch (error) {
    ElMessage.error(error.message || "取消报名失败");
  } finally {
    cancellingId.value = "";
  }
}

function openDetail(activity) {
  router.push(`/activities/${encodeURIComponent(activity.id)}`);
}

function openSchedule(activity) {
  router.push(`/activities/${encodeURIComponent(activity.id)}/schedule`);
}

function priceText(activity) {
  const priceFen = Number(activity?.priceFen || 0);
  return priceFen > 0 ? `￥${(priceFen / 100).toFixed(2)}` : "免费";
}

function isPastActivity(activity) {
  if (!activity?.date) return false;
  const dateTime = new Date(`${activity.date}T${activity.time || "00:00"}`);
  return Number.isFinite(dateTime.getTime()) && dateTime.getTime() < Date.now();
}
</script>
