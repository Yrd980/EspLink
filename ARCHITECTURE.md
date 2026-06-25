# EspLink 平台架构

> 当前架构说明。迁移计划见 `specs/mobile-authing-rn-migration/`。

## 当前组成

- `esplink-firmware/`：ESP32-S3 固件
- `backend/`：后端 API、WebSocket、OTA、管理后台
- `esplink-app/`：微信小程序客户端，当前作为移动端迁移对照
- `backend/admin-frontend/`：Web 端管理后台

## 现状架构

```
管理后台 Web ──→ backend/ API / WebSocket / OTA
                      ▲
                      │ HTTP / WebSocket
微信小程序 ──BLE──→ ESP32-S3 固件
```

### 固件

- 负责 BLE 配网、WiFi 连接、设备注册、WebSocket、OTA 和恢复出厂。
- 作为硬件底座保留，不纳入这次移动端重写。

### 后端

- 负责设备注册、绑定、在线状态、OTA 决策和结果记录。
- 负责管理后台所需的运营接口。
- 当前迁移目标是 `Hono + PostgreSQL + Drizzle ORM + Bun`。
- 后端依赖服务通过 `Docker Compose` 启动。

### 管理后台

- 负责设备、固件、租户、Key、用量和模型配置。
- 继续作为 Web 应用保留。

### 微信小程序

- 负责设备扫描、BluFi 配网、绑定、案例、商城、地址和订单。
- 作为当前移动端实现保留到 RN 迁移完成。

## 迁移方向

- 新移动端：`Expo + React Native`
- 新后端：`Hono + PostgreSQL + Drizzle ORM + Bun`
- 依赖启动：`Docker Compose`
- 现有小程序：迁移期对照和兼容参考
- 固件：保留

## 阅读顺序

1. `README.md`
2. `docs/README.md`
3. `specs/mobile-authing-rn-migration/requirements.md`
4. `specs/mobile-authing-rn-migration/technical-stack.md`
5. `specs/mobile-authing-rn-migration/implementation-plan.md`
