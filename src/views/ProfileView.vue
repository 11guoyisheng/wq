<template>
  <section class="profile-workspace">
    <div class="profile-main">
      <div class="topbar">
        <div>
          <h2>用户中心</h2>
          <p>维护账号展示名称和登录密码，等级经验会随闯关进度自动更新。</p>
        </div>
      </div>

      <div class="profile-grid">
        <section class="panel profile-card">
          <div class="profile-avatar">
            <img v-if="avatarImageUrl" :src="avatarImageUrl" alt="用户头像" />
            <span v-else>{{ avatarText }}</span>
          </div>
          <input ref="avatarInput" class="avatar-file-input" type="file" accept="image/*" @change="selectAvatar" />
          <div class="avatar-actions">
            <el-button plain :icon="Upload" @click="openAvatarPicker">选择头像</el-button>
            <el-button v-if="avatarFile" plain :icon="Close" @click="clearAvatarSelection">不上传</el-button>
          </div>
          <div class="profile-identity">
            <h3>{{ currentUser?.username || "未登录用户" }}</h3>
            <div class="profile-level-line" aria-label="等级经验">
              <span>Lv.{{ currentUser?.level ?? 1 }}</span>
              <strong>{{ levelExp }}/100 EXP</strong>
            </div>
            <p>{{ currentUser?.isAdmin ? "管理员账号" : "普通玩家账号" }}</p>
          </div>
          <div class="profile-stats">
            <div>
              <span>注册时间</span>
              <strong>{{ createdAtText }}</strong>
            </div>
            <div>
              <span>用户 ID</span>
              <strong>{{ currentUser?.id || "-" }}</strong>
            </div>
          </div>
        </section>

        <section class="panel profile-form-panel">
          <h2>账号资料</h2>
          <form class="profile-form" @submit.prevent="saveProfile">
            <label>
              用户名
              <input v-model.trim="form.username" type="text" autocomplete="username" maxlength="24" />
            </label>

            <div class="password-panel">
              <div class="password-panel-head">
                <el-icon><Key /></el-icon>
                <span>修改密码</span>
              </div>
              <label>
                当前密码
                <input v-model="form.currentPassword" type="password" autocomplete="current-password" />
              </label>
              <label>
                新密码
                <input v-model="form.newPassword" type="password" autocomplete="new-password" />
              </label>
              <label>
                确认新密码
                <input v-model="confirmPassword" type="password" autocomplete="new-password" />
              </label>
            </div>

            <div class="profile-actions">
              <el-button plain :icon="RefreshLeft" @click="resetForm">重置</el-button>
              <el-button type="primary" :icon="Check" :loading="saving" native-type="submit">保存修改</el-button>
            </div>
          </form>
          <p class="message">{{ message }}</p>
        </section>

      </div>
    </div>
  </section>
</template>

<script setup>
import "../styles/profile.css";
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { Check, Close, Key, RefreshLeft, Upload } from "@element-plus/icons-vue";
import { updateProfile, uploadAvatar, userAvatarUrl } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(["user-updated"]);

const saving = ref(false);
const message = ref("修改用户名会影响后续对局展示名称。");
const confirmPassword = ref("");
const avatarInput = ref(null);
const avatarFile = ref(null);
const avatarPreviewUrl = ref("");
const form = reactive({
  username: "",
  currentPassword: "",
  newPassword: ""
});

const levelExp = computed(() => Math.max(0, (props.currentUser?.exp ?? 0) % 100));
const avatarText = computed(() => (props.currentUser?.username || "U").slice(0, 1).toUpperCase());
const avatarImageUrl = computed(() => avatarPreviewUrl.value || userAvatarUrl(props.currentUser));
const createdAtText = computed(() => {
  if (!props.currentUser?.createdAt) return "-";
  const date = new Date(props.currentUser.createdAt);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
});

watch(
  () => props.currentUser,
  () => resetForm(),
  { immediate: true }
);

onBeforeUnmount(() => {
  if (avatarPreviewUrl.value) {
    URL.revokeObjectURL(avatarPreviewUrl.value);
  }
});

function resetForm() {
  form.username = props.currentUser?.username || "";
  form.currentPassword = "";
  form.newPassword = "";
  confirmPassword.value = "";
  clearAvatarSelection();
  message.value = "修改用户名会影响后续对局展示名称。";
}

function openAvatarPicker() {
  avatarInput.value?.click();
}

function selectAvatar(event) {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    message.value = "请选择图片文件作为头像。";
    clearAvatarSelection();
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    message.value = "头像图片不能超过 5MB。";
    clearAvatarSelection();
    return;
  }
  if (avatarPreviewUrl.value) {
    URL.revokeObjectURL(avatarPreviewUrl.value);
  }
  avatarFile.value = file;
  avatarPreviewUrl.value = URL.createObjectURL(file);
  message.value = "已选择头像，保存后会上传到 RustFS。";
}

function clearAvatarSelection() {
  avatarFile.value = null;
  if (avatarPreviewUrl.value) {
    URL.revokeObjectURL(avatarPreviewUrl.value);
    avatarPreviewUrl.value = "";
  }
  if (avatarInput.value) {
    avatarInput.value.value = "";
  }
}

async function saveProfile() {
  if (!form.username || form.username.length < 3 || form.username.length > 24) {
    message.value = "用户名长度必须为 3-24 位。";
    return;
  }
  if (form.newPassword || form.currentPassword || confirmPassword.value) {
    if (!form.currentPassword) {
      message.value = "修改密码需要输入当前密码。";
      return;
    }
    if (form.newPassword.length < 6 || form.newPassword.length > 64) {
      message.value = "新密码长度必须为 6-64 位。";
      return;
    }
    if (form.newPassword !== confirmPassword.value) {
      message.value = "两次输入的新密码不一致。";
      return;
    }
  }

  saving.value = true;
  message.value = "正在保存...";
  try {
    const payload = {
      username: form.username
    };
    const selectedAvatarFile = avatarFile.value;
    if (form.newPassword) {
      payload.currentPassword = form.currentPassword;
      payload.newPassword = form.newPassword;
    }
    let user = await updateProfile(payload);
    emit("user-updated", user);
    if (selectedAvatarFile) {
      user = await uploadAvatar(selectedAvatarFile);
      emit("user-updated", user);
      clearAvatarSelection();
    }
    form.currentPassword = "";
    form.newPassword = "";
    confirmPassword.value = "";
    message.value = "资料已更新。";
  } catch (error) {
    message.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>
