<template>
  <section class="learning-comments">
    <header class="learning-comments-head">
      <div>
        <h3>评论区</h3>
        <span>{{ commentCount }} 条讨论</span>
      </div>
      <el-button :icon="Refresh" plain size="small" :loading="loading" @click="loadComments">刷新</el-button>
    </header>

    <form class="learning-comment-form" @submit.prevent="submitComment()">
      <el-input
        v-model="commentText"
        type="textarea"
        :autosize="{ minRows: 2, maxRows: 4 }"
        maxlength="1000"
        show-word-limit
        :placeholder="currentUser ? '提出问题或分享学习心得' : '登录后可以参与提问和回复'"
        :disabled="!currentUser || submitting"
      />
      <div class="learning-comment-actions">
        <span>{{ statusText }}</span>
        <el-button type="primary" native-type="submit" :disabled="!canSubmit" :loading="submitting">
          发布
        </el-button>
      </div>
    </form>

    <div v-if="loading && !comments.length" class="learning-comments-empty">评论加载中...</div>
    <div v-else-if="!comments.length" class="learning-comments-empty">暂无评论，先提出一个问题。</div>

    <div v-else class="learning-comment-list">
      <article v-for="comment in comments" :key="comment.id" class="learning-comment-item">
        <div class="learning-comment-main">
          <div class="learning-comment-meta">
            <strong>{{ comment.username || "-" }}</strong>
            <span>{{ formatDate(comment.createdAt) }}</span>
          </div>
          <p>{{ comment.content }}</p>
          <el-button text size="small" :disabled="!currentUser" @click="toggleReply(comment.id)">
            {{ replyTargetId === comment.id ? "取消回复" : "回复" }}
          </el-button>
        </div>

        <form v-if="replyTargetId === comment.id" class="learning-comment-reply-form" @submit.prevent="submitComment(comment.id)">
          <el-input
            v-model="replyText"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 3 }"
            maxlength="1000"
            show-word-limit
            placeholder="回复这条评论"
            :disabled="submitting"
          />
          <div class="learning-comment-actions">
            <span>{{ statusText }}</span>
            <el-button plain @click="toggleReply(comment.id)">取消</el-button>
            <el-button type="primary" native-type="submit" :disabled="!canSubmitReply" :loading="submitting">
              回复
            </el-button>
          </div>
        </form>

        <div v-if="comment.replies?.length" class="learning-comment-replies">
          <article v-for="reply in comment.replies" :key="reply.id" class="learning-comment-reply">
            <div class="learning-comment-meta">
              <strong>{{ reply.username || "-" }}</strong>
              <span>{{ formatDate(reply.createdAt) }}</span>
            </div>
            <p>{{ reply.content }}</p>
          </article>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { Refresh } from "@element-plus/icons-vue";

const props = defineProps({
  resource: {
    type: Object,
    default: null
  },
  currentUser: {
    type: Object,
    default: null
  },
  loadFn: {
    type: Function,
    required: true
  },
  createFn: {
    type: Function,
    required: true
  }
});

const comments = ref([]);
const commentText = ref("");
const replyText = ref("");
const replyTargetId = ref("");
const loading = ref(false);
const submitting = ref(false);
const statusText = ref("");

const commentCount = computed(() =>
  comments.value.reduce((total, comment) => total + 1 + (comment.replies?.length || 0), 0)
);
const canSubmit = computed(() => Boolean(props.currentUser && props.resource?.id && commentText.value.trim() && !submitting.value));
const canSubmitReply = computed(() => Boolean(props.currentUser && props.resource?.id && replyText.value.trim() && !submitting.value));

watch(
  () => props.resource?.id,
  () => {
    commentText.value = "";
    replyText.value = "";
    replyTargetId.value = "";
    loadComments();
  },
  { immediate: true }
);

async function loadComments() {
  if (!props.resource?.id) {
    comments.value = [];
    return;
  }
  loading.value = true;
  statusText.value = "";
  try {
    comments.value = await props.loadFn(props.resource.id);
  } catch (error) {
    statusText.value = error.message || "评论加载失败";
  } finally {
    loading.value = false;
  }
}

async function submitComment(parentId = "") {
  const content = parentId ? replyText.value.trim() : commentText.value.trim();
  if (!content || !props.resource?.id || !props.currentUser) return;
  submitting.value = true;
  statusText.value = "";
  try {
    await props.createFn(props.resource.id, { parentId, content });
    if (parentId) {
      replyText.value = "";
      replyTargetId.value = "";
    } else {
      commentText.value = "";
    }
    await loadComments();
    statusText.value = parentId ? "回复已发布" : "评论已发布";
  } catch (error) {
    statusText.value = error.message || "发布失败";
  } finally {
    submitting.value = false;
  }
}

function toggleReply(commentId) {
  if (!props.currentUser) return;
  replyTargetId.value = replyTargetId.value === commentId ? "" : commentId;
  replyText.value = "";
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString();
}
</script>
