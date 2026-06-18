<template>
  <section class="payment-orders-workspace">
    <header class="topbar">
      <div>
        <h2>订单管理</h2>
        <p>管理员查看全部学习资源支付订单和当前状态。</p>
      </div>
      <div class="payment-order-toolbar">
        <el-select v-model="statusFilter" placeholder="订单状态" style="width: 140px" @change="loadOrders">
          <el-option label="全部状态" value="ALL" />
          <el-option label="待支付" value="NOTPAY" />
          <el-option label="已支付" value="PAID" />
          <el-option label="已关闭" value="CLOSED" />
          <el-option label="支付异常" value="PAYERROR" />
        </el-select>
        <el-button :icon="Refresh" plain :loading="loading" @click="loadOrders">刷新</el-button>
      </div>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有订单管理权限。</div>

    <section v-else class="panel payment-orders-panel">
      <div class="payment-order-help">
        <strong>人工开通说明</strong>
        <span>用户支付后若因回调、查单或网络异常未自动开通资源，可让用户提供付款截图和订单截图。管理员核对付款金额、商户订单号、用户和资源后，点击对应订单的“开通资源”。</span>
      </div>

      <div class="payment-orders-summary">
        <div>
          <span>订单数</span>
          <strong>{{ orders.length }}</strong>
        </div>
        <div>
          <span>已支付金额</span>
          <strong>{{ money(paidAmountFen) }}</strong>
        </div>
        <div>
          <span>待支付</span>
          <strong>{{ notPayCount }}</strong>
        </div>
      </div>

      <div v-if="loading" class="empty-state">订单加载中...</div>
      <div v-else-if="!orders.length" class="empty-state">暂无匹配订单。</div>
      <div v-else class="payment-order-table">
        <div class="payment-order-row payment-order-head">
          <span>订单</span>
          <span>用户</span>
          <span>资源</span>
          <span>金额</span>
          <span>状态</span>
          <span>权益</span>
          <span>创建时间</span>
          <span>操作</span>
        </div>
        <div v-for="order in orders" :key="order.id" class="payment-order-row">
          <span>
            <strong>{{ order.subject || "学习资源订单" }}</strong>
            <small>{{ order.outTradeNo }}</small>
          </span>
          <span class="payment-order-user">
            <strong>{{ order.userName || "未知用户" }}</strong>
            <small>ID: {{ order.userId || "-" }}</small>
          </span>
          <span>
            <strong>{{ resourceTypeText(order.resourceType) }}</strong>
            <small>{{ order.resourceId || "无资源ID" }}</small>
          </span>
          <span>{{ money(order.amountFen) }}</span>
          <span><el-tag :type="statusType(order.status)" effect="plain">{{ statusText(order.status) }}</el-tag></span>
          <span>
            <el-tag :type="order.resourceGranted ? 'success' : 'info'" effect="plain">
              {{ order.resourceGranted ? "已开通" : "未开通" }}
            </el-tag>
          </span>
          <span>{{ formatDateTime(order.createdAt) }}</span>
          <span class="payment-order-actions-cell">
            <el-button size="small" plain :loading="syncingId === order.id" @click="syncOrder(order)">同步</el-button>
            <el-button size="small" type="success" plain @click="reconcileOrder(order)">对账</el-button>
            <el-button size="small" type="warning" plain :disabled="order.status !== 'PAID'" @click="refundOrder(order)">退款</el-button>
            <el-button size="small" type="danger" plain @click="markException(order)">异常</el-button>
            <el-button
              size="small"
              type="primary"
              plain
              :disabled="!canGrant(order)"
              :loading="grantingId === order.id"
              @click="grantResource(order)"
            >
              开通资源
            </el-button>
          </span>
        </div>
      </div>
    </section>
  </section>
</template>

<script setup>
import "../styles/payment-orders.css";
import { computed, onMounted, ref } from "vue";
import { Refresh } from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  grantAdminPaymentOrderResource,
  listAdminPaymentOrders,
  markAdminPaymentOrderException,
  reconcileAdminPaymentOrder,
  refundAdminPaymentOrder,
  syncAdminPaymentOrder
} from "../api";

defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const loading = ref(false);
const syncingId = ref("");
const grantingId = ref("");
const statusFilter = ref("ALL");
const orders = ref([]);

const paidAmountFen = computed(() =>
  orders.value.filter((order) => order.status === "PAID").reduce((sum, order) => sum + (order.amountFen || 0), 0)
);
const notPayCount = computed(() => orders.value.filter((order) => order.status === "NOTPAY").length);

onMounted(loadOrders);

async function loadOrders() {
  loading.value = true;
  try {
    orders.value = await listAdminPaymentOrders({ status: statusFilter.value });
  } finally {
    loading.value = false;
  }
}

async function syncOrder(order) {
  syncingId.value = order.id;
  try {
    const latest = await syncAdminPaymentOrder(order.id);
    orders.value = orders.value.map((item) => (item.id === latest.id ? latest : item));
  } finally {
    syncingId.value = "";
  }
}

async function reconcileOrder(order) {
  const latest = await reconcileAdminPaymentOrder(order.id, { remark: "后台人工对账确认" });
  orders.value = orders.value.map((item) => (item.id === latest.id ? latest : item));
  ElMessage.success("对账状态已更新");
}

async function refundOrder(order) {
  try {
    await ElMessageBox.confirm(`确认将订单 ${order.outTradeNo} 标记为已退款？`, "退款处理", { type: "warning" });
  } catch {
    return;
  }
  const latest = await refundAdminPaymentOrder(order.id, { remark: "后台人工退款处理" });
  orders.value = orders.value.map((item) => (item.id === latest.id ? latest : item));
  ElMessage.success("订单已标记退款");
}

async function markException(order) {
  const latest = await markAdminPaymentOrderException(order.id, { remark: "后台标记异常订单" });
  orders.value = orders.value.map((item) => (item.id === latest.id ? latest : item));
  ElMessage.success("订单已标记异常");
}

async function grantResource(order) {
  if (!canGrant(order)) return;
  try {
    await ElMessageBox.confirm(
      `确认已核对用户付款截图和订单截图，并为订单 ${order.outTradeNo} 手动开通资源？`,
      "人工开通资源",
      { type: "warning", confirmButtonText: "确认开通", cancelButtonText: "取消" }
    );
  } catch {
    return;
  }
  grantingId.value = order.id;
  try {
    const latest = await grantAdminPaymentOrderResource(order.id);
    orders.value = orders.value.map((item) => (item.id === latest.id ? latest : item));
    ElMessage.success("资源已开通");
  } catch (error) {
    ElMessage.error(error.message || "资源开通失败");
  } finally {
    grantingId.value = "";
  }
}

function canGrant(order) {
  return Boolean(order?.id && order.resourceType && order.resourceId && !order.resourceGranted);
}

function money(fen) {
  return `¥${((fen || 0) / 100).toFixed(2)}`;
}

function formatDateTime(value) {
  if (!value) return "未产生";
  return String(value).replace("T", " ").slice(0, 16);
}

function statusText(status) {
  return {
    NOTPAY: "待支付",
    PAID: "已支付",
    CLOSED: "已关闭",
    PAYERROR: "支付异常"
  }[status] || status || "未知";
}

function statusType(status) {
  return {
    NOTPAY: "warning",
    PAID: "success",
    CLOSED: "info",
    PAYERROR: "danger"
  }[status] || "info";
}

function resourceTypeText(type) {
  return {
    DOCUMENT: "文档资源",
    FAMOUS_GAME: "名局资源",
    COURSE: "教师课程",
    VIDEO_COLLECTION: "视频合集",
    ACTIVITY: "活动报名"
  }[type] || "学习资源";
}
</script>
