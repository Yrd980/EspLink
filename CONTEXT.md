# EspLink Domain Context

EspLink connects ESP32 devices, mobile users, firmware updates, cases, and mall recommendations. This glossary defines the business language used when migrating from the WeChat Mini Program model to the provider-neutral mobile model.

## Language

**User**:
The provider-neutral EspLink account that owns devices and device content actions. A User is the business ownership root for device access, regardless of which login provider authenticated the person.
_Avoid_: Authing user, WeChat user, account

**WechatUser**:
The legacy Mini Program identity record keyed by WeChat openid. It is historical context only; the new backend does not migrate, preserve, or extend it.
_Avoid_: User, customer

**ExternalIdentity**:
A login identity from an external provider that maps to one User, such as an Authing subject or WeChat openid. It proves authentication identity, not business ownership by itself.
_Avoid_: User, provider user

**Authing Subject**:
The stable subject identifier issued by Authing for an authenticated identity. It is stored as an ExternalIdentity and resolves to a local User before business authorization.
_Avoid_: user id, local user id

**Admin Permission**:
An Authing-issued operator permission checked by Admin APIs, such as `cases:manage`, `recommendations:manage`, `devices:read`, `devices:manage`, `ota:manage`, `users:read`, or `audit:read`. Admin access is permission-based, not a single local admin boolean.
_Avoid_: isAdmin, superuser flag

**Publication Lifecycle**:
The shared Admin-managed content lifecycle for publishable records, using `draft`, `published`, `disabled`, and `archived`. Public clients only see `published` records.
_Avoid_: active flag, inactive flag, deleted status

**Audit Log**:
An append-only record of high-impact Admin actions and privileged authorization denials. Audit Logs are for operator accountability and are separate from ordinary User activity histories such as Case Deployment history.
_Avoid_: user activity feed, deployment history, analytics event

**Clean Start**:
The development-stage reset in which the new Authing and Hono model starts from a fresh schema without migrating legacy Mini Program users, orders, addresses, device ownership, or content action data.
_Avoid_: legacy data migration, account claim, historical import

**Device Ownership**:
The single-owner relationship between a User and a Device that authorizes device listing, binding, commands, and case deployments. Ownership is an EspLink business rule, not an Authing permission.
_Avoid_: Authing authorization, pairing

**Binding**:
The act of assigning an online unowned Device to a User through a valid Provisioning Session. Binding creates or confirms Device Ownership and requires the user to have participated in provisioning.
_Avoid_: pairing, provisioning

**Unbinding**:
The act of removing Device Ownership from a User without resetting the Device's runtime content. Unbinding does not clear the Device's Active Case.
_Avoid_: factory reset, wiping

**Factory Reset**:
A device reset that clears runtime configuration and content state, including the Active Case. Factory Reset is distinct from Unbinding.
_Avoid_: unbinding, logout

**Device Credential**:
A backend-issued credential that authenticates a Device to Device APIs. It represents the Device itself, not a User, and can be rotated or revoked independently of Device Ownership.
_Avoid_: user token, Authing token, ownership proof

**Device Principal**:
The authorization context produced when a Device API request is authenticated with a valid Device Credential. Device Principal is separate from User Principal and Admin Principal.
_Avoid_: user session, admin session

**Provisioning**:
The BLE and BluFi flow that sends WiFi credentials to a Device so it can join the network and register with the backend. Provisioning does not by itself establish Device Ownership.
_Avoid_: binding, activation

**Provisioning Session**:
A 10-minute, single-use identifier created by the mobile app for one provisioning attempt and delivered to the Device through BluFi. The backend uses it to match one newly online Device to the mobile user who initiated provisioning.
_Avoid_: MAC suffix lookup, pairing code

**BluFi**:
The ESP32 BLE provisioning protocol used by EspLink to deliver WiFi credentials and receive provisioning status. BluFi is modeled as a protocol layer separate from mobile screens.
_Avoid_: BLE helper, provisioning page logic

**Device Capability Report**:
The raw device-reported facts about board type, firmware version, and supported features. It is input to backend normalization, not a mobile app contract.
_Avoid_: app capability model, UI routing schema

**Capability Registry**:
The backend-owned catalog that maps device-reported facts into supported capabilities, command policies, and app-facing capability summaries.
_Avoid_: app-side capability parsing, firmware-private UI logic

**Capability Summary**:
The backend-normalized description of what the app may display or route to for a Device. The mobile app consumes this summary instead of parsing firmware-private fields.
_Avoid_: raw firmware fields, app-side feature flags

**Firmware Release**:
An immutable OTA release unit for device firmware, identified by version, binary metadata, checksum, target board, and release channel. Firmware Releases are managed separately from Cases.
_Avoid_: mutable OTA file, Case Version, bundled case firmware

**Case**:
A prepared device content package that a User can download or install to an owned compatible Device. Cases are selected from the app and delivered to devices; they are not store products.
_Avoid_: product, order item

**Published Case**:
A Case made available by an Admin for anonymous browsing and authenticated deployment. Users can deploy Published Cases but cannot upload or publish their own cases in the first release.
_Avoid_: user-submitted case, private case

**Public Case Detail**:
The backend-generated anonymous read projection for an active Published Case. It contains display fields and general compatibility guidance, not artifact download access, admin workflow data, or user-specific device compatibility.
_Avoid_: Case entity response, public artifact metadata

**Case Artifact**:
The immutable binary or content bundle for a Case version, identified by version, size, content type, checksum, and a backend-controlled download location. Devices must verify the checksum before applying it.
_Avoid_: app-transferred file, user upload

**Artifact Storage**:
The backend-owned storage boundary for Case Artifacts and media assets. It lets EspLink issue backend-controlled download locations without making the mobile app or Device depend on a specific storage provider.
_Avoid_: app storage provider, device storage provider, hardcoded object URL

**Media Asset**:
A backend-managed display asset such as a Case image, Mall Recommendation image, or contact QR image. Media Assets may share storage infrastructure with Case Artifacts, but they are not deployable device content.
_Avoid_: Case Artifact, storage object, external image URL

**Case Version**:
An immutable published revision of a Case and its Case Artifact metadata. Changing content, checksum, compatibility rules, or version identity creates a new Case Version instead of modifying an existing one.
_Avoid_: mutable case file, overwritten artifact

**Case Deployment**:
A backend-orchestrated request for an owned compatible Device to download, verify, and apply a Case. The mobile app selects the Case and target Device; the Device performs the actual download and reports the result.
_Avoid_: mobile file transfer, mall purchase

**Case Compatibility**:
The backend-owned rule that decides whether a Case can be deployed to a Device, based on case metadata and the Device's normalized capabilities. Failed compatibility cannot be overridden by the mobile app or user.
_Avoid_: app-side compatibility, device-only compatibility, forced deployment

**Case Compatibility Summary**:
The public, backend-generated compatibility guidance for a Published Case, such as supported board families, required capabilities, and firmware guidance. It is not a device-specific deployment decision.
_Avoid_: compatibility rules dump, device-specific compatibility

**Case Compatibility Failure Reason**:
A stable backend-issued reason code explaining why a Case cannot be deployed to a Device. The mobile app may display tailored UI from the reason code but must not infer compatibility by parsing human-readable text.
_Avoid_: free-form compatibility message, app-parsed error text

**Device-specific Case Compatibility**:
The authenticated compatibility result for a Published Case against one of the User's owned Devices. It is not exposed through anonymous case browsing.
_Avoid_: public device compatibility, anonymous ownership check

**Firmware Requirement**:
A Case compatibility constraint such as a minimum firmware version or recommended firmware release. It does not make Case Deployment responsible for silently upgrading device firmware.
_Avoid_: bundled OTA, implicit firmware upgrade

**Device Command**:
An immediate control request sent to an online Device. Device Commands are not queued while the Device is offline.
_Avoid_: case deployment, queued job

**Case Deployment Attempt**:
One execution attempt of a Case Deployment, with a lifecycle such as queued, sent to device, downloading, applying, succeeded, or failed. Failed attempts are recorded for user-visible retry instead of being retried indefinitely by the backend, and first release attempts are not user-cancelable.
_Avoid_: background auto-retry, install loop, cancelable deployment

**Non-terminal Case Deployment Attempt**:
A Case Deployment Attempt that has not reached `succeeded` or `failed`, such as queued, sent to device, downloading, or applying. A Device may have at most one Non-terminal Case Deployment Attempt at a time.
_Avoid_: parallel deployment, concurrent install

**Active Case**:
The single Case currently applied on a Device. Only a device-reported successful Case Deployment replaces the previous Active Case; failed, rejected, or timed-out attempts leave it unchanged while preserving deployment history.
_Avoid_: installed cases list, parallel cases

**Mall Recommendation**:
A recommendation page for external or suggested hardware/products that may be browsed anonymously when active. The mall does not create in-app orders or own checkout, payment, address, or fulfillment flows.
_Avoid_: order, checkout, commerce transaction

**Retired Commerce Module**:
A legacy Mini Program commerce concept such as orders, addresses, payments, fulfillment, purchase intent, lead capture, or checkout. Retired Commerce Modules are not part of the new Hono schema or API surface.
_Avoid_: hidden order API, archived active module

**Mall Recommendation Management**:
The Admin-owned operation of creating, editing, sorting, enabling, and disabling Mall Recommendations. Normal Users browse active recommendations but do not publish or manage recommendation content.
_Avoid_: user listing, seller publishing

**Recommendation CTA**:
An anonymously triggerable outbound action on an active Mall Recommendation. The first release only supports `external_url`, `contact_text`, and `contact_qr`; it is not a purchase intent, lead record, form submission, customer-service session, or in-app transaction.
_Avoid_: order intent, lead, checkout, free-form action

**Profile**:
The user's account-facing area for identity display, bound device entry points, case deployment history, basic settings, and sign-out. Profile data does not drive business authorization.
_Avoid_: address book, order center, payment account
