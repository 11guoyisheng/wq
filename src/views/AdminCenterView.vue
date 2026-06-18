<template>
  <section class="admin-center-workspace">
    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有管理中心权限。</div>

    <template v-else>
      <section class="admin-center-hero">
        <div class="admin-center-hero-copy">
          <span>管理后台</span>
          <h2>管理中心</h2>
          <p>统一进入学习资源、社区、活动和账号后台，减少顶部导航占用，后台功能从管理员用户菜单集中管理。</p>
        </div>

        <div class="admin-center-overview">
          <div>
            <strong>{{ visibleAdminEntryCount }}</strong>
            <span>管理入口</span>
          </div>
          <div>
            <strong>{{ visibleGroupCount }}</strong>
            <span>业务分组</span>
          </div>
          <div>
            <strong>{{ currentUser?.username || "管理员" }}</strong>
            <span>当前账号</span>
          </div>
        </div>
      </section>

      <section class="admin-center-grid">
        <article
          v-for="(group, groupIndex) in adminGroups"
          :key="group.title"
          v-show="!group.superOnly || currentUser?.isSuperAdmin"
          class="admin-center-panel"
          :class="`admin-center-panel-${groupIndex + 1}`"
        >
          <div class="admin-center-panel-head">
            <span>{{ group.kicker }}</span>
            <h2>{{ group.title }}</h2>
            <p>{{ group.description }}</p>
          </div>

          <div class="admin-center-actions">
            <div
              v-for="item in group.items"
              :key="item.label"
              v-show="!item.superOnly || currentUser?.isSuperAdmin"
              class="admin-center-card"
            >
              <button class="admin-center-card-main" type="button" @click="router.push(item.path)">
                <span class="admin-center-icon">{{ item.icon }}</span>
                <span class="admin-center-card-copy">
                  <strong>{{ item.label }}</strong>
                  <small>{{ item.description }}</small>
                </span>
                <em>进入</em>
              </button>

              <div v-if="item.links?.length" class="admin-center-subactions">
                <button v-for="link in item.links" :key="link.path" type="button" @click="router.push(link.path)">
                  {{ link.label }}
                </button>
              </div>
            </div>
          </div>
        </article>
      </section>
    </template>
  </section>
</template>

<script setup>
import "../styles/admin-center.css";
import { computed } from "vue";
import { useRouter } from "vue-router";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const router = useRouter();

const adminGroups = [
  {
    kicker: "学习",
    title: "学习资源",
    description: "统一管理题目、视频、文档和棋谱等学习资源。",
    items: [
      {
        label: "题目管理",
        path: "/admin/puzzles",
        icon: "题",
        description: "发布题目并维护题型分类",
        links: [
          { label: "题目列表", path: "/admin/puzzles" },
          { label: "题型管理", path: "/admin/puzzle-types" }
        ]
      },
      {
        label: "视频管理",
        path: "/admin/videos",
        icon: "视",
        description: "管理全部上传视频、审核内容并维护视频类型",
        links: [
          { label: "视频列表", path: "/admin/videos" },
          { label: "视频审核", path: "/admin/video-review" },
          { label: "视频类型", path: "/admin/video-types" }
        ]
      },
      {
        label: "文档和棋谱管理",
        path: "/admin/documents",
        icon: "文",
        description: "管理文档、文档类型和棋谱资源",
        links: [
          { label: "文档管理", path: "/admin/documents" },
          { label: "文档类型", path: "/admin/document-types" },
          { label: "棋谱管理", path: "/admin/famous-games" }
        ]
      }
    ]
  },
  {
    kicker: "运营",
    title: "运营管理",
    description: "管理社区内容、活动发布和活动分类。",
    items: [
      { label: "社区管理", path: "/admin/community", icon: "社", description: "查看并处理社区帖子" },
      { label: "运营审核", path: "/admin/moderation", icon: "审", description: "处理举报、封禁和操作审计" },
      { label: "活动管理", path: "/admin/activities", icon: "活", description: "发布活动和查看报名名单" },
      { label: "活动类型", path: "/admin/activity-types", icon: "类", description: "维护活动大厅筛选类型" },
      { label: "订单管理", path: "/admin/orders", icon: "单", description: "查看学习资源支付订单" }
    ]
  },
  {
    kicker: "账号",
    title: "账号权限",
    description: "维护普通用户、教师和后台管理员账号权限。",
    items: [
      { label: "用户账号", path: "/admin/user-accounts", icon: "用", description: "新建和维护普通用户账号" },
      { label: "教师账号", path: "/admin/teacher-accounts", icon: "师", description: "统一分配和维护教师账号" },
      { label: "管理员账号", path: "/admin/accounts", icon: "管", description: "新增和查看普通管理员账号", superOnly: true }
    ]
  }
];

const canSee = (entry) => !entry.superOnly || props.currentUser?.isSuperAdmin;

const visibleGroupCount = computed(() => adminGroups.filter(canSee).length);

const visibleAdminEntryCount = computed(() =>
  adminGroups.reduce((total, group) => {
    if (!canSee(group)) return total;
    return total + group.items.filter(canSee).length;
  }, 0)
);
</script>
