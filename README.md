# EspLink

EspLink 是一个 ESP32 设备上云项目。当前迁移分支保留固件、后端、管理后台和 RN 迁移文档，旧微信小程序源码已移除。

## 仓库分层

- `esplink-firmware/`：ESP32-S3 固件
- `backend/`：后端 API、WebSocket、OTA、管理后台
- `specs/`：迁移需求、技术栈决议、实施计划
- `docs/`：总索引和过程性说明

## 当前状态

- 固件不重写，只允许为 provisioning session 增加最小协议字段。
- 管理后台继续作为 Web 端运营后台。
- 旧微信小程序源码已从当前迁移分支移除。
- 新移动端与新后端的技术路线和实施计划已经写入 `specs/mobile-authing-rn-migration/`。

## 快速开始

### 后端

```bash
cd backend
bun install
bun run db:generate
bun run dev
```

### 管理后台

```bash
cd backend/admin-frontend
bun install
bun run dev
```

### 固件

```bash
cd esplink-firmware
idf.py build
```

## 文档入口

- [文档总索引](docs/README.md)
- [当前架构](ARCHITECTURE.md)
- [根目录代理规则](AGENTS.md)
- [移动端迁移需求](specs/mobile-authing-rn-migration/requirements.md)
- [移动端技术栈决议](specs/mobile-authing-rn-migration/technical-stack.md)
- [移动端实施计划](specs/mobile-authing-rn-migration/implementation-plan.md)
