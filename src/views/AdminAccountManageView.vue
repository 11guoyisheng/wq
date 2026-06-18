<template>
  <section class="teacher-admin-page">
    <header class="topbar">
      <div>
        <h2>管理员账号管理</h2>
        <p>超级管理员维护后台管理员账号。管理员拥有后台管理权限，但不能继续新增管理员。</p>
      </div>
      <div class="teacher-admin-toolbar">
        <el-button :icon="Refresh" plain @click="loadAccounts">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreateDialog">新增管理员</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isSuperAdmin" class="empty-state">当前账号没有超级管理员权限。</div>

    <section v-else class="teacher-admin-full">
      <section class="teacher-admin-panel teacher-account-list-panel">
        <div class="teacher-admin-panel-head">
          <div>
            <h3>管理员列表</h3>
            <p>系统只允许一个超级管理员，普通管理员用于日常后台内容维护。</p>
          </div>
          <el-tag effect="plain">{{ accounts.length }} 个账号</el-tag>
        </div>

        <div class="teacher-admin-summary">
          <div><strong>{{ superAdminCount }}</strong><span>超级管理员</span></div>
          <div><strong>{{ adminCount }}</strong><span>普通管理员</span></div>
          <div><strong>{{ enabledCount }}</strong><span>启用账号</span></div>
        </div>

        <div class="teacher-account-list">
          <article v-for="account in accounts" :key="account.userId" class="teacher-account-card">
            <div class="teacher-account-main">
              <div class="teacher-account-avatar">{{ account.username.slice(0, 1).toUpperCase() }}</div>
              <div>
                <h3>{{ account.username }}</h3>
                <p>角色 {{ account.role }} · {{ roleLabel(account.role) }}</p>
                <div class="teacher-account-tags">
                  <el-tag :type="account.isSuperAdmin ? 'danger' : 'warning'" effect="plain">
                    {{ roleLabel(account.role) }}
                  </el-tag>
                  <el-tag :type="account.enabled ? 'success' : 'danger'" effect="plain">
                    {{ account.enabled ? "启用" : "禁用" }}
                  </el-tag>
                  <span>创建时间 {{ formatDateTime(account.createdAt) }}</span>
                </div>
              </div>
            </div>

            <div class="teacher-account-actions">
              <el-button
                v-if="!account.isSuperAdmin"
                size="small"
                :type="account.enabled ? 'danger' : 'success'"
                plain
                @click="toggleEnabled(account)"
              >
                {{ account.enabled ? "禁用" : "启用" }}
              </el-button>
              <el-tag v-else type="info" effect="plain">系统保留账号</el-tag>
            </div>
          </article>
          <div v-if="accounts.length === 0" class="empty-state">暂无管理员账号。</div>
        </div>
      </section>
    </section>

    <el-dialog
      v-model="dialogVisible"
      title="新增管理员"
      width="min(560px, calc(100vw - 28px))"
      @closed="resetForm"
    >
      <form class="teacher-admin-form" @submit.prevent="saveAccount">
        <div class="teacher-admin-panel-head">
          <div>
            <h3>新增管理员</h3>
            <p>这里只能创建角色 2 的管理员；角色 3 的超级管理员由系统唯一保留。</p>
          </div>
          <el-tag type="danger" effect="plain">超级管理员</el-tag>
        </div>

        <div class="teacher-admin-form-grid">
          <label>
            登录用户名
            <input v-model.trim="accountForm.username" required maxlength="24" minlength="3" autocomplete="username" />
          </label>
          <label>
            初始密码
            <input
              v-model.trim="accountForm.password"
              required
              type="password"
              maxlength="64"
              minlength="6"
              autocomplete="new-password"
              placeholder="至少 6 位"
            />
          </label>
        </div>

        <div class="teacher-admin-switches">
          <label><input v-model="accountForm.enabled" type="checkbox" /> 启用账号</label>
        </div>

        <div class="teacher-admin-form-actions">
          <span>{{ formMessage }}</span>
          <el-button plain @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="submit" :loading="saving">创建管理员</el-button>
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
import { createAdminAccount, disableAdminAccount, enableAdminAccount, listAdminAccounts } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const accounts = ref([]);
const saving = ref(false);
const dialogVisible = ref(false);
const formMessage = ref("超级管理员可以创建普通管理员账号。");

const accountForm = reactive({
  username: "",
  password: "",
  enabled: true
});

const superAdminCount = computed(() => accounts.value.filter((account) => account.role === 3).length);
const adminCount = computed(() => accounts.value.filter((account) => account.role === 2).length);
const enabledCount = computed(() => accounts.value.filter((account) => account.enabled).length);

onMounted(loadAccounts);

watch(
  () => props.currentUser?.isSuperAdmin,
  (isSuperAdmin) => {
    if (isSuperAdmin) {
      loadAccounts();
    }
  }
);

async function loadAccounts() {
  if (!props.currentUser?.isSuperAdmin) return;
  try {
    accounts.value = await listAdminAccounts();
  } catch (error) {
    ElMessage.error(error.message || "管理员账号加载失败");
  }
}

function openCreateDialog() {
  resetForm();
  formMessage.value = "超级管理员可以创建普通管理员账号。";
  dialogVisible.value = true;
}

async function saveAccount() {
  saving.value = true;
  try {
    await createAdminAccount({
      username: accountForm.username,
      password: accountForm.password,
      enabled: accountForm.enabled
    });
    formMessage.value = "管理员账号已创建。";
    resetForm();
    dialogVisible.value = false;
    await loadAccounts();
  } catch (error) {
    formMessage.value = error.message || "管理员账号创建失败。";
  } finally {
    saving.value = false;
  }
}

async function toggleEnabled(account) {
  try {
    if (account.enabled) {
      await ElMessageBox.confirm(`确认禁用管理员账号 ${account.username}？禁用后该账号无法登录，已有会话会失效。`, "禁用管理员账号", {
        type: "warning"
      });
      await disableAdminAccount(account.userId);
      ElMessage.success("管理员账号已禁用");
    } else {
      await enableAdminAccount(account.userId);
      ElMessage.success("管理员账号已启用");
    }
    await loadAccounts();
  } catch (error) {
    if (error !== "cancel") {
      ElMessage.error(error.message || "操作失败");
    }
  }
}

function resetForm() {
  Object.assign(accountForm, {
    username: "",
    password: "",
    enabled: true
  });
}

function roleLabel(role) {
  if (role === 3) return "超级管理员";
  if (role === 2) return "管理员";
  if (role === 1) return "教师";
  return "普通用户";
}

function formatDateTime(value) {
  if (!value) return "-";
  return String(value).replace("T", " ").slice(0, 16);
}
</script>
