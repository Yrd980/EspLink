# API Contracts Are OpenAPI and Zod First

HTTP API contracts are defined through OpenAPI 3.1 and backend Zod schemas. The backend uses those schemas for validation and type derivation, while the mobile app consumes generated or contract-validated API client types instead of hand-copying response shapes.

This keeps spec-driven development concrete: shared enums such as `PublicationLifecycleStatus`, `CaseCompatibilityFailureReason`, `RecommendationCtaType`, `CaseDeploymentStatus`, and `AdminPermission` live in one contract source and do not drift across backend and mobile code.
