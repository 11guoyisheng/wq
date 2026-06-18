import { createRouter, createWebHistory } from "vue-router";
import BattleView from "../views/BattleView.vue";
import PuzzleView from "../views/PuzzleView.vue";
import AdminCenterView from "../views/AdminCenterView.vue";
import AdminPuzzleManageView from "../views/AdminPuzzleManageView.vue";
import AdminPuzzleView from "../views/AdminPuzzleView.vue";
import AdminPuzzleTypeManageView from "../views/AdminPuzzleTypeManageView.vue";
import VideoLearningView from "../views/VideoLearningView.vue";
import AdminVideoManageView from "../views/AdminVideoManageView.vue";
import AdminVideoReviewView from "../views/AdminVideoReviewView.vue";
import AdminVideoTypeManageView from "../views/AdminVideoTypeManageView.vue";
import DocumentLearningView from "../views/DocumentLearningView.vue";
import AdminDocumentManageView from "../views/AdminDocumentManageView.vue";
import AdminDocumentTypeManageView from "../views/AdminDocumentTypeManageView.vue";
import FamousGameRecordsView from "../views/FamousGameRecordsView.vue";
import FamousGameRecordDetailView from "../views/FamousGameRecordDetailView.vue";
import AdminFamousGameRecordManageView from "../views/AdminFamousGameRecordManageView.vue";
import AdminFamousGameRecordCreateView from "../views/AdminFamousGameRecordCreateView.vue";
import AdminFamousGameRecordEditView from "../views/AdminFamousGameRecordEditView.vue";
import LeaderboardView from "../views/LeaderboardView.vue";
import ProfileView from "../views/ProfileView.vue";
import MyActivitiesView from "../views/MyActivitiesView.vue";
import MyCoursesView from "../views/MyCoursesView.vue";
import MyPaymentOrdersView from "../views/MyPaymentOrdersView.vue";
import GameReplayView from "../views/GameReplayView.vue";
import SgfImportView from "../views/SgfImportView.vue";
import KataGoDemoView from "../views/KataGoDemoView.vue";
import PrivateChatView from "../views/PrivateChatView.vue";
import CommunityView from "../views/CommunityView.vue";
import AdminCommunityManageView from "../views/AdminCommunityManageView.vue";
import ActivityView from "../views/ActivityView.vue";
import ActivityDetailView from "../views/ActivityDetailView.vue";
import ActivityScheduleView from "../views/ActivityScheduleView.vue";
import AdminActivityManageView from "../views/AdminActivityManageView.vue";
import AdminActivityTypeManageView from "../views/AdminActivityTypeManageView.vue";
import PaymentTestView from "../views/PaymentTestView.vue";
import AlipayNativeDemoView from "../views/AlipayNativeDemoView.vue";
import TeacherMarketplaceView from "../views/TeacherMarketplaceView.vue";
import TeacherStudioView from "../views/TeacherStudioView.vue";
import AdminAccountManageView from "../views/AdminAccountManageView.vue";
import AdminUserAccountManageView from "../views/AdminUserAccountManageView.vue";
import AdminTeacherAccountManageView from "../views/AdminTeacherAccountManageView.vue";
import AdminPaymentOrderManageView from "../views/AdminPaymentOrderManageView.vue";
import TeacherMaterialPreviewView from "../views/TeacherMaterialPreviewView.vue";
import TeacherLiveRoomView from "../views/TeacherLiveRoomView.vue";
import LearningProfileView from "../views/LearningProfileView.vue";
import AdminModerationView from "../views/AdminModerationView.vue";

const routes = [
  {
    path: "/",
    redirect: "/battle"
  },
  {
    path: "/katago-demo",
    name: "katago-demo",
    component: KataGoDemoView,
    meta: {
      subtitle: "KataGo 接入"
    }
  },
  {
    path: "/payment-test",
    name: "payment-test",
    component: PaymentTestView,
    meta: {
      subtitle: "微信 Native 支付独立验证页"
    }
  },
  {
    path: "/sgf-import",
    name: "sgf-import",
    component: SgfImportView,
    meta: {
      subtitle: "SGF 导入回放学习"
    }
  },
  {
    path: "/payment/alipay-native-demo",
    name: "alipay-native-demo",
    component: AlipayNativeDemoView,
    meta: {
      subtitle: "支付宝电脑网站支付独立演示页"
    }
  },
  {
    path: "/battle",
    name: "battle",
    component: BattleView,
    meta: {
      subtitle: "人机对弈、在线匹配与棋谱记录"
    }
  },
  {
    path: "/puzzle",
    name: "puzzle",
    component: PuzzleView,
    meta: {
      subtitle: "死活题训练与经验成长"
    }
  },
  {
    path: "/learning-profile",
    name: "learning-profile",
    component: LearningProfileView,
    meta: {
      subtitle: "学习路径、能力画像与推荐练习"
    }
  },
  {
    path: "/leaderboard",
    name: "leaderboard",
    component: LeaderboardView,
    meta: {
      subtitle: "用户等级与经验排行"
    }
  },
  {
    path: "/community",
    name: "community",
    component: CommunityView,
    meta: {
      subtitle: "社区内容、互动评论与用户出题"
    }
  },
  {
    path: "/community/:postId",
    name: "community-detail",
    component: CommunityView,
    meta: {
      subtitle: "社区内容详情"
    }
  },
  {
    path: "/activities",
    name: "activities",
    component: ActivityView,
    meta: {
      subtitle: "围棋活动、线上赛事与雅集研修"
    }
  },
  {
    path: "/activities/:id",
    name: "activity-detail",
    component: ActivityDetailView,
    meta: {
      subtitle: "活动详情与报名"
    }
  },
  {
    path: "/activities/:id/schedule",
    name: "activity-schedule",
    component: ActivityScheduleView,
    meta: {
      subtitle: "赛事安排与结果处理"
    }
  },
  {
    path: "/teachers",
    name: "teachers",
    component: TeacherMarketplaceView,
    meta: {
      subtitle: "围棋教师、课程报名与直播教学"
    }
  },
  {
    path: "/teachers/:id",
    name: "teacher-detail",
    component: TeacherMarketplaceView,
    meta: {
      subtitle: "围棋教师详情与课程报名"
    }
  },
  {
    path: "/teacher-studio",
    name: "teacher-studio",
    component: TeacherStudioView,
    meta: {
      layout: "standalone",
      subtitle: "围棋教师端课程、课件、学生与直播管理"
    }
  },
  {
    path: "/teacher-materials/:id/preview",
    name: "teacher-material-preview",
    component: TeacherMaterialPreviewView,
    meta: {
      subtitle: "课程课件 Markdown 预览"
    }
  },
  {
    path: "/teacher-live/:id",
    name: "teacher-live-room",
    component: TeacherLiveRoomView,
    meta: {
      subtitle: "教师直播教学"
    }
  },
  {
    path: "/videos",
    name: "videos",
    component: VideoLearningView,
    meta: {
      subtitle: "视频学习、上传与合集管理"
    }
  },
  {
    path: "/chats",
    name: "chats",
    component: PrivateChatView,
    meta: {
      subtitle: "私信聊天与文件传输"
    }
  },
  {
    path: "/documents",
    name: "documents",
    component: DocumentLearningView,
    meta: {
      subtitle: "PDF 文档在线学习"
    }
  },
  {
    path: "/famous-games",
    name: "famous-games",
    component: FamousGameRecordsView,
    meta: {
      subtitle: "名人棋谱展示与高手对局回放"
    }
  },
  {
    path: "/famous-games/:id",
    name: "famous-game-detail",
    component: FamousGameRecordDetailView,
    meta: {
      subtitle: "名人棋谱详情与逐手回放"
    }
  },
  {
    path: "/profile",
    name: "profile",
    component: ProfileView,
    meta: {
      subtitle: "用户中心与账号资料"
    }
  },
  {
    path: "/my-activities",
    name: "my-activities",
    component: MyActivitiesView,
    meta: {
      subtitle: "当前用户已报名活动"
    }
  },
  {
    path: "/my-courses",
    name: "my-courses",
    component: MyCoursesView,
    meta: {
      subtitle: "当前用户已报名课程"
    }
  },
  {
    path: "/my-orders",
    name: "my-orders",
    component: MyPaymentOrdersView,
    meta: {
      subtitle: "我的学习资源支付订单"
    }
  },
  {
    path: "/replay/:gameId?",
    name: "game-replay",
    component: GameReplayView,
    meta: {
      subtitle: "历史棋谱选择与逐手回放"
    }
  },
  {
    path: "/admin",
    name: "admin-center",
    component: AdminCenterView,
    meta: {
      subtitle: "管理员功能入口"
    }
  },
  {
    path: "/admin/puzzles",
    name: "admin-puzzles",
    component: AdminPuzzleManageView,
    meta: {
      subtitle: "管理员题目列表与编辑"
    }
  },
  {
    path: "/admin/puzzles/new",
    name: "admin-puzzles-new",
    component: AdminPuzzleView,
    meta: {
      subtitle: "管理员题目发布"
    }
  },
  {
    path: "/admin/puzzles/:id/edit",
    name: "admin-puzzles-edit",
    component: AdminPuzzleView,
    meta: {
      subtitle: "编辑题目"
    }
  },
  {
    path: "/admin/videos",
    name: "admin-video-manage",
    component: AdminVideoManageView,
    meta: {
      subtitle: "管理系统中上传的全部学习视频"
    }
  },
  {
    path: "/admin/video-review",
    name: "admin-videos",
    component: AdminVideoReviewView,
    meta: {
      subtitle: "审核用户上传的待审核视频"
    }
  },
  {
    path: "/admin/puzzle-types",
    name: "admin-puzzle-types",
    component: AdminPuzzleTypeManageView,
    meta: {
      subtitle: "题目类型管理"
    }
  },
  {
    path: "/admin/video-types",
    name: "admin-video-types",
    component: AdminVideoTypeManageView,
    meta: {
      subtitle: "合集类型管理与合集审核"
    }
  },
  {
    path: "/admin/documents",
    name: "admin-documents",
    component: AdminDocumentManageView,
    meta: {
      subtitle: "PDF 文档上传与发布管理"
    }
  },
  {
    path: "/admin/document-types",
    name: "admin-document-types",
    component: AdminDocumentTypeManageView,
    meta: {
      subtitle: "文档类型管理"
    }
  },
  {
    path: "/admin/famous-games",
    name: "admin-famous-games",
    component: AdminFamousGameRecordManageView,
    meta: {
      subtitle: "名人棋谱上传与发布管理"
    }
  },
  {
    path: "/admin/famous-games/new",
    name: "admin-famous-games-new",
    component: AdminFamousGameRecordCreateView,
    meta: {
      subtitle: "新增名人棋谱"
    }
  },
  {
    path: "/admin/famous-games/:id/edit",
    name: "admin-famous-games-edit",
    component: AdminFamousGameRecordEditView,
    meta: {
      subtitle: "编辑名人棋谱"
    }
  },
  {
    path: "/admin/community",
    name: "admin-community",
    component: AdminCommunityManageView,
    meta: {
      subtitle: "社区内容管理"
    }
  },
  {
    path: "/admin/moderation",
    name: "admin-moderation",
    component: AdminModerationView,
    meta: {
      subtitle: "社区举报、用户封禁与操作审计"
    }
  },
  {
    path: "/admin/activities",
    name: "admin-activities",
    component: AdminActivityManageView,
    meta: {
      subtitle: "活动发布、编辑与报名名单管理"
    }
  },
  {
    path: "/admin/activity-types",
    name: "admin-activity-types",
    component: AdminActivityTypeManageView,
    meta: {
      subtitle: "活动类型管理"
    }
  },
  {
    path: "/admin/accounts",
    name: "admin-accounts",
    component: AdminAccountManageView,
    meta: {
      subtitle: "管理员账号管理"
    }
  },
  {
    path: "/admin/user-accounts",
    name: "admin-user-accounts",
    component: AdminUserAccountManageView,
    meta: {
      subtitle: "普通用户账号管理"
    }
  },
  {
    path: "/admin/teacher-accounts",
    name: "admin-teacher-accounts",
    component: AdminTeacherAccountManageView,
    meta: {
      subtitle: "教师账号统一分配与维护"
    }
  },
  {
    path: "/admin/orders",
    name: "admin-orders",
    component: AdminPaymentOrderManageView,
    meta: {
      subtitle: "学习资源支付订单管理"
    }
  },
  {
    path: "/:pathMatch(.*)*",
    redirect: "/battle"
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;
