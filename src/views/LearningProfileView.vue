<template>
  <section class="workspace learning-profile-workspace">
    <section class="stage">
      <header class="topbar">
        <div>
          <h2>学习画像</h2>
          <p>根据闯关记录生成能力雷达、今日重点和配套学习建议。</p>
        </div>
        <el-button :icon="Refresh" plain :loading="loading" @click="loadProfile">刷新</el-button>
      </header>

      <section class="panel focus-panel">
        <div>
          <span class="section-kicker">今日重点</span>
          <h2>{{ profile.dailyFocus || fallbackFocus }}</h2>
        </div>
        <div class="focus-metrics">
          <div>
            <span>平均能力</span>
            <strong>{{ averageScore }}</strong>
          </div>
          <div>
            <span>优势方向</span>
            <strong>{{ profile.strongestAbilityName || strongestAbility?.name || "-" }}</strong>
          </div>
          <div>
            <span>优先提升</span>
            <strong>{{ profile.weakestAbilityName || weakestAbility?.name || "-" }}</strong>
          </div>
        </div>
      </section>

      <section class="panel ability-panel">
        <h2>能力雷达</h2>
        <div v-if="loading" class="empty-state">正在加载学习画像...</div>
        <div v-else class="ability-content">
          <div v-if="radarAbilities.length >= 3" class="ability-radar" aria-label="能力雷达图">
            <svg class="ability-radar-svg" viewBox="0 0 240 240" role="img">
              <title>能力雷达图</title>
              <g class="radar-grid">
                <polygon
                  v-for="level in radarGridPolygons"
                  :key="level.value"
                  :points="level.points"
                />
              </g>
              <g class="radar-axis">
                <line
                  v-for="axis in radarAxes"
                  :key="axis.code"
                  :x1="RADAR_CENTER"
                  :y1="RADAR_CENTER"
                  :x2="axis.x"
                  :y2="axis.y"
                />
              </g>
              <polygon class="radar-area" :points="radarAreaPoints" />
              <g class="radar-points">
                <circle
                  v-for="point in radarDataPoints"
                  :key="point.code"
                  :cx="point.x"
                  :cy="point.y"
                  r="4.2"
                />
              </g>
              <g class="radar-labels">
                <text
                  v-for="label in radarLabels"
                  :key="label.code"
                  :x="label.x"
                  :y="label.y"
                  :text-anchor="label.anchor"
                  :dominant-baseline="label.baseline"
                >
                  <tspan class="radar-label-name">{{ label.name }}</tspan>
                  <tspan class="radar-label-score" :x="label.x" dy="14">{{ label.score }}分</tspan>
                </text>
              </g>
            </svg>

            <div class="radar-guidance">
              <span class="section-kicker">推荐节奏</span>
              <h3>{{ weakestAbility?.name || "综合能力" }}</h3>
              <p>{{ weakestAbility ? abilityAdvice(weakestAbility) : "保持稳定练习，先完成推荐题和到期复习。" }}</p>
            </div>
          </div>

          <div class="ability-grid">
            <article v-for="item in radarAbilities" :key="item.code" class="ability-card">
              <div class="ability-card-head">
                <strong>{{ item.name }}</strong>
                <span>{{ item.score }}</span>
              </div>
              <el-progress :percentage="item.score" :stroke-width="12" />
              <p>{{ abilityAdvice(item) }}</p>
              <small>{{ item.correct }}/{{ item.attempts }} 正确</small>
            </article>
            <div v-if="!radarAbilities.length" class="empty-state">暂无能力数据。</div>
          </div>
        </div>
      </section>
    </section>

    <aside class="side">
      <section class="panel">
        <h2>推荐练习</h2>
        <div v-if="!recommended.length" class="empty-state">暂无推荐题目。</div>
        <button v-for="puzzle in recommended" :key="puzzle.id" class="profile-resource-link" type="button" @click="openPuzzle(puzzle.id)">
          <strong>{{ puzzle.title }}</strong>
          <span>{{ puzzle.typeName || "综合" }} · Lv.{{ puzzle.level }}</span>
        </button>
      </section>

      <section class="panel">
        <h2>间隔复习</h2>
        <div v-if="!review.length" class="empty-state">暂无到期复习。</div>
        <button v-for="puzzle in review" :key="puzzle.id" class="profile-resource-link" type="button" @click="openPuzzle(puzzle.id)">
          <strong>{{ puzzle.title }}</strong>
          <span>错题复盘</span>
        </button>
      </section>

      <section class="panel">
        <h2>配套学习资源</h2>
        <div v-if="!recommendedResources.length" class="empty-state">暂无配套资源。</div>
        <button
          v-for="resource in recommendedResources"
          :key="`${resource.kind}-${resource.id}`"
          class="profile-resource-link"
          type="button"
          @click="openResource(resource)"
        >
          <strong>{{ resource.title }}</strong>
          <span>{{ resource.label }}</span>
        </button>
      </section>
    </aside>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { Refresh } from "@element-plus/icons-vue";
import { getLearningProfile } from "../api";
import "../styles/learning-profile.css";

const RADAR_CENTER = 120;
const RADAR_RADIUS = 72;
const RADAR_LABEL_RADIUS = 101;
const RADAR_LEVELS = [20, 40, 60, 80, 100];

const router = useRouter();
const loading = ref(false);
const profile = ref({});

const recommended = computed(() => profile.value.recommendedPuzzles || []);
const review = computed(() => profile.value.reviewPuzzles || []);
const recommendedResources = computed(() => {
  const videos = (profile.value.recommendedVideos || []).map((item) => ({
    ...item,
    kind: "video",
    label: `视频 · ${item.collectionTypeName || item.collectionTitle || "课程资源"}`
  }));
  const documents = (profile.value.recommendedDocuments || []).map((item) => ({
    ...item,
    kind: "document",
    label: `文档 · ${item.typeName || "学习资料"}`
  }));
  return [...videos, ...documents].slice(0, 8);
});
const radarAbilities = computed(() => {
  return (profile.value.abilities || []).map((item) => ({
    ...item,
    name: abilityName(item),
    score: clampScore(item.score)
  }));
});
const averageScore = computed(() => {
  if (Number.isFinite(Number(profile.value.averageScore))) {
    return clampScore(profile.value.averageScore);
  }
  if (!radarAbilities.value.length) return 0;
  const total = radarAbilities.value.reduce((sum, item) => sum + item.score, 0);
  return Math.round(total / radarAbilities.value.length);
});
const fallbackFocus = computed(() => {
  const ability = weakestAbility.value?.name || "基础能力";
  return `今日重点：围绕${ability}完成推荐练习，并复盘到期错题。`;
});
const strongestAbility = computed(() => {
  return [...radarAbilities.value].sort((left, right) => right.score - left.score)[0];
});
const weakestAbility = computed(() => {
  return [...radarAbilities.value].sort((left, right) => left.score - right.score)[0];
});
const radarGridPolygons = computed(() => {
  const total = radarAbilities.value.length;
  return RADAR_LEVELS.map((value) => ({
    value,
    points: radarAbilities.value.map((_, index) => formatPoint(radarPoint(index, total, value))).join(" ")
  }));
});
const radarAxes = computed(() => {
  const total = radarAbilities.value.length;
  return radarAbilities.value.map((item, index) => ({
    code: item.code,
    ...radarPoint(index, total, 100)
  }));
});
const radarDataPoints = computed(() => {
  const total = radarAbilities.value.length;
  return radarAbilities.value.map((item, index) => ({
    code: item.code,
    ...radarPoint(index, total, item.score)
  }));
});
const radarAreaPoints = computed(() => {
  return radarDataPoints.value.map(formatPoint).join(" ");
});
const radarLabels = computed(() => {
  const total = radarAbilities.value.length;
  return radarAbilities.value.map((item, index) => {
    const point = radarPoint(index, total, 100, RADAR_LABEL_RADIUS);
    return {
      code: item.code,
      name: item.name,
      score: item.score,
      ...point,
      anchor: textAnchor(point.x),
      baseline: textBaseline(point.y)
    };
  });
});

onMounted(loadProfile);

async function loadProfile() {
  loading.value = true;
  try {
    profile.value = await getLearningProfile();
  } finally {
    loading.value = false;
  }
}

function abilityName(item) {
  const names = {
    "pt-life-and-death": "死活能力",
    "pt-tesuji": "手筋能力",
    "pt-endgame": "官子能力",
    "pt-opening": "布局能力"
  };
  return names[item.code] || item.name || "综合能力";
}

function abilityAdvice(item) {
  const advices = {
    "Keep current rhythm": "保持当前练习节奏",
    "Add focused review": "增加专项复习",
    "Prioritize basics and spaced review": "优先巩固基础并安排间隔复习"
  };
  return advices[item.advice] || item.advice || "继续保持练习。";
}

function openPuzzle(puzzleId) {
  router.push({
    path: "/puzzle",
    query: { puzzleId }
  });
}

function openResource(resource) {
  router.push(resource.kind === "video" ? "/videos" : "/documents");
}

function clampScore(value) {
  const score = Number(value);
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function radarPoint(index, total, score, radius = RADAR_RADIUS) {
  if (!total) {
    return { x: RADAR_CENTER, y: RADAR_CENTER };
  }
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / total;
  const distance = (radius * clampScore(score)) / 100;
  return {
    x: round(RADAR_CENTER + Math.cos(angle) * distance),
    y: round(RADAR_CENTER + Math.sin(angle) * distance)
  };
}

function formatPoint(point) {
  return `${point.x},${point.y}`;
}

function round(value) {
  return Number(value.toFixed(2));
}

function textAnchor(x) {
  if (x < RADAR_CENTER - 8) return "end";
  if (x > RADAR_CENTER + 8) return "start";
  return "middle";
}

function textBaseline(y) {
  if (y < RADAR_CENTER - 8) return "auto";
  if (y > RADAR_CENTER + 8) return "hanging";
  return "middle";
}
</script>
