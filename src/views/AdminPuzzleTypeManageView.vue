<template>
  <section class="video-workspace">
    <header class="topbar">
      <div>
        <h2>题型管理</h2>
        <p>管理员维护题目类型，发布题目和闯关筛选都会使用这里启用的类型。</p>
      </div>
      <div class="type-management-toolbar">
        <el-button :icon="Refresh" plain @click="loadTypes">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreateDialog">新增类型</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有题型管理权限。</div>

    <section v-else class="admin-type-layout">
      <section class="panel review-panel collection-type-panel">
        <div class="type-panel-head">
          <div>
            <h2>题目类型</h2>
            <p>停用后的类型不会出现在新建题目和闯关筛选中，历史题目仍保留分类信息。</p>
          </div>
          <el-tag type="success" effect="plain">{{ enabledTypeCount }} 个启用</el-tag>
        </div>

        <div class="collection-type-list">
          <button
            v-for="type in puzzleTypes"
            :key="type.id"
            :class="{ active: editingTypeId === type.id }"
            type="button"
            @click="editType(type)"
          >
            <strong>{{ type.name }}</strong>
            <span>{{ type.enabled ? "启用" : "停用" }} / 排序 {{ type.sortOrder }}</span>
          </button>
        </div>
      </section>

      <section class="panel review-panel pending-collection-panel">
        <div class="type-panel-head">
          <div>
            <h2>使用范围</h2>
            <p>题型用于区分死活题、手筋题、官子题、布局题等训练内容。</p>
          </div>
          <el-tag effect="plain">{{ puzzleTypes.length }} 个类型</el-tag>
        </div>

        <article v-for="type in puzzleTypes" :key="type.id" class="review-item collection-review-item">
          <div class="review-body">
            <h3>{{ type.name }}</h3>
            <p>{{ type.description || "暂无说明" }}</p>
            <div class="video-meta-row">
              <span>{{ type.enabled ? "启用中" : "已停用" }}</span>
              <span>排序：{{ type.sortOrder }}</span>
              <span>{{ type.updatedAt?.slice(0, 10) }}</span>
            </div>
          </div>
        </article>
        <div v-if="puzzleTypes.length === 0" class="empty-state">暂无题目类型。</div>
      </section>
    </section>

    <el-dialog
      v-model="dialogVisible"
      :title="editingTypeId ? '编辑题型' : '新增题型'"
      width="min(560px, calc(100vw - 28px))"
      @closed="resetTypeForm"
    >
      <form class="video-form collection-type-form" @submit.prevent="saveType">
        <div class="upload-form-grid">
          <label>
            类型名称
            <input v-model.trim="typeForm.name" type="text" maxlength="40" placeholder="例如：死活题" />
          </label>
          <label>
            排序
            <input v-model.number="typeForm.sortOrder" type="number" min="0" />
          </label>
        </div>
        <label>
          类型说明
          <textarea v-model.trim="typeForm.description" maxlength="255" placeholder="说明该类型适合收录的题目内容"></textarea>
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
import { createPuzzleType, listAdminPuzzleTypes, updatePuzzleType } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const puzzleTypes = ref([]);
const savingType = ref(false);
const editingTypeId = ref("");
const dialogVisible = ref(false);
const typeMessage = ref("类型会用于管理员发布题目和用户闯关筛选。");
const typeForm = reactive({
  name: "",
  description: "",
  sortOrder: 100,
  enabled: true
});

const enabledTypeCount = computed(() => puzzleTypes.value.filter((type) => type.enabled).length);

onMounted(loadTypes);

async function loadTypes() {
  if (!props.currentUser?.isAdmin) return;
  try {
    puzzleTypes.value = await listAdminPuzzleTypes();
  } catch (error) {
    typeMessage.value = error.message;
  }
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
      await updatePuzzleType(editingTypeId.value, payload);
      typeMessage.value = "类型已更新。";
    } else {
      await createPuzzleType(payload);
      typeMessage.value = "类型已新增。";
    }
    dialogVisible.value = false;
    resetTypeForm();
    await loadTypes();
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
</script>
