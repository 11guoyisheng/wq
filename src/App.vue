<template>
  <main v-if="isStandaloneLayout" class="standalone-shell teacher-standalone-shell">
    <header class="standalone-topbar">
      <div>
        <span>教师端</span>
        <h1>课程与班级管理</h1>
      </div>
      <div class="standalone-actions">
        <el-button plain @click="router.push('/teachers')">教师广场</el-button>
        <el-button v-if="currentUser?.isAdmin" plain @click="router.push('/admin/teacher-accounts')">
          教师账号
        </el-button>
        <el-button type="danger" plain @click="logout">退出登录</el-button>
      </div>
    </header>

    <RouterView v-slot="{ Component, route }">
      <component
        :is="Component"
        :current-user="currentUser"
        v-on="['puzzle', 'profile', 'activity-detail'].includes(route.name) ? { 'user-updated': updateCurrentUser } : {}"
      />
    </RouterView>
  </main>

  <main v-else class="shell">
    <AppHeader
      :current-user="currentUser"
      :subtitle="subtitle"
      @logout="logout"
    />

    <RouterView v-slot="{ Component, route }">
      <component
        :is="Component"
        :current-user="currentUser"
        v-on="['puzzle', 'profile', 'activity-detail'].includes(route.name) ? { 'user-updated': updateCurrentUser } : {}"
      />
    </RouterView>
  </main>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { RouterView, useRoute, useRouter } from "vue-router";
import AppHeader from "./components/AppHeader.vue";
import { logoutSession, me, setAuthToken } from "./api";

const route = useRoute();
const router = useRouter();
const currentUser = ref(null);

const subtitle = computed(() => route.meta.subtitle || "人机对弈、在线匹配与棋谱记录");
const isStandaloneLayout = computed(() => route.meta.layout === "standalone");

function updateCurrentUser(user) {
  currentUser.value = user;
}

async function logout() {
  try {
    await logoutSession();
  } catch {
    // 本地退出优先，后端会话撤销失败时仍清空本地 token。
  }
  setAuthToken("");
  window.location.href = "/login.html";
}

onMounted(async () => {
  try {
    currentUser.value = await me();
  } catch {
    setAuthToken("");
    window.location.href = "/login.html";
  }
});
</script>
