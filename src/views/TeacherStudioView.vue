<template>
  <section class="teacher-page teacher-studio">
    <section class="teacher-hero studio-hero">
      <div>
        <span>教师工作台</span>
        <h2>课程、资料、学生和直播管理</h2>
        <p>完善教师资料后即可开设课程，上传视频或 PDF 课件，管理班级学生并发布直播教学安排。</p>
      </div>
      <el-button plain @click="$router.push('/teachers')">查看教师广场</el-button>
    </section>

    <div v-if="!canUseTeacherStudio" class="teacher-permission-panel">
      <h3>教师工作台未开通</h3>
      <p>教师账号由管理员统一分配和维护。请使用已启用的教师账号登录后再进入课程、课件、学生和直播管理。</p>
      <el-button v-if="currentUser?.isAdmin" type="primary" plain @click="$router.push('/admin/teacher-accounts')">
        管理教师账号
      </el-button>
    </div>

    <el-tabs v-else v-model="activeTab" class="teacher-tabs">
      <el-tab-pane label="教师资料" name="profile">
        <form class="studio-card studio-form" @submit.prevent="saveProfile">
          <div class="studio-card-head">
            <h3>教师资料</h3>
            <span>{{ profile?.id ? '已创建教师身份' : '创建后即可开课' }}</span>
          </div>
          <div class="form-grid">
            <label>展示名称<input v-model.trim="profileForm.displayName" required maxlength="80" /></label>
            <label>段位/资历<input v-model.trim="profileForm.rankLevel" maxlength="40" /></label>
            <label>擅长方向<input v-model.trim="profileForm.specialties" maxlength="255" /></label>
            <label>联系方式<input v-model.trim="profileForm.contactInfo" maxlength="120" /></label>
          </div>
          <label>教师介绍<textarea v-model.trim="profileForm.bio" rows="5" maxlength="2000"></textarea></label>
          <el-checkbox v-model="profileForm.published">公开展示教师资料</el-checkbox>
          <div class="form-actions">
            <el-button type="primary" native-type="submit">保存资料</el-button>
          </div>
        </form>
      </el-tab-pane>

      <el-tab-pane label="课程与课件" name="courses">
        <section class="studio-grid">
          <form class="studio-card studio-form" @submit.prevent="saveCourse">
            <div class="studio-card-head">
              <h3>{{ editingCourseId ? '编辑课程' : '开设课程' }}</h3>
              <span>上架后普通用户可报名</span>
            </div>
            <label>课程标题<input v-model.trim="courseForm.title" required maxlength="120" /></label>
            <label>课程摘要<input v-model.trim="courseForm.summary" required maxlength="255" /></label>
            <label>课程介绍<textarea v-model.trim="courseForm.description" rows="5" maxlength="4000"></textarea></label>
            <div class="form-grid">
              <label>是否收费
                <select v-model="courseForm.isPaid">
                  <option :value="false">免费</option>
                  <option :value="true">收费</option>
                </select>
              </label>
              <label>价格（元）<input v-model.number="courseForm.priceYuan" type="number" min="0.01" max="9999.99" step="0.01" :disabled="!courseForm.isPaid" /></label>
              <label>容量<input v-model.number="courseForm.capacity" type="number" min="1" max="9999" /></label>
              <label>开始日期<input v-model.trim="courseForm.startDate" type="date" /></label>
              <label>结束日期<input v-model.trim="courseForm.endDate" type="date" /></label>
            </div>
            <el-checkbox v-model="courseForm.published">立即上架招生</el-checkbox>
            <div class="form-actions">
              <el-button plain @click="resetCourseForm">清空</el-button>
              <el-button type="primary" native-type="submit">{{ editingCourseId ? '保存课程' : '创建课程' }}</el-button>
            </div>
          </form>

          <section class="studio-card">
            <div class="studio-card-head">
              <h3>我的课程</h3>
              <span>{{ courses.length }} 门</span>
            </div>
            <article v-for="course in courses" :key="course.id" class="studio-course-row">
              <div>
                <strong>{{ course.title }}</strong>
                <span>{{ course.published ? '已上架' : '草稿' }} · {{ course.enrolledCount }}/{{ course.capacity }} 人</span>
              </div>
              <div>
                <el-button size="small" plain @click="editCourse(course)">编辑</el-button>
                <el-button size="small" plain @click="openCourseStudents(course)">查看学生</el-button>
                <el-button size="small" type="primary" plain @click="prepareMaterial(course)">上传课件</el-button>
              </div>
              <div v-if="course.materials?.length" class="studio-material-row">
                <div v-for="material in course.materials" :key="material.id" class="material-download-row">
                  <a
                    :href="teacherMaterialViewUrl(material)"
                    target="_blank"
                    rel="noreferrer"
                    @click="openMaterialPreview(material, $event)"
                  >
                    {{ material.materialType === 'VIDEO' ? '视频' : '文档' }} · {{ material.title }}
                  </a>
                  <a :href="teacherMaterialDownloadUrl(material)" rel="noreferrer">下载</a>
                </div>
              </div>
            </article>
            <div v-if="courses.length === 0" class="teacher-empty">暂无课程</div>
          </section>
        </section>

        <el-dialog
          v-model="materialDialogVisible"
          :title="`上传课件：${materialCourse?.title || ''}`"
          width="640px"
          destroy-on-close
          @closed="resetMaterialDialog"
        >
          <form class="studio-form material-dialog-form" @submit.prevent="uploadMaterial">
            <p class="dialog-helper">发布后课程内学生可在课程详情查看。</p>
            <div class="form-grid">
              <label>资料类型
                <select v-model="materialForm.materialType">
                  <option value="VIDEO">视频</option>
                  <option value="DOCUMENT">PDF / MD 文档</option>
                </select>
              </label>
              <label>资料标题<input v-model.trim="materialForm.title" required maxlength="120" /></label>
              <label>排序<input v-model.number="materialForm.sortOrder" type="number" /></label>
              <label>文件<input type="file" :accept="materialForm.materialType === 'VIDEO' ? 'video/*' : 'application/pdf,text/markdown,.pdf,.md'" required @change="onMaterialFile" /></label>
            </div>
            <label>资料说明<input v-model.trim="materialForm.description" maxlength="500" /></label>
            <el-checkbox v-model="materialForm.published">发布给本课程学生</el-checkbox>
            <div class="form-actions">
              <el-button plain @click="materialDialogVisible = false">取消</el-button>
              <el-button type="primary" native-type="submit">上传课件</el-button>
            </div>
          </form>
        </el-dialog>
      </el-tab-pane>

      <el-tab-pane label="学生管理" name="students">
        <section class="student-manage-grid">
          <form class="studio-card studio-form" @submit.prevent="saveStudent">
            <div class="studio-card-head">
              <h3>添加学生</h3>
              <span>绑定课程后会同步授权课件访问</span>
            </div>
            <label>学生用户 ID<input v-model.trim="studentForm.studentId" required /></label>
            <label>所属课程
              <select v-model="studentForm.courseId">
                <option value="">不绑定课程</option>
                <option v-for="course in courses" :key="course.id" :value="course.id">{{ course.title }}</option>
              </select>
            </label>
            <label>备注<input v-model.trim="studentForm.remark" maxlength="255" /></label>
            <div class="form-actions">
              <el-button type="primary" native-type="submit">保存学生</el-button>
            </div>
          </form>
        </section>
      </el-tab-pane>

      <el-tab-pane label="直播教学" name="live">
        <section class="studio-grid">
          <form class="studio-card studio-form" @submit.prevent="saveLive">
            <div class="studio-card-head">
              <h3>{{ editingLiveId ? '编辑直播' : '发起直播教学' }}</h3>
              <span>填写直播地址和计划时间</span>
            </div>
            <label>直播标题<input v-model.trim="liveForm.title" required maxlength="120" /></label>
            <label>关联课程
              <select v-model="liveForm.courseId">
                <option value="">不关联课程</option>
                <option v-for="course in courses" :key="course.id" :value="course.id">{{ course.title }}</option>
              </select>
            </label>
            <label>直播地址<input v-model.trim="liveForm.liveUrl" maxlength="500" placeholder="留空使用系统内直播间" /></label>
            <div class="form-grid">
              <label>开始时间<input v-model="liveForm.scheduledStart" type="datetime-local" /></label>
              <label>结束时间<input v-model="liveForm.scheduledEnd" type="datetime-local" /></label>
              <label>状态
                <select v-model="liveForm.status">
                  <option value="SCHEDULED">已排期</option>
                  <option value="LIVE">直播中</option>
                  <option value="ENDED">已结束</option>
                </select>
              </label>
            </div>
            <label>说明<input v-model.trim="liveForm.description" maxlength="500" /></label>
            <div class="form-actions">
              <el-button plain @click="resetLiveForm">清空</el-button>
              <el-button type="primary" native-type="submit">{{ editingLiveId ? '保存直播' : '创建直播' }}</el-button>
            </div>
          </form>

          <section class="studio-card">
            <div class="studio-card-head">
              <h3>直播列表</h3>
              <span>{{ liveSessions.length }} 场</span>
            </div>
            <article v-for="live in liveSessions" :key="live.id" class="studio-live-row">
              <div>
                <strong>{{ live.title }}</strong>
                <span>{{ live.courseTitle }} · {{ live.status }} · {{ formatDateTime(live.scheduledStart) }}</span>
              </div>
              <div>
                <el-button size="small" plain @click="editLive(live)">编辑</el-button>
                <el-button size="small" type="primary" plain @click="openLive(live)">打开</el-button>
              </div>
            </article>
            <div v-if="liveSessions.length === 0" class="teacher-empty">暂无直播安排</div>
          </section>
        </section>
      </el-tab-pane>
    </el-tabs>

    <section
      v-if="studentDialogVisible"
      class="floating-student-dialog"
      role="dialog"
      aria-label="课程学生列表"
      :style="studentDialogStyle"
    >
      <header class="floating-dialog-head" @mousedown="startStudentDialogDrag" @touchstart.prevent="startStudentDialogDrag">
        <div class="dialog-title">
          <span>课程学生</span>
          <strong>{{ viewingStudentCourse?.title || '学生列表' }}</strong>
        </div>
        <el-button size="small" plain @click="studentDialogVisible = false">关闭</el-button>
      </header>
      <section class="course-student-panel dialog-student-panel">
        <div class="course-student-head">
          <div>
            <strong>{{ viewingCourseStudents.length }} 名学生</strong>
          </div>
        </div>
        <article v-for="student in viewingCourseStudents" :key="student.id" class="studio-student-row">
          <div>
            <strong>{{ student.studentName }}</strong>
            <span>{{ formatStudentStatus(student.status) }} · {{ student.remark || '无备注' }}</span>
            <small class="student-detail-meta">
              ID：{{ student.studentId }} · Lv.{{ student.studentLevel || 0 }} · {{ student.studentExp || 0 }} EXP ·
              {{ student.studentEnabled ? '账号启用' : '账号停用' }} · 加入：{{ formatDateTime(student.createdAt) }}
            </small>
          </div>
          <el-button size="small" type="danger" plain @click="removeStudent(student)">移除</el-button>
        </article>
        <div v-if="viewingCourseStudents.length === 0" class="teacher-empty">该课程暂无学生</div>
      </section>
    </section>

    <TeacherMaterialMarkdownPreview v-model="markdownPreviewVisible" :material="previewMaterial" />
  </section>
</template>

<script setup>
import "../styles/teacher.css";
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import TeacherMaterialMarkdownPreview from "../components/TeacherMaterialMarkdownPreview.vue";
import {
  createTeacherCourse,
  createTeacherLiveSession,
  deleteTeacherStudent,
  getMyTeacherProfile,
  listMyTeacherCourses,
  listMyTeacherLiveSessions,
  listMyTeacherStudents,
  saveMyTeacherProfile,
  saveTeacherStudent,
  isMarkdownMaterial,
  teacherLiveRoomUrl,
  teacherMaterialDownloadUrl,
  teacherMaterialViewUrl,
  updateTeacherCourse,
  updateTeacherLiveSession,
  uploadTeacherMaterial
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const canUseTeacherStudio = computed(() => props.currentUser?.isTeacher && props.currentUser?.enabled !== false);

const activeTab = ref("profile");
const profile = ref(null);
const courses = ref([]);
const students = ref([]);
const liveSessions = ref([]);
const editingCourseId = ref("");
const editingLiveId = ref("");
const materialCourse = ref(null);
const materialDialogVisible = ref(false);
const markdownPreviewVisible = ref(false);
const previewMaterial = ref(null);
const viewingStudentCourseId = ref("");
const studentDialogVisible = ref(false);
const studentDialogPosition = reactive({ x: 0, y: 0, initialized: false });
const studentDialogDrag = reactive({ active: false, offsetX: 0, offsetY: 0 });

const viewingStudentCourse = computed(() =>
  courses.value.find((course) => course.id === viewingStudentCourseId.value) || null
);

const viewingCourseStudents = computed(() => courseStudents(viewingStudentCourseId.value));

const studentDialogStyle = computed(() => {
  if (!studentDialogPosition.initialized) {
    return {};
  }
  return {
    left: `${studentDialogPosition.x}px`,
    top: `${studentDialogPosition.y}px`,
    right: "auto",
    bottom: "auto"
  };
});

const profileForm = reactive({
  displayName: "",
  bio: "",
  specialties: "",
  rankLevel: "",
  contactInfo: "",
  published: true
});

const courseForm = reactive({
  title: "",
  summary: "",
  description: "",
  isPaid: false,
  priceYuan: 0,
  capacity: 50,
  published: false,
  startDate: "",
  endDate: ""
});

const materialForm = reactive({
  materialType: "VIDEO",
  title: "",
  description: "",
  sortOrder: 0,
  published: true,
  file: null
});

const studentForm = reactive({
  studentId: "",
  courseId: "",
  remark: "",
  status: "ACTIVE"
});

const liveForm = reactive({
  courseId: "",
  title: "",
  description: "",
  liveUrl: "",
  scheduledStart: "",
  scheduledEnd: "",
  status: "SCHEDULED"
});

onMounted(loadAll);

onBeforeUnmount(() => {
  stopStudentDialogDrag();
});

watch(
  () => canUseTeacherStudio.value,
  (enabled) => {
    if (enabled && !profile.value && courses.value.length === 0) {
      loadAll();
    }
  }
);

async function loadAll() {
  if (!canUseTeacherStudio.value) return;
  await loadProfile();
  await Promise.all([loadCourses(), loadStudents(), loadLiveSessions()]);
}

async function loadProfile() {
  try {
    profile.value = await getMyTeacherProfile();
    if (profile.value) {
      Object.assign(profileForm, {
        displayName: profile.value.displayName || "",
        bio: profile.value.bio || "",
        specialties: profile.value.specialties || "",
        rankLevel: profile.value.rankLevel || "",
        contactInfo: profile.value.contactInfo || "",
        published: profile.value.published !== false
      });
    }
  } catch {
    profile.value = null;
  }
}

async function loadCourses() {
  try {
    courses.value = await listMyTeacherCourses();
  } catch {
    courses.value = [];
  }
}

async function loadStudents() {
  try {
    students.value = await listMyTeacherStudents();
  } catch {
    students.value = [];
  }
}

async function loadLiveSessions() {
  try {
    liveSessions.value = await listMyTeacherLiveSessions();
  } catch {
    liveSessions.value = [];
  }
}

async function saveProfile() {
  try {
    profile.value = await saveMyTeacherProfile(profileForm);
    ElMessage.success("教师资料已保存");
    await loadAll();
  } catch (error) {
    ElMessage.error(error.message);
  }
}

async function saveCourse() {
  try {
    const payload = {
      title: courseForm.title,
      summary: courseForm.summary,
      description: courseForm.description,
      priceFen: courseForm.isPaid ? yuanToFen(courseForm.priceYuan) : 0,
      capacity: courseForm.capacity,
      published: courseForm.published,
      startDate: courseForm.startDate,
      endDate: courseForm.endDate
    };
    if (editingCourseId.value) {
      await updateTeacherCourse(editingCourseId.value, payload);
      ElMessage.success("课程已更新");
    } else {
      await createTeacherCourse(payload);
      ElMessage.success("课程已创建");
    }
    resetCourseForm();
    await loadCourses();
  } catch (error) {
    ElMessage.error(error.message);
  }
}

function editCourse(course) {
  editingCourseId.value = course.id;
  Object.assign(courseForm, {
    title: course.title,
    summary: course.summary,
    description: course.description || "",
    isPaid: Number(course.priceFen || 0) > 0,
    priceYuan: fenToYuan(course.priceFen),
    capacity: course.capacity || 50,
    published: course.published,
    startDate: course.startDate || "",
    endDate: course.endDate || ""
  });
}

function resetCourseForm() {
  editingCourseId.value = "";
  Object.assign(courseForm, {
    title: "",
    summary: "",
    description: "",
    isPaid: false,
    priceYuan: 0,
    capacity: 50,
    published: false,
    startDate: "",
    endDate: ""
  });
}

function prepareMaterial(course) {
  materialCourse.value = course;
  resetMaterialForm();
  materialDialogVisible.value = true;
}

function onMaterialFile(event) {
  materialForm.file = event.target.files?.[0] || null;
}

function openMaterialPreview(material, event) {
  if (!isMarkdownMaterial(material)) {
    return;
  }
  event.preventDefault();
  previewMaterial.value = material;
  markdownPreviewVisible.value = true;
}

function resetMaterialForm() {
  Object.assign(materialForm, {
    materialType: "VIDEO",
    title: "",
    description: "",
    sortOrder: 0,
    published: true,
    file: null
  });
}

function resetMaterialDialog() {
  materialCourse.value = null;
  resetMaterialForm();
}

async function uploadMaterial() {
  if (!materialCourse.value || !materialForm.file) {
    ElMessage.error("请选择课程和文件");
    return;
  }
  try {
    await uploadTeacherMaterial(materialCourse.value.id, materialForm);
    ElMessage.success("课件已上传");
    materialDialogVisible.value = false;
    await loadCourses();
  } catch (error) {
    ElMessage.error(error.message);
  }
}

async function saveStudent() {
  try {
    await saveTeacherStudent(studentForm);
    ElMessage.success("学生已保存");
    Object.assign(studentForm, { studentId: "", courseId: viewingStudentCourseId.value, remark: "", status: "ACTIVE" });
    await Promise.all([loadStudents(), loadCourses()]);
  } catch (error) {
    ElMessage.error(error.message);
  }
}

async function removeStudent(student) {
  try {
    await ElMessageBox.confirm(`确认移除 ${student.studentName}？`, "移除学生", { type: "warning" });
    await deleteTeacherStudent(student.id);
    ElMessage.success("学生已移除");
    await Promise.all([loadStudents(), loadCourses()]);
  } catch (error) {
    if (error !== "cancel") {
      ElMessage.error(error.message || "操作已取消");
    }
  }
}

function openCourseStudents(course) {
  viewingStudentCourseId.value = course.id;
  studentForm.courseId = viewingStudentCourseId.value;
  studentDialogVisible.value = true;
  nextTick(() => {
    ensureStudentDialogPosition();
  });
}

function courseStudents(courseId) {
  if (!courseId) {
    return [];
  }
  return students.value.filter((student) => student.courseId === courseId);
}

function startStudentDialogDrag(event) {
  if (event.target?.closest?.("button")) {
    return;
  }
  const point = dragPoint(event);
  if (!point) {
    return;
  }
  const dialog = document.querySelector(".floating-student-dialog");
  if (!dialog) {
    return;
  }
  const rect = dialog.getBoundingClientRect();
  studentDialogDrag.active = true;
  studentDialogDrag.offsetX = point.clientX - rect.left;
  studentDialogDrag.offsetY = point.clientY - rect.top;
  studentDialogPosition.x = rect.left;
  studentDialogPosition.y = rect.top;
  studentDialogPosition.initialized = true;
  window.addEventListener("mousemove", moveStudentDialog);
  window.addEventListener("mouseup", stopStudentDialogDrag);
  window.addEventListener("touchmove", moveStudentDialog, { passive: false });
  window.addEventListener("touchend", stopStudentDialogDrag);
}

function moveStudentDialog(event) {
  if (!studentDialogDrag.active) {
    return;
  }
  event.preventDefault?.();
  const point = dragPoint(event);
  if (!point) {
    return;
  }
  setStudentDialogPosition(point.clientX - studentDialogDrag.offsetX, point.clientY - studentDialogDrag.offsetY);
}

function stopStudentDialogDrag() {
  studentDialogDrag.active = false;
  window.removeEventListener("mousemove", moveStudentDialog);
  window.removeEventListener("mouseup", stopStudentDialogDrag);
  window.removeEventListener("touchmove", moveStudentDialog);
  window.removeEventListener("touchend", stopStudentDialogDrag);
}

function ensureStudentDialogPosition() {
  const dialog = document.querySelector(".floating-student-dialog");
  if (!dialog || studentDialogPosition.initialized) {
    return;
  }
  const rect = dialog.getBoundingClientRect();
  setStudentDialogPosition(window.innerWidth - rect.width - 36, window.innerHeight - rect.height - 36);
  studentDialogPosition.initialized = true;
}

function setStudentDialogPosition(x, y) {
  const dialog = document.querySelector(".floating-student-dialog");
  const width = dialog?.offsetWidth || Math.min(680, window.innerWidth - 32);
  const height = dialog?.offsetHeight || Math.min(620, window.innerHeight - 48);
  studentDialogPosition.x = Math.min(Math.max(8, x), Math.max(8, window.innerWidth - width - 8));
  studentDialogPosition.y = Math.min(Math.max(8, y), Math.max(8, window.innerHeight - height - 8));
}

function dragPoint(event) {
  return event.touches?.[0] || event.changedTouches?.[0] || event;
}

async function saveLive() {
  try {
    if (editingLiveId.value) {
      await updateTeacherLiveSession(editingLiveId.value, liveForm);
      ElMessage.success("直播已更新");
    } else {
      await createTeacherLiveSession(liveForm);
      ElMessage.success("直播已创建");
    }
    resetLiveForm();
    await loadLiveSessions();
  } catch (error) {
    ElMessage.error(error.message);
  }
}

function editLive(live) {
  editingLiveId.value = live.id;
  Object.assign(liveForm, {
    courseId: live.courseId || "",
    title: live.title,
    description: live.description || "",
    liveUrl: live.liveUrl,
    scheduledStart: toLocalInput(live.scheduledStart),
    scheduledEnd: toLocalInput(live.scheduledEnd),
    status: live.status || "SCHEDULED"
  });
}

function resetLiveForm() {
  editingLiveId.value = "";
  Object.assign(liveForm, {
    courseId: "",
    title: "",
    description: "",
    liveUrl: "",
    scheduledStart: "",
    scheduledEnd: "",
    status: "SCHEDULED"
  });
}

function openLive(live) {
  window.open(teacherLiveRoomUrl(live), "_blank", "noopener,noreferrer");
}

function formatDateTime(value) {
  if (!value) return "待定";
  return String(value).replace("T", " ").slice(0, 16);
}

function formatStudentStatus(status) {
  return status === "ACTIVE" ? "在读" : "已停用";
}

function yuanToFen(value) {
  return Math.max(0, Math.round(Number(value || 0) * 100));
}

function fenToYuan(value) {
  const fen = Number(value || 0);
  return fen > 0 ? Number((fen / 100).toFixed(2)) : 0;
}

function toLocalInput(value) {
  if (!value) return "";
  return String(value).replace("T", " ").slice(0, 16).replace(" ", "T");
}
</script>
