<template>
  <section v-if="activity" class="activity-schedule-page">
    <header class="activity-schedule-topbar">
      <button class="activity-back-button" type="button" @click="router.push(`/activities/${route.params.id}`)">
        <el-icon><ArrowLeft /></el-icon>
        返回活动详情
      </button>
      <div class="activity-schedule-title">
        <span>{{ typeLabel(activity) }} · {{ activity.status }}</span>
        <h2>{{ activity.title }} · 赛事安排</h2>
        <p>{{ scheduleSummary }}</p>
      </div>
      <el-button v-if="currentUser?.isAdmin" plain :icon="Setting" @click="router.push('/admin/activities')">
        活动管理
      </el-button>
    </header>

    <section v-if="currentUser?.isAdmin" class="panel activity-schedule-admin">
      <div class="activity-result-title">
        <div>
          <h3>赛事处理</h3>
          <p class="activity-message">单盘淘汰制：每轮只下一盘，胜者进入下一轮，败者直接淘汰。</p>
        </div>
        <div class="activity-inline-actions">
          <select v-model.number="matchBoardSize">
            <option :value="9">9 路</option>
            <option :value="13">13 路</option>
            <option :value="19">19 路</option>
          </select>
          <el-button type="primary" plain :icon="Refresh" :loading="generatingMatches" @click="generateNextRound">
            生成下一轮
          </el-button>
        </div>
      </div>
      <p class="activity-message">{{ resultMessage }}</p>
    </section>

    <section class="activity-schedule-layout">
      <section class="panel activity-schedule-graph-panel">
        <div class="activity-result-title">
          <h3>对战图</h3>
          <span>{{ matchRounds.length }} 轮 {{ activityMatches.length }} 台</span>
        </div>

        <div v-if="matchRounds.length" class="activity-match-graph" aria-label="赛事对战图">
          <section v-for="round in matchRounds" :key="round.roundNo" class="activity-graph-round">
            <div class="activity-graph-round-head">
              <strong>第 {{ round.roundNo }} 轮</strong>
              <span>{{ round.matches.length }} 台</span>
            </div>

            <article
              v-for="match in round.matches"
              :key="match.id"
              class="activity-graph-match"
              :class="{ finished: match.status === 'FINISHED', bye: match.status === 'BYE' }"
            >
              <div class="activity-graph-board">
                <strong>{{ match.boardNo }} 台</strong>
                <span :class="statusClass(match)">{{ matchResultText(match) }}</span>
              </div>

              <div class="activity-graph-pair">
                <div class="activity-graph-player" :class="playerClass(match, match.blackUserId)">
                  <i class="stone-dot black"></i>
                  <span>{{ match.blackUsername || "待定" }}</span>
                  <em>黑</em>
                </div>
                <div class="activity-graph-vs">VS</div>
                <div class="activity-graph-player" :class="playerClass(match, match.whiteUserId)">
                  <i class="stone-dot white"></i>
                  <span>{{ match.whiteUsername || "轮空" }}</span>
                  <em>白</em>
                </div>
              </div>

              <div class="activity-graph-result">
                <strong>{{ winnerText(match) }}</strong>
                <small>{{ match.resultText || match.remark || "等待结果确认" }}</small>
              </div>

              <div v-if="currentUser?.isAdmin" class="activity-graph-edit">
                <select v-model="ensureMatchEdit(match).winnerUserId" :disabled="match.status === 'BYE'">
                  <option value="">进行中</option>
                  <option :value="match.blackUserId">{{ match.blackUsername }} 胜</option>
                  <option v-if="match.whiteUserId" :value="match.whiteUserId">{{ match.whiteUsername }} 胜</option>
                </select>
                <input
                  v-model.trim="ensureMatchEdit(match).resultText"
                  type="text"
                  maxlength="120"
                  placeholder="如：黑中盘胜"
                  :disabled="match.status === 'BYE'"
                />
                <el-button size="small" plain :disabled="match.status === 'BYE'" @click="submitMatchResult(match)">
                  保存结果
                </el-button>
              </div>

              <el-button v-if="canEnterMatch(match)" size="small" type="primary" plain @click="enterMatch(match)">
                进入对局
              </el-button>
            </article>
          </section>
        </div>

        <div v-else class="empty-state">
          尚未生成赛事编排。
        </div>
      </section>

      <aside class="panel activity-schedule-ranking">
        <div class="activity-result-title">
          <h3>赛后排名</h3>
          <span>{{ matchResults.length }} 人已结算</span>
        </div>

        <template v-if="currentUser?.isAdmin">
          <div class="activity-result-head activity-schedule-result-head">
            <span>棋手</span>
            <span>名次</span>
            <span>成绩</span>
            <span>奖励</span>
            <span>备注</span>
          </div>
          <article v-for="row in resultRows" :key="row.userId" class="activity-result-row activity-schedule-result-row">
            <strong>{{ row.username }}</strong>
            <input v-model.number="row.rank" type="number" min="1" />
            <input v-model.trim="row.score" type="text" maxlength="80" placeholder="如：冠军 / 四强淘汰" />
            <input v-model.number="row.rewardExp" type="number" min="0" />
            <input v-model.trim="row.remark" type="text" maxlength="120" placeholder="如：冠军奖励" />
          </article>
          <div v-if="resultRows.length === 0" class="empty-state">暂无报名用户，先报名后再录入排名。</div>
          <el-button type="primary" :disabled="savingResults || resultRows.length === 0" @click="submitResults">
            发布排名并发放奖励
          </el-button>
        </template>

        <template v-else>
          <article v-for="result in displayMatchResults" :key="result.id || result.userId" class="activity-result-display-row">
            <strong>第 {{ result.rank }} 名</strong>
            <span>{{ result.username }}</span>
            <small>{{ result.score || "成绩已确认" }}</small>
            <em>+{{ result.rewardExp }} 积分</em>
          </article>
          <div v-if="matchResults.length === 0" class="empty-state">排名尚未发布。</div>
        </template>
      </aside>
    </section>
  </section>

  <section v-else class="activity-detail-page">
    <div class="empty-state">{{ loading ? "赛事安排加载中..." : "活动不存在或已下架。" }}</div>
  </section>
</template>

<script setup>
import "../styles/activity.css";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowLeft, Refresh, Setting } from "@element-plus/icons-vue";
import {
  findActivity,
  generateActivityMatches,
  getActivityMatches,
  getActivityResults,
  getRegistrationList,
  loadActivity,
  loadActivityMatches,
  loadActivityResults,
  loadRegistrationList,
  saveActivityMatchResult,
  saveActivityResults,
  typeLabel
} from "../activityStore";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const savingResults = ref(false);
const generatingMatches = ref(false);
const matchBoardSize = ref(19);
const resultMessage = ref("赛事数据加载完成后可按单盘淘汰制处理。");
const resultRows = ref([]);
const matchEdits = reactive({});

const activity = computed(() => findActivity(route.params.id, { includeUnpublished: Boolean(props.currentUser?.isAdmin) }));
const activityMatches = computed(() => getActivityMatches(route.params.id));
const matchResults = computed(() => getActivityResults(route.params.id));
const selectedRegistrations = computed(() => getRegistrationList(route.params.id));
const matchRounds = computed(() => groupMatches(activityMatches.value));
const finalChampionUserId = computed(() => getFinalChampionUserId(activityMatches.value));
const displayMatchResults = computed(() => matchResults.value.map((result) => ({
  ...result,
  score: result.userId === finalChampionUserId.value && (result.rank === 1 || result.score === "晋级中")
    ? "冠军"
    : result.score
})));
const scheduleSummary = computed(() => {
  if (!activityMatches.value.length) return "当前赛事还没有生成编排；生成后每组只下一盘，胜者晋级，败者淘汰。";
  const finished = activityMatches.value.filter((match) => match.status === "FINISHED" || match.status === "BYE").length;
  return `单盘淘汰制，已生成 ${matchRounds.value.length} 轮 ${activityMatches.value.length} 台，${finished} 台已有结果。`;
});

onMounted(loadSchedule);

watch(
  () => props.currentUser?.isAdmin,
  (isAdmin) => {
    if (isAdmin) {
      loadAdminData().catch((error) => {
        resultMessage.value = error.message || "赛事管理数据加载失败。";
      });
    }
  }
);

async function loadSchedule() {
  loading.value = true;
  try {
    await loadActivity(route.params.id);
    const [matches] = await Promise.all([
      loadActivityMatches(route.params.id),
      loadActivityResults(route.params.id)
    ]);
    syncMatchEdits(matches);
    if (props.currentUser?.isAdmin) {
      await loadAdminData();
    }
  } catch (error) {
    resultMessage.value = error.message || "赛事安排加载失败。";
  } finally {
    loading.value = false;
  }
}

async function loadAdminData() {
  const [registrations, results, matches] = await Promise.all([
    loadRegistrationList(route.params.id),
    loadActivityResults(route.params.id),
    loadActivityMatches(route.params.id)
  ]);
  syncMatchEdits(matches);
  const byUser = new Map(results.map((item) => [item.userId, item]));
  resultRows.value = registrations.map((registration, index) => {
    const existing = byUser.get(registration.userId);
    return {
      userId: registration.userId,
      username: registration.username,
      rank: existing?.rank || index + 1,
      score: normalizeResultScore(registration.userId, existing?.score || ""),
      rewardExp: existing?.rewardExp ?? defaultRewardExp(index),
      remark: existing?.remark || ""
    };
  });
}

async function generateNextRound() {
  if (!activity.value || generatingMatches.value) return;
  generatingMatches.value = true;
  try {
    const matches = await generateActivityMatches(activity.value.id, { boardSize: matchBoardSize.value });
    syncMatchEdits(matches);
    await loadRegistrationList(activity.value.id);
    rebuildResultRowsFromMatches();
    resultMessage.value = "已生成下一轮赛事编排，仅上一轮胜者继续参赛。";
  } catch (error) {
    resultMessage.value = error.message || "生成赛事编排失败。";
  } finally {
    generatingMatches.value = false;
  }
}

async function submitMatchResult(match) {
  if (!activity.value || !matchEdits[match.id]) return;
  try {
    const matches = await saveActivityMatchResult(activity.value.id, match.id, {
      winnerUserId: matchEdits[match.id].winnerUserId,
      resultText: matchEdits[match.id].resultText,
      remark: matchEdits[match.id].remark
    });
    syncMatchEdits(matches);
    rebuildResultRowsFromMatches();
    resultMessage.value = "本台结果已保存，胜者晋级，败者淘汰。";
  } catch (error) {
    resultMessage.value = error.message || "本台结果保存失败。";
  }
}

async function submitResults() {
  if (!activity.value || savingResults.value) return;
  savingResults.value = true;
  try {
    await saveActivityResults(activity.value.id, resultRows.value.map((row) => ({
      userId: row.userId,
      rank: Math.max(1, Number(row.rank) || 1),
      score: normalizeResultScore(row.userId, row.score),
      rewardExp: Math.max(0, Number(row.rewardExp) || 0),
      remark: row.remark
    })));
    resultMessage.value = "赛事排名已发布，奖励积分已结算。";
  } catch (error) {
    resultMessage.value = error.message || "赛事排名保存失败。";
  } finally {
    savingResults.value = false;
  }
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

function matchResultText(match) {
  if (match.status === "BYE") return "轮空";
  if (match.status === "FINISHED") return match.resultText || "已结束";
  return "进行中";
}

function winnerText(match) {
  if (match.status === "BYE") return `${match.blackUsername || "棋手"} 轮空`;
  if (match.status === "FINISHED") return `${match.winnerUsername || "胜者"} 胜`;
  return "未决";
}

function statusClass(match) {
  return {
    "is-finished": match.status === "FINISHED",
    "is-bye": match.status === "BYE"
  };
}

function playerClass(match, userId) {
  return {
    winner: match.winnerUserId && userId && match.winnerUserId === userId,
    muted: match.status === "FINISHED" && match.winnerUserId && userId && match.winnerUserId !== userId
  };
}

function canEnterMatch(match) {
  const userId = props.currentUser?.id;
  return Boolean(match.gameId && userId && (match.blackUserId === userId || match.whiteUserId === userId));
}

function enterMatch(match) {
  router.push(`/battle?gameId=${encodeURIComponent(match.gameId)}`);
}

function syncMatchEdits(matches) {
  for (const match of matches || []) {
    matchEdits[match.id] = {
      winnerUserId: match.winnerUserId || "",
      resultText: match.resultText || "",
      remark: match.remark || ""
    };
  }
}

function ensureMatchEdit(match) {
  if (!matchEdits[match.id]) {
    syncMatchEdits([match]);
  }
  return matchEdits[match.id];
}

function rebuildResultRowsFromMatches() {
  const scores = new Map(selectedRegistrations.value.map((item, index) => [item.userId, {
    userId: item.userId,
    username: item.username,
    wins: 0,
    losses: 0,
    eliminatedRound: null,
    index
  }]));
  for (const match of activityMatches.value) {
    if (match.status === "BYE" && scores.has(match.blackUserId)) {
      scores.get(match.blackUserId).wins += 1;
      continue;
    }
    if (match.status !== "FINISHED" || !match.winnerUserId) continue;
    const black = scores.get(match.blackUserId);
    const white = scores.get(match.whiteUserId);
    const winner = scores.get(match.winnerUserId);
    if (winner) winner.wins += 1;
    if (black && match.winnerUserId !== match.blackUserId) {
      black.losses += 1;
      black.eliminatedRound = match.roundNo;
    }
    if (white && match.winnerUserId !== match.whiteUserId) {
      white.losses += 1;
      white.eliminatedRound = match.roundNo;
    }
  }
  resultRows.value = [...scores.values()]
    .sort((a, b) => (b.wins - a.wins) || (a.losses - b.losses) || (a.index - b.index))
    .map((score, index) => ({
      userId: score.userId,
      username: score.username,
      rank: index + 1,
      score: eliminationScoreText(score),
      rewardExp: defaultRewardExp(index),
      remark: ""
    }));
}

function eliminationScoreText(score) {
  if (score.userId === finalChampionUserId.value) {
    return "冠军";
  }
  if (score.losses === 0 && activityMatches.value.some((match) => match.winnerUserId === score.userId)) {
    return "晋级中";
  }
  if (score.losses === 0) {
    return `${score.wins}胜`;
  }
  return `第 ${score.eliminatedRound || "-"} 轮淘汰`;
}

function normalizeResultScore(userId, score) {
  return userId === finalChampionUserId.value ? "冠军" : score;
}

function getFinalChampionUserId(matches) {
  const rounds = groupMatches(matches);
  const latestRound = rounds[rounds.length - 1];
  if (!latestRound || latestRound.matches.length !== 1) return "";
  const [finalMatch] = latestRound.matches;
  if (!["FINISHED", "BYE"].includes(finalMatch.status) || !finalMatch.winnerUserId) return "";
  return finalMatch.winnerUserId;
}

function defaultRewardExp(index) {
  if (index === 0) return 120;
  if (index === 1) return 80;
  if (index === 2) return 50;
  return 20;
}
</script>
