<template>
  <section class="chat-workspace">
    <aside class="chat-sidebar">
      <div class="chat-sidebar-head">
        <div>
          <h2>私信</h2>
          <p>{{ socketStateText }}</p>
        </div>
        <el-button :icon="Refresh" circle @click="reloadAll" />
      </div>

      <el-input v-model.trim="keyword" placeholder="搜索用户" clearable />

      <div class="chat-user-list">
        <button
          v-for="user in filteredUsers"
          :key="user.id"
          class="chat-user-item"
          :class="{ active: activePeer?.id === user.id }"
          type="button"
          @click="selectPeer(user)"
        >
          <span class="chat-avatar">
            <img v-if="avatarUrl(user)" :src="avatarUrl(user)" alt="" />
            <span v-else>{{ initial(user.username) }}</span>
          </span>
          <span class="chat-user-meta">
            <strong>{{ user.username }}</strong>
            <small>{{ conversationPreview(user.id) }}</small>
          </span>
        </button>
      </div>
    </aside>

    <section class="chat-panel">
      <template v-if="activePeer">
        <header class="chat-panel-head">
          <div class="chat-peer">
            <span class="chat-avatar large">
              <img v-if="avatarUrl(activePeer)" :src="avatarUrl(activePeer)" alt="" />
              <span v-else>{{ initial(activePeer.username) }}</span>
            </span>
            <div>
              <h2>{{ activePeer.username }}</h2>
              <p>实时私信，支持图片和文件</p>
            </div>
          </div>
        </header>

        <div ref="messageScroller" class="chat-messages">
          <div
            v-for="message in messages"
            :key="message.id"
            class="chat-message-row"
            :class="{ mine: message.senderId === currentUser?.id }"
          >
            <span class="chat-avatar">
              <img v-if="messageAvatar(message)" :src="messageAvatar(message)" alt="" />
              <span v-else>{{ initial(message.senderName) }}</span>
            </span>
            <div class="chat-bubble">
              <div class="chat-bubble-meta">
                <strong>{{ message.senderName }}</strong>
                <span>{{ timeText(message.createdAt) }}</span>
              </div>

              <p v-if="message.messageType === 'TEXT'" class="chat-text">{{ message.content }}</p>
              <template v-else>
                <p v-if="message.content" class="chat-text attachment-text">{{ message.content }}</p>
                <el-image
                  v-if="message.messageType === 'IMAGE'"
                  class="chat-image-preview"
                  :src="attachmentUrl(message)"
                  :preview-src-list="[attachmentUrl(message)]"
                  :alt="message.originalFilename || '图片'"
                  fit="contain"
                  preview-teleported
                />
                <a
                  v-else
                  class="chat-file-link"
                  :href="attachmentUrl(message)"
                  target="_blank"
                  rel="noreferrer"
                >
                  <el-icon><Paperclip /></el-icon>
                  <span>{{ message.originalFilename || "下载文件" }}</span>
                  <small>{{ fileSize(message.sizeBytes) }}</small>
                </a>
              </template>
            </div>
          </div>
        </div>

        <footer class="chat-composer">
          <div v-if="pendingFiles.length" class="pending-attachments">
            <div
              v-for="item in pendingFiles"
              :key="item.id"
              class="pending-attachment"
            >
              <img v-if="item.previewUrl" :src="item.previewUrl" alt="" />
              <span v-else class="pending-file-icon">
                <el-icon><Paperclip /></el-icon>
              </span>
              <span class="pending-file-meta">
                <strong>{{ item.file.name }}</strong>
                <small>{{ fileSize(item.file.size) }}</small>
              </span>
              <el-button :icon="Close" circle @click="removePendingFile(item.id)" />
            </div>
          </div>
          <div class="chat-composer-row">
            <input ref="fileInput" class="chat-file-input" type="file" multiple @change="stageSelectedFiles" />
            <el-button :icon="Paperclip" :disabled="isSending" @click="openFilePicker">选择附件</el-button>
            <el-input
              v-model="draft"
              type="textarea"
              :autosize="{ minRows: 3, maxRows: 6 }"
              maxlength="2000"
              show-word-limit
              placeholder="输入私信内容"
              @keydown.enter.exact.prevent="sendMessage"
            />
            <div class="composer-actions">
              <el-button
                type="primary"
                :icon="Promotion"
                :disabled="!canSend"
                :loading="isSending"
                @click="sendMessage"
              >
                发送
              </el-button>
            </div>
          </div>
        </footer>
      </template>

      <div v-else class="chat-empty">
        <h2>选择一个用户开始聊天</h2>
        <p>左侧会显示系统用户和最近会话。</p>
      </div>
    </section>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { ElMessage } from "element-plus";
import { Close, Paperclip, Promotion, Refresh } from "@element-plus/icons-vue";
import {
  chatAttachmentUrl,
  chatWebSocketUrl,
  listChatAdmins,
  listChatConversations,
  listChatMessages,
  listChatUsers,
  sendChatMessage,
  uploadChatAttachment,
  userAvatarUrl
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const users = ref([]);
const conversations = ref([]);
const messages = ref([]);
const activePeer = ref(null);
const keyword = ref("");
const draft = ref("");
const sendingText = ref(false);
const sendingAttachments = ref(false);
const pendingFiles = ref([]);
const socketState = ref("connecting");
const socket = ref(null);
const messageScroller = ref(null);
const fileInput = ref(null);
let reconnectTimer = null;
let allowReconnect = true;

const socketStateText = computed(() => {
  if (socketState.value === "open") return "实时连接已建立";
  if (socketState.value === "closed") return "实时连接已断开";
  return "正在连接实时通道";
});

const filteredUsers = computed(() => {
  const normalized = keyword.value.toLowerCase();
  if (!normalized) return users.value;
  return users.value.filter((user) => user.username.toLowerCase().includes(normalized));
});

const isSending = computed(() => sendingText.value || sendingAttachments.value);
const canSend = computed(() => activePeer.value && (Boolean(draft.value.trim()) || pendingFiles.value.length > 0) && !isSending.value);

onMounted(async () => {
  await reloadAll();
  await applySupportIntent();
  connectSocket();
});

onBeforeUnmount(() => {
  allowReconnect = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
  }
  clearPendingFiles();
  socket.value?.close();
});

async function reloadAll() {
  const [userList, conversationList] = await Promise.all([
    listChatUsers(),
    listChatConversations()
  ]);
  conversations.value = conversationList;
  users.value = mergeUsers(userList, conversationList);
  if (!activePeer.value && users.value.length > 0) {
    await selectPeer(users.value[0]);
  }
}

async function applySupportIntent() {
  if (route.query.admin !== "1") return;
  const admins = await listChatAdmins();
  if (!admins.length) {
    ElMessage.warning("当前没有可联系的管理员账号");
    return;
  }
  const admin = admins[0];
  users.value = mergeUsers([admin, ...users.value], conversations.value);
  await selectPeer(admin);
  if (!draft.value.trim()) {
    draft.value = supportDraft();
  }
}

async function selectPeer(user) {
  activePeer.value = user;
  messages.value = await listChatMessages(user.id);
  scrollToBottom();
}

async function sendMessage() {
  if (!canSend.value) return;
  const receiverId = activePeer.value.id;
  const content = draft.value.trim();
  const files = pendingFiles.value.map((item) => item.file);
  sendingText.value = Boolean(content);
  sendingAttachments.value = files.length > 0;
  try {
    if (content) {
      const textMessage = await sendChatMessage({
        receiverId,
        content
      });
      draft.value = "";
      upsertMessage(textMessage);
    }
    if (files.length > 0) {
      const attachmentMessages = await uploadChatAttachment({
        receiverId,
        files
      });
      clearPendingFiles();
      for (const message of Array.isArray(attachmentMessages) ? attachmentMessages : [attachmentMessages]) {
        upsertMessage(message);
      }
    }
    await reloadConversations();
  } catch (error) {
    ElMessage.error(error.message || "发送失败");
  } finally {
    sendingText.value = false;
    sendingAttachments.value = false;
  }
}

function openFilePicker() {
  fileInput.value?.click();
}

function stageSelectedFiles(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = "";
  if (!files.length || !activePeer.value || isSending.value) return;
  const staged = files.map((file) => ({
    id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
    file,
    previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : ""
  }));
  pendingFiles.value = [...pendingFiles.value, ...staged];
}

function removePendingFile(id) {
  const item = pendingFiles.value.find((file) => file.id === id);
  if (item?.previewUrl) {
    URL.revokeObjectURL(item.previewUrl);
  }
  pendingFiles.value = pendingFiles.value.filter((file) => file.id !== id);
}

function clearPendingFiles() {
  for (const item of pendingFiles.value) {
    if (item.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }
  pendingFiles.value = [];
}

function connectSocket() {
  allowReconnect = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  socket.value?.close();
  socketState.value = "connecting";
  const ws = new WebSocket(chatWebSocketUrl());
  socket.value = ws;
  ws.onopen = () => {
    socketState.value = "open";
  };
  ws.onclose = () => {
    socketState.value = "closed";
    if (allowReconnect) {
      reconnectTimer = setTimeout(connectSocket, 3000);
    }
  };
  ws.onerror = () => {
    socketState.value = "closed";
  };
  ws.onmessage = async (event) => {
    const payload = JSON.parse(event.data);
    if (payload.type !== "message") return;
    const message = payload.message;
    const peerId = message.senderId === props.currentUser?.id ? message.receiverId : message.senderId;
    if (activePeer.value?.id === peerId) {
      upsertMessage(message);
    }
    await reloadConversations();
  };
}

async function reloadConversations() {
  conversations.value = await listChatConversations();
  users.value = mergeUsers(users.value, conversations.value);
}

function upsertMessage(message) {
  const index = messages.value.findIndex((item) => item.id === message.id);
  if (index >= 0) {
    messages.value[index] = message;
  } else {
    messages.value.push(message);
  }
  scrollToBottom();
}

function mergeUsers(userList, conversationList) {
  const map = new Map();
  for (const user of userList) {
    map.set(user.id, user);
  }
  for (const conversation of conversationList) {
    if (!map.has(conversation.peerId)) {
      map.set(conversation.peerId, {
        id: conversation.peerId,
        username: conversation.peerName,
        avatarUrl: conversation.peerAvatarUrl
      });
    }
  }
  return Array.from(map.values());
}

function supportDraft() {
  const lines = [
    "管理员你好，我已完成学习资源支付，但资源未正常开通，请帮忙核对。",
    `订单ID：${route.query.orderId || "-"}`,
    `商户订单号：${route.query.outTradeNo || "-"}`,
    `订单名称：${route.query.subject || "-"}`,
    `支付金额：${route.query.amount || "-"}`,
    `订单状态：${route.query.status || "-"}`,
    `资源类型：${route.query.resourceType || "-"}`,
    `资源ID：${route.query.resourceId || "-"}`,
    "我会在本条消息中上传付款截图和订单截图。"
  ];
  return lines.join("\n");
}

function conversationPreview(userId) {
  const conversation = conversations.value.find((item) => item.peerId === userId);
  const message = conversation?.lastMessage;
  if (!message) return "暂无消息";
  if (message.messageType === "TEXT") return message.content;
  if (message.content) return message.content;
  if (message.messageType === "IMAGE") return "[图片]";
  return message.originalFilename || "[文件]";
}

function scrollToBottom() {
  nextTick(() => {
    const element = messageScroller.value;
    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  });
}

function avatarUrl(user) {
  return userAvatarUrl(user);
}

function messageAvatar(message) {
  return userAvatarUrl({
    id: message.senderId,
    avatarUrl: message.senderAvatarUrl
  });
}

function attachmentUrl(message) {
  return chatAttachmentUrl(message);
}

function initial(value) {
  return (value || "U").slice(0, 1).toUpperCase();
}

function timeText(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function fileSize(value) {
  if (!value) return "";
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}
</script>

<style scoped>
.chat-workspace {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 18px;
  min-height: calc(100vh - 150px);
}

.chat-sidebar,
.chat-panel {
  min-height: 620px;
  border: 1px solid rgba(47, 105, 95, 0.22);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.93);
  box-shadow: var(--shadow);
}

.chat-sidebar {
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  gap: 12px;
  padding: 14px;
}

.chat-sidebar-head,
.chat-panel-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.chat-sidebar-head {
  justify-content: space-between;
}

.chat-user-list {
  display: grid;
  align-content: start;
  gap: 8px;
  min-height: 0;
  overflow: auto;
}

.chat-user-item {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ink);
  text-align: left;
}

.chat-user-item:hover,
.chat-user-item.active {
  border-color: rgba(47, 105, 95, 0.3);
  background: rgba(47, 105, 95, 0.09);
}

.chat-avatar {
  display: inline-grid;
  place-items: center;
  width: 42px;
  height: 42px;
  overflow: hidden;
  border-radius: 50%;
  background: #2f695f;
  color: #fff;
  font-weight: 800;
  flex: 0 0 auto;
}

.chat-avatar.large {
  width: 52px;
  height: 52px;
}

.chat-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.chat-user-meta {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.chat-user-meta small {
  overflow: hidden;
  color: var(--muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-panel {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.chat-panel-head {
  justify-content: space-between;
  padding: 16px 18px;
  border-bottom: 1px solid rgba(47, 105, 95, 0.16);
}

.chat-peer {
  display: flex;
  align-items: center;
  gap: 12px;
}

.chat-messages {
  display: grid;
  align-content: start;
  gap: 14px;
  min-height: 0;
  padding: 18px;
  overflow: auto;
}

.chat-message-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  max-width: 78%;
}

.chat-message-row.mine {
  justify-self: end;
  flex-direction: row-reverse;
}

.chat-bubble {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid rgba(47, 105, 95, 0.18);
  border-radius: 8px;
  background: #fff;
}

.chat-message-row.mine .chat-bubble {
  background: rgba(47, 105, 95, 0.12);
}

.chat-bubble-meta {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 6px;
  color: var(--muted);
  font-size: 12px;
}

.chat-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--ink);
}

.attachment-text {
  margin-bottom: 8px;
}

.chat-image-preview {
  display: block;
  max-width: min(360px, 52vw);
  max-height: 300px;
  cursor: zoom-in;
}

.chat-image-preview :deep(img) {
  display: block;
  max-width: min(360px, 52vw);
  max-height: 300px;
  border-radius: 8px;
  object-fit: contain;
}

.chat-file-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(420px, 54vw);
  color: var(--accent);
  font-weight: 800;
  text-decoration: none;
}

.chat-file-link span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-file-link small {
  color: var(--muted);
  white-space: nowrap;
}

.chat-composer {
  display: grid;
  gap: 10px;
  padding: 14px;
  border-top: 1px solid rgba(47, 105, 95, 0.16);
}

.pending-attachments {
  display: grid;
  gap: 8px;
  max-height: 156px;
  overflow: auto;
}

.pending-attachment {
  display: grid;
  grid-template-columns: 46px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 8px;
  border: 1px solid rgba(47, 105, 95, 0.22);
  border-radius: 8px;
  background: rgba(47, 105, 95, 0.07);
}

.pending-attachment img,
.pending-file-icon {
  width: 46px;
  height: 46px;
  border-radius: 8px;
}

.pending-attachment img {
  object-fit: cover;
}

.pending-file-icon {
  display: inline-grid;
  place-items: center;
  background: #fff;
  color: var(--accent);
}

.pending-file-meta {
  min-width: 0;
  display: grid;
  gap: 2px;
}

.pending-file-meta strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pending-file-meta small {
  color: var(--muted);
}

.chat-composer-row {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}

.chat-composer-row .el-textarea {
  flex: 1;
}

.chat-composer-row :deep(.el-textarea__inner) {
  min-height: 96px !important;
  padding: 13px 14px 26px;
  border-color: rgba(47, 105, 95, 0.24);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: inset 0 1px 2px rgba(31, 24, 15, 0.06);
  color: var(--ink);
  line-height: 1.55;
  resize: none;
}

.composer-actions {
  display: grid;
  gap: 8px;
  width: 112px;
  flex: 0 0 112px;
}

.composer-actions .el-button {
  width: 100%;
  margin-left: 0;
}

.chat-composer-row :deep(.el-textarea__inner:hover) {
  border-color: rgba(47, 105, 95, 0.42);
}

.chat-composer-row :deep(.el-textarea__inner:focus) {
  border-color: var(--accent);
  box-shadow:
    0 0 0 3px rgba(47, 105, 95, 0.12),
    inset 0 1px 2px rgba(31, 24, 15, 0.04);
}

.chat-composer-row :deep(.el-input__count) {
  right: 12px;
  bottom: 6px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.88);
  color: var(--muted);
}

.chat-file-input {
  display: none;
}

.chat-empty {
  display: grid;
  place-content: center;
  gap: 8px;
  min-height: 620px;
  text-align: center;
}

@media (max-width: 860px) {
  .chat-workspace {
    grid-template-columns: 1fr;
  }

  .chat-sidebar,
  .chat-panel,
  .chat-empty {
    min-height: 420px;
  }

  .chat-message-row {
    max-width: 94%;
  }

  .chat-composer {
    align-items: stretch;
  }

  .chat-composer-row {
    align-items: stretch;
    flex-wrap: wrap;
  }

  .chat-composer-row .el-textarea {
    flex-basis: 100%;
    order: -1;
  }

  .composer-actions {
    grid-template-columns: 1fr 1fr;
    width: 100%;
    flex: 1 1 100%;
  }
}
</style>
