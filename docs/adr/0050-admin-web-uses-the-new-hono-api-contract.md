# Admin Web Uses the New Hono API Contract

The Web admin frontend remains a Web client, but its privileged APIs move into the new Hono API contract protected by Authing Admin Permission. Admin APIs use the same OpenAPI/Zod contracts, `ApiError` envelope, cursor pagination, and Audit Log model as the rest of the new backend.

Legacy Express Admin routes, legacy admin username/password login, and legacy admin JWT endpoints are not preserved as compatibility paths. This keeps the admin UI and mobile app on one backend business boundary while avoiding an unnecessary admin visual rewrite in this migration.
