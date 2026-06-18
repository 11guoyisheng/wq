<template>
  <section class="teacher-admin-page">
    <header class="topbar">
      <div>
        <h2>普通用户账号管理</h2>
        <p>管理员维护普通用户登录账号，可新建账号、编辑用户名、启用禁用账号和重置密码。</p>
      </div>
      <div class="teacher-admin-toolbar">
        <el-button :icon="Refresh" plain @click="loadAccounts">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreateDialog">新增用户</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有用户账号管理权限。</div>

    <section v-else class="teacher-admin-full">
      <section class="teacher-admin-panel teacher-account-list-panel">
        <div class="teacher-admin-panel-head">
          <div>
            <h3>普通用户列表</h3>
            <p>禁用后账号无法登录，已有会话会失效；学习记录、棋谱和订单数据保留。</p>
          </div>
          <el-tag effect="plain">{{ accounts.length }} 个账号</el-tag>
        </div>

        <div class="teacher-admin-summary">
          <div><strong>{{ enabledCount }}</strong><span>启用账号</span></div>
          <div><strong>{{ disabledCount }}</strong><span>禁用账号</span></div>
          <div><strong>{{ averageLevel }}</strong><span>平均等级</span></div>
        </div>

        <div class="teacher-account-list">
          <article v-for="account in accounts" :key="account.userId" class="teacher-account-card">
            <div class="teacher-account-main">
              <div class="teacher-account-avatar">{{ account.username.slice(0, 1).toUpperCase() }}</div>
              <div>
                <h3>{{ account.username }}</h3>
                <p>普通用户 · Lv.{{ account.level || 1 }} / {{ account.exp || 0 }} EXP</p>
                <div class="teacher-account-tags">
                  <el-tag :type="account.enabled ? 'success' : 'danger'" effect="plain">
                    {{ account.enabled ? "启用" : "禁用" }}
                  </el-tag>
                  <span>创建时间 {{ formatDateTime(account.createdAt) }}</span>
                </div>
              </div>
            </div>

            <div class="teacher-account-actions">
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
          <div v-if="accounts.length === 0" class="empty-state">暂无普通用户账号。</div>
        </div>
      </section>
    </section>

    <el-dialog
      v-model="dialogVisible"
      :title="editingUserId ? '编辑普通用户' : '新增普通用户'"
      width="min(560px, calc(100vw - 28px))"
      @closed="resetForm"
    >
      <form class="teacher-admin-form" @submit.prevent="saveAccount">
        <div class="teacher-admin-panel-head">
          <div>
            <h3>{{ editingUserId ? "编辑普通用户" : "新增普通用户" }}</h3>
            <p>普通用户角色固定为 0；编辑时密码可留空，重置密码会让原有会话失效。</p>
          </div>
          <el-tag :type="editingUserId ? 'warning' : 'success'" effect="plain">
            {{ editingUserId ? "编辑" : "新增" }}
          </el-tag>
        </div>

        <div class="teacher-admin-form-grid">
          <label>
            登录用户名
            <input v-model.trim="accountForm.username" required maxlength="24" minlength="3" autocomplete="username" />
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
              :placeholder="editingUserId ? '不修改密码可留空' : '至少 6 位'"
            />
          </label>
        </div>

        <div class="teacher-admin-switches">
          <label><input v-model="accountForm.enabled" type="checkbox" /> 启用账号</label>
        </div>

        <div class="teacher-admin-form-actions">
          <span>{{ formMessage }}</span>
          <el-button plain @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="submit" :loading="saving">
            {{ editingUserId ? "保存修改" : "创建用户" }}
          </el-button>
        </div>
      </form>
    </el-dialog>
  </section>
</template>

<script setup>
import "../styles/admin-teacher-accounts.css";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Plus, Refresh } from "@element-plus/icons-vue";
import {
  createUserAccount,
  disableUserAccount,
  enableUserAccount,
  listUserAccounts,
  resetUserAccountPassword,
  updateUserAccount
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
const formMessage = ref("管理员可以新建和维护普通用户账号。");

const accountForm = reactive({
  username: "",
  password: "",
  enabled: true
});

const enabledCount = computed(() => accounts.value.filter((account) => account.enabled).length);
const disabledCount = computed(() => accounts.value.length - enabledCount.value);
const averageLevel = computed(() => {
  if (!accounts.value.length) return 0;
  const total = accounts.value.reduce((sum, account) => sum + Number(account.level || 1), 0);
  return (total / accounts.value.length).toFixed(1);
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
    accounts.value = await listUserAccounts();
  } catch (error) {
    ElMessage.error(error.message || "普通用户账号加载失败");
  }
}

function openCreateDialog() {
  resetForm();
  formMessage.value = "管理员可以新建普通用户账号。";
  dialogVisible.value = true;
}

async function saveAccount() {
  saving.value = true;
  try {
    const payload = {
      username: accountForm.username,
      enabled: accountForm.enabled
    };
    if (!editingUserId.value || accountForm.password) {
      payload.password = accountForm.password;
    }
    if (editingUserId.value) {
      await updateUserAccount(editingUserId.value, payload);
      formMessage.value = "普通用户账号已更新。";
    } else {
      await createUserAccount(payload);
      formMessage.value = "普通用户账号已创建。";
    }
    dialogVisible.value = false;
    resetForm();
    await loadAccounts();
  } catch (error) {
    formMessage.value = error.message || "普通用户账号保存失败。";
  } finally {
    saving.value = false;
  }
}

function editAccount(account) {
  editingUserId.value = account.userId;
  Object.assign(accountForm, {
    username: account.username || "",
    password: "",
    enabled: account.enabled !== false
  });
  formMessage.value = `正在编辑 ${account.username}`;
  dialogVisible.value = true;
}

async function toggleEnabled(account) {
  try {
    if (account.enabled) {
      await ElMessageBox.confirm(`确认禁用普通用户 ${account.username}？禁用后该账号无法登录，已有会话会失效。`, "禁用普通用户", {
        type: "warning"
      });
      await disableUserAccount(account.userId);
      ElMessage.success("普通用户账号已禁用");
    } else {
      await enableUserAccount(account.userId);
      ElMessage.success("普通用户账号已启用");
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
    const { value } = await ElMessageBox.prompt(`为 ${account.username} 设置新密码`, "重置普通用户密码", {
      inputType: "password",
      inputPattern: /^.{6,64}$/,
      inputErrorMessage: "密码长度必须为 6-64 位",
      confirmButtonText: "重置密码",
      cancelButtonText: "取消"
    });
    await resetUserAccountPassword(account.userId, value);
    ElMessage.success("密码已重置，原有会话已失效");
  } catch (error) {
    if (error !== "cancel") {
      ElMessage.error(error.message || "密码重置失败");
    }
  }
}

function resetForm() {
  editingUserId.value = "";
  Object.assign(accountForm, {
    username: "",
    password: "",
    enabled: true
  });
}

function formatDateTime(value) {
  if (!value) return "-";
  return String(value).replace("T", " ").slice(0, 16);
}
</script>
