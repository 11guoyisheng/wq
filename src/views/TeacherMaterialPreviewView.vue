<template>
  <section class="teacher-material-preview">
    <header class="material-preview-head">
      <div>
        <span>课程课件预览</span>
        <h2>{{ title }}</h2>
        <p>{{ filename || "Markdown 文档" }}</p>
      </div>
      <div class="material-preview-actions">
        <el-button plain @click="$router.back()">返回</el-button>
        <el-button plain :href="rawUrl" tag="a" target="_blank" rel="noreferrer">查看原文</el-button>
      </div>
    </header>

    <section class="material-preview-panel">
      <div v-if="loading" class="material-preview-empty">文档加载中...</div>
      <div v-else-if="error" class="material-preview-empty">
        <strong>课件加载失败</strong>
        <span>{{ error }}</span>
        <el-button type="primary" plain @click="loadMaterial">重试</el-button>
      </div>
      <article v-else class="markdown-body" v-html="renderedMarkdown"></article>
    </section>
  </section>
</template>

<script setup>
import "../styles/teacher-material-preview.css";
import MarkdownIt from "markdown-it";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { fetchTeacherMaterialText, rawTeacherMaterialViewUrl } from "../api";

const route = useRoute();
const loading = ref(false);
const error = ref("");
const markdownText = ref("");

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  breaks: true
});

const materialId = computed(() => String(route.params.id || ""));
const title = computed(() => String(route.query.title || "Markdown 课件"));
const filename = computed(() => String(route.query.filename || ""));
const rawUrl = computed(() => rawTeacherMaterialViewUrl({ id: materialId.value }));
const renderedMarkdown = computed(() => markdown.render(markdownText.value || ""));

onMounted(loadMaterial);

watch(materialId, () => {
  loadMaterial();
});

async function loadMaterial() {
  if (!materialId.value) {
    error.value = "课件 ID 不能为空";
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
