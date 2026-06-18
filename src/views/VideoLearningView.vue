<template>
  <section class="video-workspace" :class="{ 'is-video-reading': selectedVideo }">


    <el-tabs v-model="activeTab" class="video-tabs">
      <el-tab-pane label="学习视频" name="learn">
        <section v-if="!selectedVideo" class="video-learning-head">
          <div>
            <h2>观棋有道 · 视频学习</h2>
            <p>先浏览视频标题和说明，点击小窗口后再展开大播放器观看。</p>
          </div>
          <div class="video-search">
            <input v-model.trim="searchQuery" type="search" placeholder="搜索教程、合集或上传者" />
            <el-button type="primary" :icon="Search">搜索</el-button>
          </div>
        </section>

        <section class="video-category-row" aria-label="视频分类">
          <button
            v-for="category in videoCategories"
            :key="category"
            type="button"
            :class="{ active: activeCategory === category }"
            @click="activeCategory = category"
          >
            {{ category }}
          </button>
        </section>

        <section v-if="selectedVideo" class="panel video-player-panel ink-corner">
          <div class="video-player-wrap">
              <div v-if="selectedVideoLocked" class="video-paid-gate">
                <el-icon><Lock /></el-icon>
                <strong>该视频属于付费合集</strong>
                <span>购买“{{ selectedVideo.collectionTitle }}”后，可观看合集内全部视频。</span>
                <el-button type="primary" :loading="paying" @click="payForVideoCollection(selectedVideo)">
                  支付宝支付 {{ priceText({ priceFen: selectedVideo.collectionPriceFen }) }}
                </el-button>
                <small>{{ paymentMessage }}</small>
              </div>
              <video v-else :src="videoStreamUrl(selectedVideo)" controls preload="metadata"></video>
              <div class="video-player-meta">
                <div class="video-player-head">
                  <span class="video-kicker">{{ videoCategory(selectedVideo) }}</span>
                  <el-button plain size="small" :icon="Back" class="video-back-button" @click="selectedVideo = null">返回视频列表</el-button>
                  <el-button plain size="small" @click="selectedVideo = null">收起播放器</el-button>
                </div>
                <h3>{{ selectedVideo.title }}</h3>
                <div class="video-meta-row">
                  <span>{{ selectedVideo.collectionTitle || "独立视频" }}</span>
                  <span>{{ videoAccessText(selectedVideo) }}</span>
                </div>
                <p>{{ selectedVideo.description || "暂无说明" }}</p>
              </div>
              <LearningComments
                v-if="!selectedVideoLocked"
                :resource="selectedVideo"
                :current-user="currentUser"
                :load-fn="listVideoComments"
                :create-fn="createVideoComment"
              />
          </div>
        </section>

        <section class="video-card-grid">
          <article
            v-for="video in filteredPublicVideos"
            :key="video.id"
            class="video-course-card"
            :class="{ active: selectedVideo?.id === video.id }"
            @click="selectVideo(video)"
          >
            <div class="video-thumb">
              <video v-if="!isVideoLocked(video)" :src="videoStreamUrl(video)" preload="metadata" muted playsinline></video>
              <div v-else class="video-thumb-locked">
                <el-icon><Lock /></el-icon>
                <span>付费合集</span>
              </div>
              <div class="play-overlay">
                <el-icon><VideoPlay /></el-icon>
              </div>
            </div>
            <div class="video-course-body">
              <h3>{{ video.title }}</h3>
              <div class="video-course-meta">
                <span>{{ video.collectionTitle || "独立视频" }}</span>
                <el-tag :type="video.collectionPaid ? (video.collectionPurchased ? 'success' : 'warning') : 'info'" effect="plain">
                  {{ videoAccessText(video) }}
                </el-tag>
              </div>
              <p>{{ video.description || "暂无说明" }}</p>
            </div>
          </article>
        </section>

        <p v-if="!filteredPublicVideos.length" class="video-filter-empty">没有匹配的视频。</p>
      </el-tab-pane>

      <el-tab-pane label="上传视频" name="upload">
        <section class="upload-studio">
          <div class="upload-hero panel">
            <div>
              <span class="upload-kicker">课程投稿</span>
              <h2>上传学习视频</h2>
              <p>提交围棋讲解、复盘、死活解析或训练记录，审核通过后会进入公开视频学习区。</p>
            </div>
            <div class="upload-hero-stats">
              <strong>{{ myVideos.length }}</strong>
              <span>我的视频</span>
            </div>
          </div>

          <section class="upload-grid">
            <form class="panel upload-panel upload-form-card" @submit.prevent="submitVideo">
              <div class="upload-section-head">
                <h3>视频信息</h3>
                <span>标题、合集和文件会一起提交审核</span>
              </div>

              <div class="upload-form-grid">
                <label>
                  视频标题
                  <input v-model.trim="uploadForm.title" type="text" maxlength="80" placeholder="例如：定式复盘讲解" />
                </label>
                <label>
                  所属合集
                  <select v-model="uploadForm.collectionId">
                    <option value="">不归入合集</option>
                    <option v-for="collection in myCollections" :key="collection.id" :value="collection.id">
                      {{ collection.title }}（{{ statusText(collection.status) }}）
                    </option>
                  </select>
                </label>
              </div>

              <label>
                视频说明
                <textarea v-model.trim="uploadForm.description" maxlength="500" placeholder="补充课程内容、适合水平或关键知识点"></textarea>
              </label>

              <label class="upload-dropzone" :class="{ ready: uploadForm.file }">
                <input ref="fileInput" type="file" accept="video/*" @change="onFileChange" />
                <span class="upload-drop-icon">▶</span>
                <strong>{{ uploadForm.file ? uploadForm.file.name : "选择视频文件" }}</strong>
                <small>{{ uploadForm.file ? selectedFileMeta : "支持 MP4、WebM 等浏览器可播放的视频格式，单个文件最大 500MB" }}</small>
              </label>

              <div class="upload-message" :class="{ success: uploadMessage.includes('已提交') }">
                {{ uploadMessage }}
              </div>

              <div class="form-actions upload-actions">
                <el-button plain @click="resetUploadForm">清空</el-button>
                <el-button type="primary" native-type="submit" :loading="uploading">上传并提交审核</el-button>
              </div>
            </form>

          </section>
        </section>
      </el-tab-pane>

      <el-tab-pane label="我的合集" name="mine">
        <section class="panel mine-collection-panel">
          <div class="mine-section-head">
            <div>
              <h2>我的合集</h2>
              <p>新建合集、查看审核状态，并按合集整理自己的学习视频。</p>
            </div>
            <el-button type="primary" @click="openCreateCollectionDialog">新建合集</el-button>
          </div>

          <section class="my-collection-list">
            <article v-for="collection in myCollections" :key="collection.id" class="video-collection-card">
              <header>
                <h3>{{ collection.title }}</h3>
                <div class="collection-tags">
                  <el-tag :type="statusType(collection.status)" effect="plain">{{ statusText(collection.status) }}</el-tag>
                  <el-tag :type="collection.paid ? 'warning' : 'info'" effect="plain">
                    {{ collection.paid ? `收费 ${priceText(collection)}` : "免费" }}
                  </el-tag>
                </div>
              </header>
              <small>类型：{{ collection.typeName || "未分类" }}</small>
              <p>{{ collection.description || "暂无说明" }}</p>
              <small v-if="collection.reviewRemark">审核备注：{{ collection.reviewRemark }}</small>
              <div class="video-card-list">
                <button v-for="video in collection.videos" :key="video.id" type="button">
                  {{ video.title }} · {{ statusText(video.status) }}
                </button>
              </div>
              <el-button plain size="small" @click="editCollection(collection)">编辑合集</el-button>
            </article>
            <div v-if="myCollections.length === 0" class="empty-state">暂无合集，可以先新建一个合集。</div>
          </section>
        </section>

        <section class="panel mine-video-panel">
          <div class="mine-section-head">
            <div>
              <h2>我的视频</h2>
              <p>这里单独展示已上传的视频及审核状态。</p>
            </div>
          </div>
          <div class="my-video-grid">
            <article v-for="video in myVideos" :key="video.id" class="my-video-card">
              <video :src="videoStreamUrl(video)" controls preload="metadata"></video>
              <div>
                <strong>{{ video.title }}</strong>
                <span>{{ video.collectionTitle || "未归入合集" }} · {{ statusText(video.status) }}</span>
                <small v-if="video.reviewRemark">审核备注：{{ video.reviewRemark }}</small>
              </div>
            </article>
          </div>
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog
      v-model="collectionDialogVisible"
      :title="editingCollectionId ? '编辑合集' : '新建合集'"
      width="min(560px, calc(100vw - 28px))"
      class="collection-dialog"
      @closed="resetCollectionForm"
    >
      <form class="video-form collection-editor" @submit.prevent="saveCollection">
        <div class="collection-form-grid">
          <label>
            合集类型
            <select v-model="collectionForm.typeId">
              <option value="">请选择合集类型</option>
              <option v-for="type in collectionTypes" :key="type.id" :value="type.id">
                {{ type.name }}
              </option>
            </select>
          </label>
          <label>
            合集名称
            <input v-model.trim="collectionForm.title" type="text" maxlength="80" />
          </label>
        </div>
        <label>
          合集说明
          <textarea v-model.trim="collectionForm.description" maxlength="500"></textarea>
        </label>
        <div class="video-fee-box">
          <el-checkbox v-model="collectionForm.isPaid">设为收费合集</el-checkbox>
          <label>
            收费金额（元）
            <input
              v-model.number="collectionForm.priceYuan"
              type="number"
              min="0"
              max="9999.99"
              step="0.01"
              :disabled="!collectionForm.isPaid"
            />
          </label>
          <small>当前价格：{{ collectionForm.isPaid ? priceText({ priceFen: yuanToFen(collectionForm.priceYuan) }) : "免费" }}</small>
        </div>
        <div class="form-actions">
          <span>{{ collectionMessage }}</span>
          <el-button plain type="info" @click="resetCollectionForm">重置</el-button>
          <el-button type="primary" native-type="submit" :loading="savingCollection">保存并提交审核</el-button>
        </div>
      </form>
    </el-dialog>
  </section>
</template>

<script setup>
import "../styles/video-learning.css";
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute } from "vue-router";
import { Back, Lock, Search, VideoPlay } from "@element-plus/icons-vue";
import LearningComments from "../components/LearningComments.vue";
import {
  createAlipayPagePaymentOrder,
  createVideoComment,
  createVideoCollection,
  getPaymentOrderByOutTradeNo,
  listVideoComments,
  listVideoCollectionTypes,
  listMyVideoCollections,
  listMyVideos,
  listVideos,
  updateVideoCollection,
  uploadLearningVideo,
  videoStreamUrl
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const activeTab = ref("learn");
const activeCategory = ref("全部教程");
const searchQuery = ref("");
const publicVideos = ref([]);
const collectionTypes = ref([]);
const selectedVideo = ref(null);
const myCollections = ref([]);
const myVideoItems = ref([]);
const uploading = ref(false);
const savingCollection = ref(false);
const uploadMessage = ref("视频上传后需要管理员审核。");
const collectionMessage = ref("合集保存后需要管理员审核。");
const paymentMessage = ref("");
const paying = ref(false);
const editingCollectionId = ref("");
const collectionDialogVisible = ref(false);
const fileInput = ref(null);

const uploadForm = reactive({
  title: "",
  description: "",
  collectionId: "",
  file: null
});

const collectionForm = reactive({
  typeId: "",
  title: "",
  description: "",
  isPaid: false,
  priceYuan: 0
});

const myVideos = computed(() => myVideoItems.value);
const selectedVideoLocked = computed(() => isVideoLocked(selectedVideo.value));
const videoCategories = computed(() => ["全部教程", ...collectionTypes.value.map((type) => type.name)]);
const selectedFileMeta = computed(() => {
  if (!uploadForm.file) return "";
  return `${formatSize(uploadForm.file.size)} · ${uploadForm.file.type || "video"}`;
});
const filteredPublicVideos = computed(() => {
  const keyword = searchQuery.value.toLowerCase();
  return publicVideos.value.filter((video) => {
    const matchesCategory = activeCategory.value === "全部教程" || videoCategory(video) === activeCategory.value;
    if (!matchesCategory) return false;
    if (!keyword) return true;
    return [
      video.title,
      video.description,
      video.collectionTitle,
      video.ownerName
    ].some((value) => String(value || "").toLowerCase().includes(keyword));
  });
});

onMounted(async () => {
  await syncReturnedPayment();
  await Promise.all([loadTypes(), loadPublic(), loadMine()]);
  selectRouteCollectionVideo();
});

async function loadTypes() {
  collectionTypes.value = await listVideoCollectionTypes();
  collectionForm.typeId = collectionForm.typeId || collectionTypes.value[0]?.id || "";
}

async function loadPublic() {
  const videos = await listVideos();
  publicVideos.value = videos;
  if (selectedVideo.value) {
    selectedVideo.value = videos.find((video) => video.id === selectedVideo.value.id) || selectedVideo.value;
  }
}

async function loadMine() {
  const [collections, videos] = await Promise.all([listMyVideoCollections(), listMyVideos()]);
  myCollections.value = collections;
  myVideoItems.value = videos;
}

function onFileChange(event) {
  uploadForm.file = event.target.files?.[0] || null;
}

function resetUploadForm() {
  uploadForm.title = "";
  uploadForm.description = "";
  uploadForm.collectionId = "";
  uploadForm.file = null;
  uploadMessage.value = "视频上传后需要管理员审核。";
  if (fileInput.value) {
    fileInput.value.value = "";
  }
}

async function submitVideo() {
  if (!uploadForm.title) {
    uploadMessage.value = "请填写视频标题。";
    return;
  }
  if (!uploadForm.file) {
    uploadMessage.value = "请选择视频文件。";
    return;
  }
  uploading.value = true;
  try {
    await uploadLearningVideo(uploadForm);
    uploadMessage.value = "视频已提交审核。";
    resetUploadForm();
    uploadMessage.value = "视频已提交审核。";
    await loadMine();
  } catch (error) {
    uploadMessage.value = error.message;
  } finally {
    uploading.value = false;
  }
}

async function saveCollection() {
  if (!collectionForm.typeId) {
    collectionMessage.value = "请选择合集类型。";
    return;
  }
  if (!collectionForm.title) {
    collectionMessage.value = "请填写合集名称。";
    return;
  }
  if (collectionForm.isPaid && yuanToFen(collectionForm.priceYuan) <= 0) {
    collectionMessage.value = "收费合集请填写大于 0 的金额。";
    return;
  }
  savingCollection.value = true;
  try {
    const payload = {
      typeId: collectionForm.typeId,
      title: collectionForm.title,
      description: collectionForm.description,
      priceFen: collectionForm.isPaid ? yuanToFen(collectionForm.priceYuan) : 0
    };
    if (editingCollectionId.value) {
      await updateVideoCollection(editingCollectionId.value, payload);
      collectionMessage.value = "合集已更新并重新提交审核。";
    } else {
      await createVideoCollection(payload);
      collectionMessage.value = "合集已提交审核。";
    }
    resetCollectionForm();
    collectionDialogVisible.value = false;
    await loadMine();
  } catch (error) {
    collectionMessage.value = error.message;
  } finally {
    savingCollection.value = false;
  }
}

function editCollection(collection) {
  editingCollectionId.value = collection.id;
  collectionForm.typeId = collection.typeId || collectionTypes.value[0]?.id || "";
  collectionForm.title = collection.title;
  collectionForm.description = collection.description || "";
  collectionForm.isPaid = Number(collection.priceFen || 0) > 0;
  collectionForm.priceYuan = fenToYuan(collection.priceFen);
  collectionMessage.value = "合集保存后需要管理员审核。";
  collectionDialogVisible.value = true;
}

function openCreateCollectionDialog() {
  resetCollectionForm();
  collectionMessage.value = "合集保存后需要管理员审核。";
  collectionDialogVisible.value = true;
}

function resetCollectionForm() {
  editingCollectionId.value = "";
  collectionForm.typeId = collectionTypes.value[0]?.id || "";
  collectionForm.title = "";
  collectionForm.description = "";
  collectionForm.isPaid = false;
  collectionForm.priceYuan = 0;
}

function selectVideo(video) {
  selectedVideo.value = video;
  paymentMessage.value = "";
}

async function payForVideoCollection(video) {
  if (!video || paying.value) return;
  if (!props.currentUser) {
    paymentMessage.value = "请先登录后再购买。";
    return;
  }
  if (!video.collectionId || !video.collectionPaid) return;
  paying.value = true;
  paymentMessage.value = "正在创建支付宝订单...";
  try {
    const order = await createAlipayPagePaymentOrder({
      subject: `视频合集：${video.collectionTitle || video.title}`,
      amountFen: video.collectionPriceFen,
      resourceType: "VIDEO_COLLECTION",
      resourceId: video.collectionId
    });
    submitAlipayForm(order.paymentForm);
  } catch (error) {
    paymentMessage.value = error.message || "创建支付订单失败。";
  } finally {
    paying.value = false;
  }
}

async function syncReturnedPayment() {
  const outTradeNo = route.query.out_trade_no || route.query.outTradeNo;
  if (!outTradeNo) return;
  try {
    const order = await getPaymentOrderByOutTradeNo(String(outTradeNo));
    paymentMessage.value = order.status === "PAID" ? "支付成功，合集权限已刷新。" : `订单状态：${order.status}`;
  } catch (error) {
    paymentMessage.value = error.message || "同步支付状态失败。";
  }
}

function selectRouteCollectionVideo() {
  const collectionId = route.query.collectionId;
  if (!collectionId || selectedVideo.value) return;
  const target = publicVideos.value.find((video) => video.collectionId === String(collectionId));
  if (target) {
    selectedVideo.value = target;
  }
}

function submitAlipayForm(paymentForm) {
  const container = window.document.createElement("div");
  container.style.display = "none";
  container.innerHTML = paymentForm;
  window.document.body.appendChild(container);
  const form = container.querySelector("form");
  if (!form) {
    throw new Error("支付宝支付表单无效");
  }
  form.submit();
}

function isVideoLocked(video) {
  return Boolean(video?.collectionPaid && !video.collectionPurchased);
}

function videoAccessText(video) {
  if (!video?.collectionPaid) return "免费";
  return video.collectionPurchased ? "已购买合集" : `付费合集 ${priceText({ priceFen: video.collectionPriceFen })}`;
}

function priceText(resource) {
  const priceFen = Number(resource?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}

function yuanToFen(value) {
  return Math.round(Number(value || 0) * 100);
}

function fenToYuan(value) {
  return Number((Number(value || 0) / 100).toFixed(2));
}

function videoCategory(video) {
  if (video.collectionTypeName) return video.collectionTypeName;
  const text = `${video.title || ""} ${video.description || ""} ${video.collectionTitle || ""}`;
  if (/入门|基础|零基础|启蒙|规则/.test(text)) return "入门教程";
  if (/定式|星位|小飞|挂角|布局/.test(text)) return "定式讲解";
  if (/中盘|战术|攻防|绞杀|破绽|厚势/.test(text)) return "中盘战术";
  if (/官子|收官|计算|目数/.test(text)) return "官子技巧";
  if (/名局|赏析|棋谱|李昌镐|吴清源|AlphaGo/.test(text)) return "名局赏析";
  return "入门教程";
}

function formatSize(bytes) {
  if (!bytes) return "0 MB";
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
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
</script>
