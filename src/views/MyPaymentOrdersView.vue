<template>
  <section class="payment-orders-workspace">
    <header class="topbar">
      <div>
        <h2>我的订单</h2>
        <p>查看当前账号购买学习资源产生的支付订单和支付状态。</p>
      </div>
      <el-button :icon="Refresh" plain :loading="loading" @click="loadOrders">刷新</el-button>
    </header>

    <section class="panel payment-orders-panel">
      <div class="payment-order-help">
        <strong>支付后资源未开通？</strong>
        <span>请先点击“同步状态”。如果仍未开通，请联系管理员，并发送付款截图和本页订单截图，管理员核对后可人工开通资源。</span>
      </div>

      <div class="payment-orders-summary">
        <div>
          <span>订单数</span>
          <strong>{{ orders.length }}</strong>
        </div>
        <div>
          <span>已支付</span>
          <strong>{{ paidCount }}</strong>
        </div>
        <div>
          <span>待支付</span>
          <strong>{{ notPayCount }}</strong>
        </div>
      </div>

      <div v-if="loading" class="empty-state">订单加载中...</div>
      <div v-else-if="!orders.length" class="empty-state">暂无支付订单。</div>
      <div v-else class="payment-order-list">
        <article v-for="order in orders" :key="order.id" class="payment-order-card">
          <div class="payment-order-main">
            <div>
              <span>{{ resourceTypeText(order.resourceType) }}</span>
              <h3>{{ order.subject || "学习资源订单" }}</h3>
              <p>{{ order.outTradeNo }}</p>
            </div>
            <el-tag :type="statusType(order.status)" effect="plain">{{ statusText(order.status) }}</el-tag>
          </div>

          <div class="payment-order-meta">
            <span>{{ money(order.amountFen) }}</span>
            <span>创建 {{ formatDateTime(order.createdAt) }}</span>
            <span>支付 {{ formatDateTime(order.paidAt) }}</span>
            <span>权益 {{ order.resourceGranted ? "已开通" : "未开通" }}</span>
          </div>

          <div class="payment-order-actions">
            <span>{{ supportText(order) }}</span>
            <span class="payment-order-action-buttons">
              <el-button size="small" plain :loading="syncingId === order.id" @click="syncOrder(order)">同步状态</el-button>
              <el-button
                v-if="needsAdminSupport(order)"
                size="small"
                type="primary"
                plain
                :icon="Service"
                @click="contactAdmin(order)"
              >
                联系管理员
              </el-button>
            </span>
          </div>
        </article>
      </div>
    </section>
  </section>
</template>

<script setup>
import "../styles/payment-orders.css";
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { Refresh, Service } from "@element-plus/icons-vue";
import { getPaymentOrder, listMyPaymentOrders } from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const loading = ref(false);
const syncingId = ref("");
const orders = ref([]);
const router = useRouter();

const paidCount = computed(() => orders.value.filter((order) => order.status === "PAID").length);
const notPayCount = computed(() => orders.value.filter((order) => order.status === "NOTPAY").length);

onMounted(loadOrders);

watch(
  () => props.currentUser?.id,
  () => loadOrders()
);

async function loadOrders() {
  if (!props.currentUser) {
    orders.value = [];
    return;
  }
  loading.value = true;
  try {
    orders.value = await listMyPaymentOrders();
  } finally {
    loading.value = false;
  }
}

async function syncOrder(order) {
  syncingId.value = order.id;
  try {
    const latest = await getPaymentOrder(order.id);
    orders.value = orders.value.map((item) => (item.id === latest.id ? latest : item));
  } finally {
    syncingId.value = "";
  }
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

function needsAdminSupport(order) {
  return Boolean(order?.id && !order.resourceGranted);
}

function contactAdmin(order) {
  router.push({
    path: "/chats",
    query: {
      admin: "1",
      orderId: order.id,
      outTradeNo: order.outTradeNo || "",
      subject: order.subject || "学习资源订单",
      amount: money(order.amountFen),
      status: statusText(order.status),
      resourceType: resourceTypeText(order.resourceType),
      resourceId: order.resourceId || ""
    }
  });
}

function supportText(order) {
  if (order.resourceGranted) return "资源已开通，可返回资源页面使用";
  if (order.status === "PAID") return "已支付但资源未开通，请同步状态或联系管理员";
  if (order.status === "PAYERROR") return "支付异常，请发送付款截图和订单截图给管理员核对";
  return order.transactionId ? `平台流水 ${order.transactionId}` : "暂无平台流水";
}
</script>
