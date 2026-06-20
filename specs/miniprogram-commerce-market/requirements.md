# Mini Program Commerce And App Market Requirements

## Problem

EspLink already supports WeChat Mini Program device provisioning, device binding,
device status, backend OTA releases, and product-specific device pages. The next
product step is to make the Mini Program useful before and after hardware
ownership: users should be able to buy a supported board, bind an owned board,
and install ready-made example projects that match that board.

This must be designed as a WeChat Mini Program flow, not a Web storefront. WeChat
identity should be automatic. "Registration" means creating the user account on
first WeChat login and optionally collecting profile or shipping information
only when needed.

## Scope

In scope:

- WeChat Mini Program user identity and profile completion.
- Board mall browsing and order-intent creation.
- Application market browsing for board-compatible example projects.
- Linking application cases to existing firmware releases where possible.
- User flows from board purchase, board binding, and case installation.
- Backend data/API shape needed by the Mini Program and admin operations.

Out of scope for the first implementation slice:

- Full WeChat Pay payment callback settlement.
- Logistics carrier integration.
- Public Web storefront.
- Multi-vendor marketplace operations.
- Replacing the existing OTA decision and firmware release system.

## Users

- New user without hardware: wants to understand which board to buy and what it
  can run.
- Existing hardware user: wants to bind a board and install a matching case.
- Returning maker: wants to browse new cases for boards they already own.
- Operator/admin: wants to publish board products, cases, and firmware links.

## Product Principles

- The Mini Program home should answer three questions quickly: "What boards do I
  own?", "What can I install?", and "What board can I buy?"
- WeChat login should be invisible unless it fails.
- Registration should not block browsing public products or cases.
- Profile and shipping information should be requested only at the action that
  needs it.
- Application cases must be filtered by board compatibility; a user should not
  be pushed toward firmware that cannot run on their board.
- The app market should reuse the existing firmware/OTA backend instead of
  introducing a parallel download pipeline.
- Public Market and Mall browsing should not wait for login. User-specific
  enrichment can load after the public list is visible.

## Requirements

### 1. WeChat Identity And User Profile

User story: As a Mini Program user, I want my account to be created from WeChat
identity automatically so that I can start browsing without filling a
registration form.

Acceptance criteria:

- When a user opens the Mini Program for the first time, the system shall create
  or reuse a user record from the WeChat login identity.
- When automatic login succeeds, the Mini Program shall store the session token
  and user id for authenticated API calls.
- When automatic login fails, the Mini Program shall show a recoverable error
  state instead of leaving pages permanently loading.
- When a feature needs profile information, the Mini Program shall request only
  the missing fields needed for that feature.
- When a feature needs shipping information, the Mini Program shall collect or
  select a shipping address before order submission.

### 2. Mini Program Navigation

User story: As a user, I want a bottom-tab Mini Program structure so that I can
switch between devices, board shopping, app cases, and my account without
remembering page paths.

Acceptance criteria:

- When the user opens the Mini Program, the system shall show a tab-based entry
  with Devices, Market, Mall, and Me areas.
- When the user has no bound device, the Devices area shall offer scan/bind and
  compatible board discovery paths.
- When the user has no bound device, the Devices area shall show three explicit
  paths: bind an owned board, buy a compatible board, or browse runnable cases.
- When the user has bound devices, the Devices area shall show status and entry
  points to compatible app cases.
- When the user switches tabs, the Mini Program shall preserve normal WeChat tab
  navigation behavior.

### 3. Board Mall

User story: As a new user, I want to browse supported boards and starter kits so
that I know what hardware to buy for the cases I want to run.

Acceptance criteria:

- When the user opens the Mall tab, the system shall list active board products
  with name, board type, price display, stock status, cover image, and short
  capability summary.
- When the user opens a board product, the system shall show board details,
  supported cases, required accessories, and a buy action.
- When the user taps buy, the system shall require login and shipping
  information before creating an order intent.
- When a product is inactive or out of stock, the system shall prevent new order
  creation and explain the status.
- When an order intent is created, the system shall show the order status and
  next action without requiring payment integration in the first slice.
- When an order intent is created, the system shall show next actions for the
  Mini Program loop: view compatible cases for the purchased board and bind the
  board when it arrives.
- When a default shipping address exists, the system shall use address selection
  first and only open editing when fields are missing or the user chooses edit.

### 4. Application Market

User story: As a board owner, I want to find cases that match my board so that I
can quickly flash or OTA-install a known working project.

Acceptance criteria:

- When the user opens the Market tab, the system shall list active application
  cases with name, supported board types, cover image, difficulty, and short
  description.
- When the user has bound devices, the Market tab shall prioritize cases
  compatible with those devices.
- When the user opens a case detail page, the system shall show supported boards,
  required firmware version or release, screenshots/media if available, and
  install/download actions.
- When a case is not compatible with a selected device, the system shall disable
  install for that device and show the compatible board types.
- When a case has no active firmware release, the system shall allow browsing but
  shall not show an install action.
- When a user has no compatible bound device for a case, the system shall show
  actions to bind an owned board or buy a supported board.

### 5. Case Installation And Firmware Reuse

User story: As a user with a bound board, I want to install a case through the
existing OTA path so that I do not need to manually find binary files.

Acceptance criteria:

- When the user chooses a compatible bound device and a case with an active
  firmware release, the system shall create an install request using the
  existing device/firmware update path.
- When the target device is offline, the system shall explain that installation
  requires the device to come online.
- When the install request is accepted, the system shall show pending,
  downloading/updating, success, or failed states based on backend OTA status
  where available.
- When the install request returns offline, pending, sent, success, or failed,
  the Mini Program shall offer a next step: return to device, retry, view install
  history, or choose another compatible case.
- When the case points to an existing firmware release, the system shall not
  duplicate artifact URL, SHA256, or size data in the application-case record.

### 6. Device-Bound Discovery

User story: As a user viewing a device, I want to see what this board can run so
that device management and app discovery feel connected.

Acceptance criteria:

- When the user opens a device detail page, the system shall show a compatible
  cases entry based on the device board type and capabilities.
- When the board type is unknown, the system shall show a fallback message and
  avoid recommending incompatible cases.
- When a device supports a product-specific control page, the system shall keep
  the existing feature-page registry behavior.

### 7. Admin Publishing

User story: As an operator, I want to publish board products and app cases so
that the Mini Program content can change without shipping a new Mini Program
build.

Acceptance criteria:

- When an admin creates or updates a board product, the system shall store board
  type, display fields, price display, stock status, active status, and content.
- When an admin creates or updates an application case, the system shall store
  supported board types, active status, display content, and an optional link to
  a firmware release.
- When a linked firmware release is inactive, the Mini Program shall not allow a
  new install from that case.
- When product or case content changes, the Mini Program shall fetch the latest
  server data without a client rebuild.

### 8. Security And Privacy

User story: As a user, I want my devices, orders, and profile data to be
protected so that other users cannot access my account or hardware.

Acceptance criteria:

- When an API returns user-specific devices, orders, addresses, or install
  records, the system shall authorize by the current WeChat user token.
- When a commerce, profile, order, or install API receives `user_id`, `openid`,
  owner fields, artifact URL, SHA, firmware version, or arbitrary command
  payload from the Mini Program, the system shall ignore or reject those fields
  and derive identity and firmware data server-side.
- When a user tries to install a case to a device, the system shall verify that
  the device is bound to that user.
- When a user creates an order intent, the system shall associate it only with
  the current WeChat user.
- When a user creates an order with an address, the system shall verify that the
  address belongs to that user.
- When an order status changes to a paid or fulfilled state, the system shall
  require trusted server-side evidence; Mini Program input alone shall not create
  paid or fulfilled states.
- When returning user data to the Mini Program, the system shall not expose
  another user's openid, token, address, or private device data.

### 9. Performance And Scale

User story: As a Mini Program user, I want Market and Mall tabs to render quickly
even on mobile networks so that browsing does not feel blocked by login or heavy
content.

Acceptance criteria:

- When the user opens Market or Mall, the system shall render public list content
  without waiting for authenticated device/profile enrichment.
- When list APIs return products or cases, the system shall paginate with a
  default limit and a maximum limit.
- When list APIs return products or cases, the system shall return card summary
  fields only; detail pages shall fetch long descriptions, media, and release
  detail on demand.
- When compatibility filtering is requested by board type, the system shall use
  indexed compatibility data rather than scanning JSON text payloads.
- When the Mini Program refreshes tab data, the system shall avoid unconditional
  network refresh on every tab show and prefer cached display with explicit or
  TTL-based refresh.

## Non-Goals

- No separate username/password registration for Mini Program users.
- No Web SDK auth flow in the Mini Program.
- No duplicate firmware artifact storage for app cases.
- No custom app marketplace payment system in the first slice.

## Open Questions

- Should first-slice orders stop at "submit order/contact operator", or should
  WeChat Pay be part of the first release?
- Are board products physical SKUs only, or should starter kits/accessories be
  separate purchasable items?
- Should cases be installable only by OTA to bound devices, or should public
  binary download remain available for manual flashing?
- Who publishes products and cases: existing React admin only, or a simpler
  seed/admin script for the first slice?
