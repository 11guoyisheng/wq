<template>
  <header class="nav-bar">
    <div class="brand" aria-label="围棋平台">
      <h1>围棋<span class="seal">弈</span></h1>
      <p>{{ displaySubtitle }}</p>
    </div>

    <nav class="nav-menu-wrap" aria-label="主导航">
      <el-menu
        class="nav-menu"
        mode="horizontal"
        :default-active="activePath"
        :ellipsis="false"
        router
      >
        <el-sub-menu index="/battle" popper-class="battle-nav-dropdown">
          <template #title>对弈</template>
          <el-menu-item index="/battle">在线对弈</el-menu-item>
          <el-menu-item index="/katago-demo">KataGo 分析</el-menu-item>
          <el-menu-item index="/sgf-import">SGF 导入</el-menu-item>
        </el-sub-menu>
        <el-menu-item v-for="item in menuItems" :key="item.path" :index="item.path">
          {{ item.label }}
        </el-menu-item>
        <el-sub-menu index="/learning" popper-class="study-nav-dropdown">
          <template #title>学习</template>
          <el-menu-item index="/learning-profile">学习画像</el-menu-item>
          <el-menu-item index="/videos">视频学习</el-menu-item>
          <el-menu-item index="/documents">文档学习</el-menu-item>
          <el-menu-item index="/famous-games">名局棋谱</el-menu-item>
        </el-sub-menu>
      </el-menu>
    </nav>

    <div class="user-chip">
      <el-dropdown trigger="click" @command="handleCommand">
        <button class="user-dropdown" type="button" aria-label="用户菜单">
          <span class="user-avatar" aria-hidden="true">
            <img v-if="avatarImageUrl" :src="avatarImageUrl" alt="" />
            <span v-else>{{ avatarText }}</span>
          </span>
          <span class="user-meta">
            <strong>{{ displayName }}</strong>
            <span class="user-level-meta" aria-label="等级经验">
              <span>Lv.{{ currentLevel }}</span>
              <span>{{ levelExp }}/100 EXP</span>
            </span>
          </span>
          <el-icon class="user-dropdown-arrow"><ArrowDown /></el-icon>
        </button>

        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="profile">用户中心</el-dropdown-item>
            <el-dropdown-item command="my-activities">我的活动</el-dropdown-item>
            <el-dropdown-item command="my-courses">我的课程</el-dropdown-item>
            <el-dropdown-item command="my-orders">我的订单</el-dropdown-item>
            <el-dropdown-item v-if="currentUser?.isAdmin" command="admin">管理中心</el-dropdown-item>
            <el-dropdown-item command="chats">私信聊天</el-dropdown-item>
            <el-dropdown-item command="replay">个人棋谱</el-dropdown-item>
            <el-dropdown-item divided command="wechat-payment-test">微信支付验证</el-dropdown-item>
            <el-dropdown-item command="alipay-payment-test">支付宝支付验证</el-dropdown-item>
            <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </header>
</template>

<script setup>
import { computed } from "vue";
import { ArrowDown } from "@element-plus/icons-vue";
import { useRoute, useRouter } from "vue-router";
import { userAvatarUrl } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  },
  subtitle: {
    type: String,
    required: true
  }
});

const emit = defineEmits(["logout"]);

const router = useRouter();
const route = useRoute();

const menuItems = computed(() => [
  { path: "/puzzle", label: "闯关" },
  { path: "/community", label: "社区" },
  { path: "/activities", label: "活动" },
  { path: "/teachers", label: "教师" },
  { path: "/leaderboard", label: "排行" }
]);

const subtitleBySection = {
  "/battle": "人机对弈、在线匹配与棋谱记录",
  "/katago-demo": "KataGo 分析与局面评估",
  "/puzzle": "死活题训练、读秒闯关与经验成长",
  "/community": "棋友动态、复盘讨论与用户出题",
  "/activities": "围棋活动、线上赛事与研修安排",
  "/teachers": "围棋教师、课程报名与直播教学",
  "/learning-profile": "学习路径、能力画像与推荐练习",
  "/videos": "视频学习、课程合集与资料沉淀",
  "/documents": "PDF 文档在线学习与资料检索",
  "/famous-games": "名局棋谱展示与高手对局回放",
  "/leaderboard": "用户等级、经验与排行榜",
  "/profile": "用户中心与账号资料",
  "/my-activities": "当前用户已报名活动",
  "/my-courses": "当前用户已报名课程",
  "/my-orders": "学习资源支付订单",
  "/replay": "历史棋谱选择与逐手回放",
  "/chats": "私信聊天与文件传递",
  "/admin": "管理中心"
};

const displaySubtitle = computed(() => {
  const match = Object.entries(subtitleBySection).find(([path]) => {
    return route.path === path || route.path.startsWith(`${path}/`);
  });
  return match?.[1] || props.subtitle;
});

const activePath = computed(() => {
  if (route.path === "/battle" || route.path === "/katago-demo" || route.path === "/sgf-import") return "/battle";
  if (route.path.startsWith("/community")) return "/community";
  if (route.path.startsWith("/activities")) return "/activities";
  if (route.path.startsWith("/teachers") || route.path.startsWith("/teacher-studio") || route.path.startsWith("/teacher-live")) return "/teachers";
  if (route.path === "/learning-profile" || route.path === "/videos" || route.path === "/documents" || route.path.startsWith("/famous-games")) return "/learning";
  return route.path;
});

const currentLevel = computed(() => props.currentUser?.level ?? 1);
const levelExp = computed(() => Math.max(0, (props.currentUser?.exp ?? 0) % 100));
const displayName = computed(() => props.currentUser?.username || "未登录用户");
const avatarText = computed(() => displayName.value.slice(0, 1).toUpperCase());
const avatarImageUrl = computed(() => userAvatarUrl(props.currentUser));

function handleCommand(command) {
  if (command === "replay") {
    router.push("/replay");
    return;
  }
  if (command === "profile") {
    router.push("/profile");
    return;
  }
  if (command === "my-courses") {
    router.push("/my-courses");
    return;
  }
  if (command === "my-activities") {
    router.push("/my-activities");
    return;
  }
  if (command === "my-orders") {
    router.push("/my-orders");
    return;
  }
  if (command === "chats") {
    router.push("/chats");
    return;
  }
  if (command === "admin") {
    router.push("/admin");
    return;
  }
  if (command === "wechat-payment-test") {
    router.push("/payment-test");
    return;
  }
  if (command === "alipay-payment-test") {
    router.push("/payment/alipay-native-demo");
    return;
  }
  if (command === "logout") {
    emit("logout");
  }
}
</script>
