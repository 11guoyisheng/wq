const API_BASE = import.meta.env.VITE_API_BASE || defaultApiBase();
let authToken = localStorage.getItem("go_auth_token") || "";

function defaultApiBase() {
  if (typeof window === "undefined") {
    return "/api";
  }
  return `${window.location.origin}/api`;
}

export function setAuthToken(token) {
  authToken = token || "";
  if (authToken) {
    localStorage.setItem("go_auth_token", authToken);
  } else {
    localStorage.removeItem("go_auth_token");
  }
}

export function getAuthToken() {
  return authToken;
}

export function videoStreamUrl(video) {
  if (!video?.id) return "";
  const search = new URLSearchParams();
  if (authToken) {
    search.set("token", authToken);
  }
  const query = search.toString();
  return `${API_BASE}/videos/${encodeURIComponent(video.id)}/stream${query ? `?${query}` : ""}`;
}

export function documentViewUrl(document) {
  if (!document?.id) return "";
  const search = new URLSearchParams();
  if (authToken) {
    search.set("token", authToken);
  }
  const query = search.toString();
  return `${API_BASE}/documents/${encodeURIComponent(document.id)}/view${query ? `?${query}` : ""}#toolbar=0&navpanes=0`;
}

export function rawTeacherMaterialViewUrl(material) {
  if (!material?.id) return "";
  const search = new URLSearchParams();
  if (authToken) {
    search.set("token", authToken);
  }
  const query = search.toString();
  return `${API_BASE}/teachers/materials/${encodeURIComponent(material.id)}/view${query ? `?${query}` : ""}`;
}

export function teacherMaterialDownloadUrl(material) {
  if (!material?.id) return "";
  const search = new URLSearchParams();
  if (authToken) {
    search.set("token", authToken);
  }
  const query = search.toString();
  return `${API_BASE}/teachers/materials/${encodeURIComponent(material.id)}/download${query ? `?${query}` : ""}`;
}

export function activityMaterialViewUrl(material) {
  if (!material?.id) return "";
  const search = new URLSearchParams();
  if (authToken) {
    search.set("token", authToken);
  }
  const query = search.toString();
  return `${API_BASE}/activities/materials/${encodeURIComponent(material.id)}/view${query ? `?${query}` : ""}`;
}

export function activityMaterialDownloadUrl(material) {
  if (!material?.id) return "";
  const search = new URLSearchParams();
  if (authToken) {
    search.set("token", authToken);
  }
  const query = search.toString();
  return `${API_BASE}/activities/materials/${encodeURIComponent(material.id)}/download${query ? `?${query}` : ""}`;
}

export function isMarkdownMaterial(material) {
  const filename = String(material?.originalFilename || "").toLowerCase();
  const contentType = String(material?.contentType || "").toLowerCase();
  return filename.endsWith(".md") || contentType === "text/markdown" || contentType === "text/x-markdown";
}

export function teacherMaterialViewUrl(material) {
  if (!material?.id) return "";
  if (isMarkdownMaterial(material)) {
    const search = new URLSearchParams();
    if (material.title) {
      search.set("title", material.title);
    }
    if (material.originalFilename) {
      search.set("filename", material.originalFilename);
    }
    const query = search.toString();
    return `/teacher-materials/${encodeURIComponent(material.id)}/preview${query ? `?${query}` : ""}`;
  }
  return rawTeacherMaterialViewUrl(material);
}

export async function fetchTeacherMaterialText(id) {
  const response = await fetch(rawTeacherMaterialViewUrl({ id }), {
    headers: authHeaders()
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `HTTP ${response.status}`);
  }
  return response.text();
}

export function userAvatarUrl(user) {
  if (!user?.avatarUrl) return "";
  const search = new URLSearchParams();
  if (authToken) {
    search.set("token", authToken);
  }
  const query = search.toString();
  const userId = user.id || user.userId;
  if (!userId) return "";
  return `${API_BASE}/auth/users/${encodeURIComponent(userId)}/avatar${query ? `?${query}` : ""}`;
}

export function documentAiChatStreamUrl(document) {
  if (!document?.id) return "";
  return `${API_BASE}/documents/${encodeURIComponent(document.id)}/ai-chat/stream`;
}

export function chatWebSocketUrl() {
  const base = new URL(API_BASE, window.location.origin);
  base.protocol = base.protocol === "https:" ? "wss:" : "ws:";
  base.pathname = "/ws/chats";
  base.search = "";
  if (authToken) {
    base.searchParams.set("token", authToken);
  }
  return base.toString();
}

export function teacherLiveWebSocketUrl(liveId, mode = "viewer") {
  const base = new URL(API_BASE, window.location.origin);
  base.protocol = base.protocol === "https:" ? "wss:" : "ws:";
  base.pathname = "/ws/teacher-live";
  base.search = "";
  if (authToken) {
    base.searchParams.set("token", authToken);
  }
  base.searchParams.set("liveId", liveId || "");
  base.searchParams.set("mode", mode);
  return base.toString();
}

export function teacherLiveRoomUrl(live) {
  if (!live?.id) return "";
  return `/teacher-live/${encodeURIComponent(live.id)}`;
}

export function chatAttachmentUrl(message) {
  if (!message?.id) return "";
  const search = new URLSearchParams();
  if (authToken) {
    search.set("token", authToken);
  }
  const query = search.toString();
  return `${API_BASE}/chats/attachments/${encodeURIComponent(message.id)}${query ? `?${query}` : ""}`;
}

export function communityPostImageUrl(post) {
  if (!post?.id || !post.imageUrl) return "";
  const search = new URLSearchParams();
  if (authToken) {
    search.set("token", authToken);
  }
  const query = search.toString();
  return `${API_BASE}/community/posts/${encodeURIComponent(post.id)}/image${query ? `?${query}` : ""}`;
}

export function authHeaders() {
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

export function gameEventUrl(gameId) {
  const token = encodeURIComponent(getAuthToken());
  return `${API_BASE}/games/${gameId}/events?token=${token}`;
}

export function matchTicketEventUrl(ticketId) {
  const token = encodeURIComponent(getAuthToken());
  return `${API_BASE}/matchmaking/tickets/${ticketId}/events?token=${token}`;
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `HTTP ${response.status}`);
  }
  return response.json();
}

async function formRequest(path, formData, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options.headers || {})
    },
    method: options.method || "POST",
    body: formData
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `HTTP ${response.status}`);
  }
  return response.json();
}

export function register(payload) {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function login(payload) {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function me() {
  return request("/auth/me");
}

export function updateProfile(payload) {
  return request("/auth/me", {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function uploadAvatar(file) {
  const formData = new FormData();
  formData.append("file", file);
  return formRequest("/auth/me/avatar", formData);
}

export function refreshToken() {
  return request("/auth/refresh", {
    method: "POST"
  });
}

export function logoutSession() {
  return request("/auth/logout", {
    method: "POST"
  });
}

export function createAiGame(payload) {
  return request("/games/ai", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getKataGoStatus() {
  return request("/katago/status");
}

export function warmUpKataGo() {
  return request("/katago/warmup", {
    method: "POST"
  });
}

export function createSelfGame(payload) {
  return request("/games/self", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function joinMatch(payload) {
  return request("/matchmaking/join", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getTicket(ticketId) {
  return request(`/matchmaking/tickets/${ticketId}`);
}

export function cancelMatch(ticketId) {
  return request(`/matchmaking/tickets/${ticketId}/cancel`, {
    method: "POST"
  });
}

export function getGame(gameId) {
  return request(`/games/${gameId}`);
}

export async function exportGameSgf(gameId) {
  const response = await fetch(`${API_BASE}/games/${encodeURIComponent(gameId)}/sgf`, {
    headers: authHeaders()
  });
  if (!response.ok) {
    throw new Error(await response.text() || "SGF 导出失败");
  }
  return response.text();
}

export function generateKataGoAnalysis(gameId) {
  return request(`/games/${encodeURIComponent(gameId)}/analysis/katago`, {
    method: "POST"
  });
}

export function listGameHistory() {
  return request("/games/history");
}

export function playMove(gameId, payload) {
  return request(`/games/${gameId}/moves`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function markDeadStone(gameId, x, y) {
  return playMove(gameId, { type: "MARK_DEAD", x, y });
}

export function confirmScore(gameId) {
  return playMove(gameId, { type: "SCORE" });
}

export function resumeScoringGame(gameId) {
  return playMove(gameId, { type: "RESUME" });
}

export function getLearningProfile() {
  return request("/learning-path/me");
}

export function createModerationReport(payload) {
  return request("/moderation/reports", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listModerationReports(params = {}) {
  const search = new URLSearchParams();
  if (params.status && params.status !== "ALL") {
    search.set("status", params.status);
  }
  const query = search.toString();
  return request(`/moderation/admin/reports${query ? `?${query}` : ""}`);
}

export function resolveModerationReport(id, payload = {}) {
  return request(`/moderation/admin/reports/${encodeURIComponent(id)}/resolve`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function rejectModerationReport(id, payload = {}) {
  return request(`/moderation/admin/reports/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function banModerationUser(id, payload = {}) {
  return request(`/moderation/admin/users/${encodeURIComponent(id)}/ban`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listAuditLogs() {
  return request("/moderation/admin/audit-logs");
}

export function getAiHint(gameId) {
  return request(`/games/${gameId}/ai-hint`, {
    method: "POST"
  });
}

export function listPuzzles(params = {}) {
  const search = new URLSearchParams();
  if (params.level) {
    search.set("level", params.level);
  }
  if (params.typeId) {
    search.set("typeId", params.typeId);
  }
  const query = search.toString();
  return request(`/puzzles${query ? `?${query}` : ""}`);
}

export function listPuzzleTypes() {
  return request("/puzzles/types");
}

export function getPuzzle(puzzleId) {
  return request(`/puzzles/${encodeURIComponent(puzzleId)}`);
}

export function getPuzzleAnswer(puzzleId) {
  return request(`/puzzles/${puzzleId}/answer`);
}

export function submitPuzzle(puzzleId, payload) {
  return request(`/puzzles/${puzzleId}/submit`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getLeaderboard() {
  return request("/leaderboard");
}

export function createPuzzle(payload) {
  return request("/puzzles", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listAdminPuzzles() {
  return request("/puzzles/admin");
}

export function getAdminPuzzle(id) {
  return request(`/puzzles/admin/${encodeURIComponent(id)}`);
}

export function updatePuzzle(id, payload) {
  return request(`/puzzles/admin/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function generateAiPuzzleDraft(payload) {
  return request("/puzzles/ai-draft", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listAdminPuzzleTypes() {
  return request("/puzzles/admin/types");
}

export function createPuzzleType(payload) {
  return request("/puzzles/admin/types", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updatePuzzleType(id, payload) {
  return request(`/puzzles/admin/types/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function listVideoCollections() {
  return request("/videos/collections");
}

export function listVideoCollectionTypes() {
  return request("/videos/collection-types");
}

export function listVideos() {
  return request("/videos");
}

export function listMyVideoCollections() {
  return request("/videos/mine");
}

export function listMyVideos() {
  return request("/videos/mine/items");
}

export function createVideoCollection(payload) {
  return request("/videos/collections", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateVideoCollection(id, payload) {
  return request(`/videos/collections/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function uploadLearningVideo(payload) {
  const formData = new FormData();
  formData.append("title", payload.title);
  formData.append("description", payload.description || "");
  if (payload.collectionId) {
    formData.append("collectionId", payload.collectionId);
  }
  formData.append("file", payload.file);
  return formRequest("/videos", formData);
}

export function updateLearningVideo(id, payload) {
  return request(`/videos/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function listVideoComments(videoId) {
  return request(`/videos/${encodeURIComponent(videoId)}/comments`);
}

export function createVideoComment(videoId, payload) {
  return request(`/videos/${encodeURIComponent(videoId)}/comments`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listPendingVideoCollections() {
  return request("/videos/admin/collections/pending");
}

export function listAdminVideoCollections() {
  return request("/videos/admin/collections");
}

export function listAdminVideos() {
  return request("/videos/admin");
}

export function listPendingVideos() {
  return request("/videos/admin/pending");
}

export function reviewVideoCollection(id, payload) {
  return request(`/videos/admin/collections/${id}/review`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listAdminVideoCollectionTypes() {
  return request("/videos/admin/collection-types");
}

export function createVideoCollectionType(payload) {
  return request("/videos/admin/collection-types", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateVideoCollectionType(id, payload) {
  return request(`/videos/admin/collection-types/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function reviewLearningVideo(id, payload) {
  return request(`/videos/admin/${id}/review`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateAdminLearningVideo(id, payload) {
  return request(`/videos/admin/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function deleteAdminLearningVideo(id) {
  return request(`/videos/admin/${encodeURIComponent(id)}`, {
    method: "DELETE"
  });
}

export function listDocuments(params = {}) {
  const search = new URLSearchParams();
  if (params.typeId) {
    search.set("typeId", params.typeId);
  }
  const query = search.toString();
  return request(`/documents${query ? `?${query}` : ""}`);
}

export function listDocumentTypes() {
  return request("/documents/types");
}

export function listAdminDocuments() {
  return request("/documents/admin");
}

export function listAdminDocumentTypes() {
  return request("/documents/admin/types");
}

export function createDocumentType(payload) {
  return request("/documents/admin/types", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateDocumentType(id, payload) {
  return request(`/documents/admin/types/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function uploadLearningDocument(payload) {
  const formData = new FormData();
  formData.append("title", payload.title);
  formData.append("description", payload.description || "");
  formData.append("published", String(Boolean(payload.published)));
  formData.append("priceFen", String(payload.priceFen || 0));
  if (payload.typeId) {
    formData.append("typeId", payload.typeId);
  }
  formData.append("file", payload.file);
  return formRequest("/documents/admin", formData);
}

export function updateLearningDocument(id, payload) {
  return request(`/documents/admin/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function deleteLearningDocument(id) {
  return request(`/documents/admin/${id}`, {
    method: "DELETE"
  });
}

export function listFamousGameRecords() {
  return request("/famous-games");
}

export function getFamousGameRecord(id) {
  return request(`/famous-games/${encodeURIComponent(id)}`);
}

export function listAdminFamousGameRecords() {
  return request("/famous-games/admin");
}

export function uploadFamousGameRecord(payload) {
  const formData = new FormData();
  formData.append("title", payload.title);
  formData.append("description", payload.description || "");
  formData.append("blackPlayer", payload.blackPlayer);
  formData.append("whitePlayer", payload.whitePlayer);
  formData.append("eventName", payload.eventName || "");
  formData.append("gameDate", payload.gameDate || "");
  formData.append("boardSize", String(payload.boardSize || 19));
  formData.append("komi", String(payload.komi ?? 6.5));
  formData.append("result", payload.result || "");
  formData.append("published", String(Boolean(payload.published)));
  formData.append("priceFen", String(payload.priceFen || 0));
  if (payload.sgfContent) {
    formData.append("sgfContent", payload.sgfContent);
  }
  if (payload.file) {
    formData.append("file", payload.file);
  }
  return formRequest("/famous-games/admin", formData);
}

export function updateFamousGameRecord(id, payload) {
  return request(`/famous-games/admin/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function deleteFamousGameRecord(id) {
  return request(`/famous-games/admin/${encodeURIComponent(id)}`, {
    method: "DELETE"
  });
}

export function listDocumentComments(documentId) {
  return request(`/documents/${encodeURIComponent(documentId)}/comments`);
}

export function createDocumentComment(documentId, payload) {
  return request(`/documents/${encodeURIComponent(documentId)}/comments`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function streamDocumentAiChat(documentId, payload, handlers = {}) {
  const response = await fetch(`${API_BASE}/documents/${encodeURIComponent(documentId)}/ai-chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("浏览器不支持流式 AI 问答。");
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() || "";
    for (const eventText of events) {
      handleSseEvent(eventText, handlers);
    }
  }

  if (buffer.trim()) {
    handleSseEvent(buffer, handlers);
  }
}

function handleSseEvent(eventText, handlers) {
  const lines = eventText.split(/\r?\n/);
  let eventName = "message";
  const data = [];

  for (const line of lines) {
    if (line.startsWith("event:")) {
      eventName = line.slice("event:".length).trim();
    } else if (line.startsWith("data:")) {
      const value = line.slice("data:".length);
      data.push(value.startsWith(" ") ? value.slice(1) : value);
    }
  }

  handlers[eventName]?.(data.join("\n"));
}

export function listChatUsers() {
  return request("/chats/users");
}

export function listChatAdmins() {
  return request("/chats/admins");
}

export function listChatConversations() {
  return request("/chats/conversations");
}

export function listChatMessages(peerId) {
  return request(`/chats/messages/${encodeURIComponent(peerId)}`);
}

export function sendChatMessage(payload) {
  return request("/chats/messages", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function uploadChatAttachment(payload) {
  const formData = new FormData();
  formData.append("receiverId", payload.receiverId);
  if (payload.content) {
    formData.append("content", payload.content);
  }
  for (const file of payload.files || []) {
    formData.append("files", file);
  }
  return formRequest("/chats/attachments", formData);
}

export function listCommunityPosts(params = {}) {
  const search = new URLSearchParams();
  if (params.type && params.type !== "ALL") {
    search.set("type", params.type);
  }
  const query = search.toString();
  return request(`/community/posts${query ? `?${query}` : ""}`);
}

export function listAdminCommunityPosts(params = {}) {
  const search = new URLSearchParams();
  if (params.type && params.type !== "ALL") {
    search.set("type", params.type);
  }
  const query = search.toString();
  return request(`/community/admin/posts${query ? `?${query}` : ""}`);
}

export function getCommunityPost(id) {
  return request(`/community/posts/${encodeURIComponent(id)}`);
}

export function createCommunityPost(payload) {
  if (payload.image) {
    const formData = new FormData();
    formData.append("title", payload.title || "");
    formData.append("content", payload.content || "");
    if (payload.puzzle) {
      formData.append("puzzle", JSON.stringify(payload.puzzle));
    }
    formData.append("image", payload.image);
    return formRequest("/community/posts", formData);
  }
  return request("/community/posts", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function toggleCommunityLike(id) {
  return request(`/community/posts/${encodeURIComponent(id)}/like`, {
    method: "POST"
  });
}

export function toggleCommunityFavorite(id) {
  return request(`/community/posts/${encodeURIComponent(id)}/favorite`, {
    method: "POST"
  });
}

export function listCommunityComments(id) {
  return request(`/community/posts/${encodeURIComponent(id)}/comments`);
}

export function createCommunityComment(id, payload) {
  return request(`/community/posts/${encodeURIComponent(id)}/comments`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function submitCommunityPuzzle(id, payload) {
  return request(`/community/posts/${encodeURIComponent(id)}/puzzle/submit`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getCommunityPuzzleAnswer(id) {
  return request(`/community/posts/${encodeURIComponent(id)}/puzzle/answer`);
}

export function deleteCommunityPost(id) {
  return request(`/community/admin/posts/${encodeURIComponent(id)}`, {
    method: "DELETE"
  });
}

export function listActivities() {
  return request("/activities");
}

export function listMyActivities() {
  return request("/activities/mine");
}

export function listActivityTypes() {
  return request("/activities/types");
}

export function getActivity(id) {
  return request(`/activities/${encodeURIComponent(id)}`);
}

export function toggleActivityRegistration(id) {
  return request(`/activities/${encodeURIComponent(id)}/registration`, {
    method: "POST"
  });
}

export function listAdminActivities() {
  return request("/activities/admin");
}

export function listAdminActivityTypes() {
  return request("/activities/admin/types");
}

export function createActivityType(payload) {
  return request("/activities/admin/types", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateActivityType(id, payload) {
  return request(`/activities/admin/types/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function createActivity(payload) {
  return request("/activities/admin", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateActivity(id, payload) {
  return request(`/activities/admin/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function deleteActivity(id) {
  return request(`/activities/admin/${encodeURIComponent(id)}`, {
    method: "DELETE"
  });
}

export function listActivityRegistrations(id) {
  return request(`/activities/admin/${encodeURIComponent(id)}/registrations`);
}

export function listActivityResults(id) {
  return request(`/activities/${encodeURIComponent(id)}/results`);
}

export function listActivityMatches(id) {
  return request(`/activities/${encodeURIComponent(id)}/matches`);
}

export function listActivityChallenges(id) {
  return request(`/activities/${encodeURIComponent(id)}/challenges`);
}

export function submitActivityChallenge(id, questionId, payload) {
  return request(`/activities/${encodeURIComponent(id)}/challenges/${encodeURIComponent(questionId)}/submit`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function createActivityChallenge(id, payload) {
  return request(`/activities/admin/${encodeURIComponent(id)}/challenges`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateActivityChallenge(id, questionId, payload) {
  return request(`/activities/admin/${encodeURIComponent(id)}/challenges/${encodeURIComponent(questionId)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function deleteActivityChallenge(id, questionId) {
  return request(`/activities/admin/${encodeURIComponent(id)}/challenges/${encodeURIComponent(questionId)}`, {
    method: "DELETE"
  });
}

export function generateActivityMatches(id, payload = {}) {
  return request(`/activities/admin/${encodeURIComponent(id)}/matches/generate`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function saveActivityMatchResult(id, matchId, payload) {
  return request(`/activities/admin/${encodeURIComponent(id)}/matches/${encodeURIComponent(matchId)}/result`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function saveActivityResults(id, payload) {
  return request(`/activities/admin/${encodeURIComponent(id)}/results`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function listActivityMaterials(id) {
  return request(`/activities/${encodeURIComponent(id)}/materials`);
}

export function listAdminActivityMaterials(id) {
  return request(`/activities/admin/${encodeURIComponent(id)}/materials`);
}

export function uploadActivityMaterial(id, payload) {
  const formData = new FormData();
  formData.append("materialType", payload.materialType || "VIDEO");
  formData.append("title", payload.title || "");
  formData.append("description", payload.description || "");
  formData.append("sortOrder", String(payload.sortOrder ?? 0));
  formData.append("published", payload.published === false ? "false" : "true");
  formData.append("file", payload.file);
  return formRequest(`/activities/admin/${encodeURIComponent(id)}/materials`, formData);
}

export function deleteActivityMaterial(id, materialId) {
  return request(`/activities/admin/${encodeURIComponent(id)}/materials/${encodeURIComponent(materialId)}`, {
    method: "DELETE"
  });
}

export function createWechatNativePaymentOrder(payload) {
  return request("/payments/wechat/native/orders", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function createAlipayNativePaymentOrder(payload) {
  return request("/payments/alipay/native/orders", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function createAlipayPagePaymentOrder(payload) {
  return request("/payments/alipay/page/orders", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getPaymentOrder(id) {
  return request(`/payments/orders/${encodeURIComponent(id)}`);
}

export function getPaymentOrderByOutTradeNo(outTradeNo) {
  return request(`/payments/orders/by-out-trade-no/${encodeURIComponent(outTradeNo)}`);
}

export function listMyPaymentOrders() {
  return request("/payments/orders");
}

export function listAdminPaymentOrders(params = {}) {
  const search = new URLSearchParams();
  if (params.status && params.status !== "ALL") {
    search.set("status", params.status);
  }
  const query = search.toString();
  return request(`/payments/admin/orders${query ? `?${query}` : ""}`);
}

export function getAdminPaymentOrder(id) {
  return request(`/payments/admin/orders/${encodeURIComponent(id)}`);
}

export function grantAdminPaymentOrderResource(id) {
  return request(`/payments/admin/orders/${encodeURIComponent(id)}/grant-resource`, {
    method: "POST"
  });
}

export function syncAdminPaymentOrder(id) {
  return request(`/payments/admin/orders/${encodeURIComponent(id)}/sync`, {
    method: "POST"
  });
}

export function refundAdminPaymentOrder(id, payload = {}) {
  return request(`/payments/admin/orders/${encodeURIComponent(id)}/refund`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function reconcileAdminPaymentOrder(id, payload = {}) {
  return request(`/payments/admin/orders/${encodeURIComponent(id)}/reconcile`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function markAdminPaymentOrderException(id, payload = {}) {
  return request(`/payments/admin/orders/${encodeURIComponent(id)}/exception`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listUserAccounts() {
  return request("/users/admin/accounts");
}

export function createUserAccount(payload) {
  return request("/users/admin/accounts", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateUserAccount(userId, payload) {
  return request(`/users/admin/accounts/${encodeURIComponent(userId)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function enableUserAccount(userId) {
  return request(`/users/admin/accounts/${encodeURIComponent(userId)}/enable`, {
    method: "POST"
  });
}

export function disableUserAccount(userId) {
  return request(`/users/admin/accounts/${encodeURIComponent(userId)}/disable`, {
    method: "POST"
  });
}

export function resetUserAccountPassword(userId, password) {
  return request(`/users/admin/accounts/${encodeURIComponent(userId)}/reset-password`, {
    method: "POST",
    body: JSON.stringify({ password })
  });
}

export function listAdminAccounts() {
  return request("/admin/accounts");
}

export function createAdminAccount(payload) {
  return request("/admin/accounts", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function enableAdminAccount(userId) {
  return request(`/admin/accounts/${encodeURIComponent(userId)}/enable`, {
    method: "POST"
  });
}

export function disableAdminAccount(userId) {
  return request(`/admin/accounts/${encodeURIComponent(userId)}/disable`, {
    method: "POST"
  });
}

export function listTeachers() {
  return request("/teachers");
}

export function listTeacherAccounts() {
  return request("/teachers/admin/accounts");
}

export function createTeacherAccount(payload) {
  return request("/teachers/admin/accounts", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateTeacherAccount(userId, payload) {
  return request(`/teachers/admin/accounts/${encodeURIComponent(userId)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function enableTeacherAccount(userId) {
  return request(`/teachers/admin/accounts/${encodeURIComponent(userId)}/enable`, {
    method: "POST"
  });
}

export function disableTeacherAccount(userId) {
  return request(`/teachers/admin/accounts/${encodeURIComponent(userId)}/disable`, {
    method: "POST"
  });
}

export function resetTeacherAccountPassword(userId, password) {
  return request(`/teachers/admin/accounts/${encodeURIComponent(userId)}/reset-password`, {
    method: "POST",
    body: JSON.stringify({ password })
  });
}

export function getTeacherAccountDetail(userId) {
  return request(`/teachers/admin/accounts/${encodeURIComponent(userId)}/detail`);
}

export function getTeacher(id) {
  return request(`/teachers/${encodeURIComponent(id)}`);
}

export function getTeacherCourse(id) {
  return request(`/teachers/courses/${encodeURIComponent(id)}`);
}

export function enrollTeacherCourse(id) {
  return request(`/teachers/courses/${encodeURIComponent(id)}/enroll`, {
    method: "POST"
  });
}

export function getMyTeacherProfile() {
  return request("/teachers/me/profile");
}

export function saveMyTeacherProfile(payload) {
  return request("/teachers/me/profile", {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function listMyTeacherCourses() {
  return request("/teachers/me/courses");
}

export function listMyEnrolledTeacherCourses() {
  return request("/teachers/me/enrolled-courses");
}

export function createTeacherCourse(payload) {
  return request("/teachers/me/courses", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateTeacherCourse(id, payload) {
  return request(`/teachers/me/courses/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function uploadTeacherMaterial(courseId, payload) {
  const formData = new FormData();
  formData.append("materialType", payload.materialType);
  formData.append("title", payload.title);
  formData.append("description", payload.description || "");
  formData.append("sortOrder", String(payload.sortOrder || 0));
  formData.append("published", String(payload.published !== false));
  formData.append("file", payload.file);
  return formRequest(`/teachers/me/courses/${encodeURIComponent(courseId)}/materials`, formData);
}

export function listMyTeacherStudents() {
  return request("/teachers/me/students");
}

export function saveTeacherStudent(payload) {
  return request("/teachers/me/students", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function deleteTeacherStudent(id) {
  return request(`/teachers/me/students/${encodeURIComponent(id)}`, {
    method: "DELETE"
  });
}

export function listMyTeacherLiveSessions() {
  return request("/teachers/me/live-sessions");
}

export function createTeacherLiveSession(payload) {
  return request("/teachers/me/live-sessions", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function updateTeacherLiveSession(id, payload) {
  return request(`/teachers/me/live-sessions/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function startTeacherLiveSession(id) {
  return request(`/teachers/me/live-sessions/${encodeURIComponent(id)}/start`, {
    method: "POST"
  });
}

export function endTeacherLiveSession(id) {
  return request(`/teachers/me/live-sessions/${encodeURIComponent(id)}/end`, {
    method: "POST"
  });
}

export function getTeacherLiveSession(id) {
  return request(`/teachers/live-sessions/${encodeURIComponent(id)}`);
}

export function listTeacherLiveComments(id) {
  return request(`/teachers/live-sessions/${encodeURIComponent(id)}/comments`);
}

export function createTeacherLiveComment(id, payload) {
  return request(`/teachers/live-sessions/${encodeURIComponent(id)}/comments`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
