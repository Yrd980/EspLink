# First Hono Modules Follow the Target Domain

The first Hono backend modules are `auth`, `users`, `devices`, `provisioning`, `capabilities`, `cases`, `case-deployments`, `mall-recommendations`, `media-assets`, `artifact-storage`, `ota`, `audit`, `admin-auth`, and `contracts`.

The new backend does not create active modules for `orders`, `addresses`, `payments`, `fulfillment`, `checkout`, `leads`, `purchase-intents`, `wechat-compat`, or `legacy-admin-auth`. This keeps the implementation aligned with the clean-start domain model and avoids spending development time on compatibility paths that the product has explicitly retired.
