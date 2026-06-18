# 支付功能与管理说明

本文档说明当前系统支付功能的实现方式、资源开通逻辑、用户侧入口和后台管理流程。内容基于当前前端 `src` 与后端 `backend/src/main/java/com/example/gogame` 代码。

## 1. 功能定位

系统支付能力用于围棋学习资源和活动报名的付费闭环。前端不直接调用微信或支付宝 SDK，而是向后端创建本地支付订单，由后端对接支付平台、接收回调、主动查单，并在确认支付成功后发放资源权益。

当前支持的支付方式：

| 支付方式 | 前端表现 | 后端下单接口 | 当前用途 |
| --- | --- | --- | --- |
| 支付宝电脑网站支付 | 创建订单后提交 `paymentForm` 跳转支付宝收银台 | `POST /api/payments/alipay/page/orders` | 正式资源购买主链路 |
| 支付宝 Native | 后端返回二维码内容 | `POST /api/payments/alipay/native/orders` | 接口能力已封装，前端主入口未作为正式购买页使用 |
| 微信 Native | 生成二维码，用户扫码支付 | `POST /api/payments/wechat/native/orders` | 独立验证页 `/payment-test` |

正式购买链路目前主要使用支付宝电脑网站支付，覆盖资源类型：

| `resourceType` | 业务场景 | 前端入口 |
| --- | --- | --- |
| `DOCUMENT` | PDF 文档学习 | `/documents` |
| `FAMOUS_GAME` | 名人棋谱完整复盘 | `/famous-games/:id` |
| `VIDEO_COLLECTION` | 视频合集学习 | `/videos` |
| `COURSE` | 教师课程报名 | `/teachers` |
| `ACTIVITY` | 付费活动报名 | `/activities/:id` |

## 2. 核心数据与状态

支付订单保存在后端 `payment_order` 表，对应实体 `PaymentOrderEntity`。关键字段如下：

| 字段 | 说明 |
| --- | --- |
| `id` | 本地订单 ID，形如 `pay-UUID` |
| `outTradeNo` | 商户订单号，支付宝以 `ALI` 开头，微信以 `WX` 开头 |
| `transactionId` | 支付平台流水号，支付宝为 `trade_no`，微信为 `transaction_id` |
| `provider` | 支付渠道，`ALIPAY` 或 `WECHAT` |
| `userId` | 下单用户 |
| `subject` | 商品名称 |
| `resourceType` / `resourceId` | 购买的资源类型和资源 ID |
| `amountFen` / `currency` | 金额，单位为分，币种为 `CNY` |
| `status` | 本地订单状态 |
| `refundStatus` | 退款状态 |
| `reconciliationStatus` | 对账状态 |
| `adminRemark` | 管理员处理备注 |
| `codeUrl` | Native 支付二维码内容 |
| `paidAt` / `expiresAt` / `lastCheckedAt` | 支付、过期、查单时间 |

订单状态：

| 状态 | 含义 |
| --- | --- |
| `NOTPAY` | 待支付 |
| `PAID` | 已支付，后端会尝试发放权益 |
| `CLOSED` | 已关闭或超时关闭 |
| `PAYERROR` | 支付异常，例如平台通知金额与本地订单金额不一致 |
| `REFUNDED` | 管理员标记为已退款 |

前端订单响应使用 `PaymentOrderResponse`，额外包含：

| 字段 | 说明 |
| --- | --- |
| `paymentForm` | 支付宝电脑网站支付表单，仅创建页面支付订单时返回 |
| `resourceGranted` | 后端判断该订单对应权益是否已发放 |
| `userName` | 管理端列表展示用户名称 |

## 3. 用户侧支付流程

### 3.1 付费资源展示

业务页面通过后端返回的资源字段判断是否需要付费：

- `priceFen > 0` 表示资源收费。
- 文档、棋谱、视频合集等会返回 `paid`、`purchased` 或类似字段。
- 未购买时前端只展示资源元数据和支付按钮，不展示受保护内容。
- 真正的访问控制仍在后端资源接口校验，前端状态只用于界面展示。

### 3.2 创建支付订单

用户点击“支付宝支付”或“支付报名”后，前端调用：

```http
POST /api/payments/alipay/page/orders
Authorization: Bearer <token>
Content-Type: application/json

{
  "subject": "文档学习：某 PDF",
  "amountFen": 990,
  "resourceType": "DOCUMENT",
  "resourceId": "doc-xxx"
}
```

后端不会完全相信前端传入的商品名和金额。若 `resourceType/resourceId` 是可购买资源，`PaymentService.buildOrderDraft` 会重新读取资源表，校验资源是否可用、是否收费、是否已购买、课程是否满员、活动是否满员等，并以服务端资源价格为准生成订单。

### 3.3 跳转支付宝收银台

后端调用支付宝电脑网站支付接口生成已签名的 `paymentForm`。前端把表单插入隐藏容器并执行 `form.submit()`：

```js
const order = await createAlipayPagePaymentOrder(payload);
submitAlipayForm(order.paymentForm);
```

对应实现分布在：

- `src/views/DocumentLearningView.vue`
- `src/views/FamousGameRecordDetailView.vue`
- `src/views/VideoLearningView.vue`
- `src/views/TeacherMarketplaceView.vue`
- `src/views/ActivityDetailView.vue`
- `src/views/AlipayNativeDemoView.vue`

### 3.4 支付结果同步

支付完成后有两条同步路径：

1. 支付宝或微信服务器调用后端通知接口。
2. 用户浏览器返回前端页面后，前端读取 URL 中的 `out_trade_no`，调用 `GET /api/payments/orders/by-out-trade-no/{outTradeNo}` 主动查单。

后端 `getUserOrder` 和 `getUserOrderByOutTradeNo` 都会触发 `PaymentService.syncOrder`。查单逻辑会根据商户订单号前缀选择支付宝或微信查询接口，并把平台状态映射为本地状态。

## 4. 资源权益如何发放

支付成功以后，后端只在订单状态确认为 `PAID` 后发放权益。发放入口是 `PaymentService.grantPaidResources`：

```java
purchaseService.grantForPaidOrder(entity);
courseEnrollmentGrantService.grantForPaidOrder(entity);
activityRegistrationGrantService.grantForPaidOrder(entity);
```

不同资源的处理方式：

| 资源类型 | 发放逻辑 |
| --- | --- |
| `DOCUMENT` | 写入资源购买记录，之后 PDF 查看接口允许访问 |
| `FAMOUS_GAME` | 写入资源购买记录，之后棋谱详情返回完整 SGF |
| `VIDEO_COLLECTION` | 写入资源购买记录，之后合集视频可播放 |
| `COURSE` | 写入资源购买记录，同时创建/激活课程报名和教师班级学生关系 |
| `ACTIVITY` | 写入资源购买记录，同时创建活动报名记录；若活动已生成对阵则不再自动报名 |

权益记录由 `ResourcePurchaseService` 管理。服务端方法做了幂等处理，重复回调或重复查单不会重复开通同一资源。

## 5. 用户订单管理

用户可以从头像菜单进入“我的订单”，路由为 `/my-orders`，页面为 `src/views/MyPaymentOrdersView.vue`。

用户侧能力：

- 查看自己的支付订单列表：`GET /api/payments/orders`
- 查看订单状态、金额、创建时间、支付时间、权益是否开通。
- 点击“同步状态”查询最新订单：`GET /api/payments/orders/{id}`
- 支付后资源未开通时，可点击“联系管理员”，系统跳转私信页面并带上订单号、金额、资源类型等信息。

用户只能查询自己的订单。后端会校验订单 `userId` 与当前登录用户一致。

## 6. 后台订单管理

管理员入口为 `/admin/orders`，页面为 `src/views/AdminPaymentOrderManageView.vue`。

后台列表支持：

- 按状态过滤：全部、待支付、已支付、已关闭、支付异常。
- 查看订单、用户、资源、金额、状态、权益、创建时间。
- 查看已支付金额汇总、订单数、待支付数量。

后台操作：

| 操作 | 前端按钮 | 后端接口 | 作用 |
| --- | --- | --- | --- |
| 同步 | `同步` | `POST /api/payments/admin/orders/{id}/sync` | 主动向支付平台查单并更新本地状态 |
| 对账 | `对账` | `POST /api/payments/admin/orders/{id}/reconcile` | 查单后把 `reconciliationStatus` 标为 `MATCHED`，记录备注和对账时间 |
| 退款 | `退款` | `POST /api/payments/admin/orders/{id}/refund` | 仅允许 `PAID` 订单，当前实现是后台标记为 `REFUNDED` 和 `refundStatus=SUCCESS` |
| 异常 | `异常` | `POST /api/payments/admin/orders/{id}/exception` | 标记 `PAYERROR` 和 `reconciliationStatus=EXCEPTION` |
| 开通资源 | `开通资源` | `POST /api/payments/admin/orders/{id}/grant-resource` | 管理员核对付款截图后人工发放权益 |

人工开通前应核对：

1. 用户身份是否匹配。
2. 商户订单号是否匹配。
3. 支付金额是否匹配。
4. 付款截图或平台流水是否真实。
5. `resourceType/resourceId` 是否指向正确资源。

`开通资源` 按钮要求订单包含 `resourceType` 和 `resourceId`，且当前 `resourceGranted=false`。后端会调用与自动开通相同的发放服务。

## 7. 支付验证页

系统保留两个独立验证页：

| 页面 | 路由 | 说明 |
| --- | --- | --- |
| 微信 Native 验证 | `/payment-test` | 创建微信 Native 订单，使用 `qrcode` 在 canvas 中渲染二维码，每 3 秒轮询订单 |
| 支付宝电脑网站支付验证 | `/payment/alipay-native-demo` | 创建支付宝页面支付订单并跳转收银台，返回后按 `out_trade_no` 查询 |

这些页面主要用于联调支付配置和验证支付链路，不是用户购买资源的主页面。

## 8. 安全与权限设计

- 创建支付订单、查询本人订单必须登录。
- `/api/payments/admin/**` 需要管理员权限。
- 支付平台通知接口公开访问，但依赖平台签名校验：
  - 微信通知：`POST /api/payments/wechat/notify`
  - 支付宝通知：`POST /api/payments/alipay/notify`
- 后端校验支付通知金额必须与本地订单金额一致，不一致则标记 `PAYERROR`。
- 后端不相信前端传入的“已支付”状态，也不只依赖支付宝浏览器返回参数。
- 资源访问接口应以服务端购买记录、课程报名或活动报名为准。
- 创建订单支持 `idempotencyKey`，同一用户同一渠道同一幂等键重复请求会返回已有订单。

## 9. 配置与依赖

前端 API 地址：

- 由 `VITE_API_BASE` 指定。
- 本地默认 `http://localhost:8080/api`。
- 非本地默认使用当前域名的 `8080` 端口。

前端依赖：

- `qrcode`：微信 Native 验证页生成二维码。
- `element-plus`：订单页、按钮、标签、确认弹窗。

后端需要配置支付宝和微信支付参数。支付平台回调地址必须是公网可访问地址，正式环境建议使用 HTTPS。

## 10. 常见问题处理

### 用户已付款但页面仍显示待支付

处理步骤：

1. 让用户进入 `/my-orders` 点击“同步状态”。
2. 管理员进入 `/admin/orders` 找到订单，点击“同步”或“对账”。
3. 检查 `outTradeNo` 是否能在支付平台查到。
4. 检查回调地址是否公网可访问，签名配置是否正确。
5. 若平台确认已付款但系统未开通，核对金额和用户后点击“开通资源”。

### 订单变成支付异常

常见原因：

- 支付平台通知金额与本地订单金额不一致。
- 平台通知验签失败。
- 平台返回了系统未支持的交易状态。

处理方式：

- 先在支付平台按商户订单号核对流水。
- 若确认为真实付款且金额正确，可人工开通资源。
- 若金额或流水不匹配，应保留 `PAYERROR` 并记录备注。

### 退款按钮的含义

当前后台“退款”操作是本地订单状态标记，并不会从代码中直接调用支付宝或微信退款 API。实际退款仍需管理员在支付平台或财务系统完成，然后在后台把订单标记为 `REFUNDED`。

### 活动支付后没有报名

活动报名发放会检查活动是否存在、是否发布、是否已报名，以及是否已生成对阵。若活动已生成对阵，系统不会自动插入报名记录，需要管理员按业务规则处理。

## 11. 关键代码位置

前端：

- API 封装：`src/api.js`
- 用户订单：`src/views/MyPaymentOrdersView.vue`
- 管理员订单：`src/views/AdminPaymentOrderManageView.vue`
- 微信验证页：`src/views/PaymentTestView.vue`
- 支付宝验证页：`src/views/AlipayNativeDemoView.vue`
- 文档购买：`src/views/DocumentLearningView.vue`
- 棋谱购买：`src/views/FamousGameRecordDetailView.vue`
- 视频合集购买：`src/views/VideoLearningView.vue`
- 教师课程购买：`src/views/TeacherMarketplaceView.vue`
- 活动报名支付：`src/views/ActivityDetailView.vue`

后端：

- 支付控制器：`backend/src/main/java/com/example/gogame/controller/PaymentController.java`
- 支付核心服务：`backend/src/main/java/com/example/gogame/service/PaymentService.java`
- 资源购买权益：`backend/src/main/java/com/example/gogame/service/ResourcePurchaseService.java`
- 课程报名发放：`backend/src/main/java/com/example/gogame/service/CourseEnrollmentGrantService.java`
- 活动报名发放：`backend/src/main/java/com/example/gogame/service/ActivityRegistrationGrantService.java`
- 支付订单实体：`backend/src/main/java/com/example/gogame/persistence/entity/PaymentOrderEntity.java`
- 支付响应 DTO：`backend/src/main/java/com/example/gogame/api/PaymentOrderResponse.java`
