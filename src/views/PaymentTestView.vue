<template>
  <section class="payment-test-page">
    <section class="payment-test-toolbar">
      <div>
        <span class="payment-test-kicker">Wechat Pay Native</span>
        <h2>微信扫码支付验证</h2>
        <p>独立验证页，仅用于创建 Native 支付订单、展示二维码并轮询支付状态。</p>
      </div>
      <el-tag :type="statusTagType" effect="dark">{{ statusLabel }}</el-tag>
    </section>

    <section class="payment-test-grid">
      <form class="payment-test-form" @submit.prevent="createOrder">
        <label>
          商品名称
          <input v-model.trim="form.subject" maxlength="80" placeholder="如：高级课程试看包" />
        </label>
        <label>
          支付金额
          <div class="amount-row">
            <input v-model.number="form.amountYuan" type="number" min="0.01" max="9999.99" step="0.01" />
            <span>元</span>
          </div>
        </label>
        <label>
          资源类型
          <select v-model="form.resourceType">
            <option value="TEST">测试</option>
            <option value="VIDEO">视频</option>
            <option value="DOCUMENT">文档</option>
            <option value="FAMOUS_GAME">名局棋谱</option>
          </select>
        </label>
        <label>
          资源ID
          <input v-model.trim="form.resourceId" maxlength="64" placeholder="验证页可留空" />
        </label>
        <el-button native-type="submit" type="primary" :loading="loading">
          生成支付二维码
        </el-button>
        <p v-if="message" class="payment-message">{{ message }}</p>
      </form>

      <section class="payment-test-result">
        <div class="qr-frame">
          <canvas ref="qrCanvas" width="260" height="260" aria-label="微信支付二维码"></canvas>
          <div v-if="!order?.codeUrl" class="qr-placeholder">等待生成二维码</div>
        </div>
        <dl class="payment-order-meta">
          <div>
            <dt>订单号</dt>
            <dd>{{ order?.outTradeNo || "-" }}</dd>
          </div>
          <div>
            <dt>金额</dt>
            <dd>{{ amountText }}</dd>
          </div>
          <div>
            <dt>过期时间</dt>
            <dd>{{ formatTime(order?.expiresAt) }}</dd>
          </div>
          <div>
            <dt>微信订单号</dt>
            <dd>{{ order?.transactionId || "-" }}</dd>
          </div>
        </dl>
        <el-button v-if="order?.id" plain :loading="polling" @click="refreshOrder">
          手动刷新状态
        </el-button>
      </section>
    </section>
  </section>
</template>

<script setup>
import "../styles/payment-test.css";
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import QRCode from "qrcode";
import { createWechatNativePaymentOrder, getPaymentOrder } from "../api";

const qrCanvas = ref(null);
const loading = ref(false);
const polling = ref(false);
const message = ref("");
const order = ref(null);
let timer = 0;

const form = ref({
  subject: "围棋学习资源支付验证",
  amountYuan: 0.01,
  resourceType: "TEST",
  resourceId: ""
});

const statusLabel = computed(() => {
  const status = order.value?.status;
  if (status === "PAID") return "已支付";
  if (status === "CLOSED") return "已关闭";
  if (status === "PAYERROR") return "支付异常";
  return order.value?.id ? "待支付" : "未创建";
});

const statusTagType = computed(() => {
  const status = order.value?.status;
  if (status === "PAID") return "success";
  if (status === "CLOSED") return "info";
  if (status === "PAYERROR") return "danger";
  return "warning";
});

const amountText = computed(() => {
  if (!order.value) return "-";
  return `¥${(order.value.amountFen / 100).toFixed(2)}`;
});

async function createOrder() {
  const amountFen = Math.round(Number(form.value.amountYuan || 0) * 100);
  if (!form.value.subject || amountFen < 1) {
    message.value = "请填写商品名称，并保证金额不小于0.01元";
    return;
  }
  loading.value = true;
  message.value = "";
  stopPolling();
  try {
    order.value = await createWechatNativePaymentOrder({
      subject: form.value.subject,
      amountFen,
      resourceType: form.value.resourceType || "TEST",
      resourceId: form.value.resourceId || null
    });
    await renderQrCode();
    startPolling();
  } catch (error) {
    order.value = null;
    clearQrCode();
    message.value = error.message || "生成支付订单失败";
  } finally {
    loading.value = false;
  }
}

async function refreshOrder() {
  if (!order.value?.id || polling.value) return;
  polling.value = true;
  try {
    order.value = await getPaymentOrder(order.value.id);
    await renderQrCode();
    if (["PAID", "CLOSED", "PAYERROR"].includes(order.value.status)) {
      stopPolling();
    }
  } catch (error) {
    message.value = error.message || "查询订单状态失败";
  } finally {
    polling.value = false;
  }
}

function startPolling() {
  timer = window.setInterval(refreshOrder, 3000);
}

function stopPolling() {
  if (timer) {
    window.clearInterval(timer);
    timer = 0;
  }
}

async function renderQrCode() {
  await nextTick();
  if (!qrCanvas.value || !order.value?.codeUrl) return;
  await QRCode.toCanvas(qrCanvas.value, order.value.codeUrl, {
    width: 260,
    margin: 1,
    color: {
      dark: "#172320",
      light: "#ffffff"
    }
  });
}

function clearQrCode() {
  const canvas = qrCanvas.value;
  if (!canvas) return;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
}

function formatTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString();
}

onBeforeUnmount(stopPolling);
</script>
