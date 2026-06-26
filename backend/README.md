# EspLink Backend

后端包负责 EspLink 的 Hono API、OTA、数据库契约和管理后台 API。

## 目录

- `src/app.ts`：Hono 服务入口。
- `src/contracts/`：OpenAPI 3.1、Zod schema、共享枚举和契约检查。
- `src/modules/`：目标业务模块：auth、users、devices、provisioning、capabilities、cases、case-deployments、mall-recommendations、media-assets、artifact-storage、ota、audit、admin-auth。
- `src/db/`：Drizzle schema 与数据库连接。
- `db/`：数据库说明。
- `admin-frontend/`：Web 端管理后台。
- `docs/`：后端文档索引、设计和历史记录。

## 快速开始

```bash
cd backend
bun install
bun run db:generate
bun run contracts:check
bun run dev
```

管理后台：

```bash
cd backend/admin-frontend
bun install
bun run dev
```

## 文档

- [后端文档索引](docs/README.md)
- [数据库说明](db/README.md)
- [管理后台产品与设计](docs/2026-06-25-admin-frontend-product-and-design.md)

## 当前边界

- 新后端使用 `Hono + PostgreSQL + Drizzle ORM + Bun`。
- API 契约使用 `OpenAPI 3.1 + Zod`，移动端和管理后台都消费同一套契约。
- 不保留旧 Express admin route、旧 username/password admin login、旧 WeChat 小程序兼容 API、订单/地址/支付/履约/checkout/线索模块。
