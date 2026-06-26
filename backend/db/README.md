# Database

后端数据库层已经切到 `Drizzle ORM` + `PostgreSQL`。

## 约定

- schema 放在 `src/db/schema.ts`
- Drizzle 配置放在 `drizzle.config.ts`
- 迁移通过 `bunx drizzle-kit generate` 和 `bunx drizzle-kit migrate`

## 本地命令

```bash
bun run db:generate
bun run db:migrate
bun run db:push
bun run db:studio
```

## 说明

- 当前仓库不再以 Prisma 作为数据库层。
- 当前迁移分支使用 clean-start schema，不导入旧小程序、订单、地址、支付、履约或 legacy admin 数据。
- 数据库、迁移和脚本统一通过 Bun 执行。
