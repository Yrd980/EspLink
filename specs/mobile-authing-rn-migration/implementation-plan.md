# Expo React Native Migration Implementation Plan

> 适用范围：新 React Native 移动端与配套后端迁移
>
> 目标：把历史微信小程序形态迁移到 `Expo + React Native` 的工作拆成可执行、可验收的阶段，先打通主闭环，再扩展业务面。

## 1. 背景

旧移动端客户端曾是微信小程序实现，核心链路依赖 `wx.login()`、`wx.request` 和微信 BLE API。当前迁移分支已移除小程序源码，迁移目标是把移动端重做为 `Expo + React Native`，同时把后端切到 `Hono + PostgreSQL + Drizzle ORM + Bun + Docker Compose` 的新技术栈。

这次迁移不是单纯换 UI 框架，而是一次产品入口和服务端边界的重构。必须先立住工程骨架，再搬业务。

当前项目仍处于开发阶段，迁移执行按快速切换目标架构处理。允许大规模删除、移动和重建旧模块；不为旧小程序、旧 Express API、旧 Admin auth 或旧开发数据保留过渡层。实现优先级是先建新 Hono/Authing/RN 主闭环，再补齐案例、商城推荐、OTA 和后台管理能力。

## 2. 目标

- 建立新的移动端工程骨架。
- 建立新的后端工程骨架。
- 定义移动端和后端之间的接口契约。
- 跑通最小可用闭环：登录、扫描、BLE 配网、绑定、设备列表。
- 逐步迁移案例部署、商城推荐和我的能力。
- 从当前迁移分支移除旧微信小程序源码，不再保留小程序兼容目标。

## 3. 非目标

- 不在这个阶段重写固件；但允许为 provisioning session 增加最小协议字段。
- 不在这个阶段重做运营后台。
- 不在这个阶段重做设备通信协议。
- 不在这个阶段追求完整的视觉重构。
- 不在这个阶段一次性做完所有页面。
- 不做双轨兼容迁移、旧接口适配层或旧数据保留方案。

## 4. 阶段划分

阶段执行以快速落地为准：每个阶段完成后直接推进下一阶段，不等待旧模块并行稳定。旧模块只要不再属于目标架构，就可以在对应新模块可替代时删除。

### 4.1 阶段一：项目骨架

先把新项目的目录、依赖、环境变量和运行方式固定下来。

移动端应完成：

- `Expo` 项目初始化。
- `Tamagui` 主题和基础组件初始化。
- `Expo Router` 路由结构初始化。
- `Zustand`、`TanStack Query`、`react-hook-form`、`zod`、`SecureStore`、`AsyncStorage`、BLE 依赖安装。
- Bun 作为本地脚本和依赖管理入口。

后端应完成：

- `Hono` 项目初始化。
- `PostgreSQL` 连接和环境变量初始化。
- `Drizzle ORM` schema 和 migration 初始化。
- 第一批目标模块初始化：`auth`、`users`、`devices`、`provisioning`、`capabilities`、`cases`、`case-deployments`、`mall-recommendations`、`media-assets`、`artifact-storage`、`ota`、`audit`、`admin-auth`、`contracts`。
- `ArtifactStorage` 接口初始化，开发环境可接本地文件系统或本地 S3-compatible 存储，生产环境接 S3-compatible 对象存储。
- Authing 用户、设备和管理员三类鉴权上下文初始化。
- Bun 作为后端运行时和脚本入口。
- `Docker Compose` 本地依赖编排初始化。

验收标准：

- 可以启动移动端开发环境。
- 可以启动后端本地服务。
- 可以通过 `Docker Compose` 启动数据库和缓存等依赖。
- 项目中不存在未定义的环境变量阻塞主流程。
- 路由、存储和数据库连接都能在空工程里跑通。
- 新后端不存在 `orders`、`addresses`、`payments`、`fulfillment`、`checkout`、`leads`、`purchase-intents`、`wechat-compat`、`legacy-admin-auth` 目标外模块。

### 4.2 阶段二：接口契约

先定义接口，再写页面。

必须先定下来的契约包括：

- OpenAPI 3.1 HTTP API contract 和后端 Zod schema 的生成/校验流程。
- 共享枚举集中定义：`PublicationLifecycleStatus`、`CaseCompatibilityFailureReason`、`RecommendationCtaType`、`CaseDeploymentStatus`、`AdminPermission`。
- `ApiError` 统一错误 envelope：`code`、`message`、`requestId`、`details?`，以及首版稳定错误码集合。
- 列表 API 统一 cursor pagination：`items`、`pageInfo.nextCursor`、`pageInfo.hasNextPage`，cursor 对客户端不透明。
- 排序契约：公共列表默认后端业务排序，Admin 列表只能使用 OpenAPI/Zod 白名单 sort 字段。
- 移动端 API client 类型生成或校验流程；移动端不手写后端 response type。
- Authing 手机和邮箱登录与 token 结构。
- Authing 管理员 permission 结构：`cases:manage`、`recommendations:manage`、`devices:read`、`devices:manage`、`ota:manage`、`users:read`、`audit:read`。
- `/api/auth/me` 返回本地 User 与 Authing ExternalIdentity 映射；`/api/admin/auth/me` 返回 AdminPrincipal 与授权 permission。
- `/api/provisioning/sessions` 创建 10 分钟 Provisioning Session；`/api/device/registrations` 通过有效 session 注册设备并签发/轮换 Device Credential；`/api/devices/bind` 只接受 session id 绑定设备。
- Publication Lifecycle 通用语义：`draft`、`published`、`disabled`、`archived`；公共端只读取 `published`。
- 设备列表。
- 设备扫描后通过 provisioning session 查找。
- 设备绑定。
- Device Credential 签发、轮换、撤销和 DevicePrincipal 鉴权。
- 设备 capability report、Capability Registry 和 Capability Summary 字段。
- 案例列表、详情和部署到设备。
- 商城推荐列表与详情。
- 设备详情和能力信息。
- 案例兼容性字段和后端判断结果。
- 案例最低固件版本和推荐固件版本字段。
- 后台案例发布、启停、Case Version、Case Artifact 元数据和 artifact URL 管理接口。
- Artifact Storage 接口契约：上传或登记 artifact、保存元数据、生成后端控制的下载 URL，且不把具体存储供应商 URL 暴露为 app/device 契约。
- 后台商城推荐创建、编辑、排序、启停和固定枚举 CTA 管理接口。
- OTA Firmware Release 接口契约：不可变 release、version、binary metadata、checksum、target board、release channel、适用性判断和设备 OTA 任务拉取。
- 管理后台 Web client 继续保留，但 Admin API 必须迁入新 Hono + Authing permission + OpenAPI/Zod 契约；不保留旧 Express admin route、legacy username/password login 或 legacy admin JWT 兼容路径。
- Audit Log 接口和记录结构：首版只覆盖高影响 Admin 操作与权限拒绝，不记录普通用户浏览、商城 CTA 点击或案例部署历史。

验收标准：

- 前后端能基于同一份字段定义开发。
- OpenAPI 3.1 契约和 Zod schema 能作为后端校验、文档和移动端类型的单一来源。
- 移动端 API response 类型来自生成或校验流程，不在业务代码里手写复制。
- 所有 Hono API 错误响应都符合 `ApiError` envelope，App 只按 `code` 和结构化 `details` 分支，不解析 `message`。
- 所有列表接口都符合统一分页 envelope；客户端只透传 cursor，不解析 cursor。
- 所有主要接口都能明确是否需要登录。
- 公共读接口和写接口的边界清楚。

### 4.3 阶段三：最小闭环

先只做最重要的移动端主流程。

流程顺序：

1. 登录。
2. 扫描附近设备。
3. 连接 BLE 设备。
4. 创建 provisioning session 并下发 WiFi 凭证。
5. 等待设备上线。
6. 设备通过 provisioning session 注册并获得 Device Credential。
7. 通过 provisioning session 查找设备。
8. 绑定设备。
9. 回到设备列表。

验收标准：

- 真机可以完成一次完整配网。
- BluFi 协议层支持 BLE payload 分片，不依赖 SSID 或密码长度限制完成首版配网。
- 绑定查找使用 provisioning session，不依赖 MAC 后缀。
- 首版绑定必须来自有效 provisioning session，不提供手输 MAC、MAC 后缀或扫码绑定旁路。
- Provisioning session 有效期 10 分钟，一次性消费，且只能绑定一个设备。
- 设备首次通过有效 provisioning session 注册时获得后端签发的 Device Credential，后续 Device API 通过 Device Credential 认证。
- Device Credential 只代表设备身份，不代表用户所有权；设备只能拉取自己的部署任务、上报自己的状态和能力、请求自己的 artifact URL。
- Device Credential 可轮换、可撤销；解绑不因所有权变化自动撤销凭证，factory reset 或后台设备安全重置会撤销凭证并要求重新 provisioning。
- 已绑定设备可以重新配网，但不能通过重新配网抢占其他用户的设备归属。
- 绑定后的设备能出现在首页列表。
- 首版设备权限为单 Owner 模型，不做设备共享或多用户协作。
- 设备离线时普通命令直接失败；案例部署可以进入 `queued` 等设备上线。
- 失败时能明确重试，不会卡死在中间状态。

### 4.4 阶段四：设备与能力页

把设备详情和能力跳转补齐。

要完成的内容：

- 设备详情页。
- 设备能力页路由。
- 后端归一化后的 Capability Summary。
- 兼容案例入口。
- 空状态和错误状态。

验收标准：

- 设备详情能展示真实数据。
- 能力页路由能按后端返回的 Capability Summary 跳转。
- App 不解析固件私有 capability 字段，不自己判断命令可用性或案例兼容性。
- 没有兼容能力时能引导去案例或商城。

### 4.5 阶段五：案例部署、商城推荐、我的

把围绕设备的业务链路补齐。

要完成的内容：

- 案例列表、案例详情、创建部署请求到兼容设备。
- 后台案例版本和 artifact 管理：不可变版本、URL、checksum、size、content type 和兼容规则。
- 后端 `ArtifactStorage` 实现：开发环境使用本地文件系统或本地 S3-compatible 存储，生产环境使用 S3-compatible 对象存储；app 和设备只消费后端签发的下载 URL。
- `Media Asset` 管理：案例图片、商城推荐图片和 `contact_qr` 二维码统一作为后端管理的展示媒体；可复用 `ArtifactStorage` 底层实现，但领域上不等同于 `Case Artifact`。
- 商城推荐列表、推荐详情和固定枚举 Recommendation CTA。
- 后台商城推荐管理：标题、描述、图片、排序、启停、CTA 类型和值；CTA 类型只允许 `external_url`、`contact_text`、`contact_qr`。
- 我的页面：账号展示、已绑定设备入口、案例部署历史入口、基础设置和退出登录。

验收标准：

- 公共页面可匿名浏览。
- 需要身份的操作会要求登录。
- `published` Published Case 的列表和详情允许匿名浏览，但详情接口返回 `Public Case Detail` 投影，不直接暴露内部 Case 实体。
- `Public Case Detail` 首版字段包括 `id`、`slug`、`title`、`summary`、`description`、`images`、`currentVersion`、`compatibilitySummary`、`recommendedFirmwareVersion`、`updatedAt`。
- `Public Case Detail.images` 返回后端生成的 Media Asset URL 和元数据，不返回 storage key、bucket 或 provider path。
- `compatibilitySummary` 是后端生成的公共兼容性摘要，可包含 `supportedBoardTypes`、`requiredCapabilities`、`minimumFirmwareVersion` 等字段，但不是设备级部署判定。
- `Public Case Detail` 不返回 artifact 下载 URL、checksum、storage key、内部 artifact path、admin notes、草稿/审核字段、内部诊断、部署统计或用户设备兼容结果。
- “我的设备是否兼容”属于 Device-specific Case Compatibility，必须登录后基于用户拥有的设备计算。
- `published` Mall Recommendation 的列表和详情允许匿名浏览，CTA 也允许匿名触发。
- 案例部署只能作用于当前用户拥有的兼容设备。
- 用户只能部署管理员发布并启用的 Published Case，不能上传或发布私有案例。
- Published Case 的已发布 Case Version 不允许原地修改 artifact 内容、checksum、兼容规则或版本标识；变更必须创建新版本。
- 案例兼容性由后端基于案例元数据、Capability Registry 和设备上报能力判断，App 只展示结果。
- 兼容性失败时后端拒绝创建部署请求，并返回固定 `CaseCompatibilityFailureReason`：`firmware_too_low`、`board_unsupported`、`capability_missing`、`case_inactive`、`case_version_unavailable`、`artifact_unavailable`、`device_not_owned`、`device_capability_unknown`。
- 后端可以附带人类可读 message，但 App 逻辑和 UI 分支只依赖 `CaseCompatibilityFailureReason`，不解析 message。
- App 不提供强制部署、override 或仍然部署入口。
- 案例可以声明最低固件版本；固件过低时提示升级要求，不在案例部署中静默触发 OTA。
- Firmware Release 作为独立 OTA 发布单元，一旦发布后 firmware binary、version、checksum、target board 和 release channel 不允许原地修改；修复必须创建新的 release。
- Case、Mall Recommendation 和 Firmware Release 统一使用 Publication Lifecycle：`draft` 仅 admin 可见，`published` 公共可见，`disabled` 临时下架可恢复，`archived` 长期隐藏且默认不恢复到公共端。
- Firmware Release rollback 不修改旧 release 内容，只把目标 release channel 的 active release 指针切回旧的 `published` release，并写 Audit Log。
- 设备 OTA 是单独显式流程，设备通过 Device Credential 拉取适用于自己的 OTA 任务并校验 checksum 后应用。
- App 不直接向设备传输案例二进制；后端创建部署请求，设备下载、校验、应用并回报结果。
- 设备下载 Case Artifact 时必须使用后端控制的下载 URL，并在应用前校验 checksum。
- artifact 下载 URL 只通过部署执行链路下发，例如设备拉取部署任务时返回，不通过匿名案例详情接口返回。
- 设备拉取部署任务、上报部署状态或请求 artifact URL 时必须使用 Device Credential，后端按 DevicePrincipal 校验该任务属于当前设备。
- artifact 下载失败或 checksum 校验失败时，案例部署进入 `failed` 并记录设备上报错误。
- 案例部署状态至少覆盖 `queued`、`sent_to_device`、`downloading`、`applying`、`succeeded`、`failed`。
- 每台设备同一时间最多一个非终态 Case Deployment Attempt；非终态包括 `queued`、`sent_to_device`、`downloading`、`applying`。
- 如果设备已有非终态部署，新部署请求返回 `409`，等当前部署 `succeeded`、`failed` 或超时转失败后再允许发起。
- 案例部署失败后记录错误信息，由用户显式重试，不做无限自动重试。
- 第一版不提供案例部署取消；`queued`、`sent_to_device`、`downloading`、`applying` 状态不展示用户取消按钮。
- 部署卡住或超过后端超时策略时可标记为 `failed`，但不建取消状态或设备中断语义。
- 后端统一判定案例部署超时：`queued` 超过 24 小时未被设备领取则失败；`sent_to_device`、`downloading`、`applying` 超过 15 分钟无设备进展则失败；失败原因记为 `timeout`，并保留最后一次设备上报状态和时间。
- App 只展示后端给出的部署状态和超时结果，不在本地自行判定部署超时。
- 每台设备同一时间只有一个 Active Case；只有设备上报新案例应用成功后才替换当前 Active Case。
- 下载失败、checksum 校验失败、设备拒绝、应用失败或超时都只记录失败 attempt，不改变当前 Active Case。
- 设备详情页展示当前 Active Case，历史部署记录单独展示，并保留当时使用的 Case Version 和 Case Artifact 元数据引用。
- 解绑只解除设备归属，不清除 Active Case；恢复出厂才清除 Active Case。
- 普通用户只能浏览 `published` Mall Recommendation，不能发布或管理推荐内容。
- 管理员可以创建、编辑、排序、启停 Mall Recommendation，并配置 CTA 类型和值。
- Mall Recommendation 图片和 `contact_qr` 二维码使用 Media Asset，公共接口只返回后端生成的媒体 URL 和元数据。
- 商城推荐 CTA 只做外部跳转、文字联系方式展示或联系二维码展示，匿名或登录状态下都不在应用内创建订单、购买意向、线索、表单、客服会话、收货地址、支付或履约状态。
- 后端拒绝自由 JSON CTA、未知 CTA 类型以及表单/线索/交易类 CTA。
- Profile 不包含地址簿、订单中心、支付账号或收货信息；业务授权不依赖可编辑的 profile 展示字段。

### 4.6 阶段六：迁移安全与对照

在新链路稳定后，再处理迁移期间的安全性和一致性。

要完成的内容：

- 关键接口变更记录。
- Authing token 校验和用户映射规则落地。
- 管理后台认证从 legacy 用户名密码切换到 Authing permission。
- 后台管理接口按粗粒度 Admin Permission 授权，不使用单个 `isAdmin` 布尔值兜底。
- 管理后台 Web UI 可继续作为现有 Web client 演进，但它调用的新 Admin API 必须使用统一 `ApiError`、cursor pagination、OpenAPI/Zod 类型和 Audit Log。
- 后台案例、Case Version、artifact 元数据、商城推荐、CTA、设备管理状态、OTA release 以及权限拒绝事件写入 Audit Log；Audit Log 至少记录 actor、Authing subject、permission、action、target、before/after、requestId 和时间。
- 新 Authing/Hono schema clean start，不迁移旧小程序用户、设备归属、订单、地址或内容动作数据。

验收标准：

- 新移动端能覆盖登录、配网、绑定、设备、案例部署、商城推荐和我的主流程。
- clean start 和不迁移旧数据的边界有明确文档。

## 5. 目录建议

### 5.1 移动端

- `app/` 或 `src/app/`：路由入口。
- `src/features/`：设备、配网、案例、商城推荐、我的。
- `src/components/`：复用组件。
- `src/services/`：API、Authing、BLE、存储。
- `src/store/`：Zustand。
- `src/schemas/`：Zod schema。
- `src/theme/`：Tamagui tokens 和主题。

### 5.2 后端

- `src/api/`：Hono 路由。
- `src/modules/`：设备、绑定、案例、商城推荐、Authing、OTA。
- `src/db/`：Drizzle schema、迁移和连接。
- `src/lib/`：鉴权、错误处理、通用工具。
- `docker-compose.yml`：数据库、Redis 和后端服务的本地编排入口。

新后端不建立订单、地址、支付、履约、购买意向、线索或 checkout 模块；旧 Express 相关 router、service、table 不作为兼容 API 迁入 Hono。

第一批后端模块固定为：`auth`、`users`、`devices`、`provisioning`、`capabilities`、`cases`、`case-deployments`、`mall-recommendations`、`media-assets`、`artifact-storage`、`ota`、`audit`、`admin-auth`、`contracts`。实现时优先按这些模块切目录和契约，不为旧业务名保留镜像模块。

## 6. 风险

- BLE 真机验证会受设备权限和系统版本影响。
- BluFi 分片需要在 iOS 和 Android development build 上分别验证，避免不同 MTU 行为导致配网失败。
- Authing 配置不完整会卡住登录链路。
- 微信原生登录后置后，首版不应把任何主流程依赖在微信登录能力上。
- 小程序源码移除后，需要靠迁移需求和验收清单防止漏迁主流程。
- 如果先做页面后定接口，返工会很大。
- 如果 Docker Compose 和 Bun 的启动方式不统一，本地联调会反复出环境问题。

## 7. 完成定义

这次迁移阶段的完成标准不是“全部功能齐了”，而是下面这些都达成：

- 新移动端能完成登录、配网、绑定和设备列表闭环。
- 新后端能承载登录、绑定、设备、案例部署和商城推荐的基础接口。
- 旧小程序源码已从当前迁移分支移除，新后端不保证兼容旧小程序接口。
- 文档、目录和接口边界都已经稳定。

## 8. 当前后端推进顺序

当前迁移分支已进入 Hono clean-start 主路径。后端继续按下面顺序推进：

1. 用真实 Authing access token 验证 `/api/auth/me`、`/api/provisioning/sessions`、`/api/devices` 和 `/api/devices/bind` 成功路径。
2. 把固件注册请求切到 `/api/device/registrations`，并把移动端 provisioning session id 通过 BluFi 传给设备。
3. capability report / summary 已进入 Hono 主路径：设备通过 Device Credential 上报能力事实，后端保存 `device_capability_reports`，同步设备 board/firmware 字段，并在设备详情返回归一化 Capability Summary。
4. Published Case 列表/详情 read projection 已进入 Hono 主路径：匿名只读取 `published` cases，详情返回公共投影，不暴露 artifact URL、checksum、storage key、admin workflow 或设备级兼容结果。
5. Device-specific Case Compatibility 已进入 Hono 主路径：用户携带 Authing token 按 owned device 查询兼容性，后端基于 Published Case Version 和 Capability Summary 返回稳定 reason enum。
6. Case Deployments 已进入 Hono 主路径：用户创建和分页查看自己的部署，设备通过 Device Credential 拉取自己的当前任务并上报状态，成功才切换 Active Case，失败不改变 Active Case。
7. Mall Recommendations 已进入 Hono 主路径：匿名只读取 `published` recommendations，公共响应只暴露 backend media URL 和 metadata；Admin 可创建/编辑状态、排序和 CTA，并写 Audit Log。
8. OTA Minimal 已进入 Hono 主路径：Admin 可创建/发布 Firmware Release 并写 Audit Log，发布通过 active channel 指针生效；Device Credential 可拉取适用于自身 board/channel 的当前 OTA task。
9. Audit Log 查询已进入 Hono 主路径：Admin 通过 `audit:read` 分页读取高影响 Admin 操作和权限拒绝记录。
10. 下一步推进 admin 页面接入。
