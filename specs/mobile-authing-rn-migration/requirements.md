# Expo React Native + Authing Migration Requirements

技术栈决议见：[Expo React Native 技术栈决议](./technical-stack.md)。
实施计划见：[Expo React Native Migration Implementation Plan](./implementation-plan.md)。

## Problem

EspLink is currently shaped around a WeChat Mini Program identity model. The mobile client uses `wx.login()`, `wx.request`, and WeChat BLE APIs, while backend ownership and commerce records are tied to `WechatUser` and `wechat_user_id`.

The target architecture is a shared iOS and Android app built with Expo development builds and TypeScript, using Authing for identity and authorization. EspLink backend remains responsible for product-specific business permissions such as device ownership, device commands, case installation, orders, and admin operations.

## Scope

- Create a new Expo React Native mobile app under a dedicated mobile workspace.
- Use TypeScript for mobile application code.
- Use Authing as the identity provider for mobile login and permission claims.
- Support phone, email, and WeChat login when Authing SDK and console configuration support the provider for native mobile apps.
- Replace backend WeChat-only user ownership with a provider-neutral user model.
- Keep the existing WeChat Mini Program available during migration until mobile parity is proven.
- Preserve existing device provisioning, binding, device command, marketplace, mall, profile, address, and order capabilities.
- Keep firmware and device WebSocket protocols compatible unless explicitly changed in a later design.

## Non-goals

- Do not rewrite firmware as part of the mobile migration.
- Do not remove the Mini Program in the first migration stage.
- Do not make Authing the source of device ownership or order authorization; those remain EspLink business rules.
- Do not store Authing management secrets or API keys in the mobile app.
- Do not assume WeChat native login is production-ready until Authing React Native integration is verified with the target SDK version and app credentials.

## Business Rules

1. Authing is the source of authentication, account linking, login providers, and coarse permission claims.
2. EspLink backend is the source of device ownership, order ownership, install permissions, and command authorization.
3. A backend user record shall be keyed by Authing subject rather than WeChat openid.
4. Existing WeChat users and their bound devices, addresses, orders, and install requests must have a migration path to the new user model.
5. Public catalog APIs may remain anonymously readable.
6. Mutating APIs must require a valid Authing access token or an explicit device credential for firmware/device endpoints.
7. Admin APIs must move toward Authing permission checks, but legacy admin login may remain temporarily during staged rollout if clearly isolated.

## User Stories

### 1. Mobile login

As a mobile user, I want to sign in with phone, email, or WeChat so that I can access my EspLink account on iOS and Android without depending on the WeChat Mini Program runtime.

Acceptance criteria:

- When a user opens the mobile app unauthenticated, the mobile app shall present Authing-backed login entry points.
- When phone login is configured in Authing, the mobile app shall support phone verification login.
- When email login is configured in Authing, the mobile app shall support email-based login.
- When WeChat native login is configured and verified for the chosen Authing SDK, the mobile app shall support WeChat login.
- When a login provider is not configured or not supported by the SDK, the mobile app shall hide or disable that provider rather than showing a broken flow.
- When login succeeds, the mobile app shall store tokens using platform-secure storage.
- When an access token expires, the mobile app shall refresh the session when possible or return the user to login.

### 2. Backend token verification

As an API server, EspLink must verify Authing-issued access tokens before allowing protected user operations.

Acceptance criteria:

- When a request includes an Authing access token, the backend shall verify the token signature using Authing JWKS.
- When verifying an Authing token, the backend shall validate issuer, audience, and algorithm.
- When a token is missing, invalid, expired, or issued for the wrong audience, the backend shall return `401`.
- When a valid Authing token belongs to a new subject, the backend shall create or upsert a local user profile.
- When protected endpoints execute, the backend shall use the local EspLink user id for ownership checks.

### 3. Provider-neutral user model

As a product owner, I want user records to work across phone, email, WeChat, and future providers.

Acceptance criteria:

- When migrating the schema, the system shall introduce a provider-neutral `User` model.
- When storing external identities, the system shall record provider, provider subject, and Authing subject without using provider-specific columns as primary ownership fields.
- When devices, addresses, orders, and app install requests are updated, they shall reference the provider-neutral user id.
- When legacy `WechatUser` rows exist, the migration plan shall preserve their associated devices, addresses, orders, and install requests.
- When the migration is complete, new business logic shall not depend on `wechat_user_id`.

### 4. Device ownership and commands

As a device owner, I want my bound devices and command permissions to continue working after migrating to Authing.

Acceptance criteria:

- When a logged-in mobile user lists devices, the backend shall return only devices owned by that local user.
- When a logged-in mobile user binds a device, the backend shall bind it to the local user if it is unbound or already owned by the same user.
- When a logged-in mobile user attempts to bind a device owned by another user, the backend shall return `409`.
- When a logged-in mobile user sends a command, the backend shall allow the command only if the device is owned by that user and the device capability policy permits the payload.
- When firmware reports device bound state, the backend shall compute it from provider-neutral ownership.

### 5. Mobile BLE provisioning

As a mobile user, I want to provision ESP32 devices from the native app on both iOS and Android.

Acceptance criteria:

- When scanning starts, the mobile app shall request the required Bluetooth and platform permissions.
- When a compatible ESP32 device advertises with the expected `Device-` prefix, the mobile app shall show it in the scan list.
- When the user selects a device, the mobile app shall connect over BLE and discover the BluFi service and characteristics.
- When the user submits WiFi credentials, the mobile app shall send BluFi SSID, password, and connect-AP frames.
- When the device reports success over notify, the mobile app shall proceed to lookup and binding.
- When BLE or WiFi permission is unavailable, the mobile app shall show a recoverable error path.
- When SSID or password data exceeds a single BLE write payload, the mobile implementation shall handle fragmentation or reject with a clear validation message defined by the design.

### 6. Marketplace, mall, and profile parity

As a mobile user, I want marketplace, mall, order, address, and profile flows to work in the new app.

Acceptance criteria:

- When browsing marketplace cases or mall products, the app shall support anonymous read-only access where the current backend allows it.
- When installing a case, creating an order, viewing orders, or editing profile data, the app shall require authenticated access.
- When a user creates or edits an address, the backend shall store it against the provider-neutral user id.
- When a user views orders, the backend shall return only that user's orders.
- When case install eligibility depends on owned devices, the backend shall evaluate owned devices via provider-neutral ownership.

### 7. Admin and permission model

As an operator, I want Authing permissions to become the basis for privileged access.

Acceptance criteria:

- When an admin API requires privileged access, the backend shall check an Authing permission or role claim once the admin migration is enabled.
- When a caller lacks the required permission, the backend shall return `403`.
- When legacy admin password login remains during transition, it shall be documented as temporary and isolated from mobile user authentication.
- When defining permissions, the system shall distinguish user scopes from admin/operator scopes.

### 8. Migration safety

As a maintainer, I want the migration to be reversible and testable.

Acceptance criteria:

- When schema migration is introduced, it shall include a data migration strategy for existing WeChat-linked records.
- When both Mini Program and mobile app are active, the backend shall avoid breaking the existing Mini Program until an explicit deprecation step.
- When tests run, backend unit tests shall cover Authing token verification, ownership checks, migration mapping, and command authorization.
- When mobile implementation reaches BLE provisioning, iOS and Android physical-device validation shall be required before declaring parity.
- When the migration changes API contracts, the mobile client and Mini Program compatibility impact shall be documented.

## Open Questions

1. Which Authing tenant/app domain, app id, and API audience should EspLink use for development?
2. Should email login be password-based, magic-link/code-based, or both?
3. Should phone login support China mainland numbers only in the first release?
4. Should WeChat login be mandatory for first public release, or can it ship after phone/email?
5. Should the management admin frontend migrate to Authing in the same release as mobile, or as a follow-up?
6. Should legacy Mini Program users be forced to re-link accounts, or should backend provide a one-time claim/linking flow?
