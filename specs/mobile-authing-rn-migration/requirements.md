# Expo React Native + Authing Migration Requirements

技术栈决议见：[Expo React Native 技术栈决议](./technical-stack.md)。
实施计划见：[Expo React Native Migration Implementation Plan](./implementation-plan.md)。

## Problem

EspLink is historically shaped around a WeChat Mini Program identity model. The removed Mini Program used `wx.login()`, `wx.request`, and WeChat BLE APIs, while old backend ownership and commerce records were tied to `WechatUser` and `wechat_user_id`.

The target architecture is a shared iOS and Android app built with Expo development builds and TypeScript, using Authing for identity and authorization. EspLink backend remains responsible for product-specific business permissions such as device ownership, device commands, case deployments, and admin operations.

## Domain Model

- `User` is the local EspLink business owner for devices and device content actions.
- `ExternalIdentity` maps an Authing subject or another provider identity to exactly one local `User`.
- Authing authenticates users and carries coarse claims; it does not own EspLink business permissions.
- `Clean Start` means the new Authing and Hono model starts without migrating legacy Mini Program data.
- `Admin Permission` is an Authing-issued operator permission such as `cases:manage`, `recommendations:manage`, `devices:read`, `devices:manage`, `ota:manage`, `users:read`, or `audit:read`.
- `Publication Lifecycle` is the shared Admin-managed content lifecycle for publishable records, using `draft`, `published`, `disabled`, and `archived`.
- `Audit Log` is an append-only record of high-impact Admin actions and privileged authorization denials, separate from ordinary user business history.
- `Device Ownership` is the single-owner EspLink rule that authorizes device listing, binding, commands, and case deployments.
- `Device Command` is an immediate control request for an online device and is not queued while the device is offline.
- `Provisioning` puts a device on the network; it does not create ownership until `Binding` succeeds.
- `Binding` requires a valid Provisioning Session in the first release.
- `Unbinding` removes device ownership without clearing the device's Active Case.
- `Factory Reset` clears device runtime configuration and Active Case state.
- `Device Credential` is a backend-issued credential that authenticates a Device to Device APIs without representing User ownership.
- `DevicePrincipal` is the backend authorization context created from a valid Device Credential.
- `Provisioning Session` links one mobile provisioning attempt to one device that comes online, replacing MAC suffix lookup.
- `Device Capability Report` is raw device-reported board type, firmware version, and supported feature data.
- `Capability Registry` is the backend-owned catalog that maps device-reported facts into supported capabilities, command policies, and app-facing summaries.
- `Capability Summary` is the backend-normalized device capability description consumed by the mobile app.
- `Firmware Release` is an immutable OTA release unit for device firmware, managed separately from Cases.
- `Case` is prepared device content that a user can download or install to an owned compatible device.
- `Published Case` is an admin-managed case that anyone may browse when active and authenticated users may deploy.
- `Public Case Detail` is the backend-generated anonymous read projection for an active Published Case.
- `Case Artifact` is the immutable binary or content bundle for a case version, identified by version, size, content type, checksum, and backend-controlled download location.
- `Artifact Storage` is the backend-owned storage boundary that issues backend-controlled artifact or media access without exposing storage-provider contracts to the app or device.
- `Media Asset` is a backend-managed display asset such as a case image, mall recommendation image, or contact QR image.
- `Case Version` is an immutable published revision of a case and its artifact metadata.
- `Case Deployment` is a backend-orchestrated request that a device executes by downloading, verifying, and applying a case.
- `Case Compatibility` is decided by the backend from case metadata and the device's normalized capabilities.
- `Case Compatibility Summary` is public backend-generated compatibility guidance for a Published Case, not a device-specific deployment decision.
- `Case Compatibility Failure Reason` is a stable backend-issued enum used by app UI and API clients when compatibility fails.
- `Device-specific Case Compatibility` is an authenticated compatibility result for a Published Case against one owned device.
- `Firmware Requirement` is a case compatibility constraint, not an instruction to silently upgrade firmware during case deployment.
- `Case Deployment Attempt` records one execution attempt and its status; failed attempts are retried by explicit user action and are not user-cancelable in the first release.
- `Non-terminal Case Deployment Attempt` is an attempt in `queued`, `sent_to_device`, `downloading`, or `applying`; each device may have at most one at a time.
- `Active Case` is the single case currently applied on a device.
- `Mall Recommendation` is an anonymously browsable recommendation surface when active, not an in-app order, checkout, address, payment, or fulfillment flow.
- `Retired Commerce Module` is a legacy Mini Program commerce concept that is excluded from the new Hono schema and API surface.
- `Mall Recommendation Management` is an Admin-owned operation; normal users browse active recommendations but do not manage recommendation content.
- `Recommendation CTA` is an anonymously triggerable outbound link or contact action for an active mall recommendation; first release types are `external_url`, `contact_text`, and `contact_qr`.
- `Profile` is the account-facing area for identity display, bound device entry points, case deployment history, settings, and sign-out.
- `AdminPrincipal`, `UserPrincipal`, and `DevicePrincipal` are separate authorization contexts in the new backend.

## Scope

- Create a new Expo React Native mobile app under a dedicated mobile workspace.
- Use TypeScript for mobile application code.
- Use Authing as the identity provider for mobile login and permission claims.
- Support phone and email login in the first mobile release, with native WeChat login treated as a later enhancement when Authing SDK and platform configuration are verified.
- Replace backend WeChat-only user ownership with a provider-neutral user model.
- Remove the existing WeChat Mini Program source from the migration branch and do not preserve Mini Program backend compatibility.
- Start the new Authing/Hono schema as clean development data without migrating legacy Mini Program users or business records.
- Preserve device provisioning, binding, device command, case browsing/deployment, mall recommendation, and Profile capabilities.
- Add a provisioning session identifier to the mobile-to-device provisioning flow so binding does not depend on MAC suffix lookup.
- Keep the Web admin frontend as a client surface while moving Admin APIs into the new Hono, Authing permission, OpenAPI/Zod, ApiError, cursor pagination, and Audit Log contract.

## Architecture Principles

- This migration is a development-stage clean architecture pass, not a compatibility-preserving port of the Mini Program.
- Prefer the clearest target domain model and module boundary over incremental legacy compatibility.
- New backend implementation shall be organized around the target modules: `auth`, `users`, `devices`, `provisioning`, `capabilities`, `cases`, `case-deployments`, `mall-recommendations`, `media-assets`, `artifact-storage`, `ota`, `audit`, `admin-auth`, and `contracts`.
- New backend implementation shall not create or preserve active modules for `orders`, `addresses`, `payments`, `fulfillment`, `checkout`, `leads`, `purchase-intents`, `wechat-compat`, or `legacy-admin-auth`.
- Extensibility shall come from typed backend-owned contracts, module boundaries, and versioned API evolution rather than free-form JSON payloads, hidden compatibility routes, or app-side business-rule parsing.
- Public mobile and device contracts shall expose stable product concepts while keeping storage providers, internal admin workflow fields, and operational diagnostics behind backend or admin boundaries.
- HTTP API contracts shall be defined contract-first through OpenAPI 3.1 and backend Zod schemas; the mobile app shall consume generated or validated client types instead of duplicating response types by hand.
- Shared enums such as `PublicationLifecycleStatus`, `CaseCompatibilityFailureReason`, `RecommendationCtaType`, `CaseDeploymentStatus`, and `AdminPermission` shall be centrally defined in the API contract.
- Hono API errors shall use a shared `ApiError` envelope with stable machine-readable `code`, human-readable `message`, `requestId`, and optional structured `details`.
- List APIs shall use cursor pagination with a shared response shape and backend-defined sorting semantics, not offset pagination.
- Because development data is disposable, schema and API changes may be direct when they improve correctness, maintainability, or the domain model.

## Non-goals

- Do not rewrite firmware as part of the mobile migration; only the minimal provisioning session protocol field is in scope.
- Do not preserve the Mini Program as a supported mobile client in the migration branch.
- Do not migrate legacy Mini Program users, device ownership, orders, addresses, payment, fulfillment, or content action records into the new schema.
- Do not make Authing the source of device ownership or case deployment authorization; those remain EspLink business rules.
- Do not build in-app mall ordering, checkout, payment, address, or fulfillment flows in this migration.
- Do not define `orders`, `addresses`, `payments`, `fulfillment`, purchase-intent, lead-capture, or checkout modules in the new Hono schema or API.
- Do not build mall recommendation forms, purchase-intent submission, lead capture, in-app customer-service sessions, or free-form CTA actions in this migration.
- Do not build address book, order center, payment account, or shipping profile features in Profile.
- Do not build device sharing, family membership, or multi-owner authorization in the first release.
- Do not provide manual MAC entry, MAC suffix lookup, or QR binding as a bypass around Provisioning Session binding in the first release.
- Do not allow ordinary users to upload, publish, or manage private cases in the first release.
- Do not preserve legacy Express Admin routes, legacy admin username/password login, or legacy admin JWT as compatibility paths in the new Hono backend.
- Do not store Authing management secrets or API keys in the mobile app.
- Do not assume WeChat native login is production-ready until Authing React Native integration is verified with the target SDK version and app credentials.

## Business Rules

1. Authing is the source of authentication, account linking, login providers, and coarse permission claims.
2. EspLink backend is the source of device ownership, case deployment permissions, and command authorization.
3. A backend User record shall be the local business ownership root, and Authing subject shall map to that User through ExternalIdentity.
4. The new backend shall start from clean development data rather than migrating legacy Mini Program records.
5. Public catalog APIs may remain anonymously readable.
6. Mutating APIs must require a valid Authing access token or an explicit device credential for firmware/device endpoints.
7. Admin APIs must use Authing permission checks; legacy admin password login and single local `isAdmin` authorization shall not be preserved in the new Hono backend.
8. Publishable content records shall use Publication Lifecycle semantics: `draft` is admin-only work in progress, `published` is publicly visible, `disabled` is temporarily hidden and recoverable, and `archived` is long-term hidden and not normally restored to public visibility.
9. Mobile error handling shall branch on stable `ApiError.code` and structured `ApiError.details`, not on human-readable `message`.
10. List responses shall use `items` and `pageInfo: { nextCursor, hasNextPage }`; cursors are opaque strings and shall not be parsed by clients.

## User Stories

### 1. Mobile login

As a mobile user, I want to sign in with phone or email so that I can access my EspLink account on iOS and Android without depending on the legacy WeChat runtime.

Acceptance criteria:

- When a user opens the mobile app unauthenticated, the mobile app shall present Authing-backed login entry points.
- When phone login is configured in Authing, the mobile app shall support phone verification login.
- When email login is configured in Authing, the mobile app shall support email-based login.
- When WeChat native login is later configured and verified for the chosen Authing SDK, the mobile app may add WeChat login without changing the local User ownership model.
- When a login provider is not configured or not supported by the SDK, the mobile app shall hide or disable that provider rather than showing a broken flow.
- When login succeeds, the mobile app shall store tokens using platform-secure storage.
- When an access token expires, the mobile app shall refresh the session when possible or return the user to login.

### 2. Backend token verification

As an API server, EspLink must verify Authing-issued access tokens before allowing protected user operations.

Acceptance criteria:

- When a request includes an Authing access token, the backend shall verify the token signature using Authing JWKS.
- When verifying an Authing token, the backend shall validate issuer, audience, and algorithm.
- When a token is missing, invalid, expired, or issued for the wrong audience, the backend shall return `401`.
- When returning `401`, the backend shall use an `ApiError` code such as `unauthorized`.
- When a valid Authing token belongs to a new subject, the backend shall create or upsert a local user profile.
- When protected endpoints execute, the backend shall use the local EspLink user id for ownership checks.
- When `GET /api/auth/me` succeeds, the backend shall return the local User projection and Authing ExternalIdentity mapping rather than raw Authing claims.

### 3. Provider-neutral user model

As a product owner, I want user records to work across phone, email, WeChat, and future providers.

Acceptance criteria:

- When migrating the schema, the system shall introduce a provider-neutral `User` model.
- When storing external identities, the system shall record provider, provider subject, and Authing subject without using provider-specific columns as primary ownership fields.
- When devices and case deployment records are updated, they shall reference the provider-neutral user id.
- When legacy `WechatUser` rows or legacy commerce records exist in old development databases, the new backend migration shall not import them into the new schema.
- When the migration is complete, new business logic shall not depend on `wechat_user_id`.

### 4. Device ownership and commands

As a device owner, I want my bound devices and command permissions to continue working after migrating to Authing.

Acceptance criteria:

- When a logged-in mobile user lists devices, the backend shall return only devices owned by that local user.
- `GET /api/devices` shall return the authenticated user's owned devices in the shared cursor pagination envelope.
- `POST /api/device/registrations` shall be the device registration endpoint for a newly online device carrying a valid Provisioning Session id; other Device APIs remain Device Credential protected.
- `POST /api/devices/bind` shall be the user binding endpoint and shall accept only a Provisioning Session id, not MAC, MAC suffix, QR shortcut, or manual hardware identifiers.
- When a logged-in mobile user binds a device, the backend shall bind the device matched by the current provisioning session if it is unbound or already owned by the same user.
- When a logged-in mobile user attempts to bind without a valid provisioning session, the backend shall reject the request.
- When a logged-in mobile user attempts to bind by manual MAC entry, MAC suffix, or QR shortcut, the backend shall reject the request in the first release.
- When a provisioning session is created, it shall expire after 10 minutes.
- When a provisioning session is consumed by a successful bind, it shall not be usable again.
- When a provisioning session has already matched one device, it shall not bind another device.
- When a device comes online after its provisioning session expires, the backend shall not bind it automatically.
- When a device first registers through a valid provisioning session, the backend shall issue or rotate a Device Credential for that device.
- When a device calls Device APIs after registration, it shall authenticate with its Device Credential.
- A Device Credential shall authorize only DevicePrincipal operations for the authenticated device, such as fetching its own pending deployment task, reporting deployment status, reporting capability facts, and requesting its own artifact download URL.
- A Device Credential shall not authorize User operations, Admin operations, ownership transfer, or access to another device.
- Device Credentials shall be rotatable and revocable by backend policy.
- When a device is unbound, the backend shall not automatically revoke its Device Credential solely because ownership changed.
- When a factory reset is reported or an Admin performs a device security reset, the backend shall revoke the current Device Credential and require a new provisioning flow before Device APIs are accepted.
- When a logged-in mobile user attempts to bind a device owned by another user, the backend shall return `409`.
- When returning a conflict for binding or deployment concurrency, the backend shall use an `ApiError` code such as `conflict` or a more specific code such as `deployment_in_progress`.
- When a user provisions a device owned by another user, the device may reconnect to WiFi but the backend shall not transfer ownership.
- When the current owner provisions their own device, the backend may confirm the existing binding.
- When a device is owned by a user, no other user shall have command or case deployment access to that device in the first release.
- When a logged-in mobile user sends a command or deploys a case to a device, the backend shall allow it only if the device is owned by that user and the device capability policy permits the action.
- When a device reports board type, firmware version, or supported features, the backend shall store those facts as a Device Capability Report.
- When exposing device details to the mobile app, the backend shall return a Capability Summary instead of requiring the app to parse raw firmware capability fields.
- When the mobile app routes to a device capability page, it shall use backend-provided Capability Summary fields.
- When a logged-in mobile user sends a command to an offline device, the backend shall reject it rather than queue it.
- When a logged-in mobile user creates a case deployment for an offline device, the backend may queue it until the device reconnects.
- When firmware reports device bound state, the backend shall compute it from provider-neutral ownership.

### 5. Mobile BLE provisioning

As a mobile user, I want to provision ESP32 devices from the native app on both iOS and Android.

Acceptance criteria:

- When scanning starts, the mobile app shall request the required Bluetooth and platform permissions.
- When a compatible ESP32 device advertises with the expected `Device-` prefix, the mobile app shall show it in the scan list.
- When the user selects a device, the mobile app shall connect over BLE and discover the BluFi service and characteristics.
- When the user starts provisioning, the mobile app shall create a short-lived provisioning session id and send it to the device through BluFi.
- When the user submits WiFi credentials, the mobile app shall send BluFi SSID, password, provisioning session id, and connect-AP frames.
- When the device reports success over notify and later registers with the backend, the backend shall associate the online device with the provisioning session id before binding.
- When BLE or WiFi permission is unavailable, the mobile app shall show a recoverable error path.
- When SSID or password data exceeds a single BLE write payload, the mobile implementation shall fragment and send the BluFi payload correctly rather than rejecting valid credentials only because of BLE payload size.

### 6. Cases, mall recommendations, and profile parity

As a mobile user, I want to browse cases, deploy compatible cases to my devices, browse mall recommendations, and use Profile for account and device-related entry points in the new app.

Acceptance criteria:

- When browsing cases or mall recommendations, the app shall support anonymous read-only access where the backend allows it.
- When browsing cases anonymously, the app shall show only `published` Published Cases.
- When viewing a `published` Published Case anonymously, the backend shall return a Public Case Detail projection instead of exposing the internal Case entity.
- Public Case Detail shall include stable display fields such as `id`, `slug`, `title`, `summary`, `description`, `images`, `currentVersion`, `compatibilitySummary`, `recommendedFirmwareVersion`, and `updatedAt`.
- Public Case Detail `images` shall reference backend-managed Media Assets rather than arbitrary storage-provider URLs.
- Public Case Detail `compatibilitySummary` may include backend-generated guidance such as `supportedBoardTypes`, `requiredCapabilities`, and `minimumFirmwareVersion`.
- Public Case Detail shall not include artifact download URL, checksum, storage key, internal artifact path, admin notes, draft or review workflow fields, internal diagnostics, deployment statistics, or user-specific device compatibility results.
- When viewing case details anonymously, the app shall not expose whether any specific user's devices are compatible.
- When viewing device-specific case compatibility, the app shall require authenticated access and backend evaluation against the user's owned devices.
- When deploying a case to a device, the app shall require authenticated access.
- When viewing Profile, the app shall show identity display information, bound device entry points, case deployment history entry points, settings, and sign-out.
- When editing supported profile display data, the app shall require authenticated access.
- When evaluating device, command, or case permissions, the backend shall not depend on editable Profile display fields.
- When case deployment eligibility depends on owned devices, the backend shall evaluate owned devices via provider-neutral ownership.
- When evaluating case compatibility, the backend shall use case metadata such as supported board types, minimum firmware version, and required capabilities.
- When evaluating case compatibility, the backend shall use the Capability Registry and the Device's latest Device Capability Report as matching input.
- When a case declares a minimum firmware version, the backend shall mark devices below that version as incompatible for deployment.
- When a device is incompatible because firmware is too low, board type is unsupported, or a required capability is missing, the backend shall return a specific compatibility failure reason.
- When case compatibility fails, the backend shall return a `CaseCompatibilityFailureReason` enum value.
- First-release `CaseCompatibilityFailureReason` values shall be `firmware_too_low`, `board_unsupported`, `capability_missing`, `case_inactive`, `case_version_unavailable`, `artifact_unavailable`, `device_not_owned`, and `device_capability_unknown`.
- When returning a compatibility failure reason, the backend may include a human-readable message for display or diagnostics.
- The mobile app shall use `CaseCompatibilityFailureReason` enum values for logic and UI branches, and shall not parse human-readable messages to decide behavior.
- When a case has a recommended firmware release, the backend may expose it as guidance but shall not require every case to bind to a concrete firmware package.
- When a device firmware version is too low, the app shall present a firmware upgrade requirement rather than starting case deployment.
- Case deployment shall not silently trigger OTA; firmware upgrade remains a separate explicit flow.
- The mobile app shall display backend compatibility results and shall not implement its own independent compatibility rules.
- The mobile app shall not parse firmware-private capability fields to decide case compatibility, command availability, or capability page routing.
- When backend Case Compatibility is failed, the backend shall reject case deployment creation for that device.
- When rejecting deployment creation because Case Compatibility failed, the backend shall return `ApiError.code = compatibility_failed` and include `details.reason` as a `CaseCompatibilityFailureReason`.
- When backend Case Compatibility is failed, the mobile app shall not offer a force deploy, override, or deploy anyway action.
- The device may still reject an incompatible deployment during execution and report a failed deployment attempt.
- When a case deployment is accepted, the backend shall create the deployment request and the device shall download, verify, apply, and report the result.
- The mobile app shall not transfer case binary payloads directly to the device.
- When the backend sends a case deployment to a device, it shall provide a backend-controlled artifact download URL and expected checksum.
- When a device fetches its pending deployment task or requests artifact access, the backend shall authenticate the Device Credential and ensure the task belongs to that device.
- When the backend issues an artifact download URL, the mobile app and device shall not rely on provider-specific object storage URLs or bucket structure.
- When running in development, the backend may use local filesystem or local S3-compatible storage for artifacts behind the same Artifact Storage boundary.
- When running in production, the backend should use S3-compatible object storage behind the same Artifact Storage boundary.
- When a device downloads a case artifact, it shall verify the checksum before applying the artifact.
- When artifact download or checksum verification fails, the device shall report a failed deployment attempt with an error code and message where available.
- When a deployment target device is offline, the backend may keep the deployment attempt in `queued` until the device reconnects.
- When a device starts executing a deployment, the backend shall expose progress states at least as `queued`, `sent_to_device`, `downloading`, `applying`, `succeeded`, and `failed`.
- When a device already has a Non-terminal Case Deployment Attempt, the backend shall reject any new case deployment request for that device with `409`.
- When a Case Deployment Attempt reaches `succeeded` or `failed`, the backend may accept a new deployment request for that device if all other authorization and compatibility checks pass.
- When a case deployment attempt fails, the backend shall record the device-reported error code and message where available.
- When a case deployment attempt fails, the backend shall not retry indefinitely; the mobile app shall present an explicit user retry path.
- When a case deployment is queued, sent to device, downloading, or applying, the mobile app shall not offer a user cancel action in the first release.
- When a user wants to change a successfully applied case, the user shall deploy another compatible Case Version instead of canceling the prior deployment.
- When a deployment stalls or exceeds backend timeout policy, the backend may mark it `failed` without treating it as user cancellation.
- When a deployment remains `queued` for more than 24 hours without being claimed by the device, the backend shall mark the attempt `failed` with failure reason `timeout`.
- When a deployment remains in `sent_to_device`, `downloading`, or `applying` for more than 15 minutes without device progress, the backend shall mark the attempt `failed` with failure reason `timeout`.
- When the backend marks a deployment attempt failed by timeout, it shall preserve the last device-reported state and timestamp when available.
- The mobile app shall display backend deployment timeout results and shall not decide deployment timeout locally.
- When a case deployment succeeds, the deployed case shall become the device's Active Case and replace any previous Active Case.
- When a case deployment fails, is rejected by the device, or times out before success, the backend shall leave the previous Active Case unchanged.
- When a case deployment is still queued, downloading, or applying, the backend shall not switch the Active Case to the target Case Version.
- When showing a device detail page, the app shall show at most one Active Case for that device.
- When showing case history, the app may show previous deployment attempts separately from the Active Case.
- When showing deployment history, each deployment record shall reference the Case Version and Case Artifact metadata used at the time of deployment.
- When a device is unbound, the backend shall remove ownership but shall not treat the device's Active Case as cleared.
- When a device factory reset is reported, the backend shall clear the device's Active Case state.
- When a new user binds a device that still has an Active Case, the backend may show the device-reported Active Case as current device state for the new owner.
- When showing mall recommendations, the app shall not create in-app orders, collect shipping addresses, process payment, or represent fulfillment status.
- When implementing the new Hono backend, the backend shall not expose hidden or compatibility APIs for orders, addresses, payments, fulfillment, checkout, purchase intent, or lead capture.
- When browsing mall recommendations anonymously, the app shall show only `published` Mall Recommendations.
- When viewing a `published` Mall Recommendation anonymously, the app may show public details such as title, description, image, CTA type, and CTA value.
- When a user taps an `external_url` mall recommendation CTA, the app shall open the configured external URL.
- When a user taps a `contact_text` mall recommendation CTA, the app shall present the configured phone, WeChat, email, or other text contact value.
- When a user taps a `contact_qr` mall recommendation CTA, the app shall present the configured contact QR image.
- When an anonymous or authenticated user taps a mall recommendation CTA, the backend shall not create purchase intent, lead, form submission, order, payment, customer-service session, or fulfillment records.
- Profile shall not include address book, order center, payment account, or shipping information features.

### 7. Case publishing

As an operator, I want to manage which cases are available so that only approved device content can be deployed by users.

Acceptance criteria:

- When an Admin creates or edits a case, the Admin shall provide case metadata, artifact location, version, compatibility rules, and Publication Lifecycle status.
- When an Admin attaches images to a case, those images shall be stored or referenced as backend-managed Media Assets.
- When a caller creates, edits, activates, deactivates, or publishes cases, the backend shall require `cases:manage`.
- When an Admin publishes a case artifact, the backend shall store artifact URL, checksum, size, content type, and version metadata.
- When an Admin registers or publishes artifact metadata, the backend shall store metadata through the Case Version model and resolve download access through Artifact Storage.
- When a Case Version is published, the backend shall not allow its artifact content, checksum, compatibility rules, or version identity to be modified in place.
- When an Admin needs to change artifact content, checksum, compatibility rules, or version identity, the backend shall create a new Case Version.
- When a case artifact is exposed to a device, the backend shall use a backend-controlled download URL such as an authenticated endpoint or short-lived signed URL.
- When a case artifact download URL is exposed, it shall be exposed only through deployment execution paths such as device deployment task retrieval, not through Public Case Detail.
- When a case is not `published`, users shall not be able to deploy it.
- When a normal User calls case management APIs, the backend shall reject the request.
- When a User browses cases, the backend shall return only `published` Published Cases unless an admin endpoint is being used.
- Published Case list APIs shall use cursor pagination and default to backend-defined ordering such as `publishedAt desc`.

### 8. Mall recommendation management

As an operator, I want to manage mall recommendations so that the app can show curated suggestions without becoming an in-app commerce system.

Acceptance criteria:

- When an Admin creates or edits a mall recommendation, the Admin shall provide title, description, image, sort order, Publication Lifecycle status, CTA type, and CTA value.
- When an Admin configures a mall recommendation image or `contact_qr` image, the backend shall store or reference it as a Media Asset.
- When a caller creates, edits, sorts, activates, deactivates, or configures mall recommendations, the backend shall require `recommendations:manage`.
- When an Admin sets CTA type, the backend shall allow only `external_url`, `contact_text`, or `contact_qr`.
- When an Admin sets CTA type to `external_url`, the CTA value shall be a valid external URL.
- When an Admin sets CTA type to `contact_text`, the CTA value shall be displayable contact text.
- When an Admin sets CTA type to `contact_qr`, the CTA value shall reference a backend-managed contact QR image.
- When a public API returns a Media Asset, it shall expose backend-generated media URL and metadata, not storage key, bucket, or provider-specific path.
- When an Admin submits an unsupported CTA type or free-form CTA payload, the backend shall reject it.
- When a mall recommendation is not `published`, normal users shall not see it in app recommendation lists.
- When a normal User calls mall recommendation management APIs, the backend shall reject the request.
- When a User browses mall recommendations, the backend shall return only `published` recommendations unless an admin endpoint is being used.
- When a User taps a recommendation CTA, the CTA type and value shall determine only an external URL, contact text, or contact QR display action.
- Mall Recommendation list APIs shall use cursor pagination and default to backend-defined ordering such as `sortOrder asc, publishedAt desc`.

### 9. Admin and permission model

As an operator, I want Authing permissions to become the basis for privileged access.

Acceptance criteria:

- When an admin API requires privileged access, the backend shall check an Authing permission claim.
- When `GET /api/admin/auth/me` succeeds, the backend shall return the resolved admin principal and granted first-release permissions.
- When checking first-release admin permissions, the backend shall support `cases:manage`, `recommendations:manage`, `devices:read`, `devices:manage`, `ota:manage`, `users:read`, and `audit:read`.
- When an admin API needs only device inspection, the backend shall require `devices:read`.
- When an admin API mutates device administrative state, the backend shall require `devices:manage`.
- When an admin API mutates OTA releases or firmware release metadata, the backend shall require `ota:manage`.
- When an admin API reads user records for operations or support, the backend shall require `users:read`.
- When an admin API reads audit logs, the backend shall require `audit:read`.
- When a caller lacks the required permission, the backend shall return `403`.
- When returning `403`, the backend shall use `ApiError.code = forbidden`.
- When an Admin creates, edits, publishes, activates, or deactivates a case, the backend shall write an Audit Log.
- When an Admin publishes a new Case Version or changes artifact metadata, the backend shall write an Audit Log.
- When an Admin creates, edits, sorts, activates, deactivates, or changes CTA configuration for a Mall Recommendation, the backend shall write an Audit Log.
- When an Admin unbinds a device or changes device administrative state, the backend shall write an Audit Log.
- When an Admin creates, publishes, or rolls back an OTA release, the backend shall write an Audit Log.
- When a privileged admin request is denied because the caller lacks the required permission, the backend shall write an Audit Log.
- Audit Log records shall include at least `actorUserId`, `authingSubject`, `permission`, `action`, `targetType`, `targetId`, `before`, `after`, `requestId`, and `createdAt` where applicable.
- Ordinary user browsing, mall CTA taps, and case deployment history shall not be stored as Admin Audit Log records in the first release.
- When the Hono backend is introduced, legacy admin password login shall be removed rather than isolated as a parallel authentication path.
- When the Web admin frontend calls privileged APIs, it shall call the same new Hono Admin API contract protected by Authing Admin Permission.
- When Admin APIs return errors or list data, they shall use the same `ApiError` and cursor pagination contracts as the rest of the Hono API.
- When Admin APIs mutate high-impact records, they shall write Audit Logs through the same Audit Log model.
- Legacy Express Admin routes and legacy admin JWT endpoints shall not be preserved as compatibility paths once the new Hono Admin API is introduced.
- When defining permissions, the system shall distinguish user scopes from admin/operator scopes.
- When authorizing Admin APIs, the backend shall not use a single local `isAdmin` boolean as the authorization rule.

### 10. OTA release management

As an operator, I want firmware releases to be managed explicitly so that case deployment does not silently mutate device firmware.

Acceptance criteria:

- When an Admin creates, edits, publishes, or rolls back firmware release metadata, the backend shall require `ota:manage`.
- When a Firmware Release is published, the backend shall not allow its firmware binary, version, checksum, target board, or release channel to be modified in place.
- Firmware Release metadata shall use Publication Lifecycle status while preserving release immutability after publication.
- When an Admin needs to change firmware binary, version, checksum, target board, or release channel, the backend shall create a new Firmware Release.
- When an Admin rolls back a Firmware Release, the backend shall change the target release channel's active release pointer to a previous `published` Firmware Release instead of mutating the rolled-back release.
- When a Case declares `minimumFirmwareVersion` or `recommendedFirmwareVersion`, those fields shall remain compatibility guidance and shall not bind the Case to a concrete OTA package.
- When a device firmware version is too low for a Case, the case deployment flow shall not automatically start OTA.
- When a device requests an OTA task, the backend shall authenticate the Device Credential and evaluate Firmware Release applicability for that device.
- When a device downloads firmware for OTA, the device shall use a backend-controlled download URL and verify the expected checksum before applying it.
- When the backend exposes OTA release management APIs, normal Users shall not be able to create, publish, or roll back Firmware Releases.
- When a Firmware Release is created, published, or rolled back, the backend shall write an Audit Log.

### 11. Migration safety

As a maintainer, I want the migration to be explicit and testable.

Acceptance criteria:

- When schema migration is introduced, it shall create the new provider-neutral schema without importing legacy Mini Program data.
- When creating the new Hono schema, it shall not include active tables for orders, addresses, payments, fulfillment, checkout, purchase intent, or lead capture.
- When old development databases contain WeChat-linked users, orders, addresses, device ownership, or content action records, those records shall be ignored or archived outside the active new schema.
- When the backend API changes, no Mini Program compatibility layer shall be required.
- When tests run, backend unit tests shall cover Authing token verification, ownership checks, clean-start schema assumptions, and command authorization.
- When mobile implementation reaches BLE provisioning, iOS and Android physical-device validation shall be required before declaring parity.
- When the migration changes API contracts, the React Native mobile client impact shall be documented.
- When HTTP API contracts change, generated or validated mobile API types shall be updated from the contract source instead of manually editing duplicate client-side response types.
- When any Hono API returns an error, the response body shall follow the `ApiError` envelope: `code`, `message`, `requestId`, and optional `details`.
- First-release `ApiError.code` values shall include `unauthorized`, `forbidden`, `validation_failed`, `not_found`, `conflict`, `internal_error`, `device_offline`, `deployment_in_progress`, `compatibility_failed`, and `provisioning_session_expired`.
- When validation fails, the backend shall return `ApiError.code = validation_failed` and include structured field-level details where available.
- The mobile app shall not parse `ApiError.message` to decide control flow.
- When any list API returns a page, the response body shall include `items` and `pageInfo` with `nextCursor` and `hasNextPage`.
- When clients request additional pages, they shall pass the opaque `cursor` value returned by the backend.
- Admin list APIs may accept explicit `sort` parameters, but only for fields whitelisted in the OpenAPI/Zod contract.
- Public mobile list APIs shall use backend-defined default sorting unless the contract explicitly exposes a sort option.
- Clients shall not derive meaning from cursor contents or assume cursors contain database ids.

## Open Questions

1. Which concrete Authing mobile login flow should the Expo app use for first-device testing: email code, email password, phone code, or hosted Universal Login?
2. Should email login be password-based, magic-link/code-based, or both?
3. Should phone login support China mainland numbers only in the first release?
