<template>
  <aside v-if="modelValue" class="material-preview-float" aria-label="Markdown 课件预览">
    <header class="material-preview-float-head">
      <div>
        <span>Markdown 课件预览</span>
        <strong>{{ materialTitle }}</strong>
        <small>{{ materialFilename }}</small>
      </div>
      <div class="material-preview-float-actions">
        <el-button size="small" plain :href="rawUrl" tag="a" target="_blank" rel="noreferrer">原文</el-button>
        <el-button size="small" plain :href="downloadUrl" tag="a" rel="noreferrer">下载</el-button>
        <el-button size="small" type="primary" plain @click="close">关闭</el-button>
      </div>
    </header>

    <section class="material-preview-float-body">
      <div v-if="loading" class="material-preview-empty compact">文档加载中...</div>
      <div v-else-if="error" class="material-preview-empty compact">
        <strong>课件加载失败</strong>
        <span>{{ error }}</span>
        <el-button size="small" type="primary" plain @click="loadMaterial">重试</el-button>
      </div>
      <article v-else class="markdown-body markdown-body-compact" v-html="renderedMarkdown"></article>
    </section>
  </aside>
</template>

<script setup>
import "../styles/teacher-material-preview.css";
import MarkdownIt from "markdown-it";
import { computed, ref, watch } from "vue";
import { fetchTeacherMaterialText, rawTeacherMaterialViewUrl, teacherMaterialDownloadUrl } from "../api";

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  material: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(["update:modelValue"]);

const loading = ref(false);
const error = ref("");
const markdownText = ref("");

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  breaks: true
});

const materialId = computed(() => props.material?.id || "");
const materialTitle = computed(() => props.material?.title || "Markdown 课件");
const materialFilename = computed(() => props.material?.originalFilename || "Markdown 文档");
const rawUrl = computed(() => rawTeacherMaterialViewUrl({ id: materialId.value }));
const downloadUrl = computed(() => teacherMaterialDownloadUrl({ id: materialId.value }));
const renderedMarkdown = computed(() => markdown.render(markdownText.value || ""));

watch(
  () => [props.modelValue, materialId.value],
  ([visible]) => {
    if (visible) {
      loadMaterial();
    }
  },
  { immediate: true }
);

function close() {
  emit("update:modelValue", false);
}

async function loadMaterial() {
  if (!materialId.value) {
    error.value = "课件 ID 不能为空";
    markdownText.value = "";
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    markdownText.value = await fetchTeacherMaterialText(materialId.value);
  } catch (loadError) {
    markdownText.value = "";
    error.value = loadError.message || "无法读取课件内容";
  } finally {
    loading.value = false;
  }
}
</script>
