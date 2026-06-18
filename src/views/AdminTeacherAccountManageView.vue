<template>
  <section class="teacher-admin-page">
    <header class="topbar">
      <div>
        <h2>教师账号管理</h2>
        <p>由管理员统一分配教师账号，维护账号状态、教师资料和初始登录密码。</p>
      </div>
      <div class="teacher-admin-toolbar">
        <el-button :icon="Refresh" plain @click="loadAccounts">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreateDialog">新增教师账号</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有教师账号管理权限。</div>

    <section v-else class="teacher-admin-full">
      <section class="teacher-admin-panel teacher-account-list-panel">
        <div class="teacher-admin-panel-head">
          <div>
            <h3>教师账号列表</h3>
            <p>禁用后账号无法登录，已有会话会失效；教师资料和课程数据保留。</p>
          </div>
          <el-tag effect="plain">{{ accounts.length }} 个账号</el-tag>
        </div>

        <div class="teacher-admin-summary">
          <div><strong>{{ enabledCount }}</strong><span>启用账号</span></div>
          <div><strong>{{ publishedCount }}</strong><span>公开展示</span></div>
          <div><strong>{{ totalCourses }}</strong><span>课程总数</span></div>
        </div>

        <div class="teacher-account-list">
          <article v-for="account in accounts" :key="account.userId" class="teacher-account-card">
            <div class="teacher-account-main">
              <div class="teacher-account-avatar">{{ account.displayName?.slice(0, 1) || account.username.slice(0, 1) }}</div>
              <div>
                <h3>{{ account.displayName || account.username }}</h3>
                <p>{{ account.username }} · {{ account.rankLevel || "未填写资历" }}</p>
                <div class="teacher-account-tags">
                  <el-tag :type="account.enabled ? 'success' : 'danger'" effect="plain">
                    {{ account.enabled ? "启用" : "禁用" }}
                  </el-tag>
                  <el-tag :type="account.published ? 'primary' : 'info'" effect="plain">
                    {{ account.published ? "公开" : "未公开" }}
                  </el-tag>
                  <span>{{ account.courseCount || 0 }} 门课程</span>
                  <span>{{ account.studentCount || 0 }} 名学生</span>
                </div>
              </div>
            </div>

            <p class="teacher-account-desc">{{ account.bio || account.specialties || "暂无教师简介" }}</p>

            <div class="teacher-account-actions">
              <el-button size="small" type="primary" plain @click="openAccountDetail(account)">查看全部信息</el-button>
              <el-button size="small" plain @click="editAccount(account)">编辑</el-button>
              <el-button
                size="small"
                :type="account.enabled ? 'danger' : 'success'"
                plain
                @click="toggleEnabled(account)"
              >
                {{ account.enabled ? "禁用" : "启用" }}
              </el-button>
              <el-button size="small" type="warning" plain @click="resetPassword(account)">重置密码</el-button>
            </div>
          </article>
          <div v-if="accounts.length === 0" class="empty-state">暂无教师账号。</div>
        </div>
      </section>
    </section>

    <el-dialog
      v-model="dialogVisible"
      :title="editingUserId ? '编辑教师账号' : '新增教师账号'"
      width="min(720px, calc(100vw - 28px))"
      @closed="resetForm"
    >
      <form class="teacher-admin-form" @submit.prevent="saveAccount">
        <div class="teacher-admin-panel-head">
          <div>
            <h3>{{ editingUserId ? "编辑教师账号" : "新增教师账号" }}</h3>
            <p>新增账号会同步创建教师资料；密码仅在新增或重置时填写。</p>
          </div>
          <el-tag :type="editingUserId ? 'warning' : 'success'" effect="plain">
            {{ editingUserId ? "编辑" : "新增" }}
          </el-tag>
        </div>

        <div class="teacher-admin-form-grid">
          <label>
            登录用户名
            <input v-model.trim="accountForm.username" required maxlength="24" minlength="3" />
          </label>
          <label>
            {{ editingUserId ? "新密码" : "初始密码" }}
            <input
              v-model.trim="accountForm.password"
              :required="!editingUserId"
              type="password"
              maxlength="64"
              minlength="6"
              autocomplete="new-password"
              :placeholder="editingUserId ? '编辑资料时可留空' : '至少 6 位'"
            />
          </label>
          <label>
            教师展示名称
            <input v-model.trim="accountForm.displayName" required maxlength="80" />
          </label>
          <label>
            段位/资历
            <input v-model.trim="accountForm.rankLevel" maxlength="40" placeholder="如：业余 5 段" />
          </label>
          <label>
            擅长方向
            <input v-model.trim="accountForm.specialties" maxlength="255" placeholder="如：少儿启蒙、定式、死活" />
          </label>
          <label>
            联系方式
            <input v-model.trim="accountForm.contactInfo" maxlength="120" />
          </label>
        </div>

        <label>
          教师简介
          <textarea v-model.trim="accountForm.bio" rows="5" maxlength="2000"></textarea>
        </label>

        <div class="teacher-admin-switches">
          <label><input v-model="accountForm.enabled" type="checkbox" /> 启用账号</label>
          <label><input v-model="accountForm.published" type="checkbox" /> 公开教师资料</label>
        </div>

        <div class="teacher-admin-form-actions">
          <span>{{ formMessage }}</span>
          <el-button plain @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="submit" :loading="saving">
            {{ editingUserId ? "保存修改" : "创建教师账号" }}
          </el-button>
        </div>
      </form>
    </el-dialog>

    <el-drawer
      v-model="detailDrawerVisible"
      :title="detailTitle"
      size="min(920px, 100vw)"
      class="teacher-detail-drawer"
    >
      <div v-if="detailLoading" class="teacher-detail-loading">正在加载教师全部信息...</div>

      <div v-else-if="selectedDetail" class="teacher-detail-content">
        <div class="teacher-detail-overview">
          <div>
            <strong>{{ selectedDetail.account.displayName || selectedDetail.account.username }}</strong>
            <span>{{ selectedDetail.account.username }} · {{ selectedDetail.account.rankLevel || "未填写资历" }}</span>
          </div>
          <div class="teacher-detail-stat"><strong>{{ selectedDetail.courses.length }}</strong><span>课程</span></div>
          <div class="teacher-detail-stat"><strong>{{ selectedDetail.materials.length }}</strong><span>课程文档</span></div>
          <div class="teacher-detail-stat"><strong>{{ selectedDetail.students.length }}</strong><span>课程学生</span></div>
          <div class="teacher-detail-stat"><strong>{{ selectedDetail.liveSessions.length }}</strong><span>课程直播</span></div>
        </div>

        <el-tabs v-model="detailTab">
          <el-tab-pane label="教师信息" name="profile">
            <dl class="teacher-detail-fields">
              <div><dt>账号状态</dt><dd>{{ selectedDetail.account.enabled ? "启用" : "禁用" }}</dd></div>
              <div><dt>资料状态</dt><dd>{{ selectedDetail.account.published ? "公开" : "未公开" }}</dd></div>
              <div><dt>展示名称</dt><dd>{{ selectedDetail.account.displayName || "-" }}</dd></div>
              <div><dt>段位/资历</dt><dd>{{ selectedDetail.account.rankLevel || "-" }}</dd></div>
              <div><dt>擅长方向</dt><dd>{{ selectedDetail.account.specialties || "-" }}</dd></div>
              <div><dt>联系方式</dt><dd>{{ selectedDetail.account.contactInfo || "-" }}</dd></div>
              <div><dt>账号创建时间</dt><dd>{{ formatDateTime(selectedDetail.account.createdAt) }}</dd></div>
              <div><dt>资料更新时间</dt><dd>{{ formatDateTime(selectedDetail.account.profileUpdatedAt) }}</dd></div>
              <div class="teacher-detail-field-wide"><dt>教师简介</dt><dd>{{ selectedDetail.account.bio || "暂无教师简介" }}</dd></div>
            </dl>
          </el-tab-pane>

          <el-tab-pane label="课程" name="courses">
            <div class="teacher-detail-list">
              <article v-for="course in selectedDetail.courses" :key="course.id" class="teacher-detail-item">
                <div class="teacher-detail-item-head">
                  <strong>{{ course.title }}</strong>
                  <el-tag :type="course.published ? 'success' : 'info'" effect="plain">
                    {{ course.published ? "已发布" : "未发布" }}
                  </el-tag>
                </div>
                <p>{{ course.summary || course.description || "暂无课程说明" }}</p>
                <div class="teacher-detail-meta">
                  <span>价格：{{ formatPrice(course.priceFen) }}</span>
                  <span>容量：{{ course.capacity }}</span>
                  <span>学生：{{ course.enrolledCount }}</span>
                  <span>课件：{{ course.materials?.length || 0 }}</span>
                  <span>直播：{{ course.liveSessions?.length || 0 }}</span>
                  <span>时间：{{ course.startDate || "-" }} 至 {{ course.endDate || "-" }}</span>
                </div>
              </article>
              <div v-if="selectedDetail.courses.length === 0" class="empty-state">暂无课程。</div>
            </div>
          </el-tab-pane>

          <el-tab-pane label="课程文档" name="materials">
            <div class="teacher-detail-list">
              <article v-for="material in selectedDetail.materials" :key="material.id" class="teacher-detail-item">
                <div class="teacher-detail-item-head">
                  <strong>{{ material.title }}</strong>
                  <el-tag :type="material.published ? 'success' : 'info'" effect="plain">
                    {{ material.published ? "已发布" : "未发布" }}
                  </el-tag>
                </div>
                <p>{{ material.description || material.originalFilename || "暂无课件说明" }}</p>
                <div class="teacher-detail-meta">
                  <span>类型：{{ material.materialType === "DOCUMENT" ? "文档" : "视频" }}</span>
                  <span>课程：{{ courseTitle(material.courseId) }}</span>
                  <span>文件：{{ material.originalFilename || "-" }}</span>
                  <span>大小：{{ formatBytes(material.sizeBytes) }}</span>
                  <span>上传：{{ formatDateTime(material.createdAt) }}</span>
                </div>
              </article>
              <div v-if="selectedDetail.materials.length === 0" class="empty-state">暂无课程文档。</div>
            </div>
          </el-tab-pane>

          <el-tab-pane label="课程学生" name="students">
            <div class="teacher-detail-table">
              <table>
                <thead>
                  <tr>
                    <th>学生</th>
                    <th>课程</th>
                    <th>等级</th>
                    <th>状态</th>
                    <th>备注</th>
                    <th>加入时间</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="student in selectedDetail.students" :key="student.id">
                    <td>{{ student.studentName }}</td>
                    <td>{{ student.courseTitle || "-" }}</td>
                    <td>Lv.{{ student.studentLevel }} / {{ student.studentExp }} EXP</td>
                    <td>{{ student.status || "-" }}</td>
                    <td>{{ student.remark || "-" }}</td>
                    <td>{{ formatDateTime(student.createdAt) }}</td>
                  </tr>
                </tbody>
              </table>
              <div v-if="selectedDetail.students.length === 0" class="empty-state">暂无课程学生。</div>
            </div>
          </el-tab-pane>

          <el-tab-pane label="课程直播" name="live">
            <div class="teacher-detail-list">
              <article v-for="live in selectedDetail.liveSessions" :key="live.id" class="teacher-detail-item">
                <div class="teacher-detail-item-head">
                  <strong>{{ live.title }}</strong>
                  <el-tag effect="plain">{{ live.status || "SCHEDULED" }}</el-tag>
                </div>
                <p>{{ live.description || live.liveUrl || "暂无直播说明" }}</p>
                <div class="teacher-detail-meta">
                  <span>课程：{{ live.courseTitle || "-" }}</span>
                  <span>开始：{{ formatDateTime(live.scheduledStart) }}</span>
                  <span>结束：{{ formatDateTime(live.scheduledEnd) }}</span>
                  <a :href="teacherLiveRoomUrl(live)" target="_blank" rel="noreferrer">进入直播间</a>
                </div>
              </article>
              <div v-if="selectedDetail.liveSessions.length === 0" class="empty-state">暂无课程直播。</div>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </el-drawer>
  </section>
</template>

<script setup>
import "../styles/admin-teacher-accounts.css";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Plus, Refresh } from "@element-plus/icons-vue";
import {
  createTeacherAccount,
  disableTeacherAccount,
  enableTeacherAccount,
  getTeacherAccountDetail,
  listTeacherAccounts,
  resetTeacherAccountPassword,
  teacherLiveRoomUrl,
  updateTeacherAccount
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const accounts = ref([]);
const saving = ref(false);
const editingUserId = ref("");
const dialogVisible = ref(false);
const formMessage = ref("教师账号由管理员统一分配，普通用户不能自行开通教师工作台权限。");
const detailDrawerVisible = ref(false);
const detailLoading = ref(false);
const detailTab = ref("profile");
const selectedDetail = ref(null);

const accountForm = reactive({
  username: "",
  password: "",
  displayName: "",
  bio: "",
  specialties: "",
  rankLevel: "",
  contactInfo: "",
  published: true,
  enabled: true
});

const enabledCount = computed(() => accounts.value.filter((account) => account.enabled).length);
const publishedCount = computed(() => accounts.value.filter((account) => account.published).length);
const totalCourses = computed(() => accounts.value.reduce((sum, account) => sum + (account.courseCount || 0), 0));
const detailTitle = computed(() => {
  const account = selectedDetail.value?.account;
  return account ? `${account.displayName || account.username} 的全部信息` : "教师全部信息";
});

onMounted(loadAccounts);

watch(
  () => props.currentUser?.isAdmin,
  (isAdmin) => {
    if (isAdmin) {
      loadAccounts();
    }
  }
);

async function loadAccounts() {
  if (!props.currentUser?.isAdmin) return;
  try {
    accounts.value = await listTeacherAccounts();
  } catch (error) {
    ElMessage.error(error.message || "教师账号加载失败");
  }
}

async function openAccountDetail(account) {
  detailDrawerVisible.value = true;
  detailLoading.value = true;
  detailTab.value = "profile";
  try {
    selectedDetail.value = await getTeacherAccountDetail(account.userId);
  } catch (error) {
    ElMessage.error(error.message || "教师全部信息加载失败");
  } finally {
    detailLoading.value = false;
  }
}

function openCreateDialog() {
  resetForm();
  formMessage.value = "教师账号由管理员统一分配，普通用户不能自行开通教师工作台权限。";
  dialogVisible.value = true;
}

async function saveAccount() {
  saving.value = true;
  try {
    const payload = {
      username: accountForm.username,
      displayName: accountForm.displayName,
      bio: accountForm.bio,
      specialties: accountForm.specialties,
      rankLevel: accountForm.rankLevel,
      contactInfo: accountForm.contactInfo,
      published: accountForm.published,
      enabled: accountForm.enabled
    };
    if (!editingUserId.value || accountForm.password) {
      payload.password = accountForm.password;
    }
    if (editingUserId.value) {
      await updateTeacherAccount(editingUserId.value, payload);
      formMessage.value = "教师账号已更新。";
    } else {
      await createTeacherAccount(payload);
      formMessage.value = "教师账号已创建。";
    }
    dialogVisible.value = false;
    resetForm();
    await loadAccounts();
  } catch (error) {
    formMessage.value = error.message || "教师账号保存失败。";
  } finally {
    saving.value = false;
  }
}

function editAccount(account) {
  editingUserId.value = account.userId;
  Object.assign(accountForm, {
    username: account.username || "",
    password: "",
    displayName: account.displayName || "",
    bio: account.bio || "",
    specialties: account.specialties || "",
    rankLevel: account.rankLevel || "",
    contactInfo: account.contactInfo || "",
    published: account.published !== false,
    enabled: account.enabled !== false
  });
  formMessage.value = `正在编辑 ${account.username}`;
  dialogVisible.value = true;
}

function resetForm() {
  editingUserId.value = "";
  Object.assign(accountForm, {
    username: "",
    password: "",
    displayName: "",
    bio: "",
    specialties: "",
    rankLevel: "",
    contactInfo: "",
    published: true,
    enabled: true
  });
}

async function toggleEnabled(account) {
  try {
    if (account.enabled) {
      await ElMessageBox.confirm(`确认禁用教师账号 ${account.username}？`, "禁用教师账号", { type: "warning" });
      await disableTeacherAccount(account.userId);
      ElMessage.success("教师账号已禁用");
    } else {
      await enableTeacherAccount(account.userId);
      ElMessage.success("教师账号已启用");
    }
    await loadAccounts();
  } catch (error) {
    if (error !== "cancel") {
      ElMessage.error(error.message || "操作失败");
    }
  }
}

async function resetPassword(account) {
  try {
    const { value } = await ElMessageBox.prompt(`为 ${account.username} 设置新密码`, "重置教师密码", {
      inputType: "password",
      inputPattern: /^.{6,64}$/,
      inputErrorMessage: "密码长度必须为 6-64 位",
      confirmButtonText: "重置密码",
      cancelButtonText: "取消"
    });
    await resetTeacherAccountPassword(account.userId, value);
    ElMessage.success("密码已重置，原有会话已失效");
  } catch (error) {
    if (error !== "cancel") {
      ElMessage.error(error.message || "密码重置失败");
    }
  }
}

function courseTitle(courseId) {
  const course = selectedDetail.value?.courses.find((item) => item.id === courseId);
  return course?.title || "-";
}

function formatPrice(priceFen) {
  const value = Number(priceFen || 0);
  return value <= 0 ? "免费" : `¥${(value / 100).toFixed(2)}`;
}

function formatBytes(sizeBytes) {
  const size = Number(sizeBytes || 0);
  if (size <= 0) return "-";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function formatDateTime(value) {
  if (!value) return "-";
  return String(value).replace("T", " ").slice(0, 16);
}
</script>
