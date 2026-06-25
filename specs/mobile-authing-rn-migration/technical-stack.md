# Expo React Native 技术栈决议

> 适用范围：`esplink-app` 的 React Native + Expo 迁移
>
> 这份文档的作用是把移动端和后端的技术选型一次定死，避免实现过程中反复换栈。

## 1. 结论

移动端新应用采用下面这套技术栈：

- `Expo` + `React Native` + `TypeScript`
- `Tamagui` 作为跨端 UI 和设计系统
- `Expo Router` 作为路由和页面组织方式
- `Zustand` 负责本地客户端状态
- `@tanstack/react-query` 负责服务端状态、缓存和请求同步
- `react-hook-form` + `zod` 负责表单和校验
- `expo-secure-store` 存储登录态和敏感 token
- `@react-native-async-storage/async-storage` 存储非敏感本地偏好
- `react-native-ble-plx` 负责 BLE 扫描、连接和 BluFi 相关交互
- `Authing` 负责身份认证与账号登录
- `EAS Build` 负责开发构建、预览构建和正式构建
- `Bun` 作为包管理器和脚本运行工具

后端新应用采用下面这套技术栈：

- `Hono` 作为 API 服务框架
- `TypeScript` 作为服务端语言
- `PostgreSQL` 作为主数据库
- `Drizzle ORM` 作为类型安全的数据访问和迁移工具
- `Bun` 作为后端运行时、包管理器和脚本入口
- `Docker Compose` 作为本地开发和依赖编排方式

## 2. 为什么这样选

### 2.1 Expo 作为应用底座

Expo 适合这次迁移的原因很直接：

- 需要 iOS 和 Android 双端。
- 需要 development build，因为 BLE 需要原生能力。
- 需要快迭代，同时保留后续接原生模块的能力。

因此这里不做原生双工程，也不先引入裸 RN 工程。

### 2.2 Tamagui 作为 UI 和设计系统

移动端和后续可能的跨端页面都需要统一视觉语言，Tamagui 适合承担这件事。

它的作用不是“换一个组件库”，而是把下面这些东西统一起来：

- 设计 token。
- 主题切换。
- 跨端布局和响应式样式。
- 复用的按钮、表单、列表和容器模式。

这比把每个页面都单独写一套样式更适合长期维护。

### 2.3 Expo Router 作为导航方案

这次移动端页面本身就是“设备、扫描、配网、市场、商城、我的”这种分区式结构，适合文件路由。

Expo Router 的好处是：

- 页面结构和目录结构一致。
- tab 和 stack 的层次清楚。
- 以后从小程序迁移页面时，映射成本低。

### 2.4 Zustand + React Query 分工

这两个库解决的是两类不同状态：

- `Zustand` 放登录态、当前设备、临时配网上下文、页面间共享的小状态。
- `React Query` 放设备列表、案例、商城、订单、资料这些后端数据。

这样可以避免把服务端数据塞进全局 store，也避免页面之间手工传太多状态。

### 2.5 表单和校验

移动端会有登录、地址、配网和订单等多处输入场景，所以表单要统一。

- `react-hook-form` 处理表单状态。
- `zod` 处理字段校验和 schema 约束。

这套组合轻，适合移动端，也方便后续把同一套 schema 复用到接口参数校验。

### 2.6 网络层和存储

- `expo-secure-store` 放认证 token 和敏感信息。
- `AsyncStorage` 只放非敏感偏好和草稿数据。

这样能把安全数据和普通缓存分开。

### 2.7 BLE 方案

BLE 是这次迁移里唯一明显依赖原生能力的部分，因此不使用纯 Web 方案，也不放在 Expo Go 里解决。

选择 `react-native-ble-plx` 的原因是它适合标准 BLE 扫描、连接、服务发现和特征读写，能配合 Expo development build 走原生能力链路。

配网相关的 BluFi 帧组装和解析逻辑会继续保留为独立协议层，不和页面耦合。

### 2.8 Hono + PostgreSQL + Drizzle + Bun + Docker Compose 作为后端

后端需要同时满足这些条件：

- TypeScript 全栈一致。
- API 层轻量。
- 未来可能跑在 Node 或边缘运行时。
- 数据层要类型安全，迁移和 schema 管理要清晰。
- 脚本执行和依赖管理要快。
- 本地开发和依赖服务编排要可复现。

Hono 适合做轻量、清晰的 API 服务层。PostgreSQL 适合作为主数据库，Drizzle 负责 schema、迁移和类型安全查询。Bun 适合作为统一的运行时、包管理器和脚本入口，减少本地开发和 CI 的环境摩擦。Docker Compose 负责把 PostgreSQL、Redis 和后端服务编排起来，让本地开发环境和部署环境保持一致。

## 3. 不选什么

- 不用 `Redux`，这次业务规模不需要那么重的全局状态体系。
- 不把管理后台那套 `Ant Design` 搬到移动端。
- 不把 BLE 配网放进 `Expo Go`，因为它不适合这类原生能力验证。
- 不把认证做成微信小程序式的单一登录模型，移动端直接走 `Authing`。
- 不做“先写一套通用跨端 UI 框架再做业务”，这会拖慢迁移。
- 不引入 `axios`，请求层直接用平台原生 `fetch` 或同类轻量封装。
- 不引入独立测试框架作为迁移前提，首版先以运行时验证和必要的手工真机验证为主。
- 不再把后端 ORM 设计为 `Prisma`，迁移后统一用 `Drizzle ORM`。
- 不再把本地依赖启动流程写成手工步骤，统一以 `Docker Compose` 为准。

## 4. 代码层分工

建议把移动端代码拆成下面几层：

- `app/` 或 `src/app/`：路由和页面容器。
- `src/features/`：设备、配网、市场、商城、我的等业务模块。
- `src/components/`：复用 UI 组件。
- `src/services/`：API、Authing、BLE、存储封装。
- `src/store/`：Zustand 状态。
- `src/schemas/`：Zod schema。
- `src/theme/`：Tamagui theme、tokens 和排版变量。

后端建议拆成：

- `src/api/`：Hono 路由。
- `src/modules/`：设备、绑定、订单、案例、Authing、OTA 等业务模块。
- `src/db/`：Drizzle schema、migrations 和数据库连接。
- `src/lib/`：公共工具、鉴权、错误处理和外部集成封装。
- `docker-compose.yml`：本地数据库、Redis 和后端依赖编排。

这样前后端都能保持薄层结构，避免把业务规则写进视图层。

## 5. 构建与发布

移动端使用 `EAS Build` 作为构建和发布路径：

- 开发阶段用 development build。
- 真机 BLE 验证必须走 development build。
- 后续需要预览构建和正式构建时，再接入对应的 EAS 流程。

项目本地安装和脚本执行统一使用 `Bun`。

后端构建、迁移和脚本同样统一使用 `Bun`，避免 npm / pnpm / yarn 混用。数据库和缓存等依赖统一通过 `Docker Compose` 启动。

## 6. 测试策略

迁移阶段不把测试作为主前提，不单独引入测试框架作为项目栈的一部分。

验证重点放在：

- 主流程运行是否正常。
- BLE 真机是否能完成扫描、连接、配网和绑定。
- 关键接口返回是否符合客户端预期。

后续如果需要补自动化，再单独定义测试层，不把它绑进当前技术栈决议里。

## 7. 最终判断

这次 RN 迁移的技术路线已经确定为：

`Expo + TypeScript + Tamagui + Expo Router + Zustand + TanStack Query + React Hook Form + Zod + SecureStore + AsyncStorage + BLE native module + Authing + EAS Build + Bun`

后端技术路线已经确定为：

`Hono + TypeScript + PostgreSQL + Drizzle ORM + Bun + Docker Compose`

这是一套偏工程化、偏长期维护的组合，目标是让迁移先完成，再逐步优化界面和体验。
