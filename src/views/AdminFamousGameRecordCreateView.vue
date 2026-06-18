<template>
  <section class="famous-record-workspace">
    <header class="topbar">
      <div>
        <h2>新增棋谱</h2>
        <p>上传或粘贴 SGF，并设置是否发布、是否收费。</p>
      </div>
      <el-button :icon="ArrowLeft" plain @click="router.push('/admin/famous-games')">返回</el-button>
    </header>

    <div v-if="!currentUser?.isAdmin" class="empty-state">当前账号没有棋谱管理权限。</div>

    <form v-else class="panel famous-record-admin-form" @submit.prevent="submitRecord">
      <label>
        棋谱标题
        <input v-model.trim="uploadForm.title" type="text" maxlength="100" />
      </label>

      <div class="famous-record-form-row">
        <label>
          黑方棋手
          <input v-model.trim="uploadForm.blackPlayer" type="text" maxlength="60" />
        </label>
        <label>
          白方棋手
          <input v-model.trim="uploadForm.whitePlayer" type="text" maxlength="60" />
        </label>
      </div>

      <div class="famous-record-form-row">
        <label>
          赛事
          <input v-model.trim="uploadForm.eventName" type="text" maxlength="100" />
        </label>
        <label>
          日期
          <input v-model.trim="uploadForm.gameDate" type="text" maxlength="20" placeholder="YYYY-MM-DD" />
        </label>
      </div>

      <div class="famous-record-form-row compact">
        <label>
          棋盘
          <select v-model.number="uploadForm.boardSize">
            <option :value="19">19 路</option>
            <option :value="13">13 路</option>
            <option :value="9">9 路</option>
          </select>
        </label>
        <label>
          贴目
          <input v-model.number="uploadForm.komi" type="number" min="0" max="20" step="0.5" />
        </label>
        <label>
          结果
          <input v-model.trim="uploadForm.result" type="text" maxlength="80" placeholder="例如：B+R" />
        </label>
      </div>

      <label>
        棋谱说明
        <textarea v-model.trim="uploadForm.description" maxlength="800"></textarea>
      </label>

      <div class="resource-fee-box">
        <el-checkbox v-model="uploadForm.isPaid">设为收费棋谱</el-checkbox>
        <label>
          收费金额（元）
          <input
            v-model.number="uploadForm.priceYuan"
            type="number"
            min="0"
            max="9999.99"
            step="0.01"
            :disabled="!uploadForm.isPaid"
          />
        </label>
        <small>当前价格：{{ uploadForm.isPaid ? priceText({ priceFen: yuanToFen(uploadForm.priceYuan) }) : "免费" }}</small>
      </div>

      <label class="famous-record-file-box" :class="{ ready: uploadForm.file }">
        <input ref="fileInput" type="file" accept=".sgf,application/x-go-sgf,text/plain" @change="onFileChange" />
        <el-icon><UploadFilled /></el-icon>
        <strong>{{ uploadForm.file ? uploadForm.file.name : "选择 SGF 棋谱文件" }}</strong>
        <small>{{ uploadForm.file ? selectedFileMeta : "可选；也可以直接粘贴 SGF 内容" }}</small>
      </label>

      <label>
        SGF 内容
        <textarea
          v-model.trim="uploadForm.sgfContent"
          class="famous-record-sgf-textarea"
          placeholder="(;GM[1]FF[4]SZ[19];B[pd];W[dd]...)"
        ></textarea>
      </label>

      <el-checkbox v-model="uploadForm.published">保存后立即发布</el-checkbox>

      <div class="form-actions">
        <span>{{ message }}</span>
        <el-button plain @click="resetUploadForm">清空</el-button>
        <el-button plain @click="router.push('/admin/famous-games')">返回</el-button>
        <el-button type="primary" native-type="submit" :loading="uploading">保存棋谱</el-button>
      </div>
    </form>
  </section>
</template>

<script setup>
import "../styles/famous-game-records.css";
import { computed, reactive, ref } from "vue";
import { ArrowLeft, UploadFilled } from "@element-plus/icons-vue";
import { useRouter } from "vue-router";
import { uploadFamousGameRecord } from "../api";

defineProps({
  currentUser: {
    type: Object,
    default: null
  }
});

const router = useRouter();
const uploading = ref(false);
const message = ref("金额填 0 表示免费。");
const fileInput = ref(null);
const uploadForm = reactive(defaultForm());

const selectedFileMeta = computed(() => {
  if (!uploadForm.file) return "";
  return `${(uploadForm.file.size / 1024).toFixed(1)} KB`;
});

function defaultForm() {
  return {
    title: "",
    description: "",
    blackPlayer: "",
    whitePlayer: "",
    eventName: "",
    gameDate: "",
    boardSize: 19,
    komi: 6.5,
    result: "",
    sgfContent: "",
    published: true,
    isPaid: false,
    priceYuan: 0,
    file: null
  };
}

function resetUploadForm() {
  Object.assign(uploadForm, defaultForm());
  message.value = "金额填 0 表示免费。";
  if (fileInput.value) {
    fileInput.value.value = "";
  }
}

function onFileChange(event) {
  uploadForm.file = event.target.files?.[0] || null;
}

async function submitRecord() {
  if (!validateForm()) return;
  uploading.value = true;
  try {
    await uploadFamousGameRecord({ ...uploadForm, priceFen: uploadForm.isPaid ? yuanToFen(uploadForm.priceYuan) : 0 });
    router.push("/admin/famous-games");
  } catch (error) {
    message.value = error.message;
  } finally {
    uploading.value = false;
  }
}

function validateForm() {
  if (!uploadForm.title) {
    message.value = "请填写棋谱标题。";
    return false;
  }
  if (!uploadForm.blackPlayer || !uploadForm.whitePlayer) {
    message.value = "请填写黑白双方棋手。";
    return false;
  }
  if (!uploadForm.file && !uploadForm.sgfContent) {
    message.value = "请上传 SGF 文件或粘贴 SGF 内容。";
    return false;
  }
  if (uploadForm.isPaid && yuanToFen(uploadForm.priceYuan) <= 0) {
    message.value = "收费棋谱请填写大于 0 的金额。";
    return false;
  }
  return true;
}

function yuanToFen(value) {
  return Math.round(Number(value || 0) * 100);
}

function priceText(record) {
  const priceFen = Number(record?.priceFen || 0);
  return priceFen > 0 ? `¥${(priceFen / 100).toFixed(2)}` : "免费";
}
</script>
