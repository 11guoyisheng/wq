<template>
  <section class="teacher-page">
    <section class="teacher-hero">
      <div>
        <span>围棋教师</span>
        <h2>选择老师，报名系统课程</h2>
        <p>浏览已入驻教师、查看课程安排，报名后可访问课程视频、PDF 资料和直播教学入口。</p>
      </div>
      <el-button type="primary" @click="$router.push('/teacher-studio')">进入教师端</el-button>
    </section>

    <section v-if="!detailTeacherId" class="teacher-list-panel teacher-list-full">
        <div class="teacher-filter">
          <input v-model.trim="keyword" type="search" placeholder="搜索教师、段位或擅长方向" />
        </div>
        <div v-if="loading" class="teacher-empty">教师信息加载中...</div>
        <div v-else class="teacher-card-grid">
        <article
          v-for="teacher in filteredTeachers"
          :key="teacher.id"
          class="teacher-list-card teacher-summary-card"
        >
          <div class="teacher-avatar">{{ teacher.displayName.slice(0, 1) }}</div>
          <div class="teacher-summary-main">
            <h3>{{ teacher.displayName }}</h3>
            <p>{{ teacher.rankLevel || '围棋教师' }} · {{ teacher.specialties || '综合教学' }}</p>
            <span>{{ teacher.courseCount }} 门课程 · {{ teacher.studentCount }} 名学生</span>
            <p class="teacher-summary-bio">{{ teacher.bio || '这位教师暂未填写介绍。' }}</p>
            <div class="teacher-summary-actions">
              <el-button type="primary" @click="openTeacherDetail(teacher)">查看详情</el-button>
            </div>
          </div>
        </article>
        </div>
        <div v-if="!loading && filteredTeachers.length === 0" class="teacher-empty">暂无匹配教师</div>
    </section>

    <main v-else class="teacher-detail-panel teacher-detail-full">
        <div v-if="loading" class="teacher-empty">教师信息加载中...</div>
        <template v-else-if="selectedTeacher">
          <div class="teacher-detail-toolbar">
            <el-button plain @click="$router.push('/teachers')">返回教师列表</el-button>
          </div>
          <header class="teacher-detail-head">
            <div>
              <span>{{ selectedTeacher.rankLevel || '围棋教师' }}</span>
              <h2>{{ selectedTeacher.displayName }}</h2>
              <p>{{ selectedTeacher.bio || '这位教师暂未填写介绍。' }}</p>
            </div>
            <div class="teacher-specialty">{{ selectedTeacher.specialties || '综合教学' }}</div>
          </header>

          <section class="teacher-course-grid">
            <article v-for="course in selectedTeacher.courses" :key="course.id" class="teacher-course-card">
              <div class="course-card-top">
                <span>{{ course.published ? '招生中' : '未上架' }}</span>
                <strong>{{ money(course.priceFen) }}</strong>
              </div>
              <h3>{{ course.title }}</h3>
              <p>{{ course.summary }}</p>
              <div class="course-meta">
                <span>{{ course.enrolledCount }}/{{ course.capacity }} 人</span>
                <span>{{ course.startDate || '随到随学' }}</span>
              </div>
              <el-progress :percentage="coursePercent(course)" :show-text="false" :stroke-width="8" />
              <div class="course-actions">
                <el-button plain @click.stop="openCourse(course)">查看详情</el-button>
                <el-button type="primary" :disabled="course.enrolled || payingCourseId === course.id" :loading="payingCourseId === course.id" @click.stop="enroll(course)">
                  {{ course.enrolled ? '已报名' : course.priceFen > 0 ? '支付报名' : '报名课程' }}
                </el-button>
              </div>
            </article>
            <div v-if="selectedTeacher.courses.length === 0" class="teacher-empty">该教师暂未上架课程</div>
          </section>
        </template>
        <div v-else class="teacher-empty">未找到教师信息</div>
      </main>

    <el-dialog v-model="courseDialogVisible" width="760px" class="teacher-course-dialog">
      <template #header>
        <div class="dialog-title">
          <span>{{ selectedCourse?.teacherName }}</span>
          <strong>{{ selectedCourse?.title }}</strong>
        </div>
      </template>
      <div v-if="selectedCourse" class="course-detail">
        <p>{{ selectedCourse.description || selectedCourse.summary }}</p>
        <div class="course-detail-meta">
          <span>价格：{{ money(selectedCourse.priceFen) }}</span>
          <span>人数：{{ selectedCourse.enrolledCount }}/{{ selectedCourse.capacity }}</span>
          <span>周期：{{ selectedCourse.startDate || '-' }} 至 {{ selectedCourse.endDate || '-' }}</span>
        </div>

        <section>
          <h3>课程资料</h3>
          <div v-if="selectedCourse.materials?.length" class="material-list">
            <div
              v-for="material in selectedCourse.materials"
              :key="material.id"
              class="material-download-row"
            >
              <a
                :href="teacherMaterialViewUrl(material)"
                target="_blank"
                rel="noreferrer"
                @click="openMaterialPreview(material, $event)"
              >
                <span>{{ material.materialType === 'VIDEO' ? '视频' : '文档' }}</span>
                <strong>{{ material.title }}</strong>
                <small>{{ material.originalFilename }}</small>
              </a>
              <a :href="teacherMaterialDownloadUrl(material)" rel="noreferrer">下载</a>
            </div>
          </div>
          <p v-else-if="selectedCourse.enrolled" class="teacher-empty">暂无已发布课件，请等待老师发布。</p>
          <p v-else class="teacher-empty">报名或由老师加入本课程后可查看课件。</p>
        </section>

        <section>
          <h3>直播教学</h3>
          <div class="live-list">
            <a
              v-for="live in selectedCourse.liveSessions"
              :key="live.id"
              :href="teacherLiveRoomUrl(live)"
              target="_blank"
              rel="noreferrer"
            >
              <span>{{ live.status }}</span>
              <strong>{{ live.title }}</strong>
              <small>{{ formatDateTime(live.scheduledStart) }}</small>
            </a>
            <p v-if="!selectedCourse.liveSessions?.length" class="teacher-empty">暂无直播安排</p>
          </div>
        </section>

        <div class="dialog-actions">
          <el-button v-if="!selectedCourse.enrolled" type="primary" :loading="payingCourseId === selectedCourse.id" @click="enroll(selectedCourse)">
            {{ selectedCourse.priceFen > 0 ? '支付报名' : '报名课程' }}
          </el-button>
        </div>
      </div>
    </el-dialog>

    <TeacherMaterialMarkdownPreview v-model="markdownPreviewVisible" :material="previewMaterial" />
  </section>
</template>

<script setup>
import "../styles/teacher.css";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import TeacherMaterialMarkdownPreview from "../components/TeacherMaterialMarkdownPreview.vue";
import {
  createAlipayPagePaymentOrder,
  enrollTeacherCourse,
  getTeacher,
  getTeacherCourse,
  getPaymentOrderByOutTradeNo,
  isMarkdownMaterial,
  listTeachers,
  teacherLiveRoomUrl,
  teacherMaterialDownloadUrl,
  teacherMaterialViewUrl
} from "../api";

defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const teachers = ref([]);
const selectedTeacher = ref(null);
const selectedCourse = ref(null);
const loading = ref(false);
const payingCourseId = ref("");
const keyword = ref("");
const courseDialogVisible = ref(false);
const markdownPreviewVisible = ref(false);
const previewMaterial = ref(null);
const route = useRoute();
const router = useRouter();

const detailTeacherId = computed(() => {
  const id = route.params.id;
  return id ? String(id) : "";
});

const filteredTeachers = computed(() => {
  const term = keyword.value.toLowerCase();
  if (!term) return teachers.value;
  return teachers.value.filter((teacher) =>
    [teacher.displayName, teacher.rankLevel, teacher.specialties, teacher.bio]
      .some((value) => String(value || "").toLowerCase().includes(term))
  );
});

onMounted(async () => {
  await handleAlipayReturn();
  await syncTeacherRoute();
});

watch(() => route.params.id, () => {
  syncTeacherRoute();
});

async function syncTeacherRoute() {
  if (detailTeacherId.value) {
    await loadTeacherDetail(detailTeacherId.value);
  } else {
    selectedTeacher.value = null;
    await loadTeachers();
  }
}

async function loadTeachers() {
  loading.value = true;
  try {
    teachers.value = await listTeachers();
  } catch (error) {
    ElMessage.error(error.message);
  } finally {
    loading.value = false;
  }
}

function openTeacherDetail(teacher) {
  router.push(`/teachers/${encodeURIComponent(teacher.id)}`);
}

async function loadTeacherDetail(id) {
  loading.value = true;
  try {
    selectedTeacher.value = await getTeacher(id);
  } catch (error) {
    selectedTeacher.value = null;
    ElMessage.error(error.message);
  } finally {
    loading.value = false;
  }
}

async function openCourse(course) {
  try {
    selectedCourse.value = await getTeacherCourse(course.id);
    courseDialogVisible.value = true;
  } catch (error) {
    ElMessage.error(error.message);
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

async function enroll(course) {
  if (Number(course.priceFen || 0) > 0) {
    await payForCourse(course);
    return;
  }
  try {
    selectedCourse.value = await enrollTeacherCourse(course.id);
    ElMessage.success("报名成功");
    if (selectedTeacher.value) {
      selectedTeacher.value = await getTeacher(selectedTeacher.value.id);
    }
    courseDialogVisible.value = true;
  } catch (error) {
    ElMessage.error(error.message);
  }
}

async function payForCourse(course) {
  payingCourseId.value = course.id;
  try {
    const order = await createAlipayPagePaymentOrder({
      subject: `课程报名：${course.title}`,
      amountFen: course.priceFen,
      resourceType: "COURSE",
      resourceId: course.id
    });
    if (!order?.paymentForm) {
      throw new Error("后端未返回支付宝支付表单");
    }
    submitAlipayForm(order.paymentForm);
  } catch (error) {
    ElMessage.error(error.message || "创建支付宝支付订单失败");
  } finally {
    payingCourseId.value = "";
  }
}

async function handleAlipayReturn() {
  const outTradeNo = new URLSearchParams(window.location.search).get("out_trade_no");
  if (!outTradeNo) {
    return;
  }
  try {
    const order = await getPaymentOrderByOutTradeNo(outTradeNo);
    if (order?.resourceType === "COURSE" && order.status === "PAID") {
      ElMessage.success("课程支付成功，已完成报名");
    } else if (order?.resourceType === "COURSE") {
      ElMessage.info("支付订单已创建，请稍后刷新报名状态");
    }
  } catch (error) {
    ElMessage.error(error.message || "查询课程支付订单失败");
  } finally {
    window.history.replaceState({}, "", window.location.pathname);
  }
}

function submitAlipayForm(paymentForm) {
  const container = document.createElement("div");
  container.style.display = "none";
  container.innerHTML = paymentForm;
  const formElement = container.querySelector("form");
  if (!formElement) {
    throw new Error("支付宝支付表单格式不正确");
  }
  document.body.appendChild(container);
  formElement.submit();
}

function coursePercent(course) {
  if (!course.capacity) return 0;
  return Math.min(100, Math.round((course.enrolledCount / course.capacity) * 100));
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
