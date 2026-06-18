<template>
  <section class="teacher-live-room">
    <header class="live-room-head">
      <div>
        <span>{{ liveSession?.courseTitle || "直播教学" }}</span>
        <h2>{{ liveSession?.title || "直播间" }}</h2>
        <p>{{ liveSession?.description || "等待老师开始直播。" }}</p>
      </div>
      <div class="live-room-status">
        <strong :class="{ on: isLive }">{{ isLive ? "直播中" : statusText }}</strong>
        <small>{{ onlineCount }} 人在线</small>
      </div>
    </header>

    <main class="live-room-grid">
      <section class="live-stage">
        <div class="live-video-shell">
          <video
            ref="viewerVideo"
            class="live-video"
            autoplay
            playsinline
            controls
          ></video>
          <div v-if="!streamActive && !isPublishing" class="live-placeholder">
            <strong>{{ livePlaceholderTitle }}</strong>
            <span>{{ livePlaceholderText }}</span>
          </div>
          <button
            v-if="viewerAudioMuted && !isPublishing"
            class="live-audio-unmute"
            type="button"
            @click="enableViewerAudio"
          >
            开启声音
          </button>
        </div>

        <div v-if="canPublish" class="publisher-panel">
          <video ref="publisherPreview" class="publisher-preview" autoplay muted playsinline></video>
          <div class="publisher-live-actions">
            <el-button type="primary" :disabled="isLive || liveActionBusy" @click="startLive">开启直播</el-button>
            <el-button type="danger" plain :disabled="!isLive || liveActionBusy" @click="endLive">结束直播</el-button>
          </div>
          <div class="publisher-actions">
            <el-button type="primary" plain :disabled="mediaControlsDisabled" @click="startCameraLive">开启摄像头</el-button>
            <el-button plain :disabled="mediaControlsDisabled" @click="startScreenLive">屏幕共享</el-button>
            <el-button type="danger" plain :disabled="!isPublishing" @click="stopPublishing">停止画面</el-button>
          </div>
          <p>先开启直播，再选择摄像头或屏幕共享。建议使用 HTTPS 或 localhost 访问，并保持浏览器摄像头、麦克风和屏幕录制权限开启。</p>
        </div>
      </section>

      <aside class="live-chat-panel">
        <div class="live-chat-head">
          <h3>直播评论</h3>
          <el-button size="small" plain @click="loadComments">刷新</el-button>
        </div>
        <div ref="commentListEl" class="live-comment-list">
          <article v-for="comment in comments" :key="comment.id" class="live-comment">
            <div>
              <strong>{{ comment.username || "用户" }}</strong>
              <span>{{ formatDateTime(comment.createdAt) }}</span>
            </div>
            <p>{{ comment.content }}</p>
          </article>
          <div v-if="!comments.length" class="live-empty">暂无评论</div>
        </div>
        <form class="live-comment-form" @submit.prevent="sendComment">
          <textarea v-model.trim="commentText" maxlength="500" rows="3" placeholder="输入评论"></textarea>
          <el-button type="primary" native-type="submit" :disabled="!commentText || commentSending">发送</el-button>
        </form>
      </aside>
    </main>
  </section>
</template>

<script setup>
import "../styles/teacher-live.css";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { ElMessage } from "element-plus";
import {
  createTeacherLiveComment,
  endTeacherLiveSession,
  getMyTeacherProfile,
  getTeacherLiveSession,
  listTeacherLiveComments,
  startTeacherLiveSession,
  teacherLiveWebSocketUrl
} from "../api";

const props = defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const liveId = computed(() => String(route.params.id || ""));
const liveSession = ref(null);
const comments = ref([]);
const commentText = ref("");
const commentSending = ref(false);
const onlineCount = ref(0);
const socketReady = ref(false);
const socketError = ref(false);
const isPublishing = ref(false);
const liveActionBusy = ref(false);
const streamActive = ref(false);
const viewerAudioMuted = ref(false);
const viewerVideo = ref(null);
const publisherPreview = ref(null);
const commentListEl = ref(null);
const myTeacherProfile = ref(null);

let socket = null;
let mediaRecorder = null;
let localStream = null;
let mediaSource = null;
let sourceBuffer = null;
let pendingChunks = [];
let currentMimeType = "";
let viewerObjectUrl = "";
let sourceOpenHandler = null;
let sourceUpdateHandler = null;
let publishCleanup = null;

const RECORDER_TIMESLICE_MS = 100;
const LIVE_EDGE_TARGET_SECONDS = 0.35;
const LIVE_EDGE_MAX_LAG_SECONDS = 0.8;

const VIDEO_ONLY_MIME_TYPES = [
  "video/webm;codecs=vp8",
  "video/webm"
];
const AUDIO_VIDEO_MIME_TYPES = [
  "video/webm;codecs=vp8,opus",
  ...VIDEO_ONLY_MIME_TYPES
];

const canPublish = computed(() => Boolean(props.currentUser?.isTeacher && myTeacherProfile.value?.id === liveSession.value?.teacherId));
const isLive = computed(() => streamActive.value || liveSession.value?.status === "LIVE" || isPublishing.value);
const mediaControlsDisabled = computed(() => !isLive.value || isPublishing.value || liveActionBusy.value);
const livePlaceholderTitle = computed(() => (isLive.value ? "等待直播画面" : statusText.value));
const livePlaceholderText = computed(() => {
  if (socketError.value) return "直播连接失败，请检查后端地址、登录状态或刷新页面重试。";
  return isLive.value ? "老师开启摄像头或屏幕共享后画面会自动显示。" : "老师开播后画面会自动显示。";
});
const statusText = computed(() => {
  const status = liveSession.value?.status || "SCHEDULED";
  if (status === "LIVE") return "直播中";
  if (status === "ENDED") return "已结束";
  return "未开播";
});

onMounted(async () => {
  await loadRoom();
  await loadMyTeacherProfile();
  connectSocket("viewer");
});

onBeforeUnmount(() => {
  stopPublishing();
  closeSocket();
  resetViewerSource();
});

watch(liveId, async () => {
  await loadRoom();
  closeSocket();
  connectSocket("viewer");
});

watch(
  () => props.currentUser?.id,
  () => loadMyTeacherProfile()
);

async function loadRoom() {
  if (!liveId.value) return;
  try {
    const [live, loadedComments] = await Promise.all([
      getTeacherLiveSession(liveId.value),
      listTeacherLiveComments(liveId.value)
    ]);
    liveSession.value = live;
    comments.value = loadedComments || [];
    await scrollComments();
  } catch (error) {
    ElMessage.error(error.message || "直播间加载失败");
  }
}

async function loadMyTeacherProfile() {
  if (!props.currentUser?.isTeacher) {
    myTeacherProfile.value = null;
    return;
  }
  try {
    myTeacherProfile.value = await getMyTeacherProfile();
  } catch {
    myTeacherProfile.value = null;
  }
}

async function loadComments() {
  try {
    comments.value = await listTeacherLiveComments(liveId.value);
    await scrollComments();
  } catch (error) {
    ElMessage.error(error.message || "评论加载失败");
  }
}

function connectSocket(mode) {
  if (!liveId.value) return;
  closeSocket();
  socket = new WebSocket(teacherLiveWebSocketUrl(liveId.value, mode));
  socket.binaryType = "arraybuffer";
  socket.onopen = () => {
    socketReady.value = true;
    socketError.value = false;
  };
  socket.onmessage = (event) => {
    if (typeof event.data === "string") {
      handleSocketEvent(JSON.parse(event.data));
      return;
    }
    appendViewerChunk(event.data);
  };
  socket.onclose = () => {
    socketReady.value = false;
    if (!isPublishing.value) {
      streamActive.value = false;
      socketError.value = true;
    }
  };
  socket.onerror = () => {
    socketReady.value = false;
    socketError.value = true;
  };
}

function handleSocketEvent(event) {
  if (event.type === "connected") {
    onlineCount.value = event.onlineCount || 0;
    if (event.streamActive) {
      streamActive.value = true;
      if (event.mimeType) {
        startViewerSource(event.mimeType);
      }
    }
    return;
  }
  if (event.type === "presence") {
    onlineCount.value = event.onlineCount || 0;
    return;
  }
  if (event.type === "live-started") {
    if (liveSession.value) {
      liveSession.value.status = "LIVE";
    }
    return;
  }
  if (event.type === "stream-start") {
    streamActive.value = true;
    if (liveSession.value) {
      liveSession.value.status = "LIVE";
    }
    if (event.mimeType) {
      startViewerSource(event.mimeType, true);
    }
    return;
  }
  if (event.type === "stream-stop" || event.type === "live-ended") {
    streamActive.value = false;
    if (liveSession.value && event.type === "live-ended") {
      liveSession.value.status = "ENDED";
    }
    resetViewerSource();
    return;
  }
  if (event.type === "comment" && event.comment) {
    upsertComment(event.comment);
  }
}

async function startLive() {
  if (!canPublish.value || liveActionBusy.value) return;
  liveActionBusy.value = true;
  try {
    liveSession.value = await startTeacherLiveSession(liveId.value);
    notifySocket({ type: "live-start" });
    ElMessage.success("直播已开启，可选择摄像头或屏幕共享");
  } catch (error) {
    ElMessage.error(error.message || "直播开启失败");
  } finally {
    liveActionBusy.value = false;
  }
}

async function endLive() {
  if (!canPublish.value || liveActionBusy.value) return;
  liveActionBusy.value = true;
  try {
    stopPublishing();
    liveSession.value = await endTeacherLiveSession(liveId.value);
    streamActive.value = false;
    notifySocket({ type: "live-end" });
    resetViewerSource();
    ElMessage.success("直播已结束");
  } catch (error) {
    ElMessage.error(error.message || "直播结束失败");
  } finally {
    liveActionBusy.value = false;
  }
}

async function startCameraLive() {
  try {
    if (!ensureCanCaptureMedia()) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } },
      audio: true
    });
    await startPublishing(stream, "camera");
  } catch (error) {
    ElMessage.error(error.message || "无法打开摄像头");
  }
}

async function startScreenLive() {
  let displayStream = null;
  try {
    if (!ensureCanCaptureMedia()) return;
    if (!navigator.mediaDevices.getDisplayMedia) {
      ElMessage.error("当前浏览器不支持屏幕共享");
      return;
    }
    displayStream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        width: { ideal: 1280, max: 1920 },
        height: { ideal: 720, max: 1080 },
        frameRate: { ideal: 15, max: 20 }
      },
      audio: true
    });
    const stream = await createScreenPublishStream(displayStream);
    stream.getVideoTracks()[0]?.addEventListener("ended", stopPublishing);
    await startPublishing(stream, "screen");
  } catch (error) {
    displayStream?.getTracks().forEach((track) => track.stop());
    ElMessage.error(error.message || "无法开始屏幕共享");
  }
}

async function createScreenPublishStream(displayStream) {
  let microphoneStream = null;
  try {
    microphoneStream = await navigator.mediaDevices.getUserMedia({
      video: false,
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });
  } catch {
    microphoneStream = null;
  }

  const videoTracks = displayStream.getVideoTracks();
  const audioTracks = [
    ...displayStream.getAudioTracks(),
    ...(microphoneStream?.getAudioTracks() || [])
  ].filter((track) => track.readyState === "live");

  if (!audioTracks.length) {
    ElMessage.warning("屏幕共享未采集到声音，请在浏览器共享弹窗中勾选共享音频，或允许麦克风权限。");
    publishCleanup = () => {
      microphoneStream?.getTracks().forEach((track) => track.stop());
    };
    return new MediaStream([...videoTracks]);
  }

  if (audioTracks.length === 1 || (!window.AudioContext && !window.webkitAudioContext)) {
    publishCleanup = () => {
      microphoneStream?.getTracks().forEach((track) => track.stop());
    };
    return new MediaStream([...videoTracks, audioTracks[0]]);
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const audioContext = new AudioContextClass();
  const mixedDestination = audioContext.createMediaStreamDestination();
  audioTracks.forEach((track) => {
    const source = audioContext.createMediaStreamSource(new MediaStream([track]));
    source.connect(mixedDestination);
  });
  publishCleanup = () => {
    microphoneStream?.getTracks().forEach((track) => track.stop());
    displayStream.getAudioTracks().forEach((track) => track.stop());
    audioContext.close?.().catch(() => {});
  };
  return new MediaStream([...videoTracks, ...mixedDestination.stream.getAudioTracks()]);
}

async function startPublishing(stream, sourceType = "camera") {
  const mimeType = choosePublishMimeType(stream);
  if (!mimeType) {
    ElMessage.error("当前浏览器不支持低延迟 WebM 直播");
    stream.getTracks().forEach((track) => track.stop());
    cleanupPublishResources();
    return;
  }
  localStream = stream;
  await nextTick();
  showLocalStream(stream);
  if (publisherPreview.value) {
    publisherPreview.value.srcObject = stream;
  }
  connectSocket("publisher");
  await waitForSocket();
  currentMimeType = mimeType;
  socket.send(JSON.stringify({ type: "stream-start", mimeType: currentMimeType }));
  mediaRecorder = new MediaRecorder(stream, {
    mimeType: currentMimeType,
    videoBitsPerSecond: sourceType === "screen" ? 2_500_000 : 1_200_000,
    audioBitsPerSecond: 64_000
  });
  mediaRecorder.ondataavailable = async (event) => {
    if (event.data?.size && socket?.readyState === WebSocket.OPEN) {
      socket.send(await event.data.arrayBuffer());
    }
  };
  mediaRecorder.onstop = () => {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: "stream-stop" }));
    }
  };
  mediaRecorder.start(RECORDER_TIMESLICE_MS);
  isPublishing.value = true;
  streamActive.value = true;
  if (liveSession.value) {
    liveSession.value.status = "LIVE";
  }
}

function stopPublishing() {
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  }
  mediaRecorder = null;
  if (localStream) {
    localStream.getTracks().forEach((track) => track.stop());
  }
  localStream = null;
  cleanupPublishResources();
  if (publisherPreview.value) {
    publisherPreview.value.srcObject = null;
  }
  clearLocalStream();
  isPublishing.value = false;
}

function showLocalStream(stream) {
  resetViewerSource();
  if (!viewerVideo.value) return;
  viewerVideo.value.srcObject = stream;
  viewerVideo.value.muted = true;
  viewerAudioMuted.value = false;
  viewerVideo.value.play?.().catch(() => {});
}

function clearLocalStream() {
  if (!viewerVideo.value?.srcObject) return;
  viewerVideo.value.srcObject = null;
  viewerVideo.value.muted = false;
  viewerAudioMuted.value = false;
}

function cleanupPublishResources() {
  publishCleanup?.();
  publishCleanup = null;
}

function ensureCanCaptureMedia() {
  if (!isLive.value) {
    ElMessage.warning("请先点击开启直播");
    return false;
  }
  if (!window.isSecureContext) {
    ElMessage.error("摄像头和屏幕共享需要 HTTPS 或 localhost 环境");
    return false;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    ElMessage.error("当前浏览器不支持摄像头采集");
    return false;
  }
  if (!window.MediaRecorder) {
    ElMessage.error("当前浏览器不支持直播录制推流");
    return false;
  }
  return true;
}

function choosePublishMimeType(stream) {
  if (!window.MediaRecorder) return "";
  const hasAudio = Boolean(stream?.getAudioTracks?.().some((track) => track.readyState === "live"));
  const mimeTypes = hasAudio ? AUDIO_VIDEO_MIME_TYPES : VIDEO_ONLY_MIME_TYPES;
  return mimeTypes.find((type) => {
    const canRecord = MediaRecorder.isTypeSupported(type);
    const canPlay = !window.MediaSource || MediaSource.isTypeSupported(type);
    return canRecord && canPlay;
  }) || "";
}

function notifySocket(payload) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function waitForSocket() {
  if (socket?.readyState === WebSocket.OPEN) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("直播连接超时")), 5000);
    const originalOpen = socket.onopen;
    socket.onopen = (event) => {
      window.clearTimeout(timer);
      socketReady.value = true;
      originalOpen?.(event);
      resolve();
    };
  });
}

function startViewerSource(mimeType, forceReset = false) {
  const normalizedMimeType = mimeType || "video/webm;codecs=vp8,opus";
  if (!forceReset && mediaSource && sourceBuffer && currentMimeType === normalizedMimeType) {
    return;
  }
  resetViewerSource();
  if (viewerVideo.value?.srcObject) {
    viewerVideo.value.srcObject = null;
    viewerVideo.value.muted = false;
  }
  viewerAudioMuted.value = false;
  currentMimeType = normalizedMimeType;
  if (!window.MediaSource || !MediaSource.isTypeSupported(currentMimeType)) {
    ElMessage.error("当前浏览器不支持直播播放格式");
    return;
  }
  mediaSource = new MediaSource();
  viewerObjectUrl = URL.createObjectURL(mediaSource);
  viewerVideo.value.src = viewerObjectUrl;
  sourceOpenHandler = () => {
    if (!mediaSource || sourceBuffer || mediaSource.readyState !== "open") return;
    try {
      sourceBuffer = mediaSource.addSourceBuffer(currentMimeType);
      sourceBuffer.mode = "sequence";
      sourceUpdateHandler = () => {
        syncViewerToLiveEdge();
        flushViewerQueue();
      };
      sourceBuffer.addEventListener("updateend", sourceUpdateHandler);
      flushViewerQueue();
    } catch {
      pendingChunks = [];
      ElMessage.error("直播播放器初始化失败，请刷新后重试");
    }
  };
  mediaSource.addEventListener("sourceopen", sourceOpenHandler);
}

function appendViewerChunk(chunk) {
  if (!chunk) {
    return;
  }
  if (!mediaSource) {
    if (currentMimeType) {
      startViewerSource(currentMimeType);
    }
    pendingChunks.push(chunk);
    return;
  }
  if (!sourceBuffer) {
    pendingChunks.push(chunk);
    return;
  }
  pendingChunks.push(chunk);
  flushViewerQueue();
}

function flushViewerQueue() {
  if (!mediaSource || mediaSource.readyState !== "open" || !sourceBuffer || sourceBuffer.updating || !pendingChunks.length) {
    return;
  }
  const chunk = pendingChunks.shift();
  try {
    sourceBuffer.appendBuffer(chunk);
    requestViewerPlayback();
  } catch {
    pendingChunks = [];
    streamActive.value = false;
    resetViewerSource();
    ElMessage.error("直播画面解码失败，请等待老师重新开启画面");
  }
}

function requestViewerPlayback() {
  const video = viewerVideo.value;
  if (!video) return;
  syncViewerToLiveEdge();
  if (video.muted && !viewerAudioMuted.value) {
    video.muted = false;
  }
  video.play?.().then(() => {
    viewerAudioMuted.value = false;
  }).catch(() => {
    video.muted = true;
    viewerAudioMuted.value = true;
    video.play?.().catch(() => {});
  });
}

function enableViewerAudio() {
  const video = viewerVideo.value;
  if (!video) return;
  video.muted = false;
  video.volume = 1;
  video.play?.().then(() => {
    viewerAudioMuted.value = false;
  }).catch((error) => {
    viewerAudioMuted.value = true;
    ElMessage.warning(error.message || "请再次点击开启声音");
  });
}

function syncViewerToLiveEdge() {
  const video = viewerVideo.value;
  if (!video?.buffered?.length) return;
  const liveEdge = video.buffered.end(video.buffered.length - 1);
  const lag = liveEdge - video.currentTime;
  if (!Number.isFinite(lag) || lag < 0) return;
  if (lag > LIVE_EDGE_MAX_LAG_SECONDS) {
    video.currentTime = Math.max(0, liveEdge - LIVE_EDGE_TARGET_SECONDS);
    video.playbackRate = 1;
    return;
  }
  video.playbackRate = lag > 0.5 ? 1.05 : 1;
}

function detachSourceListeners() {
  if (sourceBuffer && sourceUpdateHandler) {
    try {
      sourceBuffer.removeEventListener("updateend", sourceUpdateHandler);
    } catch {
    }
  }
  if (mediaSource && sourceOpenHandler) {
    try {
      mediaSource.removeEventListener("sourceopen", sourceOpenHandler);
    } catch {
    }
  }
  sourceOpenHandler = null;
  sourceUpdateHandler = null;
}

function resetViewerSource() {
  pendingChunks = [];
  viewerAudioMuted.value = false;
  detachSourceListeners();
  sourceBuffer = null;
  if (mediaSource?.readyState === "open") {
    try {
      mediaSource.endOfStream();
    } catch {
      // 浏览器可能已自动关闭流。
    }
  }
  mediaSource = null;
  if (viewerObjectUrl) {
    URL.revokeObjectURL(viewerObjectUrl);
    viewerObjectUrl = "";
  }
  if (viewerVideo.value?.src) {
    viewerVideo.value.removeAttribute("src");
    viewerVideo.value.load();
  }
}

async function sendComment() {
  const content = commentText.value.trim();
  if (!content || commentSending.value) return;
  commentSending.value = true;
  try {
    upsertComment(await createTeacherLiveComment(liveId.value, { content }));
    commentText.value = "";
  } catch (error) {
    ElMessage.error(error.message || "评论发送失败");
  } finally {
    commentSending.value = false;
  }
}

function upsertComment(comment) {
  if (!comments.value.some((item) => item.id === comment.id)) {
    comments.value.push(comment);
  }
  scrollComments();
}

async function scrollComments() {
  await nextTick();
  if (commentListEl.value) {
    commentListEl.value.scrollTop = commentListEl.value.scrollHeight;
  }
}

function closeSocket() {
  if (socket) {
    socket.close();
  }
  socket = null;
  socketReady.value = false;
}

function formatDateTime(value) {
  if (!value) return "";
  return String(value).replace("T", " ").slice(5, 16);
}
</script>
