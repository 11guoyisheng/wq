<template>
  <section class="profile-workspace">
    <div class="profile-main">
      <div class="topbar">
        <div>
          <h2>我的课程</h2>
          <p>查看当前账号已报名的教师课程、课件和直播安排。</p>
        </div>
      </div>

      <section class="panel profile-course-panel">
        <div class="profile-section-head">
          <div>
            <h2>报名课程</h2>
            <p>{{ enrolledCourses.length }} 门课程</p>
          </div>
          <el-button plain :icon="RefreshLeft" :loading="coursesLoading" @click="loadEnrolledCourses">刷新</el-button>
        </div>

        <div v-if="coursesLoading" class="profile-course-empty">课程加载中...</div>
        <div v-else-if="!enrolledCourses.length" class="profile-course-empty">
          <span>当前还没有报名课程。</span>
          <el-button type="primary" plain @click="$router.push('/teachers')">去报名课程</el-button>
        </div>
        <div v-else class="profile-course-list">
          <article v-for="course in enrolledCourses" :key="course.id" class="profile-course-card">
            <div class="profile-course-main">
              <div>
                <span>{{ course.teacherName || "围棋教师" }}</span>
                <h3>{{ course.title }}</h3>
                <p>{{ course.summary || course.description || "暂无课程介绍。" }}</p>
              </div>
              <el-button type="primary" plain @click="$router.push('/teachers')">课程广场</el-button>
            </div>

            <div class="profile-course-meta">
              <span>{{ course.startDate || "随到随学" }}</span>
              <span>{{ course.enrolledCount }}/{{ course.capacity }} 人</span>
              <span>{{ money(course.priceFen) }}</span>
            </div>

            <div class="profile-course-resources">
              <div
                v-for="material in course.materials || []"
                :key="material.id"
                class="profile-resource-group"
              >
                <a
                  :href="teacherMaterialViewUrl(material)"
                  target="_blank"
                  rel="noreferrer"
                  @click="openMaterialPreview(material, $event)"
                >
                  {{ material.materialType === "VIDEO" ? "视频" : "文档" }} · {{ material.title }}
                </a>
                <a :href="teacherMaterialDownloadUrl(material)" rel="noreferrer">下载</a>
              </div>
              <a
                v-for="live in course.liveSessions || []"
                :key="live.id"
                :href="teacherLiveRoomUrl(live)"
                target="_blank"
                rel="noreferrer"
              >
                直播 · {{ live.title }} · {{ formatDateTime(live.scheduledStart) }}
              </a>
              <span v-if="!course.materials?.length && !course.liveSessions?.length">老师暂未发布课件或直播安排。</span>
            </div>
          </article>
        </div>
      </section>
    </div>

    <TeacherMaterialMarkdownPreview v-model="markdownPreviewVisible" :material="previewMaterial" />
  </section>
</template>

<script setup>
import "../styles/profile.css";
import { onMounted, ref, watch } from "vue";
import { RefreshLeft } from "@element-plus/icons-vue";
import TeacherMaterialMarkdownPreview from "../components/TeacherMaterialMarkdownPreview.vue";
import { isMarkdownMaterial, listMyEnrolledTeacherCourses, teacherLiveRoomUrl, teacherMaterialDownloadUrl, teacherMaterialViewUrl } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const coursesLoading = ref(false);
const enrolledCourses = ref([]);
const markdownPreviewVisible = ref(false);
const previewMaterial = ref(null);

onMounted(loadEnrolledCourses);

watch(
  () => props.currentUser?.id,
  () => loadEnrolledCourses()
);

async function loadEnrolledCourses() {
  if (!props.currentUser) {
    enrolledCourses.value = [];
    return;
  }
  coursesLoading.value = true;
  try {
    enrolledCourses.value = await listMyEnrolledTeacherCourses();
  } catch {
    enrolledCourses.value = [];
  } finally {
    coursesLoading.value = false;
  }
}

function openMaterialPreview(material, event) {
  if (!isMarkdownMaterial(material)) {
    return;
  }
  event.preventDefault();
  previewMaterial.value = material;
  markdownPreviewVisible.value = true;
}

function money(fen) {
  if (!fen) return "免费";
  return `￥${(fen / 100).toFixed(2)}`;
}

function formatDateTime(value) {
  if (!value) return "待定";
  return String(value).replace("T", " ").slice(0, 16);
}
</script>
