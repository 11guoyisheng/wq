<template>
  <section class="activity-admin-workspace">
    <header class="topbar">
      <div>
        <h2>活动管理</h2>
        <p>管理员维护活动信息、上下架状态，并查看用户报名名单。</p>
      </div>
      <div class="activity-admin-toolbar">
        <el-button :icon="Refresh" plain @click="loadActivities({ admin: true })">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreateDialog">新建活动</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有活动管理权限。</div>

    <section v-else class="activity-admin-full">
      <section class="panel activity-admin-list-panel">
        <div class="activity-admin-form-head">
          <div>
            <h3>活动列表</h3>
            <p>点击活动可载入编辑，报名名单来自用户详情页报名记录。</p>
          </div>
          <el-tag effect="plain">{{ activities.length }} 场</el-tag>
        </div>

        <div class="activity-admin-list">
          <article
            v-for="activity in activities"
            :key="activity.id"
            class="activity-admin-card"
            :class="{ active: editingId === activity.id }"
          >
            <button type="button" class="activity-admin-card-main" @click="editActivity(activity)">
              <span>{{ typeLabel(activity) }} · {{ activity.status }}</span>
              <strong>{{ activity.title }}</strong>
              <small>{{ activity.date }} {{ activity.time }} · {{ activity.place }}</small>
              <small>{{ getActivityJoined(activity) }}/{{ activity.capacity }} 人报名</small>
              <small>{{ priceText(activity) }}</small>
            </button>
            <div class="activity-admin-card-actions">
              <el-tag :type="activity.published ? 'success' : 'info'" effect="plain">
                {{ activity.published ? "已上架" : "未上架" }}
              </el-tag>
              <el-tag v-if="activity.featured" type="warning" effect="plain">推荐</el-tag>
              <el-button size="small" plain @click="showRegistrations(activity)">报名名单</el-button>
              <el-button v-if="activity.type === 'STUDY'" size="small" type="primary" plain @click="showMaterials(activity)">研修资料</el-button>
              <el-button v-if="activity.type === 'CHALLENGE'" size="small" type="primary" plain @click="showChallenges(activity)">挑战题目</el-button>
              <el-button v-if="activity.type === 'MATCH'" size="small" type="primary" plain @click="openSchedule(activity)">赛事安排</el-button>
              <el-button size="small" type="danger" plain @click="deleteActivity(activity)">删除</el-button>
            </div>
          </article>
        </div>
      </section>
    </section>

    <el-dialog
      v-model="activityDialogVisible"
      :title="editingId ? '编辑活动' : '新建活动'"
      width="min(920px, calc(100vw - 28px))"
      @closed="resetForm"
    >
      <form class="activity-admin-form" @submit.prevent="saveActivity">
        <div class="activity-admin-form-head">
          <div>
            <h3>{{ editingId ? "编辑活动" : "新建活动" }}</h3>
            <p>{{ formMessage }}</p>
          </div>
          <el-tag :type="activityForm.published ? 'success' : 'info'" effect="plain">
            {{ activityForm.published ? "已上架" : "未上架" }}
          </el-tag>
        </div>

        <div class="activity-form-grid">
          <label>
            活动名称
            <input v-model.trim="activityForm.title" type="text" maxlength="80" placeholder="例如：夏至杯线上段位赛" />
          </label>
          <label>
            活动类型
            <select v-model="activityForm.type">
              <option v-for="type in enabledActivityTypes" :key="type.value" :value="type.value">{{ type.label }}</option>
            </select>
          </label>
          <label>
            活动日期
            <input v-model="activityForm.date" type="date" />
          </label>
          <label>
            开始时间
            <input v-model="activityForm.time" type="time" />
          </label>
          <label>
            地点
            <input v-model.trim="activityForm.place" type="text" maxlength="80" />
          </label>
          <label>
            人数上限
            <input v-model.number="activityForm.capacity" type="number" min="1" />
          </label>
          <label>
            已有报名数
            <input v-model.number="activityForm.baseJoined" type="number" min="0" />
          </label>
          <label>
            活动价格
            <input v-model.number="activityForm.priceYuan" :disabled="!activityForm.isPaid" type="number" min="0.01" step="0.01" />
          </label>
          <label>
            状态文案
            <input v-model.trim="activityForm.status" type="text" maxlength="20" placeholder="报名中、预告、席位紧张" />
          </label>
        </div>

        <label>
          摘要
          <textarea v-model.trim="activityForm.summary" maxlength="160" placeholder="列表页展示的一句话说明"></textarea>
        </label>
        <label>
          详情说明
          <textarea v-model.trim="activityForm.description" maxlength="500" placeholder="详情页展示的活动介绍"></textarea>
        </label>
        <label>
          奖励
          <input v-model.trim="activityForm.reward" type="text" maxlength="120" />
        </label>
        <label>
          主办方
          <input v-model.trim="activityForm.organizer" type="text" maxlength="60" />
        </label>
        <div class="activity-form-grid">
          <label>
            活动安排
            <textarea v-model.trim="agendaText" placeholder="每行一条安排"></textarea>
          </label>
          <label>
            参与规则
            <textarea v-model.trim="rulesText" placeholder="每行一条规则"></textarea>
          </label>
        </div>

        <div class="activity-admin-switches">
          <label><input v-model="activityForm.published" type="checkbox" /> 上架给用户</label>
          <label><input v-model="activityForm.featured" type="checkbox" /> 设为推荐</label>
          <label><input v-model="activityForm.isPaid" type="checkbox" /> 收费活动</label>
        </div>

        <div class="form-actions">
          <span>{{ submitMessage }}</span>
          <el-button plain @click="activityDialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="submit">{{ editingId ? "保存活动" : "新增活动" }}</el-button>
        </div>
      </form>
    </el-dialog>

    <el-dialog v-model="registrationsVisible" :title="`${selectedActivity?.title || '活动'} · 报名名单`" width="min(640px, calc(100vw - 28px))">
      <div class="activity-registration-list">
        <article v-for="item in selectedRegistrations" :key="item.id || item.userId">
          <strong>{{ item.username }}</strong>
          <span>{{ formatDateTime(item.createdAt) }}</span>
        </article>
        <div v-if="loadingRegistrations" class="empty-state">报名名单加载中...</div>
        <div v-else-if="selectedRegistrations.length === 0" class="empty-state">暂无用户报名。</div>
      </div>
    </el-dialog>

    <el-dialog v-model="materialsVisible" :title="`${selectedActivity?.title || '研修'} · 学习资料`" width="min(860px, calc(100vw - 28px))">
      <div class="activity-material-manager">
        <form class="activity-material-form" @submit.prevent="saveMaterial">
          <label>
            资料类型
            <select v-model="materialForm.materialType">
              <option value="VIDEO">学习视频</option>
              <option value="DOCUMENT">学习文档</option>
            </select>
          </label>
          <label>
            标题
            <input v-model.trim="materialForm.title" type="text" maxlength="100" placeholder="例如：布局专题第一讲" />
          </label>
          <label>
            排序
            <input v-model.number="materialForm.sortOrder" type="number" min="0" />
          </label>
          <label class="full">
            简介
            <textarea v-model.trim="materialForm.description" maxlength="500" placeholder="给报名用户看的资料说明"></textarea>
          </label>
          <label>
            资料文件
            <input type="file" :accept="materialAccept" @change="onMaterialFileChange" />
          </label>
          <label class="activity-checkbox-label">
            <input v-model="materialForm.published" type="checkbox" />
            发布给已报名用户
          </label>
          <div class="form-actions full">
            <span>{{ materialMessage }}</span>
            <el-button plain @click="resetMaterialForm">重置</el-button>
            <el-button type="primary" native-type="submit" :loading="savingMaterial">上传资料</el-button>
          </div>
        </form>

        <section class="activity-material-list">
          <article v-for="material in selectedMaterials" :key="material.id" class="activity-material-row">
            <div>
              <strong>{{ material.title }}</strong>
              <small>{{ materialTypeLabel(material) }} · {{ material.originalFilename }} · {{ formatBytes(material.sizeBytes) }}</small>
              <p v-if="material.description">{{ material.description }}</p>
            </div>
            <div class="activity-material-actions">
              <el-tag :type="material.published ? 'success' : 'info'" effect="plain">{{ material.published ? "已发布" : "未发布" }}</el-tag>
              <el-button size="small" plain tag="a" :href="materialPreviewUrl(material)" target="_blank">预览</el-button>
              <el-button size="small" plain tag="a" :href="materialDownloadUrl(material)" target="_blank">下载</el-button>
              <el-button size="small" type="danger" plain @click="deleteMaterialItem(material)">删除</el-button>
            </div>
          </article>
          <div v-if="loadingMaterials" class="empty-state">学习资料加载中...</div>
          <div v-else-if="selectedMaterials.length === 0" class="empty-state">暂无学习资料。</div>
        </section>
      </div>
    </el-dialog>

    <el-dialog v-model="challengesVisible" :title="`${selectedActivity?.title || '挑战'} · 挑战题目`" width="min(1120px, calc(100vw - 28px))">
      <div class="activity-challenge-editor">
        <section class="activity-challenge-form">
          <label>
            题目标题
            <input v-model.trim="challengeForm.title" type="text" maxlength="80" placeholder="例如：黑先提白" />
          </label>
          <label>
            题目类型
            <select v-model="challengeForm.daily">
              <option :value="false">普通挑战题</option>
              <option :value="true">每日挑战题</option>
            </select>
          </label>
          <label>
            每日题日期
            <input v-model="challengeForm.challengeDate" type="date" :disabled="!challengeForm.daily" />
          </label>
          <label>
            棋盘
            <select v-model.number="challengeForm.size" @change="resetChallengeBoard">
              <option :value="9">9 路</option>
              <option :value="13">13 路</option>
              <option :value="19">19 路</option>
            </select>
          </label>
          <label>
            先手
            <select v-model="challengeForm.turn">
              <option value="BLACK">黑方先行</option>
              <option value="WHITE">白方先行</option>
            </select>
          </label>
          <label>
            答案颜色
            <select v-model="challengeForm.answerColor">
              <option value="BLACK">黑棋答案</option>
              <option value="WHITE">白棋答案</option>
            </select>
          </label>
          <label>
            通过奖励 EXP
            <input v-model.number="challengeForm.rewardExp" type="number" min="0" max="999" />
          </label>
          <label class="full">
            题目详情
            <textarea v-model.trim="challengeForm.description" maxlength="500" placeholder="说明作答目标，例如：黑先，找到可以净杀白棋的一手。"></textarea>
          </label>
          <label>
            <input v-model="challengeForm.published" type="checkbox" />
            发布给用户1
          </label>
        </section>

        <section class="activity-challenge-board-tools">
          <div class="activity-challenge-editor-board">
            <div class="activity-challenge-board-wrap" @contextmenu.prevent="markChallengeAnswerFromEvent">
              <BoardGrid
                :board="challengeBoard"
                :size="challengeForm.size"
                :turn="challengeBoardTurn"
                :interactive="true"
                :compact="true"
                :answer-index="challengeAnswerIndex"
                :answer-color="challengeForm.answerColor"
                :can-play="canEditChallengePoint"
                :allow-occupied-play="true"
                @play="editChallengePoint"
              />
            </div>
          </div>

          <div class="activity-challenge-list">
            <div class="activity-result-title">
              <h3>编辑工具</h3>
              <span>{{ challengeAnswerCoord || "未标答案" }}</span>
            </div>
            <el-radio-group v-model="challengeTool">
              <el-radio-button label="BLACK">黑棋</el-radio-button>
              <el-radio-button label="WHITE">白棋</el-radio-button>
              <el-radio-button label="ANSWER">答案</el-radio-button>
              <el-radio-button label="ERASE">擦除</el-radio-button>
            </el-radio-group>
            <p class="activity-challenge-tool-hint">左键按当前工具编辑棋盘，右键可快速标记答案。答案必须落在空点。</p>
            <div class="form-actions">
              <span>{{ challengeMessage }}</span>
              <el-button plain @click="resetChallengeForm">新建题目</el-button>
              <el-button type="primary" :loading="savingChallenge" @click="saveChallenge">保存题目</el-button>
            </div>
          </div>
        </section>

        <section class="activity-challenge-list">
          <div class="activity-result-title">
            <h3>已有题目</h3>
            <span>{{ selectedChallenges.length }} 题</span>
          </div>
          <article v-for="question in selectedChallenges" :key="question.id" class="activity-challenge-row">
            <div class="activity-challenge-row-main">
              <strong>{{ question.title }}</strong>
              <small>
                {{ question.daily ? `每日题 ${question.challengeDate || "-"}` : "普通挑战" }}
                · {{ question.size }} 路 · {{ question.turn === "WHITE" ? "白先" : "黑先" }} · 答案{{ question.answerColor === "WHITE" ? "白棋" : "黑棋" }} · {{ question.attemptCount }} 人作答 · {{ question.passCount }} 人通过
              </small>
            </div>
            <div class="activity-challenge-row-actions">
              <el-tag :type="question.published ? 'success' : 'info'" effect="plain">{{ question.published ? "已发布" : "未发布" }}</el-tag>
              <el-button size="small" plain @click="editChallenge(question)">编辑</el-button>
              <el-button size="small" type="danger" plain @click="deleteChallenge(question)">删除</el-button>
            </div>
          </article>
          <div v-if="loadingChallenges" class="empty-state">挑战题目加载中...</div>
          <div v-else-if="selectedChallenges.length === 0" class="empty-state">暂无挑战题目。</div>
        </section>
      </div>
    </el-dialog>

    <el-dialog v-model="resultsVisible" :title="`${selectedActivity?.title || '赛事'} · 赛后排名`" width="min(860px, calc(100vw - 28px))">
      <div class="activity-result-editor">
        <section class="activity-admin-tournament">
          <div class="activity-result-title">
            <div>
              <h3>赛事编排</h3>
              <p class="activity-message">按报名名单生成下一轮，每台都会创建真实对局；参赛用户可在活动详情中进入自己的对局。</p>
            </div>
            <div class="activity-inline-actions">
              <select v-model.number="matchBoardSize">
                <option :value="9">9 路</option>
                <option :value="13">13 路</option>
                <option :value="19">19 路</option>
              </select>
              <el-button type="primary" plain :loading="generatingMatches" @click="generateNextRound">生成下一轮</el-button>
            </div>
          </div>

          <div v-if="matchRounds.length" class="activity-admin-rounds">
            <div v-for="round in matchRounds" :key="round.roundNo" class="activity-round-block">
              <div class="activity-round-title">
                <strong>第 {{ round.roundNo }} 轮</strong>
                <span>{{ round.matches.length }} 台</span>
              </div>
              <article v-for="match in round.matches" :key="match.id" class="activity-admin-match-row">
                <strong>{{ match.boardNo }} 台</strong>
                <span>黑 {{ match.blackUsername }}</span>
                <span>白 {{ match.whiteUsername }}</span>
                <select v-model="ensureMatchEdit(match).winnerUserId" :disabled="match.status === 'BYE'">
                  <option value="">进行中</option>
                  <option :value="match.blackUserId">{{ match.blackUsername }} 胜</option>
                  <option v-if="match.whiteUserId" :value="match.whiteUserId">{{ match.whiteUsername }} 胜</option>
                </select>
                <input v-model.trim="ensureMatchEdit(match).resultText" type="text" maxlength="120" placeholder="如：黑中盘胜" :disabled="match.status === 'BYE'" />
                <el-button size="small" plain :disabled="match.status === 'BYE'" @click="submitMatchResult(match)">保存</el-button>
              </article>
            </div>
          </div>
          <div v-else class="empty-state">尚未生成赛事编排。</div>
        </section>
        <p class="activity-message">保存后会发布赛事排名，并按奖励经验给对应用户增加积分。再次保存会先回滚旧奖励，再结算新奖励。</p>
        <div class="activity-result-head">
          <span>棋手</span>
          <span>名次</span>
          <span>成绩</span>
          <span>奖励经验</span>
          <span>备注</span>
          <span></span>
        </div>
        <article v-for="row in resultRows" :key="row.userId" class="activity-result-row">
          <strong>{{ row.username }}</strong>
          <input v-model.number="row.rank" type="number" min="1" />
          <input v-model.trim="row.score" type="text" maxlength="80" placeholder="如：5胜1负" />
          <input v-model.number="row.rewardExp" type="number" min="0" />
          <input v-model.trim="row.remark" type="text" maxlength="120" placeholder="如：冠军奖励" />
          <el-button size="small" type="danger" plain @click="removeResultRow(row.userId)">移除</el-button>
        </article>
        <div v-if="loadingResults" class="empty-state">赛事成绩加载中...</div>
        <div v-else-if="resultRows.length === 0" class="empty-state">暂无报名用户，先让用户报名后再录入成绩。</div>
      </div>
      <template #footer>
        <span class="activity-message">{{ resultMessage }}</span>
        <el-button plain @click="resultsVisible = false">关闭</el-button>
        <el-button type="primary" :disabled="savingResults || resultRows.length === 0" @click="submitResults">发布排名并发放奖励</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import "../styles/activity.css";
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { Plus, Refresh } from "@element-plus/icons-vue";
import BoardGrid from "../components/BoardGrid.vue";
import {
  activityMaterialDownloadUrl,
  activityMaterialViewUrl
} from "../api";
import {
  addActivityMaterial,
  activityTypes,
  findActivity,
  generateActivityMatches,
  getActivityChallenges,
  getActivityJoined,
  getActivityMaterials,
  getActivityMatches,
  getActivityResults,
  getRegistrationList,
  listActivities,
  loadActivities,
  loadActivityChallenges,
  loadActivityMaterials,
  loadActivityMatches,
  loadActivityResults,
  loadRegistrationList,
  removeActivityChallenge,
  removeActivityMaterial,
  removeActivity,
  saveActivityMatchResult,
  saveActivityResults,
  typeLabel,
  upsertActivityChallenge,
  upsertActivity
} from "../activityStore";
import { letters } from "../utils/go";

defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const router = useRouter();

const blankForm = {
  id: "",
  title: "",
  type: "MATCH",
  status: "报名中",
  published: true,
  featured: false,
  summary: "",
  description: "",
  date: "2026-06-15",
  time: "19:30",
  place: "线上对弈大厅",
  capacity: 80,
  baseJoined: 0,
  isPaid: false,
  priceYuan: 0.01,
  organizer: "弈城活动组",
  reward: "经验奖励、活动徽章"
};

const editingId = ref("");
const activityForm = reactive({ ...blankForm });
const agendaText = ref("活动签到\n主题环节\n奖励结算");
const rulesText = ref("按时签到\n遵守活动规则\n完成后自动结算奖励");
const submitMessage = ref("");
const activityDialogVisible = ref(false);
const registrationsVisible = ref(false);
const challengesVisible = ref(false);
const materialsVisible = ref(false);
const resultsVisible = ref(false);
const selectedActivityId = ref("");
const loadingRegistrations = ref(false);
const loadingChallenges = ref(false);
const loadingMaterials = ref(false);
const loadingResults = ref(false);
const savingChallenge = ref(false);
const savingMaterial = ref(false);
const savingResults = ref(false);
const generatingMatches = ref(false);
const matchBoardSize = ref(19);
const resultMessage = ref("");
const challengeMessage = ref("");
const materialMessage = ref("");
const resultRows = ref([]);
const matchEdits = reactive({});
const challengeTool = ref("BLACK");
const challengeBoard = ref(emptyChallengeBoard(9));
const challengeAnswerIndex = ref(-1);
const challengeForm = reactive(blankChallengeForm());
const materialForm = reactive(blankMaterialForm());

const activities = computed(() => listActivities({ includeUnpublished: true }));
const enabledActivityTypes = computed(() => activityTypes.filter((type) => type.enabled !== false));
const formMessage = computed(() => editingId.value ? "正在编辑已有活动。" : "填写后可保存为上架或未上架活动。");
const selectedActivity = computed(() => findActivity(selectedActivityId.value, { includeUnpublished: true }));
const selectedRegistrations = computed(() => getRegistrationList(selectedActivityId.value));
const selectedChallenges = computed(() => getActivityChallenges(selectedActivityId.value));
const selectedMaterials = computed(() => getActivityMaterials(selectedActivityId.value));
const selectedMatches = computed(() => getActivityMatches(selectedActivityId.value));
const matchRounds = computed(() => groupMatches(selectedMatches.value));
const materialAccept = computed(() => materialForm.materialType === "VIDEO" ? "video/*" : ".pdf,.md,application/pdf,text/markdown,text/x-markdown");
const challengeAnswerCoord = computed(() => {
  if (challengeAnswerIndex.value < 0) return "";
  const x = challengeAnswerIndex.value % challengeForm.size;
  const y = Math.floor(challengeAnswerIndex.value / challengeForm.size);
  return `${letters[x]}${challengeForm.size - y}`;
});
const challengeBoardTurn = computed(() => {
  if (challengeTool.value === "BLACK" || challengeTool.value === "WHITE") return challengeTool.value;
  if (challengeTool.value === "ANSWER") return challengeForm.answerColor;
  return challengeForm.turn;
});

onMounted(() => {
  loadActivities({ admin: true }).then(() => {
    if (!activityForm.type || !enabledActivityTypes.value.some((type) => type.value === activityForm.type)) {
      activityForm.type = enabledActivityTypes.value[0]?.value || "MATCH";
    }
  }).catch((error) => {
    submitMessage.value = error.message || "活动加载失败。";
  });
});

async function saveActivity() {
  if (!activityForm.title) {
    submitMessage.value = "请填写活动名称。";
    return;
  }
  if (!activityForm.summary) {
    submitMessage.value = "请填写活动摘要。";
    return;
  }
  try {
    const activity = await upsertActivity({
      ...activityForm,
      id: editingId.value || activityForm.id,
      priceFen: activityForm.isPaid ? yuanToFen(activityForm.priceYuan) : 0,
      agenda: splitLines(agendaText.value),
      rules: splitLines(rulesText.value)
    });
    editingId.value = activity.id;
    activityForm.id = activity.id;
    submitMessage.value = "活动已保存。";
    activityDialogVisible.value = false;
  } catch (error) {
    submitMessage.value = error.message || "活动保存失败。";
  }
}

function openCreateDialog() {
  resetForm();
  activityDialogVisible.value = true;
}

function editActivity(activity) {
  editingId.value = activity.id;
  Object.assign(activityForm, {
    id: activity.id,
    title: activity.title,
    type: activity.type,
    status: activity.status,
    published: activity.published,
    featured: activity.featured,
    summary: activity.summary,
    description: activity.description || "",
    date: activity.date,
    time: activity.time,
    place: activity.place,
    capacity: activity.capacity,
    baseJoined: activity.baseJoined,
    isPaid: Number(activity.priceFen || 0) > 0,
    priceYuan: fenToYuan(activity.priceFen),
    organizer: activity.organizer,
    reward: activity.reward
  });
  agendaText.value = activity.agenda.join("\n");
  rulesText.value = activity.rules.join("\n");
  submitMessage.value = "";
  activityDialogVisible.value = true;
}

function resetForm() {
  editingId.value = "";
  Object.assign(activityForm, { ...blankForm });
  activityForm.type = enabledActivityTypes.value[0]?.value || blankForm.type;
  agendaText.value = "活动签到\n主题环节\n奖励结算";
  rulesText.value = "按时签到\n遵守活动规则\n完成后自动结算奖励";
  submitMessage.value = "";
}

async function deleteActivity(activity) {
  if (window.confirm(`确认删除「${activity.title}」？`)) {
    try {
      await removeActivity(activity.id);
      if (editingId.value === activity.id) {
        resetForm();
      }
    } catch (error) {
      submitMessage.value = error.message || "活动删除失败。";
    }
  }
}

async function showRegistrations(activity) {
  selectedActivityId.value = activity.id;
  registrationsVisible.value = true;
  loadingRegistrations.value = true;
  try {
    await loadRegistrationList(activity.id);
  } catch (error) {
    submitMessage.value = error.message || "报名名单加载失败。";
  } finally {
    loadingRegistrations.value = false;
  }
}

async function showMaterials(activity) {
  selectedActivityId.value = activity.id;
  materialsVisible.value = true;
  loadingMaterials.value = true;
  resetMaterialForm();
  try {
    await loadActivityMaterials(activity.id, { admin: true });
  } catch (error) {
    materialMessage.value = error.message || "学习资料加载失败。";
  } finally {
    loadingMaterials.value = false;
  }
}

function onMaterialFileChange(event) {
  materialForm.file = event.target.files?.[0] || null;
}

async function saveMaterial() {
  if (!selectedActivity.value || savingMaterial.value) return;
  if (!materialForm.title) {
    materialMessage.value = "请填写资料标题。";
    return;
  }
  if (!materialForm.file) {
    materialMessage.value = "请选择视频或文档文件。";
    return;
  }
  savingMaterial.value = true;
  try {
    await addActivityMaterial(selectedActivity.value.id, { ...materialForm });
    resetMaterialForm();
    materialMessage.value = "学习资料已上传。";
  } catch (error) {
    materialMessage.value = error.message || "学习资料上传失败。";
  } finally {
    savingMaterial.value = false;
  }
}

async function deleteMaterialItem(material) {
  if (!selectedActivity.value || !window.confirm(`确认删除「${material.title}」？`)) return;
  try {
    await removeActivityMaterial(selectedActivity.value.id, material.id);
    materialMessage.value = "学习资料已删除。";
  } catch (error) {
    materialMessage.value = error.message || "学习资料删除失败。";
  }
}

function resetMaterialForm() {
  Object.assign(materialForm, blankMaterialForm());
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

async function showChallenges(activity) {
  selectedActivityId.value = activity.id;
  challengesVisible.value = true;
  loadingChallenges.value = true;
  resetChallengeForm();
  try {
    await loadActivityChallenges(activity.id);
  } catch (error) {
    challengeMessage.value = error.message || "挑战题目加载失败。";
  } finally {
    loadingChallenges.value = false;
  }
}

function resetChallengeForm() {
  Object.assign(challengeForm, blankChallengeForm());
  challengeBoard.value = emptyChallengeBoard(challengeForm.size);
  challengeAnswerIndex.value = -1;
  challengeTool.value = "BLACK";
  challengeMessage.value = "";
}

function resetChallengeBoard() {
  challengeBoard.value = emptyChallengeBoard(challengeForm.size);
  challengeAnswerIndex.value = -1;
  challengeMessage.value = "棋盘已重置。";
}

function editChallengePoint(index) {
  if (challengeTool.value === "ANSWER") {
    markChallengeAnswer(index);
    return;
  }
  const nextBoard = [...challengeBoard.value];
  if (challengeTool.value === "BLACK") {
    nextBoard[index] = 1;
  } else if (challengeTool.value === "WHITE") {
    nextBoard[index] = 2;
  } else {
    nextBoard[index] = 0;
  }
  if (challengeAnswerIndex.value === index && nextBoard[index] !== 0) {
    challengeAnswerIndex.value = -1;
  }
  challengeBoard.value = nextBoard;
}

function canEditChallengePoint() {
  return true;
}

function markChallengeAnswerFromEvent(event) {
  const point = event.target.closest(".go-point");
  if (!point) return;
  const board = point.parentElement;
  const index = [...board.querySelectorAll(".go-point")].indexOf(point);
  if (index >= 0) {
    markChallengeAnswer(index);
  }
}

function markChallengeAnswer(index) {
  if (challengeBoard.value[index] !== 0) {
    challengeMessage.value = "答案位置必须是空点。";
    return;
  }
  challengeAnswerIndex.value = index;
  challengeMessage.value = `答案已标记为 ${challengeAnswerCoord.value}。`;
}

function editChallenge(question) {
  Object.assign(challengeForm, {
    id: question.id,
    title: question.title || "",
    description: question.description || "",
    daily: Boolean(question.daily),
    challengeDate: question.challengeDate || "",
    size: Number(question.size) || 9,
    turn: question.turn || "BLACK",
    answerColor: question.answerColor || question.turn || "BLACK",
    rewardExp: Number(question.rewardExp) || 0,
    published: question.published !== false
  });
  challengeBoard.value = Array.isArray(question.board) ? [...question.board] : emptyChallengeBoard(challengeForm.size);
  challengeAnswerIndex.value = question.answerX == null || question.answerY == null
    ? -1
    : question.answerY * challengeForm.size + question.answerX;
  challengeTool.value = "ANSWER";
  challengeMessage.value = "正在编辑已有题目。";
}

async function saveChallenge() {
  if (!selectedActivity.value || savingChallenge.value) return;
  const error = validateChallengeForm();
  if (error) {
    challengeMessage.value = error;
    return;
  }
  savingChallenge.value = true;
  try {
    await upsertActivityChallenge(selectedActivity.value.id, {
      ...challengeForm,
      board: challengeBoard.value,
      answerX: challengeAnswerIndex.value % challengeForm.size,
      answerY: Math.floor(challengeAnswerIndex.value / challengeForm.size)
    });
    challengeMessage.value = "挑战题目已保存。";
    resetChallengeForm();
  } catch (error) {
    challengeMessage.value = error.message || "挑战题目保存失败。";
  } finally {
    savingChallenge.value = false;
  }
}

async function deleteChallenge(question) {
  if (!selectedActivity.value || !window.confirm(`确认删除“${question.title}”？`)) return;
  try {
    await removeActivityChallenge(selectedActivity.value.id, question.id);
    if (challengeForm.id === question.id) {
      resetChallengeForm();
    }
    challengeMessage.value = "挑战题目已删除。";
  } catch (error) {
    challengeMessage.value = error.message || "挑战题目删除失败。";
  }
}

async function showResults(activity) {
  selectedActivityId.value = activity.id;
  resultsVisible.value = true;
  loadingResults.value = true;
  resultMessage.value = "";
  try {
    const [registrations, results, matches] = await Promise.all([
      loadRegistrationList(activity.id),
      loadActivityResults(activity.id),
      loadActivityMatches(activity.id)
    ]);
    syncMatchEdits(matches);
    const byUser = new Map(results.map((item) => [item.userId, item]));
    resultRows.value = registrations.map((registration, index) => {
      const existing = byUser.get(registration.userId);
      return {
        userId: registration.userId,
        username: registration.username,
        rank: existing?.rank || index + 1,
        score: existing?.score || "",
        rewardExp: existing?.rewardExp ?? defaultRewardExp(index),
        remark: existing?.remark || ""
      };
    });
  } catch (error) {
    resultMessage.value = error.message || "赛事成绩加载失败。";
  } finally {
    loadingResults.value = false;
  }
}

function openSchedule(activity) {
  router.push(`/activities/${encodeURIComponent(activity.id)}/schedule`);
}

async function submitResults() {
  if (!selectedActivity.value || savingResults.value) return;
  savingResults.value = true;
  try {
    await saveActivityResults(selectedActivity.value.id, resultRows.value.map((row) => ({
      userId: row.userId,
      rank: Math.max(1, Number(row.rank) || 1),
      score: row.score,
      rewardExp: Math.max(0, Number(row.rewardExp) || 0),
      remark: row.remark
    })));
    resultMessage.value = "赛事排名已发布，奖励积分已结算。";
    submitMessage.value = resultMessage.value;
  } catch (error) {
    resultMessage.value = error.message || "赛事成绩保存失败。";
  } finally {
    savingResults.value = false;
  }
}

async function generateNextRound() {
  if (!selectedActivity.value || generatingMatches.value) return;
  generatingMatches.value = true;
  try {
    const matches = await generateActivityMatches(selectedActivity.value.id, { boardSize: matchBoardSize.value });
    syncMatchEdits(matches);
    rebuildResultRowsFromMatches();
    resultMessage.value = "已生成下一轮赛事编排。";
  } catch (error) {
    resultMessage.value = error.message || "生成赛事编排失败。";
  } finally {
    generatingMatches.value = false;
  }
}

async function submitMatchResult(match) {
  if (!selectedActivity.value || !matchEdits[match.id]) return;
  try {
    const matches = await saveActivityMatchResult(selectedActivity.value.id, match.id, {
      winnerUserId: matchEdits[match.id].winnerUserId,
      resultText: matchEdits[match.id].resultText,
      remark: matchEdits[match.id].remark
    });
    syncMatchEdits(matches);
    rebuildResultRowsFromMatches();
    resultMessage.value = "本台结果已保存。";
  } catch (error) {
    resultMessage.value = error.message || "本台结果保存失败。";
  }
}

function removeResultRow(userId) {
  resultRows.value = resultRows.value.filter((row) => row.userId !== userId);
}

function syncMatchEdits(matches) {
  for (const match of matches || []) {
    matchEdits[match.id] = editFromMatch(match);
  }
}

function ensureMatchEdit(match) {
  if (!matchEdits[match.id]) {
    matchEdits[match.id] = editFromMatch(match);
  }
  return matchEdits[match.id];
}

function editFromMatch(match) {
  return {
    winnerUserId: match.winnerUserId || "",
    resultText: match.resultText || "",
    remark: match.remark || ""
  };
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

function rebuildResultRowsFromMatches() {
  const scores = new Map(selectedRegistrations.value.map((item, index) => [item.userId, {
    userId: item.userId,
    username: item.username,
    wins: 0,
    losses: 0,
    index
  }]));
  for (const match of selectedMatches.value) {
    if (match.status === "BYE" && scores.has(match.blackUserId)) {
      scores.get(match.blackUserId).wins += 1;
      continue;
    }
    if (match.status !== "FINISHED" || !match.winnerUserId) continue;
    const black = scores.get(match.blackUserId);
    const white = scores.get(match.whiteUserId);
    const winner = scores.get(match.winnerUserId);
    if (winner) winner.wins += 1;
    if (black && match.winnerUserId !== match.blackUserId) black.losses += 1;
    if (white && match.winnerUserId !== match.whiteUserId) white.losses += 1;
  }
  resultRows.value = [...scores.values()]
    .sort((a, b) => (b.wins - a.wins) || (a.losses - b.losses) || (a.index - b.index))
    .map((score, index) => ({
      userId: score.userId,
      username: score.username,
      rank: index + 1,
      score: `${score.wins}胜${score.losses}负`,
      rewardExp: defaultRewardExp(index),
      remark: ""
    }));
}

function defaultRewardExp(index) {
  if (index === 0) return 120;
  if (index === 1) return 80;
  if (index === 2) return 50;
  return 20;
}

function blankChallengeForm() {
  return {
    id: "",
    title: "",
    description: "",
    daily: false,
    challengeDate: new Date().toISOString().slice(0, 10),
    size: 9,
    turn: "BLACK",
    answerColor: "BLACK",
    rewardExp: 20,
    published: true
  };
}

function blankMaterialForm() {
  return {
    materialType: "VIDEO",
    title: "",
    description: "",
    sortOrder: 0,
    published: true,
    file: null
  };
}

function emptyChallengeBoard(size) {
  return Array(Number(size || 9) * Number(size || 9)).fill(0);
}

function validateChallengeForm() {
  if (!selectedActivity.value) return "请先选择挑战活动。";
  if (selectedActivity.value.type !== "CHALLENGE") return "只有挑战类型活动可以维护挑战题。";
  if (!challengeForm.title) return "请填写题目标题。";
  if (!challengeForm.description) return "请填写题目详情。";
  if (challengeForm.daily && !challengeForm.challengeDate) return "每日挑战题必须填写题目日期。";
  if (![9, 13, 19].includes(Number(challengeForm.size))) return "棋盘只支持 9 路、13 路或 19 路。";
  if (!["BLACK", "WHITE"].includes(challengeForm.turn)) return "先手只能选择黑棋或白棋。";
  if (!["BLACK", "WHITE"].includes(challengeForm.answerColor)) return "答案颜色只能选择黑棋或白棋。";
  if (!Array.isArray(challengeBoard.value) || challengeBoard.value.length !== challengeForm.size * challengeForm.size) {
    return "棋盘数据长度不正确。";
  }
  if (challengeAnswerIndex.value < 0) return "请在棋盘上标记正确答案。";
  if (challengeBoard.value[challengeAnswerIndex.value] !== 0) return "答案位置必须是空点。";
  return "";
}

function splitLines(value) {
  return String(value || "")
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function yuanToFen(value) {
  return Math.max(0, Math.round((Number(value) || 0) * 100));
}

function fenToYuan(value) {
  const fen = Number(value) || 0;
  return fen > 0 ? Number((fen / 100).toFixed(2)) : 0.01;
}

function priceText(activity) {
  const priceFen = Number(activity?.priceFen || 0);
  return priceFen > 0 ? `收费 ¥${(priceFen / 100).toFixed(2)}` : "免费";
}

function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString();
}

function formatBytes(value) {
  const bytes = Number(value) || 0;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
</script>
