# EspLink 平台架构

> 当前架构说明。迁移计划见 `specs/mobile-authing-rn-migration/`。

## 当前组成

- `esplink-firmware/`：ESP32-S3 固件
- `backend/`：后端 API、WebSocket、OTA、管理后台
- `backend/admin-frontend/`：Web 端管理后台

## 现状架构

```
管理后台 Web ──→ backend/ API / WebSocket / OTA
                      ▲
                      │ HTTP / WebSocket
ESP32-S3 固件 ────────┘
```

### 固件

- 负责 BLE 配网、WiFi 连接、设备注册、WebSocket、OTA 和恢复出厂。
- 作为硬件底座保留；迁移期允许的协议变化见 `specs/mobile-authing-rn-migration/`。

### 后端

- 当前 API 入口是 `backend/src/app.ts` 的 Hono 应用。
- 负责 Authing 用户主体解析、设备凭证校验、设备注册/绑定、在线状态、OTA 决策和结果记录。
- 负责新管理后台所需的 `/api/admin` 运营接口。
- 当前后端技术栈是 `Hono + PostgreSQL + Drizzle ORM + Bun`。
- 后端依赖服务通过 `Docker Compose` 启动。

### 管理后台

- `backend/admin-frontend/` 继续作为 Web 应用保留。
- 管理后台调用新 Hono `/api/admin` 边界，不再保留 legacy username/password admin login 或 legacy admin JWT 作为当前路径。
- 当前管理面围绕 cases、case deployments、mall recommendations、media assets、devices、ota 和 audit 演进。

### 移动端

- 旧微信小程序源码已从当前迁移分支移除。
- 新移动端目标是 `Expo + React Native`，尚未在当前架构中落地为可运行客户端。

## 迁移方向

- 新移动端：`Expo + React Native`
- 新后端：`Hono + PostgreSQL + Drizzle ORM + Bun`
- 依赖启动：`Docker Compose`
- 固件：保留，provisioning session 最小协议字段改动见迁移规格

## 阅读顺序

1. `README.md`
2. `docs/README.md`
3. `specs/mobile-authing-rn-migration/requirements.md`
4. `specs/mobile-authing-rn-migration/technical-stack.md`
5. `specs/mobile-authing-rn-migration/implementation-plan.md`
