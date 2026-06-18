<template>
  <section class="video-workspace">
    <header class="topbar">
      <div>
        <h2>视频审核</h2>
        <p>只审核用户上传的视频内容，通过后会进入视频学习区。</p>
      </div>
      <el-button :icon="Refresh" plain @click="loadPending">刷新</el-button>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有视频审核权限。</div>

    <section v-else class="admin-review-grid">
      <section class="panel review-panel">
        <h2>待审核视频</h2>
        <article v-for="video in pendingVideos" :key="video.id" class="review-item">
          <video :src="videoStreamUrl(video)" controls preload="metadata"></video>
          <div class="review-body">
            <h3>{{ video.title }}</h3>
            <p>{{ video.description || "暂无说明" }}</p>
            <div class="video-meta-row">
              <span>上传者：{{ video.ownerName }}</span>
              <span>{{ video.collectionTitle || "未归入合集" }}</span>
              <span v-if="video.collectionTypeName">{{ video.collectionTypeName }}</span>
              <span>{{ formatSize(video.sizeBytes) }}</span>
            </div>
            <textarea v-model.trim="videoRemarks[video.id]" maxlength="500" placeholder="审核备注"></textarea>
            <div class="review-actions">
              <el-button type="success" @click="reviewVideo(video.id, true)">通过</el-button>
              <el-button type="danger" plain @click="reviewVideo(video.id, false)">驳回</el-button>
            </div>
          </div>
        </article>
        <div v-if="pendingVideos.length === 0" class="empty-state">暂无待审核视频。</div>
      </section>
    </section>
  </section>
</template>

<script setup>
import "../styles/video-learning.css";
import { onMounted, reactive, ref } from "vue";
import { Refresh } from "@element-plus/icons-vue";
import {
  listPendingVideos,
  reviewLearningVideo,
  videoStreamUrl
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const pendingVideos = ref([]);
const videoRemarks = reactive({});

onMounted(loadPending);

async function loadPending() {
  if (!props.currentUser?.isAdmin) return;
  pendingVideos.value = await listPendingVideos();
}

async function reviewVideo(id, approved) {
  await reviewLearningVideo(id, {
    approved,
    remark: videoRemarks[id] || ""
  });
  delete videoRemarks[id];
  await loadPending();
}

function formatSize(bytes) {
  if (!bytes) return "0 MB";
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
</script>
