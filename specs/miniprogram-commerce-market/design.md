# Mini Program Commerce And App Market Design

## Overview

The feature extends the existing EspLink Mini Program from "provision and manage
owned devices" to "discover boards, buy boards, bind boards, and install example
cases". It keeps the current stack:

- WeChat Mini Program under `esplink-app/`
- Express API under `backend/src/routes`
- Prisma/MySQL data model under `backend/prisma/schema.prisma`
- Existing `WechatUser`, `Device`, `FirmwareRelease`, and OTA result tables

No new auth model is introduced. Mini Program users still authenticate through
the current `wx.login -> /api/auth/wechat -> JWT` path. First login creates the
`WechatUser`; later profile and shipping fields are collected only when needed.

## Design Specification

Purpose Statement: The Mini Program is a hardware companion, not a generic
storefront. It should help a user move from interest to owned board to running
case with as few account and setup decisions as possible.

Aesthetic Direction: Industrial/utilitarian.

Color Palette:

- Ink: `#1A1A2E` for navigation and primary surfaces, matching the current app.
- Signal green: `#16A34A` for online/install-ready states.
- Copper: `#C56A2C` for mall purchase and hardware accents.
- Panel gray: `#F3F4F6` for grouped Mini Program sections.
- Warning amber: `#D97706` for offline, out-of-stock, and pending states.

Typography: Use WeChat Mini Program default text rendering. Do not add external
font dependencies; Mini Program font packaging is not worth it for this feature.

Layout Strategy: Bottom-tab utility layout. Each tab starts with a dense status
strip, then task-oriented rows. Devices and Market cross-link heavily: device
detail shows compatible cases, and case detail shows compatible bound devices.

## Architecture

```mermaid
flowchart TD
  MP[WeChat Mini Program] --> API[Express API]
  API --> DB[(MySQL via Prisma)]
  API --> OTA[Existing OTA/Firmware services]

  MP --> Devices[Devices Tab]
  MP --> Market[Market Tab]
  MP --> Mall[Mall Tab]
  MP --> Me[Me Tab]

  Market --> Install[Case Install Request]
  Install --> OTA
  Mall --> Order[Order Intent]
```

## Module Boundaries

### Mini Program

Add pages:

- `pages/market/index` - app case listing, prioritized by bound board types.
- `pages/market/detail` - case detail, compatible devices, install action.
- `pages/mall/index` - board product listing.
- `pages/mall/detail` - board product detail and order-intent action.
- `pages/me/index` - user profile summary, addresses, orders.
- `pages/address/edit` - minimal shipping address editor.
- `pages/order/detail` - order-intent status.

Update:

- `app.json` - add tabBar with Devices, Market, Mall, Me.
- `pages/index/index` - remain Devices tab, add empty-state links to Mall and
  Market.
- `pages/device/device` - add compatible cases entry.
- `utils/api.js` - add market, mall, profile, order, address APIs.

### Backend

Add route modules:

- `routes/market.js` - public case browse, authenticated install actions.
- `routes/mall.js` - public product browse, authenticated order actions.
- `routes/profile.js` - current user profile/address/order summary.

Add service modules only where logic is non-trivial:

- `services/marketService.js`
- `services/mallService.js`
- `services/boardCompatibilityService.js`
- `services/caseInstallService.js`

Skipped abstraction: no repository layer. Existing code calls Prisma from
services directly; keep that pattern.

## Data Model

### Existing Models Reused

- `WechatUser` owns devices, addresses, orders, and install requests.
- `Device` supplies `board_type`, online status, and ownership.
- `FirmwareRelease` remains the source of OTA artifact URL, SHA256, size, and
  version.
- `FirmwareOtaAttempt` remains the source for OTA progress/result history where
  usable.

### New Models

#### UserAddress

Stores shipping addresses for board orders.

Fields:

- `id` Int primary key
- `wechat_user_id` Int
- `name` String
- `phone` String
- `province` String?
- `city` String?
- `district` String?
- `detail` String
- `is_default` Boolean
- `created_at`, `updated_at`

#### BoardProduct

Stores purchasable boards or starter kits.

Fields:

- `id` Int primary key
- `slug` String unique
- `name` String
- `board_type` String
- `summary` String?
- `description` Text?
- `cover_url` Text?
- `price_cents` Int?
- `price_label` String?
- `stock_status` String: `in_stock`, `out_of_stock`, `preorder`
- `is_active` Boolean
- `sort_order` Int
- `created_at`, `updated_at`

Use `price_label` so first slice can display "contact us" or "¥199" without
building payment math into the UI.

#### BoardOrder

Stores order intent, not paid order settlement.

Fields:

- `id` Int primary key
- `order_no` String unique
- `wechat_user_id` Int
- `product_id` Int
- `address_id` Int?
- `quantity` Int
- `unit_price_cents` Int?
- `price_label_snapshot` String?
- `currency` String default `CNY`
- `status` String: `submitted`, `contacting`, `cancelled`, `fulfilled`
- `payment_status` String default `unpaid`
- `pay_provider` String?
- `pay_trade_no` String?
- `remark` Text?
- `created_at`, `updated_at`

`fulfilled`, paid, or payment-success states must not be written from Mini
Program request bodies. Future WeChat Pay support must verify signed callbacks
server-side before changing payment state.

#### AppCase

Stores application-market case metadata.

Fields:

- `id` Int primary key
- `slug` String unique
- `name` String
- `summary` String?
- `description` Text?
- `cover_url` Text?
- `difficulty` String: `starter`, `intermediate`, `advanced`
- `is_active` Boolean
- `sort_order` Int
- `created_at`, `updated_at`

#### AppCaseBoardType

Indexed compatibility relation for filtering and sorting cases by board.

Fields:

- `id` Int primary key
- `app_case_id` Int
- `board_type` String

Indexes:

- unique `app_case_id, board_type`
- index `board_type, app_case_id`

#### AppCaseFirmwareLink

Maps a case and board type to the firmware release that can run on that board.

Fields:

- `id` Int primary key
- `app_case_id` Int
- `board_type` String
- `firmware_release_id` Int
- `channel` String default `stable`

Indexes:

- unique `app_case_id, board_type, channel`
- index `board_type, channel`

This avoids duplicating cases when one example supports multiple boards.

#### AppInstallRequest

Records a user action to install a case on a bound device.

Fields:

- `id` BigInt primary key
- `wechat_user_id` Int
- `app_case_id` Int
- `device_mac` String
- `firmware_release_id` Int
- `status` String: `requested`, `device_offline`, `sent`, `succeeded`, `failed`
- `error_message` Text?
- `created_at`, `updated_at`

This is an audit trail and UI state bridge. OTA artifact metadata stays in
`FirmwareRelease`.

### Required Indexes

- `BoardProduct(is_active, sort_order, id)`
- `BoardProduct(board_type, is_active)`
- `BoardOrder(wechat_user_id, created_at)`
- `UserAddress(wechat_user_id, is_default)`
- `AppInstallRequest(wechat_user_id, created_at)`
- `AppInstallRequest(device_mac, created_at)`
- `AppCase(is_active, sort_order, id)`
- compatibility indexes on `AppCaseBoardType` and `AppCaseFirmwareLink`

### Board Compatibility Service

`boardCompatibilityService` owns:

- canonical board key normalization
- compatibility checks between device, product, case, and firmware link
- validation for seed/admin publishing

First slice can use a checked-in canonical board list instead of a `BoardDefinition`
table. Add a table only when board metadata becomes user-facing or editable.

## API Design

All endpoints live under `/api` to match existing Mini Program calls.

### Public Browse APIs

- `GET /api/mall/products`
  - Returns active products ordered by `sort_order`, then `id`.
  - Supports `limit` and `cursor`; default `limit=20`, max `50`.
  - Returns card fields only.
- `GET /api/mall/products/:slug`
  - Returns one active product and matching active cases by `board_type`.
- `GET /api/market/cases`
  - Optional query: `board_type`.
  - Supports `limit` and `cursor`; default `limit=20`, max `50`.
  - Returns card fields only.
  - Returns active app cases. If authenticated token is present, may include
    `compatible_with_my_devices`.
- `GET /api/market/cases/:slug`
  - Returns case detail, linked active firmware release summary if available,
    and compatible bound devices when authenticated.

### Authenticated User APIs

- `GET /api/profile/me`
  - Returns user profile summary, default address, device count, order count.
- `PATCH /api/profile/me`
  - Updates allowed profile fields such as nickname.
- `GET /api/profile/addresses`
  - Lists current user's addresses.
- `POST /api/profile/addresses`
  - Creates address.
- `PATCH /api/profile/addresses/:id`
  - Updates owned address.

### Order APIs

- `POST /api/mall/orders`
  - Body: `product_id`, `address_id`, `quantity`, optional `remark`.
  - Requires auth.
  - Creates `submitted` order intent if product is active and orderable.
  - Verifies `address_id` belongs to the current user.
  - Stores price and label snapshots from server-side product data.
- `GET /api/mall/orders`
  - Lists current user's orders.
- `GET /api/mall/orders/:order_no`
  - Reads one owned order.

### Install APIs

- `POST /api/market/install`
  - Body: `case_id`, `device_id`.
  - Requires auth.
  - Verifies device ownership and board compatibility.
  - Resolves firmware through `AppCaseFirmwareLink` server-side.
  - Verifies linked firmware release exists and is active.
  - Rejects client-supplied artifact URL, SHA, firmware version, and arbitrary
    command payload.
  - If device offline, records `device_offline` and returns a user-facing state.
  - If online, returns `requested` unless a named safe OTA trigger service exists;
    return `sent` only when that service accepts the request.
- `GET /api/market/install-requests`
  - Lists current user's install request history.

## Case Installation Strategy

Use the existing OTA release/artifact system as source of truth.

First-slice contract:

1. Validate case, firmware, device ownership, compatibility, and online state.
2. Create `AppInstallRequest`.
3. Return one stable status: `not_compatible`, `release_inactive`,
   `device_offline`, `requested`, or `sent`.
4. Return `sent` only when a narrow server-side OTA trigger service accepts the
   install request.

Do not duplicate OTA artifact URL/SHA in `AppCase`.

## Authentication And Authorization

- Current `/api/auth/wechat` remains the login endpoint.
- `wechatAuth` guards all user-specific writes and reads.
- Commerce, profile, order, and install APIs derive identity only from
  `wechatAuth`. Request body owner fields such as `user_id`, `openid`, or
  `wechat_user_id` are ignored or rejected.
- Public browse APIs may work without auth.
- If an optional token is supplied to public browse APIs, backend can enrich
  results with user device compatibility.
- Install and order APIs must always verify `req.wechatUser.userId`.
- Public browse optional-token handling must degrade to anonymous behavior when
  the token is missing or invalid.

## Mini Program UX

### Devices Tab

- Keep current device list as the default first tab.
- Empty state: "No board bound yet" with actions "Scan board" and "Browse
  boards", plus "Browse cases".
- Device row shows board type, online status, firmware version, and "Cases"
  shortcut.

### Market Tab

- Top status strip: "Works with your boards" if user has devices.
- Primary list: compatible cases first, then other active cases.
- Case detail: supported boards, linked firmware version, compatible owned
  devices, install button.
- If the user has no compatible bound device, show "bind board" and "buy
  supported board" actions instead of a dead disabled button.
- After install request, show an install status surface with return, retry,
  history, and compatible-alternative actions.

### Mall Tab

- Product rows emphasize board type, capability summary, stock state, and price
  label.
- Product detail cross-links to cases supported by the board.
- Buy action opens address selection/editor, then creates order intent.
- Order success/detail shows next actions: view compatible cases and bind this
  board when it arrives.

### Me Tab

- Shows user nickname/profile status, bound devices count, order count, and
  address management.
- No username/password fields.

## Admin Operations

First slice can use one of two paths:

1. Seed/admin scripts for products and cases.
2. Existing React admin pages for CRUD.

Choose scripts first if speed matters. Add admin UI after the user-facing loop is
validated.

Publishing validation must check:

- canonical board type keys
- active firmware release links
- product/case active state transitions
- no publication with missing compatibility links
- production admin secret/default credential gates before exposing admin writes

## Testing Strategy

Backend:

- Unit tests for board compatibility filtering.
- Route tests for product/case public browse.
- Auth route tests for order creation and install ownership checks.
- Service tests for out-of-stock, inactive product, inactive firmware, offline
  device, and incompatible board cases.
- Authorization matrix tests for address, order, and install resources: own
  resource succeeds, another user's resource fails, unauthenticated requests fail,
  and private fields do not leak.
- Pagination and field projection tests for list endpoints.

Mini Program:

- Static contract tests for `app.json` page/tab entries.
- API wrapper tests for expected paths.
- Flow contract tests for navigation targets, empty states, disabled install/buy
  states, and device-to-market query propagation.
- Cache/boot tests that Market and Mall can render public cached/list data
  without waiting for login.
- Existing Mini Program manual validation in WeChat Developer Tools for tab
  navigation and BLE regression.

## Migration Strategy

1. Add Prisma models and generate migration.
2. Add seed data for one board product and one app case tied to an existing
   `FirmwareRelease`.
3. Add public browse APIs.
4. Add Mini Program tabs and read-only pages.
5. Add authenticated order intent and install request flows.

## Risks

- WeChat Pay scope may expand the first slice. Keep order intent separate from
  payment settlement.
- OTA trigger semantics may not currently support "install this exact case now".
  Keep install request explicit and do not fake success.
- Board compatibility depends on reliable `board_type`. Unknown board types must
  degrade safely.
