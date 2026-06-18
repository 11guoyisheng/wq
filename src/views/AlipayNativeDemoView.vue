<template>
  <section class="alipay-demo-page">
    <section class="alipay-demo-toolbar">
      <div>
        <span class="alipay-demo-kicker">Alipay Page Pay</span>
        <h2>支付宝电脑网站支付</h2>
        <p>创建电脑网站支付订单，并跳转到支付宝收银台完成付款。</p>
      </div>
      <el-tag :type="statusTagType" effect="dark">{{ statusLabel }}</el-tag>
    </section>

    <section class="alipay-demo-grid" :class="{ 'is-return-view': isReturnView }">
      <form class="alipay-demo-form" @submit.prevent="createOrder">
        <label>
          商品名称
          <input v-model.trim="form.subject" maxlength="80" placeholder="例如：围棋课程试看包" />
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
          跳转支付宝收银台
        </el-button>
        <p v-if="message" class="alipay-demo-message">{{ message }}</p>
      </form>

      <section ref="resultPanel" class="alipay-demo-result" tabindex="-1">
        <div class="alipay-page-pay-panel">
          <div class="alipay-brand-mark">支</div>
          <div>
            <strong>电脑网站支付</strong>
            <small>alipay.trade.page.pay / FAST_INSTANT_TRADE_PAY</small>
          </div>
        </div>

        <dl class="payment-order-meta">
          <div>
            <dt>订单号</dt>
            <dd>{{ order?.outTradeNo || returnOutTradeNo || "-" }}</dd>
          </div>
          <div>
            <dt>金额</dt>
            <dd>{{ amountText }}</dd>
          </div>
          <div>
            <dt>支付宝单号</dt>
            <dd>{{ order?.transactionId || "-" }}</dd>
          </div>
          <div>
            <dt>过期时间</dt>
            <dd>{{ formatTime(order?.expiresAt) }}</dd>
          </div>
          <div>
            <dt>交易状态</dt>
            <dd>{{ statusLabel }}</dd>
          </div>
        </dl>

        <div class="alipay-demo-actions">
          <el-button v-if="order?.id" plain :loading="polling" @click="refreshOrder">
            刷新状态
          </el-button>
          <el-button v-if="returnOutTradeNo && !order?.id" plain :loading="polling" @click="loadReturnedOrder">
            查询返回订单
          </el-button>
        </div>
      </section>
    </section>
  </section>
</template>

<script setup>
import "../styles/alipay-native-demo.css";
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { createAlipayPagePaymentOrder, getPaymentOrder, getPaymentOrderByOutTradeNo } from "../api";

const loading = ref(false);
const polling = ref(false);
const message = ref("");
const order = ref(null);
const returnOutTradeNo = ref("");
const resultPanel = ref(null);
let timer = 0;

const form = ref({
  subject: "围棋学习资源支付宝支付验证",
  amountYuan: 0.01,
  resourceType: "TEST",
  resourceId: ""
});

const statusLabel = computed(() => {
  const status = order.value?.status;
  if (status === "PAID") return "已支付";
  if (status === "CLOSED") return "已关闭";
  if (status === "PAYERROR") return "支付异常";
  return order.value?.id || returnOutTradeNo.value ? "待支付" : "未创建";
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

const isReturnView = computed(() => Boolean(returnOutTradeNo.value));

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
    order.value = await createAlipayPagePaymentOrder({
      subject: form.value.subject,
      amountFen,
      resourceType: form.value.resourceType || "TEST",
      resourceId: form.value.resourceId || null
    });
    if (!order.value?.paymentForm) {
      throw new Error("后端未返回支付宝支付表单");
    }
    submitAlipayForm(order.value.paymentForm);
  } catch (error) {
    message.value = error.message || "创建支付宝电脑网站支付订单失败";
  } finally {
    loading.value = false;
  }
}

async function refreshOrder() {
  if (!order.value?.id || polling.value) return;
  polling.value = true;
  try {
    order.value = await getPaymentOrder(order.value.id);
    if (["PAID", "CLOSED", "PAYERROR"].includes(order.value.status)) {
      stopPolling();
    }
  } catch (error) {
    message.value = error.message || "查询订单状态失败";
  } finally {
    polling.value = false;
  }
}

async function loadReturnedOrder() {
  if (!returnOutTradeNo.value || polling.value) return;
  polling.value = true;
  try {
    order.value = await getPaymentOrderByOutTradeNo(returnOutTradeNo.value);
    startPolling();
  } catch (error) {
    message.value = error.message || "查询支付宝返回订单失败，请稍后刷新";
  } finally {
    polling.value = false;
  }
}

async function focusResultPanel() {
  await nextTick();
  resultPanel.value?.scrollIntoView({ block: "start", inline: "nearest" });
  resultPanel.value?.focus({ preventScroll: true });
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

function startPolling() {
  stopPolling();
  if (order.value && ["PAID", "CLOSED", "PAYERROR"].includes(order.value.status)) {
    return;
  }
  timer = window.setInterval(refreshOrder, 3000);
}

function stopPolling() {
  if (timer) {
    window.clearInterval(timer);
    timer = 0;
  }
}

function formatTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString();
}

onMounted(() => {
  const search = new URLSearchParams(window.location.search);
  returnOutTradeNo.value = search.get("out_trade_no") || "";
  if (returnOutTradeNo.value) {
    focusResultPanel();
    loadReturnedOrder();
  }
});

onBeforeUnmount(stopPolling);
</script>
