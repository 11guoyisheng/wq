<template>
  <section class="video-workspace">
    <header class="topbar">
      <div>
        <h2>视频管理</h2>
        <p>管理系统中上传的所有学习视频，可按状态筛选、预览、编辑归属合集或删除。</p>
      </div>
      <div class="type-management-toolbar">
        <el-button :icon="Refresh" plain @click="loadVideos">刷新</el-button>
        <el-button type="primary" plain @click="router.push('/admin/video-review')">待审核视频</el-button>
        <el-button plain @click="router.push('/admin/video-types')">视频类型</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有视频管理权限。</div>

    <section v-else class="panel video-admin-panel">
      <div class="video-admin-summary">
        <div>
          <strong>{{ videos.length }}</strong>
          <span>全部视频</span>
        </div>
        <div>
          <strong>{{ statusCount.PENDING }}</strong>
          <span>待审核</span>
        </div>
        <div>
          <strong>{{ statusCount.APPROVED }}</strong>
          <span>已通过</span>
        </div>
        <div>
          <strong>{{ statusCount.REJECTED }}</strong>
          <span>已驳回</span>
        </div>
      </div>

      <div class="video-admin-toolbar">
        <input v-model.trim="keyword" type="search" placeholder="搜索标题、上传者、合集或文件名" />
        <select v-model="statusFilter">
          <option value="ALL">全部状态</option>
          <option value="PENDING">待审核</option>
          <option value="APPROVED">已通过</option>
          <option value="REJECTED">已驳回</option>
        </select>
        <select v-model="collectionFilter">
          <option value="ALL">全部合集</option>
          <option value="NONE">独立视频</option>
          <option v-for="collection in collections" :key="collection.id" :value="collection.id">
            {{ collection.title }}
          </option>
        </select>
      </div>

      <div class="video-admin-list">
        <article v-for="video in filteredVideos" :key="video.id" class="video-admin-card">
          <video :src="videoStreamUrl(video)" controls preload="metadata"></video>
          <div class="video-admin-body">
            <div class="video-admin-title-row">
              <div>
                <h3>{{ video.title }}</h3>
                <p>{{ video.description || "暂无说明" }}</p>
              </div>
              <el-tag :type="statusType(video.status)" effect="plain">{{ statusText(video.status) }}</el-tag>
            </div>
            <div class="video-meta-row">
              <span>上传者：{{ video.ownerName }}</span>
              <span>{{ video.collectionTitle || "独立视频" }}</span>
              <span v-if="video.collectionTypeName">{{ video.collectionTypeName }}</span>
              <span>{{ video.originalFilename || "未记录文件名" }}</span>
              <span>{{ formatSize(video.sizeBytes) }}</span>
              <span>{{ formatDate(video.createdAt) }}</span>
            </div>
            <small v-if="video.reviewRemark" class="video-admin-remark">审核备注：{{ video.reviewRemark }}</small>
            <div class="video-admin-actions">
              <el-button size="small" @click="editVideo(video)">编辑</el-button>
              <el-button
                size="small"
                type="success"
                plain
                :disabled="video.status === 'APPROVED'"
                @click="reviewVideo(video.id, true)"
              >
                通过
              </el-button>
              <el-button
                size="small"
                type="warning"
                plain
                :disabled="video.status === 'REJECTED'"
                @click="openReject(video)"
              >
                驳回
              </el-button>
              <el-button size="small" type="danger" plain @click="removeVideo(video)">删除</el-button>
            </div>
          </div>
        </article>
        <div v-if="!filteredVideos.length" class="empty-state">暂无匹配的视频。</div>
      </div>
    </section>

    <el-dialog v-model="editDialogVisible" title="编辑视频" width="min(620px, calc(100vw - 28px))">
      <form class="video-form" @submit.prevent="saveVideo">
        <label>
          视频标题
          <input v-model.trim="editForm.title" type="text" maxlength="80" />
        </label>
        <label>
          视频说明
          <textarea v-model.trim="editForm.description" maxlength="500"></textarea>
        </label>
        <label>
          所属合集
          <select v-model="editForm.collectionId">
            <option value="">不归入合集</option>
            <option v-for="collection in collections" :key="collection.id" :value="collection.id">
              {{ collection.title }}（{{ collection.ownerName }} · {{ statusText(collection.status) }}）
            </option>
          </select>
        </label>
        <div class="form-actions">
          <span>{{ editMessage }}</span>
          <el-button plain @click="editDialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="submit" :loading="saving">保存</el-button>
        </div>
      </form>
    </el-dialog>

    <el-dialog v-model="rejectDialogVisible" title="驳回视频" width="min(520px, calc(100vw - 28px))">
      <form class="video-form" @submit.prevent="submitReject">
        <label>
          驳回备注
          <textarea v-model.trim="rejectRemark" maxlength="500" placeholder="填写给上传者查看的审核说明"></textarea>
        </label>
        <div class="form-actions">
          <span>{{ rejectMessage }}</span>
          <el-button plain @click="rejectDialogVisible = false">取消</el-button>
          <el-button type="warning" native-type="submit">确认驳回</el-button>
        </div>
      </form>
    </el-dialog>
  </section>
</template>

<script setup>
import "../styles/video-learning.css";
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { Refresh } from "@element-plus/icons-vue";
import {
  deleteAdminLearningVideo,
  listAdminVideoCollections,
  listAdminVideos,
  reviewLearningVideo,
  updateAdminLearningVideo,
  videoStreamUrl
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const router = useRouter();
const videos = ref([]);
const collections = ref([]);
const keyword = ref("");
const statusFilter = ref("ALL");
const collectionFilter = ref("ALL");
const editDialogVisible = ref(false);
const rejectDialogVisible = ref(false);
const saving = ref(false);
const editingId = ref("");
const rejectingId = ref("");
const rejectRemark = ref("");
const editMessage = ref("");
const rejectMessage = ref("");

const editForm = reactive({
  title: "",
  description: "",
  collectionId: ""
});

const statusCount = computed(() =>
  videos.value.reduce(
    (counts, video) => {
      if (counts[video.status] !== undefined) {
        counts[video.status] += 1;
      }
      return counts;
    },
    { PENDING: 0, APPROVED: 0, REJECTED: 0 }
  )
);

const filteredVideos = computed(() => {
  const query = keyword.value.toLowerCase();
  return videos.value.filter((video) => {
    if (statusFilter.value !== "ALL" && video.status !== statusFilter.value) return false;
    if (collectionFilter.value === "NONE" && video.collectionId) return false;
    if (collectionFilter.value !== "ALL" && collectionFilter.value !== "NONE" && video.collectionId !== collectionFilter.value) return false;
    if (!query) return true;
    return [
      video.title,
      video.description,
      video.ownerName,
      video.collectionTitle,
      video.collectionTypeName,
      video.originalFilename
    ].some((value) => String(value || "").toLowerCase().includes(query));
  });
});

onMounted(loadVideos);

async function loadVideos() {
  if (!props.currentUser?.isAdmin) return;
  const [videoRows, collectionRows] = await Promise.all([
    listAdminVideos(),
    listAdminVideoCollections()
  ]);
  videos.value = videoRows;
  collections.value = collectionRows;
}

function editVideo(video) {
  editingId.value = video.id;
  editForm.title = video.title;
  editForm.description = video.description || "";
  editForm.collectionId = video.collectionId || "";
  editMessage.value = "保存后不会改变当前审核状态。";
  editDialogVisible.value = true;
}

async function saveVideo() {
  if (!editForm.title) {
    editMessage.value = "请填写视频标题。";
    return;
  }
  saving.value = true;
  try {
    await updateAdminLearningVideo(editingId.value, {
      title: editForm.title,
      description: editForm.description || "",
      collectionId: editForm.collectionId || null
    });
    editDialogVisible.value = false;
    await loadVideos();
  } catch (error) {
    editMessage.value = error.message;
  } finally {
    saving.value = false;
  }
}

async function reviewVideo(id, approved, remark = "") {
  await reviewLearningVideo(id, { approved, remark });
  await loadVideos();
}

function openReject(video) {
  rejectingId.value = video.id;
  rejectRemark.value = video.reviewRemark || "";
  rejectMessage.value = "";
  rejectDialogVisible.value = true;
}

async function submitReject() {
  await reviewVideo(rejectingId.value, false, rejectRemark.value);
  rejectDialogVisible.value = false;
}

async function removeVideo(video) {
  if (!window.confirm(`确认删除视频“${video.title}”？删除后视频文件和评论也会被清理。`)) return;
  await deleteAdminLearningVideo(video.id);
  await loadVideos();
}

function statusText(status) {
  return {
    PENDING: "待审核",
    APPROVED: "已通过",
    REJECTED: "已驳回"
  }[status] || status;
}

function statusType(status) {
  return {
    PENDING: "warning",
    APPROVED: "success",
    REJECTED: "danger"
  }[status] || "info";
}

function formatSize(bytes) {
  if (!bytes) return "0 MB";
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(value) {
  return value ? String(value).slice(0, 10) : "-";
}
</script>
