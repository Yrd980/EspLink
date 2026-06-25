# EspLink Backend

后端包负责 EspLink 的 API、WebSocket、OTA、数据库和管理后台。

## 目录

- `src/`：API、服务、路由、WS、任务。
- `src/db/`：Drizzle schema 与数据库连接。
- `db/`：数据库说明。
- `admin-frontend/`：Web 端管理后台。
- `docs/`：后端文档索引、设计和历史记录。

## 快速开始

```bash
cd backend
bun install
bun run db:generate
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
