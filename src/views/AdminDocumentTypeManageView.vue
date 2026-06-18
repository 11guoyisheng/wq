<template>
  <section class="video-workspace">
    <header class="topbar">
      <div>
        <h2>文档类型管理</h2>
        <p>维护文档学习资源分类，用户查看文档时可按类型筛选。</p>
      </div>
      <div class="document-type-toolbar">
        <el-button :icon="Refresh" plain @click="loadTypes">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreateDialog">添加文档类型</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有文档类型管理权限。</div>

    <section v-else class="panel review-panel">
      <div class="type-panel-head">
        <div>
          <h2>文档类型列表</h2>
          <p>停用后的类型不会出现在用户筛选和新文档上传选择中，已有文档仍保留原类型名称。</p>
        </div>
        <el-tag type="success" effect="plain">{{ enabledTypeCount }} 个启用</el-tag>
      </div>

      <article v-for="type in documentTypes" :key="type.id" class="review-item collection-review-item">
        <div class="review-body">
          <h3>{{ type.name }}</h3>
          <p>{{ type.description || "暂无说明" }}</p>
          <div class="video-meta-row">
            <span>{{ type.enabled ? "启用中" : "已停用" }}</span>
            <span>排序：{{ type.sortOrder }}</span>
            <span>{{ type.updatedAt?.slice(0, 10) }}</span>
          </div>
        </div>
        <div class="review-actions">
          <el-button size="small" plain :icon="Edit" @click="openEditDialog(type)">编辑</el-button>
        </div>
      </article>

      <div v-if="documentTypes.length === 0" class="empty-state">暂无文档类型。</div>
    </section>

    <el-dialog
      v-model="dialogVisible"
      :title="editingTypeId ? '编辑文档类型' : '添加文档类型'"
      width="min(560px, calc(100vw - 28px))"
      @closed="resetTypeForm"
    >
      <form class="video-form collection-type-form" @submit.prevent="saveType">
        <div class="upload-form-grid">
          <label>
            类型名称
            <input v-model.trim="typeForm.name" type="text" maxlength="40" placeholder="例如：定式资料" />
          </label>
          <label>
            排序
            <input v-model.number="typeForm.sortOrder" type="number" min="0" />
          </label>
        </div>
        <label>
          类型说明
          <textarea v-model.trim="typeForm.description" maxlength="255" placeholder="说明这个类型适合归类的文档内容"></textarea>
        </label>
        <label class="type-enabled-row">
          <input v-model="typeForm.enabled" type="checkbox" />
          启用该类型
        </label>
        <div class="form-actions">
          <span>{{ typeMessage }}</span>
          <el-button plain @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="submit" :loading="savingType">
            {{ editingTypeId ? "保存类型" : "添加类型" }}
          </el-button>
        </div>
      </form>
    </el-dialog>
  </section>
</template>

<script setup>
import "../styles/document-learning.css";
import "../styles/video-learning.css";
import { computed, onMounted, reactive, ref } from "vue";
import { Edit, Plus, Refresh } from "@element-plus/icons-vue";
import { createDocumentType, listAdminDocumentTypes, updateDocumentType } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const documentTypes = ref([]);
const savingType = ref(false);
const editingTypeId = ref("");
const dialogVisible = ref(false);
const typeMessage = ref("");
const typeForm = reactive({
  name: "",
  description: "",
  sortOrder: 100,
  enabled: true
});

const enabledTypeCount = computed(() => documentTypes.value.filter((type) => type.enabled).length);

onMounted(loadTypes);

async function loadTypes() {
  if (!props.currentUser?.isAdmin) return;
  try {
    documentTypes.value = await listAdminDocumentTypes();
  } catch (error) {
    typeMessage.value = error.message || "文档类型加载失败。";
  }
}

function openCreateDialog() {
  resetTypeForm();
  dialogVisible.value = true;
}

function openEditDialog(type) {
  editingTypeId.value = type.id;
  typeForm.name = type.name;
  typeForm.description = type.description || "";
  typeForm.sortOrder = type.sortOrder;
  typeForm.enabled = type.enabled;
  typeMessage.value = "";
  dialogVisible.value = true;
}

async function saveType() {
  if (!typeForm.name) {
    typeMessage.value = "请填写类型名称。";
    return;
  }
  savingType.value = true;
  try {
    const payload = {
      name: typeForm.name,
      description: typeForm.description,
      sortOrder: Number(typeForm.sortOrder) || 100,
      enabled: typeForm.enabled
    };
    if (editingTypeId.value) {
      await updateDocumentType(editingTypeId.value, payload);
    } else {
      await createDocumentType(payload);
    }
    dialogVisible.value = false;
    await loadTypes();
  } catch (error) {
    typeMessage.value = error.message || "文档类型保存失败。";
  } finally {
    savingType.value = false;
  }
}

function resetTypeForm() {
  editingTypeId.value = "";
  typeForm.name = "";
  typeForm.description = "";
  typeForm.sortOrder = 100;
  typeForm.enabled = true;
  typeMessage.value = "";
}
</script>
