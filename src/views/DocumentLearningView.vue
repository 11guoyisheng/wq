<template>
  <section class="document-workspace">
    <header class="topbar">
      <div>
        <h2>文档学习</h2>
        <p>在线阅读管理员发布的 PDF 学习资料。</p>
      </div>
      <el-button :icon="Refresh" plain @click="loadDocuments">刷新</el-button>
    </header>

    <section
      class="document-layout"
      :class="{
        'is-library': !selectedDocument,
        'is-reading': selectedDocument,
        'with-ai': selectedDocument && canReadSelectedDocument
      }"
    >
      <aside v-if="!selectedDocument" class="panel document-list-panel">
        <div class="document-search">
          <select v-model="selectedTypeId" @change="loadDocuments">
            <option value="">全部类型</option>
            <option v-for="type in documentTypes" :key="type.id" :value="type.id">{{ type.name }}</option>
          </select>
          <el-input v-model.trim="keyword" :prefix-icon="Search" placeholder="搜索文档标题或说明" clearable />
        </div>

        <div class="document-list">
          <button
            v-for="document in filteredDocuments"
            :key="document.id"
            type="button"
            class="document-list-item"
            @click="selectDocument(document)"
          >
            <strong>{{ truncateText(document.title) }}</strong>
            <span>{{ truncateText(document.description || "暂无说明") }}</span>
            <small>{{ document.typeName || "未分类" }} · {{ formatSize(document.sizeBytes) }} · {{ formatDate(document.updatedAt) }} · {{ priceText(document) }}</small>
          </button>
        </div>

        <div v-if="!filteredDocuments.length" class="empty-state">暂无可学习的文档。</div>
      </aside>

      <section class="panel document-viewer-panel" :class="{ hidden: !selectedDocument }">
        <template v-if="selectedDocument">
          <div class="document-viewer-head">
            <div>
              <el-button plain :icon="Back" class="document-back-button" @click="backToDocumentList">返回文档列表</el-button>
              <h2>{{ selectedDocument.title }}</h2>
              <p>{{ selectedDocument.description || "暂无说明" }}</p>
            </div>
            <div class="document-viewer-actions">
              <el-tag v-if="selectedDocument.paid" :type="canReadSelectedDocument ? 'success' : 'warning'" effect="plain">
                {{ canReadSelectedDocument ? "已购买" : priceText(selectedDocument) }}
              </el-tag>
              <el-tag v-else effect="plain">免费</el-tag>
              <el-tag effect="plain">{{ selectedDocument.typeName || "未分类" }}</el-tag>
              <el-tag effect="plain">{{ formatSize(selectedDocument.sizeBytes) }}</el-tag>
              <el-button
                v-if="!canReadSelectedDocument"
                type="primary"
                :loading="paying"
                @click="payForDocument(selectedDocument)"
              >
                支付宝支付 {{ priceText(selectedDocument) }}
              </el-button>
            </div>
          </div>

          <div v-if="!canReadSelectedDocument" class="document-paid-gate">
            <strong>该文档为付费内容</strong>
            <span>支付成功后即可在线阅读。</span>
            <el-button type="primary" :loading="paying" @click="payForDocument(selectedDocument)">
              支付宝支付 {{ priceText(selectedDocument) }}
            </el-button>
            <small>{{ paymentMessage }}</small>
          </div>

          <template v-else>
            <iframe
              class="document-frame"
              :src="documentViewUrl(selectedDocument)"
              :title="selectedDocument.title"
              @contextmenu.prevent
            ></iframe>
            <LearningComments
              :resource="selectedDocument"
              :current-user="currentUser"
              :load-fn="listDocumentComments"
              :create-fn="createDocumentComment"
            />
          </template>
        </template>
      </section>

      <aside v-if="selectedDocument && canReadSelectedDocument" class="panel document-ai-side">
        <header class="document-ai-side-head">
          <div>
            <strong>文档 AI 问答</strong>
            <span>{{ ragHelpText }}</span>
          </div>
          <el-button plain size="small" :disabled="aiLoading && !aiMessages.length" @click="resetAiChat">
            新会话
          </el-button>
        </header>

        <section class="document-ai-chat">
          <div class="document-ai-context">
            <strong>{{ selectedDocument.title }}</strong>
            <span>{{ selectedDocument.description || "暂无说明" }}</span>
            <small>{{ ragStatusText(selectedDocument) }}</small>
          </div>

          <div class="document-ai-messages">
            <div v-if="!aiMessages.length" class="document-ai-empty">
              输入你对这份文档的疑问，例如“帮我总结重点”或“这份资料适合怎么练习”。
            </div>
            <article
              v-for="message in aiMessages"
              :key="message.id"
              class="document-ai-message"
              :class="message.role"
            >
              <span>{{ message.role === "user" ? "我" : "AI" }}</span>
              <p>{{ message.content }}</p>
            </article>
          </div>

          <form class="document-ai-form" @submit.prevent="sendAiQuestion">
            <el-input
              v-model.trim="aiQuestion"
              type="textarea"
              :rows="3"
              maxlength="500"
              show-word-limit
              resize="none"
              placeholder="输入你想问的问题"
              :disabled="!currentUser || aiLoading"
            />
            <div class="document-ai-actions">
              <span>{{ aiStatusText }}</span>
              <el-button type="primary" native-type="submit" :loading="aiLoading" :disabled="!canSendAiQuestion">
                发送
              </el-button>
            </div>
          </form>
        </section>
      </aside>
    </section>
  </section>
</template>

<script setup>
import "../styles/document-learning.css";
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { Back, Refresh, Search } from "@element-plus/icons-vue";
import LearningComments from "../components/LearningComments.vue";
import {
  createAlipayPagePaymentOrder,
  createDocumentComment,
  documentViewUrl,
  getPaymentOrderByOutTradeNo,
  listDocumentComments,
  listDocumentTypes,
  listDocuments,
  streamDocumentAiChat
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const documents = ref([]);
const documentTypes = ref([]);
const selectedDocument = ref(null);
const selectedTypeId = ref("");
const keyword = ref("");
const paymentMessage = ref("");
const paying = ref(false);
const aiSessionId = ref("");
const aiQuestion = ref("");
const aiMessages = ref([]);
const aiLoading = ref(false);
const aiStatus = ref("");
let aiMessageSeq = 0;

const filteredDocuments = computed(() => {
  const text = keyword.value.toLowerCase();
  if (!text) return documents.value;
  return documents.value.filter((document) =>
    [document.title, document.description, document.createdByName]
      .some((value) => String(value || "").toLowerCase().includes(text))
  );
});

const canReadSelectedDocument = computed(() =>
  Boolean(selectedDocument.value && (!selectedDocument.value.paid || selectedDocument.value.purchased))
);

const canSendAiQuestion = computed(() =>
  Boolean(props.currentUser && selectedDocument.value && canReadSelectedDocument.value && aiQuestion.value && !aiLoading.value)
);

const aiStatusText = computed(() => {
  if (!props.currentUser) return "登录后可使用 AI 问答。";
  if (aiStatus.value) return aiStatus.value;
  return aiSessionId.value ? "继续围绕当前文档追问。" : "当前文档的新问答会话。";
});

const ragHelpText = computed(() => {
  if (selectedDocument.value?.ragIndexStatus === "INDEXED") {
    return "AI will search same-type document chunks before answering.";
  }
  return "RAG retrieval is not available; AI will answer with document metadata and chat history.";
});

onMounted(async () => {
  await syncReturnedPayment();
  await loadDocumentTypes();
  await loadDocuments();
});

async function loadDocuments() {
  documents.value = await listDocuments({ typeId: selectedTypeId.value });
  if (selectedDocument.value) {
    const latest = documents.value.find((document) => document.id === selectedDocument.value.id);
    selectedDocument.value = latest || null;
  }
}

async function loadDocumentTypes() {
  documentTypes.value = await listDocumentTypes();
}

function selectDocument(document) {
  selectedDocument.value = document;
  paymentMessage.value = "";
  resetAiChat();
}

function backToDocumentList() {
  selectedDocument.value = null;
  paymentMessage.value = "";
  resetAiChat();
}

function formatSize(bytes) {
  if (!bytes) return "0 MB";
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString();
}

function truncateText(value, maxLength = 50) {
  const text = String(value || "");
  const chars = Array.from(text);
  if (chars.length <= maxLength) return text;
  return `${chars.slice(0, maxLength).join("")}...`;
}

function priceText(resource) {
  const priceFen = Number(resource?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}


function ragStatusText(document) {
  const status = document?.ragIndexStatus || "DISABLED";
  if (status === "INDEXED") return `RAG indexed: ${document.ragChunkCount || 0} chunks`;
  if (status === "FAILED") return document.ragIndexMessage ? `RAG failed: ${document.ragIndexMessage}` : "RAG failed";
  if (status === "PENDING") return "RAG indexing";
  return "RAG disabled";
}
async function payForDocument(document) {
  if (!document || paying.value) return;
  if (!props.currentUser) {
    paymentMessage.value = "请先登录后再购买。";
    return;
  }
  paying.value = true;
  paymentMessage.value = "正在创建支付宝订单...";
  try {
    const order = await createAlipayPagePaymentOrder({
      subject: `文档学习：${document.title}`,
      amountFen: document.priceFen,
      resourceType: "DOCUMENT",
      resourceId: document.id
    });
    submitAlipayForm(order.paymentForm);
  } catch (error) {
    paymentMessage.value = error.message || "创建支付订单失败。";
  } finally {
    paying.value = false;
  }
}

async function syncReturnedPayment() {
  const outTradeNo = route.query.out_trade_no || route.query.outTradeNo;
  if (!outTradeNo) return;
  try {
    const order = await getPaymentOrderByOutTradeNo(String(outTradeNo));
    paymentMessage.value = order.status === "PAID" ? "支付成功，阅读权限已刷新。" : `订单状态：${order.status}`;
  } catch (error) {
    paymentMessage.value = error.message || "同步支付状态失败。";
  }
}

function submitAlipayForm(paymentForm) {
  const container = window.document.createElement("div");
  container.style.display = "none";
  container.innerHTML = paymentForm;
  window.document.body.appendChild(container);
  const form = container.querySelector("form");
  if (!form) {
    throw new Error("支付宝支付表单无效");
  }
  form.submit();
}

function resetAiChat() {
  aiSessionId.value = "";
  aiQuestion.value = "";
  aiMessages.value = [];
  aiStatus.value = "";
  aiLoading.value = false;
}

async function sendAiQuestion() {
  if (!canSendAiQuestion.value) return;
  const question = aiQuestion.value.trim();
  const assistantMessage = {
    id: nextAiMessageId(),
    role: "assistant",
    content: ""
  };

  aiMessages.value.push({
    id: nextAiMessageId(),
    role: "user",
    content: question
  });
  aiMessages.value.push(assistantMessage);
  aiQuestion.value = "";
  aiLoading.value = true;
  aiStatus.value = "AI 正在阅读并回答...";

  try {
    await streamDocumentAiChat(selectedDocument.value.id, {
      sessionId: aiSessionId.value || null,
      question
    }, {
      session: (sessionId) => {
        aiSessionId.value = sessionId;
      },
      chunk: (chunk) => {
        assistantMessage.content += chunk;
      },
      error: (message) => {
        assistantMessage.content = message || "AI 回答失败。";
      },
      done: () => {
        aiStatus.value = "回答完成，可继续追问。";
      }
    });

    if (!assistantMessage.content.trim()) {
      assistantMessage.content = "AI 暂无返回内容。";
    }
  } catch (error) {
    assistantMessage.content = error.message || "AI 回答失败。";
    aiStatus.value = "AI 回答失败，请稍后再试。";
  } finally {
    aiLoading.value = false;
  }
}

function nextAiMessageId() {
  aiMessageSeq += 1;
  return `doc-ai-${Date.now()}-${aiMessageSeq}`;
}
</script>
