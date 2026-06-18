<template>
  <section class="admin-moderation-workspace">
    <header class="topbar">
      <div>
        <h2>运营审核</h2>
        <p>处理社区举报、用户封禁和后台操作审计。</p>
      </div>
      <div class="moderation-toolbar">
        <el-select v-model="status" style="width: 140px" @change="loadReports">
          <el-option label="全部" value="ALL" />
          <el-option label="待处理" value="PENDING" />
          <el-option label="已处理" value="RESOLVED" />
          <el-option label="已驳回" value="REJECTED" />
        </el-select>
        <el-button :icon="Refresh" plain :loading="loading" @click="loadAll">刷新</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有运营审核权限。</div>

    <section v-else class="moderation-layout">
      <section class="panel">
        <h2>举报处理</h2>
        <div v-if="!reports.length" class="empty-state">暂无举报。</div>
        <div v-for="report in reports" :key="report.id" class="moderation-report">
          <div>
            <strong>{{ report.targetType }} · {{ report.targetId }}</strong>
            <span>{{ report.reason }}</span>
            <small>举报人 {{ report.reporterId }} · {{ formatDate(report.createdAt) }}</small>
          </div>
          <el-tag :type="report.status === 'PENDING' ? 'warning' : report.status === 'RESOLVED' ? 'success' : 'info'" effect="plain">
            {{ report.status }}
          </el-tag>
          <div class="moderation-actions">
            <el-button size="small" type="success" plain :disabled="report.status !== 'PENDING'" @click="resolve(report)">处理</el-button>
            <el-button size="small" plain :disabled="report.status !== 'PENDING'" @click="reject(report)">驳回</el-button>
            <el-button size="small" type="danger" plain @click="banReporter(report)">封禁举报人</el-button>
          </div>
        </div>
      </section>

      <section class="panel">
        <h2>操作审计</h2>
        <div v-if="!auditLogs.length" class="empty-state">暂无审计记录。</div>
        <div v-for="log in auditLogs" :key="log.id" class="audit-row">
          <strong>{{ log.action }}</strong>
          <span>{{ log.targetType }} · {{ log.targetId }}</span>
          <small>{{ log.actorId }} · {{ formatDate(log.createdAt) }}</small>
        </div>
      </section>
    </section>
  </section>
</template>

<script setup>
import "../styles/admin-moderation.css";
import { onMounted, ref } from "vue";
import { Refresh } from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  banModerationUser,
  listAuditLogs,
  listModerationReports,
  rejectModerationReport,
  resolveModerationReport
} from "../api";

defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const loading = ref(false);
const status = ref("PENDING");
const reports = ref([]);
const auditLogs = ref([]);

onMounted(loadAll);

async function loadAll() {
  loading.value = true;
  try {
    await Promise.all([loadReports(), loadAuditLogs()]);
  } finally {
    loading.value = false;
  }
}

async function loadReports() {
  reports.value = await listModerationReports({ status: status.value });
}

async function loadAuditLogs() {
  auditLogs.value = await listAuditLogs();
}

async function resolve(report) {
  const latest = await resolveModerationReport(report.id, { remark: "内容已处理" });
  replaceReport(latest);
  await loadAuditLogs();
}

async function reject(report) {
  const latest = await rejectModerationReport(report.id, { remark: "举报不成立" });
  replaceReport(latest);
  await loadAuditLogs();
}

async function banReporter(report) {
  try {
    await ElMessageBox.confirm(`确认封禁用户 ${report.reporterId}？`, "封禁用户", { type: "warning" });
  } catch {
    return;
  }
  await banModerationUser(report.reporterId, { remark: `由举报 ${report.id} 触发` });
  ElMessage.success("用户已封禁");
  await loadAuditLogs();
}

function replaceReport(latest) {
  reports.value = reports.value.map((item) => (item.id === latest.id ? latest : item));
}

function formatDate(value) {
  if (!value) return "-";
  return String(value).replace("T", " ").slice(0, 16);
}
</script>
