<template>
  <section class="document-workspace">
    <header class="topbar">
      <div>
        <h2>文档管理</h2>
        <p>上传 PDF 学习资料，并设置发布状态与收费价格。</p>
      </div>
      <div class="document-type-toolbar">
        <el-button :icon="Refresh" plain @click="loadDocuments">刷新</el-button>
        <el-button type="primary" :icon="DocumentAdd" @click="openUploadDialog">新增文档</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有文档管理权限。</div>

    <section v-else class="document-admin-full">
      <section class="panel document-admin-panel">
        <h2>文档列表</h2>
        <div class="document-admin-list">
          <article v-for="document in documents" :key="document.id" class="document-admin-card">
            <div>
              <h3>{{ document.title }}</h3>
              <p>{{ document.description || "暂无说明" }}</p>
              <small>{{ document.originalFilename }} · {{ formatSize(document.sizeBytes) }} · {{ document.createdByName }} · {{ priceText(document) }}</small>
            </div>
            <div class="resource-admin-tags">
              <el-tag :type="document.published ? 'success' : 'info'" effect="plain">
                {{ document.published ? "已发布" : "未发布" }}
              </el-tag>
              <el-tag :type="document.priceFen > 0 ? 'warning' : 'info'" effect="plain">
                {{ document.priceFen > 0 ? `收费 ${priceText(document)}` : "免费" }}
              </el-tag>
              <el-tag effect="plain">{{ document.typeName || "未分类" }}</el-tag>
              <el-tag :type="ragStatusTagType(document)" effect="plain">{{ ragStatusText(document) }}</el-tag>
            </div>
            <div class="document-admin-actions">
              <el-button size="small" plain @click="openPreview(document)">预览</el-button>
              <el-button size="small" @click="editDocument(document)">编辑</el-button>
              <el-button size="small" :type="document.published ? 'warning' : 'success'" plain @click="togglePublish(document)">
                {{ document.published ? "下架" : "发布" }}
              </el-button>
              <el-button size="small" type="danger" plain @click="removeDocument(document)">删除</el-button>
            </div>
          </article>
          <div v-if="!documents.length" class="empty-state">暂无文档。</div>
        </div>
      </section>
    </section>

    <el-dialog
      v-model="uploadDialogVisible"
      title="新增文档"
      width="min(620px, calc(100vw - 28px))"
      @closed="resetUploadForm"
    >
      <form class="document-upload-panel" @submit.prevent="submitDocument">
        <label>
          文档标题
          <input v-model.trim="uploadForm.title" type="text" maxlength="80" />
        </label>
        <label>
          文档说明
          <textarea v-model.trim="uploadForm.description" maxlength="500"></textarea>
        </label>
        <label>
          文档类型
          <select v-model="uploadForm.typeId">
            <option v-for="type in enabledDocumentTypes" :key="type.id" :value="type.id">{{ type.name }}</option>
          </select>
        </label>
        <div class="resource-fee-box">
          <el-checkbox v-model="uploadForm.isPaid">设为收费文档</el-checkbox>
          <label>
            收费金额（元）
            <input
              v-model.number="uploadForm.priceYuan"
              type="number"
              min="0"
              max="9999.99"
              step="0.01"
              :disabled="!uploadForm.isPaid"
            />
          </label>
          <small>当前价格：{{ uploadForm.isPaid ? priceText({ priceFen: yuanToFen(uploadForm.priceYuan) }) : "免费" }}</small>
        </div>
        <label class="document-file-box" :class="{ ready: uploadForm.file }">
          <input ref="fileInput" type="file" accept="application/pdf,.pdf" @change="onFileChange" />
          <el-icon><DocumentAdd /></el-icon>
          <strong>{{ uploadForm.file ? uploadForm.file.name : "选择 PDF 文档" }}</strong>
          <small>{{ uploadForm.file ? selectedFileMeta : "仅支持 PDF，单个文件最大 80MB" }}</small>
        </label>
        <el-checkbox v-model="uploadForm.published">上传后立即发布</el-checkbox>
        <div class="form-actions">
          <span>{{ message }}</span>
          <el-button plain @click="uploadDialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="submit" :loading="uploading">上传文档</el-button>
        </div>
      </form>
    </el-dialog>

    <el-dialog v-model="editDialogVisible" title="编辑文档" width="min(560px, calc(100vw - 28px))">
      <form class="document-edit-form" @submit.prevent="saveDocument">
        <label>
          文档标题
          <input v-model.trim="editForm.title" type="text" maxlength="80" />
        </label>
        <label>
          文档说明
          <textarea v-model.trim="editForm.description" maxlength="500"></textarea>
        </label>
        <label>
          文档类型
          <select v-model="editForm.typeId">
            <option v-for="type in editableDocumentTypes" :key="type.id" :value="type.id">{{ type.name }}</option>
          </select>
        </label>
        <div class="resource-fee-box">
          <el-checkbox v-model="editForm.isPaid">设为收费文档</el-checkbox>
          <label>
            收费金额（元）
            <input
              v-model.number="editForm.priceYuan"
              type="number"
              min="0"
              max="9999.99"
              step="0.01"
              :disabled="!editForm.isPaid"
            />
          </label>
          <small>当前价格：{{ editForm.isPaid ? priceText({ priceFen: yuanToFen(editForm.priceYuan) }) : "免费" }}</small>
        </div>
        <el-checkbox v-model="editForm.published">发布给用户学习</el-checkbox>
        <div class="form-actions">
          <span>{{ editMessage }}</span>
          <el-button plain @click="editDialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="submit" :loading="saving">保存</el-button>
        </div>
      </form>
    </el-dialog>

    <el-dialog v-model="previewVisible" :title="previewDocument?.title || '文档预览'" width="min(1100px, calc(100vw - 28px))">
      <iframe
        v-if="previewDocument"
        class="document-preview-frame"
        :src="documentViewUrl(previewDocument)"
        :title="previewDocument.title"
        @contextmenu.prevent
      ></iframe>
    </el-dialog>
  </section>
</template>

<script setup>
import "../styles/document-learning.css";
import { computed, onMounted, reactive, ref } from "vue";
import { DocumentAdd, Refresh } from "@element-plus/icons-vue";
import {
  listAdminDocumentTypes,
  deleteLearningDocument,
  documentViewUrl,
  listAdminDocuments,
  updateLearningDocument,
  uploadLearningDocument
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const documents = ref([]);
const documentTypes = ref([]);
const uploading = ref(false);
const saving = ref(false);
const message = ref("金额填 0 表示免费。");
const editMessage = ref("");
const fileInput = ref(null);
const uploadDialogVisible = ref(false);
const editDialogVisible = ref(false);
const previewVisible = ref(false);
const editingId = ref("");
const previewDocument = ref(null);

const uploadForm = reactive({
  title: "",
  description: "",
  typeId: "",
  published: true,
  isPaid: false,
  priceYuan: 0,
  file: null
});

const editForm = reactive({
  title: "",
  description: "",
  typeId: "",
  published: true,
  isPaid: false,
  priceYuan: 0
});

const selectedFileMeta = computed(() => {
  if (!uploadForm.file) return "";
  return `${formatSize(uploadForm.file.size)} · ${uploadForm.file.type || "application/pdf"}`;
});
const enabledDocumentTypes = computed(() => documentTypes.value.filter((type) => type.enabled));
const editableDocumentTypes = computed(() => {
  if (!editForm.typeId || enabledDocumentTypes.value.some((type) => type.id === editForm.typeId)) {
    return enabledDocumentTypes.value;
  }
  const current = documentTypes.value.find((type) => type.id === editForm.typeId);
  return current ? [current, ...enabledDocumentTypes.value] : enabledDocumentTypes.value;
});

onMounted(loadDocuments);

async function loadDocuments() {
  if (!props.currentUser?.isAdmin) return;
  const [documentRows, typeRows] = await Promise.all([
    listAdminDocuments(),
    listAdminDocumentTypes()
  ]);
  documents.value = documentRows;
  documentTypes.value = typeRows;
  ensureSelectedType();
}

function onFileChange(event) {
  uploadForm.file = event.target.files?.[0] || null;
}

function openUploadDialog() {
  resetUploadForm();
  uploadDialogVisible.value = true;
}

function resetUploadForm() {
  uploadForm.title = "";
  uploadForm.description = "";
  uploadForm.typeId = defaultTypeId();
  uploadForm.published = true;
  uploadForm.isPaid = false;
  uploadForm.priceYuan = 0;
  uploadForm.file = null;
  message.value = "金额填 0 表示免费。";
  if (fileInput.value) {
    fileInput.value.value = "";
  }
}

async function submitDocument() {
  if (!uploadForm.title) {
    message.value = "请填写文档标题。";
    return;
  }
  if (!uploadForm.file) {
    message.value = "请选择 PDF 文档。";
    return;
  }
  if (uploadForm.isPaid && yuanToFen(uploadForm.priceYuan) <= 0) {
    message.value = "收费文档请填写大于 0 的金额。";
    return;
  }
  uploading.value = true;
  try {
    await uploadLearningDocument({ ...uploadForm, priceFen: uploadForm.isPaid ? yuanToFen(uploadForm.priceYuan) : 0 });
    resetUploadForm();
    message.value = "文档已上传。";
    uploadDialogVisible.value = false;
    await loadDocuments();
  } catch (error) {
    message.value = error.message;
  } finally {
    uploading.value = false;
  }
}

function editDocument(document) {
  editingId.value = document.id;
  editForm.title = document.title;
  editForm.description = document.description || "";
  editForm.typeId = document.typeId || defaultTypeId();
  editForm.published = document.published;
  editForm.isPaid = Number(document.priceFen || 0) > 0;
  editForm.priceYuan = fenToYuan(document.priceFen);
  editMessage.value = "";
  editDialogVisible.value = true;
}

async function saveDocument() {
  if (!editForm.title) {
    editMessage.value = "请填写文档标题。";
    return;
  }
  if (editForm.isPaid && yuanToFen(editForm.priceYuan) <= 0) {
    editMessage.value = "收费文档请填写大于 0 的金额。";
    return;
  }
  saving.value = true;
  try {
    await updateLearningDocument(editingId.value, {
      title: editForm.title,
      description: editForm.description || "",
      typeId: editForm.typeId,
      published: editForm.published,
      priceFen: editForm.isPaid ? yuanToFen(editForm.priceYuan) : 0
    });
    editDialogVisible.value = false;
    await loadDocuments();
  } catch (error) {
    editMessage.value = error.message;
  } finally {
    saving.value = false;
  }
}

async function togglePublish(document) {
  await updateLearningDocument(document.id, {
    title: document.title,
    description: document.description || "",
    typeId: document.typeId || defaultTypeId(),
    published: !document.published,
    priceFen: document.priceFen || 0
  });
  await loadDocuments();
}

async function removeDocument(document) {
  if (!window.confirm(`确认删除文档“${document.title}”？`)) return;
  await deleteLearningDocument(document.id);
  await loadDocuments();
}

function openPreview(document) {
  previewDocument.value = document;
  previewVisible.value = true;
}

function defaultTypeId() {
  return enabledDocumentTypes.value[0]?.id || documentTypes.value[0]?.id || "";
}

function ensureSelectedType() {
  const defaultId = defaultTypeId();
  if (!uploadForm.typeId && defaultId) {
    uploadForm.typeId = defaultId;
  }
}

function yuanToFen(value) {
  return Math.round(Number(value || 0) * 100);
}

function fenToYuan(value) {
  return Number(((Number(value || 0)) / 100).toFixed(2));
}

function priceText(resource) {
  const priceFen = Number(resource?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}


function ragStatusText(document) {
  const status = document?.ragIndexStatus || "DISABLED";
  if (status === "INDEXED") return `RAG ${document.ragChunkCount || 0} chunks`;
  if (status === "FAILED") return "RAG failed";
  if (status === "PENDING") return "RAG pending";
  return "RAG disabled";
}

function ragStatusTagType(document) {
  const status = document?.ragIndexStatus || "DISABLED";
  if (status === "INDEXED") return "success";
  if (status === "FAILED") return "danger";
  if (status === "PENDING") return "warning";
  return "info";
}
function formatSize(bytes) {
  if (!bytes) return "0 MB";
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
</script>
