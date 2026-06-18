<template>
  <section class="video-workspace">
    <header class="topbar">
      <div>
        <h2>类型管理</h2>
        <p>管理视频合集类型，并审核用户提交的待审核合集。</p>
      </div>
      <div class="type-management-toolbar">
        <el-button :icon="Refresh" plain @click="loadManageData">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreateDialog">新增类型</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有类型管理权限。</div>

    <section v-else class="admin-type-layout">
      <section class="panel review-panel collection-type-panel">
        <div class="type-panel-head">
          <div>
            <h2>合集类型管理</h2>
            <p>用户创建合集时会选择这里启用的类型。</p>
          </div>
          <el-tag type="success" effect="plain">{{ enabledTypeCount }} 个启用</el-tag>
        </div>

        <div class="collection-type-list">
          <button
            v-for="type in collectionTypes"
            :key="type.id"
            :class="{ active: editingTypeId === type.id }"
            type="button"
            @click="editType(type)"
          >
            <strong>{{ type.name }}</strong>
            <span>{{ type.enabled ? "启用" : "停用" }} · 排序 {{ type.sortOrder }}</span>
          </button>
        </div>
        <div v-if="collectionTypes.length === 0" class="empty-state">暂无视频类型。</div>
      </section>

      <section class="panel review-panel pending-collection-panel">
        <div class="type-panel-head">
          <div>
            <h2>待审核合集</h2>
            <p>审核用户自建合集，通过后可在视频学习区展示。</p>
          </div>
          <el-tag type="warning" effect="plain">{{ pendingCollections.length }} 个待审</el-tag>
        </div>

        <article v-for="collection in pendingCollections" :key="collection.id" class="review-item collection-review-item">
          <div class="review-body">
            <h3>{{ collection.title }}</h3>
            <p>{{ collection.description || "暂无说明" }}</p>
            <div class="video-meta-row">
              <span>创建者：{{ collection.ownerName }}</span>
              <span>类型：{{ collection.typeName || "未分类" }}</span>
              <span>价格：{{ priceText(collection) }}</span>
              <span>{{ collection.createdAt?.slice(0, 10) }}</span>
            </div>
            <textarea v-model.trim="collectionRemarks[collection.id]" maxlength="500" placeholder="审核备注"></textarea>
            <div class="review-actions">
              <el-button type="success" @click="reviewCollection(collection.id, true)">通过</el-button>
              <el-button type="danger" plain @click="reviewCollection(collection.id, false)">驳回</el-button>
            </div>
          </div>
        </article>
        <div v-if="pendingCollections.length === 0" class="empty-state">暂无待审核合集。</div>
      </section>
    </section>

    <el-dialog
      v-model="dialogVisible"
      :title="editingTypeId ? '编辑视频类型' : '新增视频类型'"
      width="min(560px, calc(100vw - 28px))"
      @closed="resetTypeForm"
    >
      <form class="video-form collection-type-form" @submit.prevent="saveType">
        <div class="upload-form-grid">
          <label>
            类型名称
            <input v-model.trim="typeForm.name" type="text" maxlength="40" placeholder="例如：定式讲解" />
          </label>
          <label>
            排序
            <input v-model.number="typeForm.sortOrder" type="number" min="0" />
          </label>
        </div>
        <label>
          类型说明
          <textarea v-model.trim="typeForm.description" maxlength="255" placeholder="说明该类型适合收录的合集内容"></textarea>
        </label>
        <label class="type-enabled-row">
          <input v-model="typeForm.enabled" type="checkbox" />
          启用该类型
        </label>
        <div class="form-actions">
          <span>{{ typeMessage }}</span>
          <el-button plain @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="submit" :loading="savingType">
            {{ editingTypeId ? "保存类型" : "新增类型" }}
          </el-button>
        </div>
      </form>
    </el-dialog>
  </section>
</template>

<script setup>
import "../styles/video-learning.css";
import { computed, onMounted, reactive, ref } from "vue";
import { Plus, Refresh } from "@element-plus/icons-vue";
import {
  createVideoCollectionType,
  listAdminVideoCollectionTypes,
  listPendingVideoCollections,
  reviewVideoCollection,
  updateVideoCollectionType
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const pendingCollections = ref([]);
const collectionTypes = ref([]);
const collectionRemarks = reactive({});
const savingType = ref(false);
const editingTypeId = ref("");
const dialogVisible = ref(false);
const typeMessage = ref("类型会用于用户创建合集时选择。");
const typeForm = reactive({
  name: "",
  description: "",
  sortOrder: 100,
  enabled: true
});

const enabledTypeCount = computed(() => collectionTypes.value.filter((type) => type.enabled).length);

onMounted(loadManageData);

async function loadManageData() {
  if (!props.currentUser?.isAdmin) return;
  const [collections, types] = await Promise.all([
    listPendingVideoCollections(),
    listAdminVideoCollectionTypes()
  ]);
  pendingCollections.value = collections;
  collectionTypes.value = types;
}

async function reviewCollection(id, approved) {
  await reviewVideoCollection(id, {
    approved,
    remark: collectionRemarks[id] || ""
  });
  delete collectionRemarks[id];
  await loadManageData();
}

function openCreateDialog() {
  resetTypeForm();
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
      await updateVideoCollectionType(editingTypeId.value, payload);
      typeMessage.value = "类型已更新。";
    } else {
      await createVideoCollectionType(payload);
      typeMessage.value = "类型已新增。";
    }
    dialogVisible.value = false;
    resetTypeForm();
    await loadManageData();
  } catch (error) {
    typeMessage.value = error.message;
  } finally {
    savingType.value = false;
  }
}

function editType(type) {
  editingTypeId.value = type.id;
  typeForm.name = type.name;
  typeForm.description = type.description || "";
  typeForm.sortOrder = type.sortOrder;
  typeForm.enabled = type.enabled;
  typeMessage.value = "";
  dialogVisible.value = true;
}

function resetTypeForm() {
  editingTypeId.value = "";
  typeForm.name = "";
  typeForm.description = "";
  typeForm.sortOrder = 100;
  typeForm.enabled = true;
}

function priceText(collection) {
  const priceFen = Number(collection?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}
</script>
