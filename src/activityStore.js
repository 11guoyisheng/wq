import { reactive } from "vue";
import {
  createActivity,
  createActivityChallenge as apiCreateActivityChallenge,
  deleteActivityMaterial as apiDeleteActivityMaterial,
  deleteActivityChallenge as apiDeleteActivityChallenge,
  deleteActivity,
  generateActivityMatches as apiGenerateActivityMatches,
  getActivity,
  listActivityMaterials,
  listActivities as apiListActivities,
  listActivityChallenges,
  listActivityMatches,
  listMyActivities as apiListMyActivities,
  listActivityTypes,
  listActivityRegistrations,
  listActivityResults,
  listAdminActivities,
  listAdminActivityTypes,
  listAdminActivityMaterials,
  saveActivityMatchResult as apiSaveActivityMatchResult,
  saveActivityResults as apiSaveActivityResults,
  submitActivityChallenge as apiSubmitActivityChallenge,
  toggleActivityRegistration as apiToggleActivityRegistration,
  updateActivity,
  updateActivityChallenge as apiUpdateActivityChallenge,
  uploadActivityMaterial as apiUploadActivityMaterial
} from "./api";

export const defaultActivityTypes = [
  { value: "MATCH", label: "赛事" },
  { value: "STUDY", label: "研修" },
  { value: "CHALLENGE", label: "挑战" },
  { value: "SALON", label: "雅集" }
];

export const activityState = reactive({
  activities: [],
  types: defaultActivityTypes,
  registrations: {},
  challenges: {},
  matches: {},
  materials: {},
  results: {},
  loading: false,
  message: ""
});

export const activityTypes = activityState.types;

export async function loadActivityTypes({ admin = false } = {}) {
  const types = admin ? await listAdminActivityTypes() : await listActivityTypes();
  activityState.types.splice(0, activityState.types.length, ...types.map(normalizeType));
  return activityState.types;
}

export async function loadActivities({ admin = false } = {}) {
  activityState.loading = true;
  activityState.message = "";
  try {
    const [activities] = await Promise.all([
      admin ? listAdminActivities() : apiListActivities(),
      loadActivityTypes({ admin })
    ]);
    activityState.activities = activities.map(normalizeActivity);
  } catch (error) {
    activityState.message = error.message || "活动加载失败";
    throw error;
  } finally {
    activityState.loading = false;
  }
}

export async function loadMyActivities() {
  activityState.loading = true;
  activityState.message = "";
  try {
    const [activities] = await Promise.all([
      apiListMyActivities(),
      loadActivityTypes()
    ]);
    activityState.activities = activities.map(normalizeActivity);
    return activityState.activities;
  } catch (error) {
    activityState.message = error.message || "我的活动加载失败";
    throw error;
  } finally {
    activityState.loading = false;
  }
}

export async function loadActivity(id) {
  const activity = await getActivity(id);
  mergeActivity(activity);
  return activity;
}

export function listActivities({ includeUnpublished = false } = {}) {
  return activityState.activities
    .filter((activity) => includeUnpublished || activity.published)
    .slice()
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

export function findActivity(id, options) {
  return listActivities(options).find((activity) => activity.id === id) || null;
}

export function typeLabel(typeOrActivity) {
  if (typeof typeOrActivity === "object" && typeOrActivity !== null) {
    return typeOrActivity.typeName || typeLabel(typeOrActivity.type);
  }
  return activityState.types.find((item) => item.value === typeOrActivity)?.label || "活动";
}

export function getActivityJoined(activity) {
  return Number(activity?.joined ?? activity?.baseJoined ?? 0);
}

export function getRegistrationList(activityId) {
  if (!activityId) return [];
  return activityState.registrations[activityId] || [];
}

export function getActivityResults(activityId) {
  if (!activityId) return [];
  return activityState.results[activityId] || findActivity(activityId, { includeUnpublished: true })?.results || [];
}

export function getActivityMatches(activityId) {
  if (!activityId) return [];
  return activityState.matches[activityId] || findActivity(activityId, { includeUnpublished: true })?.matches || [];
}

export function getActivityMaterials(activityId) {
  if (!activityId) return [];
  return activityState.materials[activityId] || findActivity(activityId, { includeUnpublished: true })?.materials || [];
}

export function isRegistered(activityId) {
  return Boolean(findActivity(activityId, { includeUnpublished: true })?.registered);
}

export async function toggleActivityRegistration(activityId) {
  const activity = await apiToggleActivityRegistration(activityId);
  mergeActivity(activity);
  return Boolean(activity.registered);
}

export async function upsertActivity(payload) {
  const activity = payload.id
    ? await updateActivity(payload.id, payload)
    : await createActivity(payload);
  mergeActivity(activity);
  return activity;
}

export async function removeActivity(id) {
  await deleteActivity(id);
  const index = activityState.activities.findIndex((activity) => activity.id === id);
  if (index >= 0) {
    activityState.activities.splice(index, 1);
  }
  delete activityState.registrations[id];
  delete activityState.challenges[id];
  delete activityState.matches[id];
  delete activityState.materials[id];
  delete activityState.results[id];
}

export async function loadRegistrationList(activityId) {
  const registrations = await listActivityRegistrations(activityId);
  activityState.registrations[activityId] = registrations;
  return registrations;
}

export async function loadActivityResults(activityId) {
  const results = await listActivityResults(activityId);
  activityState.results[activityId] = normalizeResults(results);
  syncActivityResults(activityId, activityState.results[activityId]);
  return activityState.results[activityId];
}

export async function loadActivityMatches(activityId) {
  const matches = await listActivityMatches(activityId);
  activityState.matches[activityId] = normalizeMatches(matches);
  syncActivityMatches(activityId, activityState.matches[activityId]);
  return activityState.matches[activityId];
}

export async function loadActivityMaterials(activityId, { admin = false } = {}) {
  const materials = admin ? await listAdminActivityMaterials(activityId) : await listActivityMaterials(activityId);
  activityState.materials[activityId] = normalizeMaterials(materials);
  syncActivityMaterials(activityId, activityState.materials[activityId]);
  return activityState.materials[activityId];
}

export async function addActivityMaterial(activityId, payload) {
  const material = await apiUploadActivityMaterial(activityId, payload);
  const current = getActivityMaterials(activityId).filter((item) => item.id !== material.id);
  activityState.materials[activityId] = normalizeMaterials([...current, material]);
  syncActivityMaterials(activityId, activityState.materials[activityId]);
  return normalizeMaterial(material);
}

export async function removeActivityMaterial(activityId, materialId) {
  await apiDeleteActivityMaterial(activityId, materialId);
  activityState.materials[activityId] = getActivityMaterials(activityId).filter((item) => item.id !== materialId);
  syncActivityMaterials(activityId, activityState.materials[activityId]);
}

export function getActivityChallenges(activityId) {
  if (!activityId) return [];
  return activityState.challenges[activityId] || findActivity(activityId, { includeUnpublished: true })?.challengeQuestions || [];
}

export async function loadActivityChallenges(activityId) {
  const challenges = await listActivityChallenges(activityId);
  activityState.challenges[activityId] = normalizeChallenges(challenges);
  syncActivityChallenges(activityId, activityState.challenges[activityId]);
  return activityState.challenges[activityId];
}

export async function upsertActivityChallenge(activityId, payload) {
  const challenge = payload.id
    ? await apiUpdateActivityChallenge(activityId, payload.id, payload)
    : await apiCreateActivityChallenge(activityId, payload);
  const current = getActivityChallenges(activityId).filter((item) => item.id !== challenge.id);
  activityState.challenges[activityId] = normalizeChallenges([...current, challenge]);
  syncActivityChallenges(activityId, activityState.challenges[activityId]);
  return normalizeChallenge(challenge);
}

export async function removeActivityChallenge(activityId, questionId) {
  await apiDeleteActivityChallenge(activityId, questionId);
  activityState.challenges[activityId] = getActivityChallenges(activityId).filter((item) => item.id !== questionId);
  syncActivityChallenges(activityId, activityState.challenges[activityId]);
}

export async function submitActivityChallenge(activityId, questionId, payload) {
  const attempt = await apiSubmitActivityChallenge(activityId, questionId, payload);
  const challenges = await listActivityChallenges(activityId);
  activityState.challenges[activityId] = normalizeChallenges(challenges);
  syncActivityChallenges(activityId, activityState.challenges[activityId]);
  return attempt;
}

export async function generateActivityMatches(activityId, payload = {}) {
  const matches = await apiGenerateActivityMatches(activityId, payload);
  activityState.matches[activityId] = normalizeMatches(matches);
  syncActivityMatches(activityId, activityState.matches[activityId]);
  return activityState.matches[activityId];
}

export async function saveActivityMatchResult(activityId, matchId, payload) {
  const matches = await apiSaveActivityMatchResult(activityId, matchId, payload);
  activityState.matches[activityId] = normalizeMatches(matches);
  syncActivityMatches(activityId, activityState.matches[activityId]);
  return activityState.matches[activityId];
}

export async function saveActivityResults(activityId, results) {
  const saved = await apiSaveActivityResults(activityId, results);
  activityState.results[activityId] = normalizeResults(saved);
  syncActivityResults(activityId, activityState.results[activityId]);
  return activityState.results[activityId];
}

function mergeActivity(activity) {
  const normalized = normalizeActivity(activity);
  const index = activityState.activities.findIndex((item) => item.id === normalized.id);
  if (index >= 0) {
    activityState.activities.splice(index, 1, normalized);
  } else {
    activityState.activities.push(normalized);
  }
}

function normalizeActivity(activity) {
  const results = normalizeResults(activity.results);
  const matches = normalizeMatches(activity.matches);
  const materials = normalizeMaterials(activity.materials);
  const challenges = normalizeChallenges(activity.challengeQuestions);
  return {
    ...activity,
    capacity: Number(activity.capacity) || 0,
    baseJoined: Number(activity.baseJoined) || 0,
    priceFen: Number(activity.priceFen) || 0,
    paid: Number(activity.priceFen) > 0 || Boolean(activity.paid),
    joined: Number(activity.joined ?? activity.baseJoined) || 0,
    rules: Array.isArray(activity.rules) ? activity.rules : [],
    agenda: Array.isArray(activity.agenda) ? activity.agenda : [],
    challengeQuestions: challenges,
    matches,
    materials,
    results,
    published: activity.published !== false,
    featured: Boolean(activity.featured),
    registered: Boolean(activity.registered)
  };
}

function normalizeMaterials(materials) {
  return Array.isArray(materials)
    ? materials
        .map(normalizeMaterial)
        .sort((a, b) => (a.sortOrder - b.sortOrder) || `${a.createdAt || ""}`.localeCompare(`${b.createdAt || ""}`))
    : [];
}

function normalizeMaterial(material) {
  return {
    ...material,
    materialType: material?.materialType || "VIDEO",
    title: material?.title || "",
    description: material?.description || "",
    originalFilename: material?.originalFilename || "",
    contentType: material?.contentType || "",
    sizeBytes: Number(material?.sizeBytes) || 0,
    sortOrder: Number(material?.sortOrder) || 0,
    published: material?.published !== false
  };
}

function normalizeChallenges(challenges) {
  return Array.isArray(challenges)
    ? challenges
        .map(normalizeChallenge)
        .sort((a, b) => {
          if (a.daily !== b.daily) return a.daily ? -1 : 1;
          return `${a.challengeDate || ""} ${a.createdAt || ""}`.localeCompare(`${b.challengeDate || ""} ${b.createdAt || ""}`);
        })
    : [];
}

function normalizeChallenge(challenge) {
  const size = Number(challenge?.size) || 9;
  const board = Array.isArray(challenge?.board) && challenge.board.length === size * size
    ? challenge.board.map((value) => Number(value) || 0)
    : Array(size * size).fill(0);
  return {
    ...challenge,
    size,
    board,
    daily: Boolean(challenge?.daily),
    challengeDate: challenge?.challengeDate || "",
    rewardExp: Number(challenge?.rewardExp) || 0,
    attemptCount: Number(challenge?.attemptCount) || 0,
    passCount: Number(challenge?.passCount) || 0,
    published: challenge?.published !== false,
    turn: challenge?.turn || "BLACK",
    answerColor: challenge?.answerColor || challenge?.turn || "BLACK",
    answerX: challenge?.answerX ?? null,
    answerY: challenge?.answerY ?? null,
    userAttempt: challenge?.userAttempt || null
  };
}

function normalizeResults(results) {
  return Array.isArray(results)
    ? results
        .map((result) => ({
          ...result,
          rank: Number(result.rank) || 0,
          rewardExp: Number(result.rewardExp) || 0,
          score: result.score || "",
          remark: result.remark || ""
        }))
        .sort((a, b) => a.rank - b.rank)
    : [];
}

function normalizeMatches(matches) {
  return Array.isArray(matches)
    ? matches
        .map((match) => ({
          ...match,
          roundNo: Number(match.roundNo) || 0,
          boardNo: Number(match.boardNo) || 0,
          resultText: match.resultText || "",
          remark: match.remark || ""
        }))
        .sort((a, b) => (a.roundNo - b.roundNo) || (a.boardNo - b.boardNo))
    : [];
}

function syncActivityMatches(activityId, matches) {
  const activity = activityState.activities.find((item) => item.id === activityId);
  if (activity) {
    activity.matches = matches;
  }
}

function syncActivityMaterials(activityId, materials) {
  const activity = activityState.activities.find((item) => item.id === activityId);
  if (activity) {
    activity.materials = materials;
  }
}

function syncActivityChallenges(activityId, challenges) {
  const activity = activityState.activities.find((item) => item.id === activityId);
  if (activity) {
    activity.challengeQuestions = challenges;
  }
}

function syncActivityResults(activityId, results) {
  const activity = activityState.activities.find((item) => item.id === activityId);
  if (activity) {
    activity.results = results;
  }
}

function normalizeType(type) {
  return {
    ...type,
    value: type.value || type.id,
    label: type.label || type.name || "活动"
  };
}
