<template>
  <section v-if="activity" class="activity-detail-page">
    <button class="activity-back-button" type="button" @click="router.push('/activities')">
      <el-icon><ArrowLeft /></el-icon>
      返回活动大厅
    </button>

    <section class="activity-detail-hero">
      <div class="activity-detail-copy">
        <span>{{ typeLabel(activity) }} · {{ activity.status }}</span>
        <h2>{{ activity.title }}</h2>
        <p>{{ activity.description || activity.summary }}</p>
        <strong class="activity-price-badge">{{ priceText(activity) }}</strong>
        <div class="activity-detail-actions">
          <el-button
            type="primary"
            :icon="registered ? CircleCheckFilled : Ticket"
            :disabled="isFull && !registered"
            @click="toggleRegister"
          >
            {{ registerText }}
          </el-button>
          <el-button v-if="currentUser?.isAdmin" plain :icon="Setting" @click="router.push('/admin/activities')">
            管理活动
          </el-button>
          <el-button v-if="activity.type === 'MATCH'" plain :icon="Grid" @click="openSchedule">
            赛事安排
          </el-button>
        </div>
        <p class="activity-message">{{ message }}</p>
      </div>

      <aside class="activity-signup-card panel">
        <div class="activity-progress">
          <div>
            <strong>{{ joined }}</strong>
            <span>已报名</span>
          </div>
          <div>
            <strong>{{ remaining }}</strong>
            <span>剩余名额</span>
          </div>
        </div>
        <el-progress :percentage="capacityPercent" :stroke-width="10" />
        <dl class="activity-info-list">
          <div>
            <dt><el-icon><Timer /></el-icon>时间</dt>
            <dd>{{ activity.date }} {{ activity.time }}</dd>
          </div>
          <div>
            <dt><el-icon><Location /></el-icon>地点</dt>
            <dd>{{ activity.place }}</dd>
          </div>
          <div>
            <dt><el-icon><UserFilled /></el-icon>主办</dt>
            <dd>{{ activity.organizer }}</dd>
          </div>
          <div>
            <dt><el-icon><Ticket /></el-icon>费用</dt>
            <dd>{{ priceText(activity) }}</dd>
          </div>
          <div>
            <dt><el-icon><GoldMedal /></el-icon>奖励</dt>
            <dd>{{ activity.reward }}</dd>
          </div>
        </dl>
      </aside>
    </section>

    <section class="activity-detail-grid">
      <section v-if="activity.type === 'MATCH'" class="panel activity-schedule-entry">
        <div class="activity-result-title">
          <h3>赛事安排</h3>
          <span>{{ activityMatches.length }} 台</span>
        </div>
        <p>赛事采用单盘淘汰制，每组只下一盘，胜者晋级下一轮，败者直接淘汰。</p>
        <div class="activity-schedule-entry-stats">
          <div>
            <strong>{{ matchRounds.length }}</strong>
            <span>轮次</span>
          </div>
          <div>
            <strong>{{ activityMatches.length }}</strong>
            <span>对局</span>
          </div>
          <div>
            <strong>{{ matchResults.length }}</strong>
            <span>排名</span>
          </div>
        </div>
        <el-button type="primary" plain :icon="Grid" @click="openSchedule">查看赛事安排</el-button>
      </section>

      <section v-if="activity.type === 'CHALLENGE'" class="panel activity-challenge-panel">
        <div class="activity-result-title">
          <h3>挑战题目</h3>
          <span>{{ challengeQuestions.length }} 题</span>
        </div>
        <article v-for="question in challengeQuestions" :key="question.id" class="activity-challenge-row">
          <div class="activity-challenge-row-main">
            <strong>{{ question.title }}</strong>
            <small>{{ challengeMetaText(question) }}</small>
            <span>{{ challengeStatusText(question) }}</span>
          </div>
          <div class="activity-challenge-stats">
            <span>{{ question.attemptCount }} 人作答</span>
            <span>{{ question.passCount }} 人通过</span>
          </div>
          <div class="activity-challenge-row-actions">
            <el-button size="small" type="primary" plain :icon="View" @click="openChallengeDetail(question)">
              查看详情
            </el-button>
          </div>
        </article>
        <div v-if="challengeQuestions.length === 0" class="empty-state">暂无挑战题目。</div>
      </section>

      <section v-if="activity.type === 'STUDY'" class="panel activity-challenge-panel">
        <div class="activity-result-title">
          <h3>学习资料</h3>
          <span>{{ activityMaterials.length }} 个</span>
        </div>
        <template v-if="registered || currentUser?.isAdmin">
          <article v-for="material in activityMaterials" :key="material.id" class="activity-material-row">
            <div>
              <strong>{{ material.title }}</strong>
              <small>{{ materialTypeLabel(material) }} · {{ material.originalFilename }} · {{ formatBytes(material.sizeBytes) }}</small>
              <p v-if="material.description">{{ material.description }}</p>
            </div>
            <div class="activity-material-actions">
              <el-button size="small" type="primary" plain tag="a" :href="materialPreviewUrl(material)" target="_blank">学习</el-button>
              <el-button size="small" plain tag="a" :href="materialDownloadUrl(material)" target="_blank">下载</el-button>
            </div>
          </article>
          <div v-if="loadingMaterials" class="empty-state">学习资料加载中...</div>
          <div v-else-if="activityMaterials.length === 0" class="empty-state">暂无学习资料，请等待管理员发布。</div>
        </template>
        <div v-else class="empty-state">报名后可查看研修视频和文档。</div>
      </section>

      <section class="panel activity-rules">
        <h3>活动安排</h3>
        <ol class="activity-agenda">
          <li v-for="item in activity.agenda" :key="item">{{ item }}</li>
        </ol>
      </section>

      <section class="panel activity-rules">
        <h3>参与规则</h3>
        <ul>
          <li v-for="rule in activity.rules" :key="rule">{{ rule }}</li>
        </ul>
      </section>
    </section>

    <el-dialog
      v-model="challengeDetailVisible"
      class="activity-challenge-dialog"
      :title="selectedChallenge?.title || '挑战题目详情'"
      width="min(760px, 94vw)"
    >
      <div v-if="selectedChallenge" class="activity-challenge-detail">
        <div class="activity-challenge-detail-copy">
          <p>{{ selectedChallenge.description }}</p>
          <small>{{ challengeMetaText(selectedChallenge) }}</small>
        </div>

        <BoardGrid
          compact
          :board="displayChallengeBoard(selectedChallenge)"
          :size="selectedChallenge.size"
          :turn="selectedChallenge.answerColor"
          :interactive="Boolean(currentUser)"
          :last-move="challengeMoveIndex(selectedChallenge)"
          :answer-index="challengeAnswerIndex(selectedChallenge)"
          :answer-color="selectedChallenge.answerColor"
          @play="submitChallengeAnswer(selectedChallenge, $event)"
        />

        <div class="activity-challenge-foot">
          <span>{{ challengeStatusText(selectedChallenge) }}</span>
          <el-button v-if="!currentUser" size="small" plain @click="message = '请先登录后再作答挑战题。'">
            登录后作答
          </el-button>
        </div>
      </div>
    </el-dialog>
  </section>

  <section v-else class="activity-detail-page">
    <div class="empty-state">{{ loading ? "活动加载中..." : "活动不存在或已下架。" }}</div>
  </section>
</template>

<script setup>
import "../styles/activity.css";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  ArrowLeft,
  CircleCheckFilled,
  GoldMedal,
  Grid,
  Location,
  Setting,
  Ticket,
  Timer,
  UserFilled,
  View
} from "@element-plus/icons-vue";
import BoardGrid from "../components/BoardGrid.vue";
import {
  activityMaterialDownloadUrl,
  activityMaterialViewUrl,
  createAlipayPagePaymentOrder,
  getPaymentOrderByOutTradeNo
} from "../api";
import {
  findActivity,
  getActivityChallenges,
  getActivityMaterials,
  getActivityMatches,
  getActivityResults,
  getActivityJoined,
  isRegistered,
  loadActivity,
  loadActivityChallenges,
  loadActivityMaterials,
  loadActivityMatches,
  loadActivityResults,
  submitActivityChallenge,
  toggleActivityRegistration,
  typeLabel
} from "../activityStore";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(["user-updated"]);

const route = useRoute();
const router = useRouter();
const message = ref("确认活动时间和规则后即可报名。");
const loading = ref(false);
const loadingMaterials = ref(false);
const submitting = ref(false);
const selectedChallengeId = ref("");
const challengeDetailVisible = ref(false);

const activity = computed(() => findActivity(route.params.id));
const challengeQuestions = computed(() => getActivityChallenges(route.params.id));
const activityMaterials = computed(() => getActivityMaterials(route.params.id));
const activityMatches = computed(() => getActivityMatches(route.params.id));
const matchResults = computed(() => getActivityResults(route.params.id));
const matchRounds = computed(() => groupMatches(activityMatches.value));
const selectedChallenge = computed(() => challengeQuestions.value.find((question) => question.id === selectedChallengeId.value) || null);
const joined = computed(() => getActivityJoined(activity.value));
const remaining = computed(() => Math.max(0, (activity.value?.capacity || 0) - joined.value));
const registered = computed(() => isRegistered(activity.value?.id, props.currentUser));
const isFull = computed(() => remaining.value <= 0);
const capacityPercent = computed(() => {
  if (!activity.value?.capacity) return 0;
  return Math.min(100, Math.round((joined.value / activity.value.capacity) * 100));
});
const registerText = computed(() => {
  if (registered.value) return "已报名，点击取消";
  if (isFull.value) return "名额已满";
  return "立即报名";
});

onMounted(async () => {
  loading.value = true;
  try {
    await loadActivity(route.params.id);
    await syncReturnedPayment();
    if (activity.value?.type === "MATCH") {
      await loadActivityMatches(route.params.id);
      await loadActivityResults(route.params.id);
    }
    if (activity.value?.type === "CHALLENGE") {
      await loadActivityChallenges(route.params.id);
    }
    if (activity.value?.type === "STUDY" && (activity.value.registered || props.currentUser?.isAdmin)) {
      loadingMaterials.value = true;
      try {
        await loadActivityMaterials(route.params.id);
      } finally {
        loadingMaterials.value = false;
      }
    }
  } catch (error) {
    message.value = error.message || "活动加载失败。";
  } finally {
    loading.value = false;
  }
});

async function toggleRegister() {
  if (!activity.value || (isFull.value && !registered.value) || submitting.value) return;
  submitting.value = true;
  try {
    if (!registered.value && Number(activity.value.priceFen || 0) > 0) {
      if (!props.currentUser) {
        message.value = "请先登录后再报名付费活动。";
        return;
      }
      message.value = "正在创建支付宝订单...";
      const order = await createAlipayPagePaymentOrder({
        subject: `Activity signup: ${activity.value.title}`,
        amountFen: activity.value.priceFen,
        resourceType: "ACTIVITY",
        resourceId: activity.value.id
      });
      submitAlipayForm(order.paymentForm);
      return;
    }
    const nextRegistered = await toggleActivityRegistration(activity.value.id);
    if (activity.value?.type === "STUDY" && nextRegistered) {
      loadingMaterials.value = true;
      try {
        await loadActivityMaterials(activity.value.id);
      } finally {
        loadingMaterials.value = false;
      }
    }
    message.value = nextRegistered
      ? `已报名「${activity.value.title}」。`
      : `已取消「${activity.value.title}」报名。`;
  } catch (error) {
    if (!registered.value && Number(activity.value?.priceFen || 0) > 0 && /already purchased/i.test(error.message || "")) {
      try {
        const nextRegistered = await toggleActivityRegistration(activity.value.id);
        message.value = nextRegistered ? "已恢复付费活动报名。" : "报名状态已更新。";
      } catch (toggleError) {
        message.value = toggleError.message || "报名操作失败。";
      }
    } else {
      message.value = error.message || "报名操作失败。";
    }
  } finally {
    submitting.value = false;
  }
}

async function syncReturnedPayment() {
  const outTradeNo = route.query.out_trade_no || route.query.outTradeNo;
  if (!outTradeNo) return;
  try {
    const order = await getPaymentOrderByOutTradeNo(String(outTradeNo));
    await loadActivity(route.params.id);
    message.value = order.status === "PAID" ? "支付成功，活动报名已同步。" : `订单状态：${order.status}`;
  } catch (error) {
    message.value = error.message || "同步支付状态失败。";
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

function priceText(item) {
  const priceFen = Number(item?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}

async function submitChallengeAnswer(question, index) {
  if (!activity.value || !question || !props.currentUser) return;
  try {
    const attempt = await submitActivityChallenge(activity.value.id, question.id, {
      x: index % question.size,
      y: Math.floor(index / question.size)
    });
    message.value = attempt.message || (attempt.passed ? "挑战通过。" : "答案不正确。");
    if (attempt.user) {
      emit("user-updated", attempt.user);
    }
  } catch (error) {
    message.value = error.message || "挑战题提交失败。";
  }
}

function displayChallengeBoard(question) {
  const board = [...(question.board || [])];
  const attempt = question.userAttempt;
  if (!attempt || attempt.passed) return board;
  const index = attempt.y * question.size + attempt.x;
  if (board[index] === 0) {
    board[index] = question.answerColor === "WHITE" ? 2 : 1;
  }
  return board;
}

function challengeMoveIndex(question) {
  const attempt = question.userAttempt;
  if (!attempt) return -1;
  return attempt.y * question.size + attempt.x;
}

function challengeAnswerIndex(question) {
  if (question.answerX == null || question.answerY == null) return -1;
  return question.answerY * question.size + question.answerX;
}

function challengeMetaText(question) {
  return `${question.daily ? `每日题 ${question.challengeDate || ""}` : "普通挑战"} · ${question.size} 路 · ${
    question.turn === "WHITE" ? "白先" : "黑先"
  } · 答案${question.answerColor === "WHITE" ? "白棋" : "黑棋"} · +${question.rewardExp} EXP`;
}

function challengeStatusText(question) {
  if (question.userAttempt?.passed) return `${question.userAttempt.message || "已通过"}，可重新挑战但不再获得奖励`;
  if (question.userAttempt) return question.userAttempt.message || "本次答案不正确";
  if (!props.currentUser) return "登录后可提交答案";
  return "点击棋盘空点提交答案";
}

function openChallengeDetail(question) {
  selectedChallengeId.value = question.id;
  challengeDetailVisible.value = true;
}

function groupMatches(matches) {
  const rounds = new Map();
  for (const match of matches || []) {
    if (!rounds.has(match.roundNo)) {
      rounds.set(match.roundNo, []);
    }
    rounds.get(match.roundNo).push(match);
  }
  return [...rounds.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([roundNo, roundMatches]) => ({
      roundNo,
      matches: roundMatches.slice().sort((a, b) => a.boardNo - b.boardNo)
    }));
}

function openSchedule() {
  router.push(`/activities/${encodeURIComponent(activity.value.id)}/schedule`);
}

function materialPreviewUrl(material) {
  return activityMaterialViewUrl(material);
}

function materialDownloadUrl(material) {
  return activityMaterialDownloadUrl(material);
}

function materialTypeLabel(material) {
  return material?.materialType === "DOCUMENT" ? "文档" : "视频";
}

function formatBytes(value) {
  const bytes = Number(value) || 0;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
</script>
