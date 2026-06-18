<template>
  <section class="community-page">
    <header v-if="!isDetailPage" class="community-hero panel">
      <div>
        <span class="community-kicker">社区</span>
        <h2>棋友动态与题目广场</h2>
        <p>发布复盘、问题和围棋题目，浏览内容并参与解题讨论。</p>
      </div>
      <div class="community-hero-side">
        <el-button type="primary" size="large" :icon="CirclePlus" @click="openPublisher">发布内容</el-button>
      </div>
    </header>

    <el-dialog
      v-model="publisherVisible"
      title="发布内容"
      width="min(920px, calc(100vw - 32px))"
      class="community-publisher-dialog"
      :close-on-click-modal="false"
      align-center
    >
      <div class="community-publisher">
        <div class="community-publisher-head">
          <div>
            <h3>发布内容</h3>
            <p>{{ currentUser?.username || "当前用户" }}</p>
          </div>
          <div class="community-kind-switch" role="radiogroup" aria-label="发布类型">
            <button type="button" :class="{ active: !includePuzzle }" @click="includePuzzle = false">
              讨论
            </button>
            <button type="button" :class="{ active: includePuzzle }" @click="includePuzzle = true">
              出题
            </button>
          </div>
        </div>

        <form class="community-publisher-form" @submit.prevent="publishPost">
          <div class="community-publisher-fields">
            <label>
              <span>标题</span>
              <input v-model="form.title" maxlength="120" placeholder="例如：这手夹击怎么判断？" />
            </label>
            <label>
              <span>内容</span>
              <textarea v-model="form.content" maxlength="4000" placeholder="写下你的复盘、问题、心得或题目说明"></textarea>
            </label>
          </div>

          <section class="community-image-upload">
            <input
              ref="imageInput"
              class="community-image-input"
              type="file"
              accept="image/*"
              @change="selectPublishImage"
            />
            <button type="button" class="community-image-picker" @click="openImagePicker">
              <span>选择图片</span>
              <small>{{ imageFile ? selectedImageMeta : "可选上传，支持 JPG、PNG、WEBP、GIF，最大 10MB" }}</small>
            </button>
            <div v-if="imagePreviewUrl" class="community-image-preview">
              <img :src="imagePreviewUrl" alt="待发布图片预览" />
              <button type="button" @click="clearPublishImage">移除图片</button>
            </div>
          </section>

          <section v-if="includePuzzle" class="community-problem-builder">
            <div class="community-builder-controls">
              <label>
                <span>棋盘</span>
                <select v-model.number="editor.size" @change="resetEditorBoard">
                  <option :value="9">9 路</option>
                  <option :value="13">13 路</option>
                  <option :value="19">19 路</option>
                </select>
              </label>
              <label>
                <span>先手</span>
                <select v-model="editor.turn">
                  <option value="BLACK">黑棋</option>
                  <option value="WHITE">白棋</option>
                </select>
              </label>
              <label>
                <span>难度</span>
                <select v-model.number="editor.level">
                  <option v-for="level in 5" :key="level" :value="level">Lv.{{ level }}</option>
                </select>
              </label>
            </div>

            <div class="community-builder-body">
              <div class="community-tool-strip">
                <button
                  v-for="tool in editorTools"
                  :key="tool.value"
                  type="button"
                  :class="{ active: editor.tool === tool.value }"
                  @click="editor.tool = tool.value"
                >
                  {{ tool.label }}
                </button>
              </div>

              <div class="community-board-editor">
                <div
                  class="go-board compact community-board-grid"
                  :class="[`turn-${editor.turn.toLowerCase()}`]"
                  :style="editorBoardStyle"
                >
                  <svg class="grid-lines" :viewBox="`0 0 ${editor.size - 1} ${editor.size - 1}`" preserveAspectRatio="none">
                    <template v-for="i in editor.size" :key="`editor-line-${i}`">
                      <line x1="0" :y1="i - 1" :x2="editor.size - 1" :y2="i - 1" />
                      <line :x1="i - 1" y1="0" :x2="i - 1" :y2="editor.size - 1" />
                    </template>
                  </svg>
                  <button
                    v-for="(value, index) in editor.board"
                    :key="index"
                    type="button"
                    class="go-point community-editor-point"
                    :class="{
                      star: editorStarSet.has(index),
                      empty: value === 0,
                      answer: editor.answerIndex === index
                    }"
                    :title="editorCoord(index)"
                    @click="editPoint(index)"
                  >
                    <span v-if="value === 1" class="stone black"></span>
                    <span v-else-if="value === 2" class="stone white"></span>
                    <span v-else-if="editor.answerIndex === index" :class="['stone', 'answer-stone', editor.turn === 'WHITE' ? 'white' : 'black']"></span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          <div class="community-publisher-actions">
            <span>{{ message }}</span>
            <el-button type="primary" native-type="submit" :icon="CirclePlus">发布</el-button>
          </div>
        </form>
      </div>
    </el-dialog>

    <section class="community-main-grid" :class="{ 'detail-only': isDetailPage }">
      <aside v-if="!isDetailPage" class="community-feed-panel panel">
        <div class="community-feed-head">
          <div>
            <h3>内容流</h3>
            <p>按类型筛选社区动态</p>
          </div>
          <div class="community-feed-actions">
            <label class="community-filter-select">
              <span>内容筛选</span>
              <select :value="selectedType" aria-label="社区内容筛选" @change="selectType($event.target.value)">
                <option v-for="tab in tabs" :key="tab.value" :value="tab.value">
                  {{ tab.label }}
                </option>
              </select>
            </label>
            <el-button :icon="RefreshLeft" circle plain aria-label="刷新社区内容" @click="loadPosts" />
          </div>
        </div>

        <div class="community-post-list">
          <button
            v-for="post in posts"
            :key="post.id"
            type="button"
            class="community-post-item"
            :class="{ active: activePost?.id === post.id }"
            @click="openPost(post.id)"
          >
            <span class="community-post-type">{{ post.postType === "PUZZLE" ? "题目" : "讨论" }}</span>
            <strong>{{ post.title }}</strong>
            <p>{{ post.content }}</p>
            <img v-if="post.imageUrl" class="community-post-thumb" :src="communityPostImageUrl(post)" alt="" />
            <small>{{ post.authorName }} · {{ formatTime(post.createdAt) }}</small>
            <span class="community-post-metrics">
              <b>{{ post.likeCount }} 赞</b>
              <b>{{ post.favoriteCount }} 收藏</b>
              <b>{{ post.commentCount }} 评论</b>
              <b v-if="post.postType === 'PUZZLE'">{{ post.solutionCount }} 人解出</b>
            </span>
          </button>
          <div v-if="!posts.length" class="community-empty">暂无社区内容。</div>
        </div>
      </aside>

      <section v-if="isDetailPage" class="community-detail-panel panel">
        <template v-if="activePost">
          <div class="community-detail-head">
            <div>
              <span class="community-post-type">{{ activePost.postType === "PUZZLE" ? "题目帖" : "讨论帖" }}</span>
              <h2>{{ activePost.title }}</h2>
              <p>{{ activePost.authorName }} · {{ formatTime(activePost.createdAt) }}</p>
            </div>
            <div class="community-action-row">
              <el-button
                :type="activePost.likedByCurrentUser ? 'primary' : 'default'"
                :icon="Pointer"
                plain
                @click="toggleLike"
              >
                {{ activePost.likeCount }}
              </el-button>
              <el-button
                :type="activePost.favoritedByCurrentUser ? 'warning' : 'default'"
                :icon="activePost.favoritedByCurrentUser ? StarFilled : Star"
                plain
                @click="toggleFavorite"
              >
                {{ activePost.favoriteCount }}
              </el-button>
              <el-button type="danger" :icon="Warning" plain @click="reportPost(activePost)">举报</el-button>
              <el-button plain @click="backToCommunity">返回社区</el-button>
            </div>
          </div>

          <div class="community-detail-body with-sidebar">
            <div class="community-detail-primary">
              <article class="community-content">{{ activePost.content }}</article>
              <figure v-if="activePost.imageUrl" class="community-detail-image">
                <img :src="communityPostImageUrl(activePost)" alt="帖子图片" />
              </figure>

              <section v-if="activePost.puzzle" class="community-puzzle-surface">
                <div class="community-section-head">
                  <div>
                    <h3>{{ activePost.puzzle.title }}</h3>
                    <p>{{ activePost.puzzle.description }}</p>
                  </div>
                  <span>Lv.{{ activePost.puzzle.level }} · {{ colorLabel(activePost.puzzle.turn) }}先</span>
                </div>

                <BoardGrid
                  compact
                  :board="communityPuzzleBoard"
                  :size="activePost.puzzle.size"
                  :turn="activePost.puzzle.turn"
                  :interactive="!answerVisible"
                  :last-move="submittedMoveIndex"
                  :answer-index="answerIndex"
                  :answer-color="activePost.puzzle.turn"
                  @play="submitPuzzleAnswer"
                />

                <div class="community-puzzle-actions">
                  <el-button :icon="Aim" plain :disabled="answerVisible" @click="showAnswer">查看答案</el-button>
                  <span>{{ puzzleMessage }}</span>
                </div>
              </section>
            </div>

            <section class="community-comments">
              <div class="community-section-head">
                <h3>评论</h3>
                <span>{{ activePost.commentCount }} 条</span>
              </div>

              <div class="community-comment-list">
                <article v-for="comment in comments" :key="comment.id" class="community-comment">
                  <div class="comment-avatar">{{ (comment.username || '?').slice(0, 1).toUpperCase() }}</div>
                  <div class="comment-body">
                    <div class="community-comment-meta">
                      <strong>{{ comment.username }}</strong>
                      <small>{{ formatTime(comment.createdAt) }}</small>
                    </div>
                    <p>{{ comment.content }}</p>
                    <button type="button" @click="replyTarget = replyTarget === comment.id ? '' : comment.id">
                      <ChatDotRound style="width:14px;height:14px" />
                      {{ replyTarget === comment.id ? '取消回复' : '回复' }}
                    </button>

                    <form v-if="replyTarget === comment.id" class="community-reply-form" @submit.prevent="sendComment(comment.id)">
                      <input v-model="replyDraft" :placeholder="'回复 ' + comment.username + '…'" />
                      <el-button size="small" type="primary" native-type="submit" :disabled="!replyDraft.trim()">发送</el-button>
                    </form>

                    <div v-if="comment.replies?.length" class="community-replies">
                      <article v-for="reply in comment.replies" :key="reply.id" class="community-comment reply">
                        <div class="comment-avatar small">{{ (reply.username || '?').slice(0, 1).toUpperCase() }}</div>
                        <div class="comment-body">
                          <div class="community-comment-meta">
                            <strong>{{ reply.username }}</strong>
                            <small>{{ formatTime(reply.createdAt) }}</small>
                          </div>
                          <p>{{ reply.content }}</p>
                        </div>
                      </article>
                    </div>
                  </div>
                </article>
                <div v-if="!comments.length" class="community-empty">还没有评论，来写第一条吧 🎯</div>
              </div>

              <form class="community-comment-form" @submit.prevent="sendComment(null)">
                <div class="comment-form-avatar">{{ (currentUser?.username || '?').slice(0, 1).toUpperCase() }}</div>
                <div class="comment-form-body">
                  <textarea v-model="commentDraft" placeholder="写下你的评论…" rows="3"></textarea>
                  <div class="comment-form-actions">
                    <span class="comment-form-hint">发表友善的评论</span>
                    <el-button type="primary" native-type="submit" :icon="ChatDotRound" :disabled="!commentDraft.trim()">发表评论</el-button>
                  </div>
                </div>
              </form>
            </section>
          </div>
        </template>
        <div v-else class="community-empty large">正在加载内容详情。</div>
      </section>
    </section>
  </section>
</template>

<script setup>
import "../styles/community.css";
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  Aim,
  ChatDotRound,
  CirclePlus,
  Pointer,
  RefreshLeft,
  Star,
  StarFilled,
  Warning
} from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox } from "element-plus";
import BoardGrid from "../components/BoardGrid.vue";
import {
  communityPostImageUrl,
  createModerationReport,
  createCommunityComment,
  createCommunityPost,
  getCommunityPost,
  getCommunityPuzzleAnswer,
  listCommunityComments,
  listCommunityPosts,
  submitCommunityPuzzle,
  toggleCommunityFavorite,
  toggleCommunityLike
} from "../api";
import { letters, starPoints } from "../utils/go";

defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const route = useRoute();
const router = useRouter();

const tabs = [
  { value: "ALL", label: "全部" },
  { value: "POST", label: "讨论" },
  { value: "PUZZLE", label: "题目" }
];

const editorTools = [
  { value: "BLACK", label: "黑子" },
  { value: "WHITE", label: "白子" },
  { value: "ANSWER", label: "答案" },
  { value: "ERASE", label: "清除" }
];

const posts = ref([]);
const activePost = ref(null);
const comments = ref([]);
const selectedType = ref("ALL");
const commentDraft = ref("");
const replyDraft = ref("");
const replyTarget = ref("");
const answer = ref(null);
const submittedMove = ref(null);
const puzzleMessage = ref("点击棋盘空点提交答案。");
const message = ref("");
const includePuzzle = ref(false);
const publisherVisible = ref(false);
const imageInput = ref(null);
const imageFile = ref(null);
const imagePreviewUrl = ref("");

const form = reactive({
  title: "",
  content: ""
});

const editor = reactive({
  size: 9,
  turn: "BLACK",
  level: 1,
  tool: "BLACK",
  answerIndex: -1,
  board: Array(81).fill(0)
});

const activeRoutePostId = computed(() => route.params.postId || "");
const isDetailPage = computed(() => Boolean(activeRoutePostId.value));
const selectedImageMeta = computed(() => {
  if (!imageFile.value) return "";
  return `${imageFile.value.name} · ${formatSize(imageFile.value.size)}`;
});

const editorBoardStyle = computed(() => ({
  "--size": editor.size,
  "--edge": `${50 / editor.size}%`,
  gridTemplateColumns: `repeat(${editor.size}, 1fr)`,
  gridTemplateRows: `repeat(${editor.size}, 1fr)`
}));

const editorStarSet = computed(() => new Set(starPoints(editor.size).map(([x, y]) => y * editor.size + x)));

const answerIndex = computed(() => {
  if (!activePost.value?.puzzle || !answer.value) return -1;
  return answer.value.y * activePost.value.puzzle.size + answer.value.x;
});

const answerVisible = computed(() => answerIndex.value >= 0);

const communityPuzzleBoard = computed(() => {
  const puzzle = activePost.value?.puzzle;
  if (!puzzle) return [];
  const board = [...(puzzle.board || [])];
  if (!submittedMove.value) {
    return board;
  }
  const index = submittedMove.value.y * puzzle.size + submittedMove.value.x;
  if (board[index] === 0) {
    board[index] = puzzle.turn === "WHITE" ? 2 : 1;
  }
  return board;
});

const submittedMoveIndex = computed(() => {
  if (!activePost.value?.puzzle || !submittedMove.value) return -1;
  return submittedMove.value.y * activePost.value.puzzle.size + submittedMove.value.x;
});

async function loadPosts() {
  try {
    posts.value = await listCommunityPosts({ type: selectedType.value });
    if (!isDetailPage.value) {
      activePost.value = null;
      comments.value = [];
    } else if (activePost.value) {
      const refreshedPost = posts.value.find((post) => post.id === activePost.value.id);
      if (refreshedPost) {
        replacePost(refreshedPost);
      } else {
        activePost.value = null;
        comments.value = [];
        resetPuzzleState();
      }
    }
    message.value = "";
  } catch (error) {
    message.value = error.message;
  }
}

async function selectType(type) {
  selectedType.value = type;
  activePost.value = null;
  comments.value = [];
  await loadPosts();
}

function openPost(id) {
  router.push({ name: "community-detail", params: { postId: id } });
}

function backToCommunity() {
  router.push({ name: "community" });
}

async function selectPost(id) {
  try {
    activePost.value = await getCommunityPost(id);
    resetPuzzleState();
    await loadComments();
  } catch (error) {
    message.value = error.message;
  }
}

async function loadComments() {
  if (!activePost.value) return;
  comments.value = await listCommunityComments(activePost.value.id);
}

async function toggleLike() {
  if (!activePost.value) return;
  try {
    replacePost(await toggleCommunityLike(activePost.value.id));
  } catch (error) {
    message.value = error.message;
  }
}

async function toggleFavorite() {
  if (!activePost.value) return;
  try {
    replacePost(await toggleCommunityFavorite(activePost.value.id));
  } catch (error) {
    message.value = error.message;
  }
}

async function reportPost(post) {
  if (!post?.id) return;
  let value = "";
  try {
    const result = await ElMessageBox.prompt("请填写举报原因，管理员会在运营审核中处理。", "举报内容", {
      inputPlaceholder: "例如：广告、违规内容、恶意攻击等",
      inputValidator: (text) => Boolean(text && text.trim()),
      inputErrorMessage: "举报原因不能为空",
      confirmButtonText: "提交举报",
      cancelButtonText: "取消"
    });
    value = result.value;
  } catch {
    return;
  }
  try {
    await createModerationReport({
      targetType: "POST",
      targetId: post.id,
      reason: value
    });
    ElMessage.success("举报已提交，管理员会尽快处理。");
  } catch (error) {
    ElMessage.error(error.message || "举报提交失败");
  }
}

async function sendComment(parentId) {
  if (!activePost.value) return;
  const content = parentId ? replyDraft.value : commentDraft.value;
  if (!content.trim()) return;
  try {
    await createCommunityComment(activePost.value.id, { parentId, content });
    commentDraft.value = "";
    replyDraft.value = "";
    replyTarget.value = "";
    activePost.value.commentCount += 1;
    await loadComments();
    await loadPosts();
  } catch (error) {
    message.value = error.message;
  }
}

async function submitPuzzleAnswer(index) {
  if (!activePost.value?.puzzle || answerVisible.value) return;
  const size = activePost.value.puzzle.size;
  try {
    const result = await submitCommunityPuzzle(activePost.value.id, {
      x: index % size,
      y: Math.floor(index / size)
    });
    submittedMove.value = result.move;
    puzzleMessage.value = result.message;
    activePost.value.solutionCount = result.solutionCount;
    if (result.correct && activePost.value.puzzle) {
      activePost.value.puzzle.solvedByCurrentUser = true;
    }
    await loadPosts();
  } catch (error) {
    puzzleMessage.value = error.message;
  }
}

async function showAnswer() {
  if (!activePost.value?.puzzle) return;
  try {
    answer.value = await getCommunityPuzzleAnswer(activePost.value.id);
    puzzleMessage.value = "答案已标记在棋盘上。";
  } catch (error) {
    puzzleMessage.value = error.message;
  }
}

async function publishPost() {
  try {
    const payload = {
      title: form.title,
      content: form.content,
      image: imageFile.value
    };
    if (includePuzzle.value) {
      if (editor.answerIndex < 0) {
        message.value = "请在题目编辑器中标记答案。";
        return;
      }
      payload.puzzle = {
        title: form.title,
        description: form.content,
        size: editor.size,
        board: editor.board,
        turn: editor.turn,
        answerX: editor.answerIndex % editor.size,
        answerY: Math.floor(editor.answerIndex / editor.size),
        level: editor.level
      };
    }
    await createCommunityPost(payload);
    form.title = "";
    form.content = "";
    includePuzzle.value = false;
    clearPublishImage();
    resetEditorBoard();
    message.value = "发布成功。";
    publisherVisible.value = false;
    await loadPosts();
  } catch (error) {
    message.value = error.message;
  }
}

function openPublisher() {
  message.value = "";
  publisherVisible.value = true;
}

function openImagePicker() {
  imageInput.value?.click();
}

function selectPublishImage(event) {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    message.value = "请选择图片文件。";
    clearPublishImage();
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    message.value = "图片不能超过 10MB。";
    clearPublishImage();
    return;
  }
  if (imagePreviewUrl.value) {
    URL.revokeObjectURL(imagePreviewUrl.value);
  }
  imageFile.value = file;
  imagePreviewUrl.value = URL.createObjectURL(file);
  message.value = "图片已选择，也可以移除后不上传。";
}

function clearPublishImage() {
  imageFile.value = null;
  if (imagePreviewUrl.value) {
    URL.revokeObjectURL(imagePreviewUrl.value);
    imagePreviewUrl.value = "";
  }
  if (imageInput.value) {
    imageInput.value.value = "";
  }
}

function replacePost(post) {
  if (!post) return;
  activePost.value = post;
  const index = posts.value.findIndex((item) => item.id === post.id);
  if (index >= 0) {
    posts.value.splice(index, 1, post);
  }
}

function resetPuzzleState() {
  answer.value = null;
  submittedMove.value = null;
  puzzleMessage.value = "点击棋盘空点提交答案。";
}

function resetEditorBoard() {
  editor.board = Array(editor.size * editor.size).fill(0);
  editor.answerIndex = -1;
}

function editPoint(index) {
  if (editor.tool === "ANSWER") {
    if (editor.board[index] !== 0) {
      message.value = "答案必须标记在空点上。";
      return;
    }
    editor.answerIndex = index;
    return;
  }
  if (editor.tool === "ERASE") {
    editor.board[index] = 0;
    if (editor.answerIndex === index) {
      editor.answerIndex = -1;
    }
    return;
  }
  editor.board[index] = editor.tool === "BLACK" ? 1 : 2;
  if (editor.answerIndex === index) {
    editor.answerIndex = -1;
  }
}

function editorCoord(index) {
  const x = index % editor.size;
  const y = Math.floor(index / editor.size);
  return `${letters[x]}${editor.size - y}`;
}

function colorLabel(color) {
  return color === "WHITE" ? "白棋" : "黑棋";
}

function formatTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatSize(value) {
  if (!value) return "0 KB";
  if (value < 1024 * 1024) {
    return `${Math.max(1, Math.round(value / 1024))} KB`;
  }
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

onBeforeUnmount(clearPublishImage);

onMounted(async () => {
  if (activeRoutePostId.value) {
    await selectPost(activeRoutePostId.value);
  } else {
    await loadPosts();
  }
});

watch(activeRoutePostId, async (postId) => {
  commentDraft.value = "";
  replyDraft.value = "";
  replyTarget.value = "";
  if (postId) {
    await selectPost(postId);
  } else {
    activePost.value = null;
    comments.value = [];
    resetPuzzleState();
    await loadPosts();
  }
});
</script>
