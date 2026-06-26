---
status: superseded by ADR-0006
---

# Keep the Mini Program as Reference Only

The WeChat Mini Program will remain in the repository as a behavior and UI reference, but the new backend does not need to preserve compatibility with its WeChat login or `wechat_user_id` API model. This is acceptable because the project is still in development, and forcing the Authing/Hono backend to support the Mini Program would keep the historical identity coupling that the migration is meant to remove.
