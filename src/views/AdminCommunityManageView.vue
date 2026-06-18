<template>
  <section class="community-admin-workspace">
    <header class="topbar">
      <div>
        <h2>社区管理</h2>
        <p>管理员查看社区帖子、题目帖和评论数量，并删除违规或无效内容。</p>
      </div>
      <el-button :icon="Refresh" plain @click="loadPosts">刷新</el-button>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有社区管理权限。</div>

    <section v-else class="panel community-admin-panel">
      <div class="community-admin-toolbar">
        <label class="community-filter-select">
          <span>内容筛选</span>
          <select :value="selectedType" aria-label="社区管理内容筛选" @change="selectType($event.target.value)">
            <option v-for="tab in tabs" :key="tab.value" :value="tab.value">
              {{ tab.label }}
            </option>
          </select>
        </label>
        <span>{{ message }}</span>
      </div>

      <div class="community-admin-list">
        <article v-for="post in posts" :key="post.id" class="community-admin-card">
          <div class="community-admin-main">
            <span class="community-post-type">{{ post.postType === "PUZZLE" ? "题目帖" : "讨论帖" }}</span>
            <h3>{{ post.title }}</h3>
            <p>{{ post.content }}</p>
            <small>
              {{ post.authorName }} · {{ formatTime(post.createdAt) }} ·
              {{ post.likeCount }} 赞 · {{ post.favoriteCount }} 收藏 · {{ post.commentCount }} 评论
            </small>
          </div>

          <div class="community-admin-actions">
            <el-button size="small" plain :icon="View" @click="openPost(post)">查看</el-button>
            <el-button size="small" type="danger" plain :icon="Delete" @click="removePost(post)">删除</el-button>
          </div>
        </article>
        <div v-if="!posts.length" class="empty-state">暂无社区内容。</div>
      </div>
    </section>
  </section>
</template>

<script setup>
import "../styles/community.css";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { Delete, Refresh, View } from "@element-plus/icons-vue";
import { deleteCommunityPost, listAdminCommunityPosts } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const router = useRouter();

const tabs = [
  { value: "ALL", label: "全部" },
  { value: "POST", label: "讨论" },
  { value: "PUZZLE", label: "题目" }
];

const posts = ref([]);
const selectedType = ref("ALL");
const message = ref("删除帖子会同步清理对应评论、点赞收藏和题目作答记录。");

onMounted(loadPosts);

async function loadPosts() {
  if (!props.currentUser?.isAdmin) return;
  try {
    posts.value = await listAdminCommunityPosts({ type: selectedType.value });
    message.value = "删除帖子会同步清理对应评论、点赞收藏和题目作答记录。";
  } catch (error) {
    message.value = error.message;
  }
}

async function selectType(type) {
  selectedType.value = type;
  await loadPosts();
}

function openPost(post) {
  router.push({ name: "community-detail", params: { postId: post.id } });
}

async function removePost(post) {
  if (!window.confirm(`确认删除社区内容“${post.title}”？`)) return;
  try {
    await deleteCommunityPost(post.id);
    message.value = "社区内容已删除。";
    await loadPosts();
  } catch (error) {
    message.value = error.message;
  }
}

function formatTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}
</script>
