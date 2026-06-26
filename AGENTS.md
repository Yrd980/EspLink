# AGENTS.md instructions for `C:\Users\Yrd98\project\EspLink`

## 作用

这个文件只放代理工作的规则和仓库分工，不放产品说明、不放实现状态、不放迁移路线图。

## 文档分工

- `README.md`：项目入口，只回答“这是什么、怎么起、去哪看文档”。
- `AGENTS.md`：代理工作规则，只回答“先看什么、怎么做、哪些边界不能碰”。
- `ARCHITECTURE.md`：当前系统架构，只描述“现在真实是什么”。
- `specs/`：需求、技术决议、实施计划，只描述“未来要怎么做”。
- `docs/`：过程文档、记录、索引，只描述“某次发生了什么”。
- `backend/docs/`：后端模块自己的说明文档，只放模块级设计和交接内容。

## 工作规则

- 改动前先判断你在处理的是移动端、后端、固件还是文档。
- 代码变更先读对应子目录下的 `AGENTS.md`，如果有。
- 文档变更优先保持单一职责，避免把状态、架构、计划写在同一份文件里。
- 不要把迁移计划塞回根 `README.md`。
- 不要把工程规则塞进产品说明文档。

## 目录职责

- `backend/`：后端 API、WebSocket、OTA、管理后台，目标技术栈是 `Hono + PostgreSQL + Drizzle ORM + Bun`。
- `esplink-firmware/`：ESP32-S3 固件。
- `config/`：部署和环境配置。
- `specs/`：迁移需求、技术栈决议、实施计划。
- `docs/`：根级说明索引和过程记录。

## 当前迁移方向

- 移动端迁移到 `React Native + Expo`，旧微信小程序源码已从当前迁移分支移除。
- 后端从当前实现演进到 `Hono + PostgreSQL + Drizzle ORM + Bun` 的技术路线，并统一通过 `Docker Compose` 启动依赖服务。
- 固件不重写，只允许为 provisioning session 增加最小协议字段。
- 管理后台继续保留为 Web 端。

## 需要先看的文档

- `README.md`
- `ARCHITECTURE.md`
- `docs/README.md`
- `specs/mobile-authing-rn-migration/requirements.md`
- `specs/mobile-authing-rn-migration/technical-stack.md`
- `specs/mobile-authing-rn-migration/implementation-plan.md`

## 变更约束

- 不要在根文档里同时写“现状、规划、复盘、实施步骤”四种内容。
- 不要修改固件或后端时顺手改根级文档，除非本次任务明确需要。
- 不要重新引入旧微信小程序作为移动端目标。
- 不要硬编码临时密钥或账号信息到文档或配置里。

## Agent skills

### Issue tracker

Issues and PRDs for this repo live as GitHub issues. External pull requests are part of the triage surface. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the default label vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, and `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: one root `CONTEXT.md` plus `docs/adr/` for architectural decisions. See `docs/agents/domain.md`.
