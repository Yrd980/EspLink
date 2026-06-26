# API Errors Use a Stable Envelope

All Hono API errors use a shared `ApiError` envelope with `code`, `message`, `requestId`, and optional structured `details`. The first release includes stable codes such as `unauthorized`, `forbidden`, `validation_failed`, `not_found`, `conflict`, `internal_error`, `device_offline`, `deployment_in_progress`, `compatibility_failed`, and `provisioning_session_expired`.

Mobile control flow branches on `code` and typed `details`, not on human-readable `message`. This keeps error handling compatible with contract-first development and lets display text change without breaking app behavior.
