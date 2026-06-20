# Implementation Plan

- [ ] 1. Add commerce and market database models
  - Add Prisma models for `UserAddress`, `BoardProduct`, `BoardOrder`,
    `AppCase`, `AppCaseBoardType`, `AppCaseFirmwareLink`, and
    `AppInstallRequest`.
  - Add relations to `WechatUser`, `FirmwareRelease`, and `Device` where needed.
  - Add order snapshot fields and future nullable payment fields without adding
    payment behavior.
  - Add required indexes for active listings, board compatibility, user-scoped
    resources, and install history.
  - Generate the database migration and Prisma client.
  - _Requirements: 1, 3, 4, 5, 7, 8, 9_

- [ ] 2. Add board compatibility helpers
  - Add `boardCompatibilityService` for canonical board type normalization.
  - Add compatibility helpers for product/case/device/firmware checks.
  - Add a checked-in canonical board list for the first slice.
  - Add unit tests for aliases, unknown board types, and compatible/incompatible
    decisions.
  - _Requirements: 3, 4, 5, 6, 7, 9_

- [ ] 3. Seed the first board product and app case
  - Add a small seed script or extend the existing seed path with one board
    product.
  - Add one active app case for the same `board_type`.
  - Add `AppCaseBoardType` and `AppCaseFirmwareLink` seed rows.
  - Validate seed data against canonical board keys and active firmware releases.
  - _Requirements: 3, 4, 5, 7_

- [ ] 4. Build backend market read APIs
  - Add `marketService` helpers for active cases, board compatibility, and
    release summary shaping.
  - Add paginated `GET /api/market/cases` with list-card field projection.
  - Add `GET /api/market/cases/:slug`.
  - Include compatible owned devices when a valid WeChat token is present.
  - Treat missing or invalid optional token as anonymous browsing.
  - _Requirements: 4, 5, 6, 8, 9_

- [ ] 5. Build backend mall read APIs
  - Add `mallService` helpers for active products and product detail.
  - Add paginated `GET /api/mall/products` with list-card field projection.
  - Add `GET /api/mall/products/:slug`.
  - Include active cases that support the product `board_type`.
  - _Requirements: 3, 4, 7, 9_

- [ ] 6. Build profile and address APIs
  - Add `GET /api/profile/me`.
  - Add `PATCH /api/profile/me` for allowed profile fields.
  - Add address list/create/update endpoints scoped to the current WeChat user.
  - Ensure address reads and writes cannot cross users.
  - Reject or ignore request body owner fields such as `user_id`, `openid`, and
    `wechat_user_id`.
  - _Requirements: 1, 3, 8_

- [ ] 7. Build order-intent APIs
  - Add `POST /api/mall/orders` for authenticated order intent creation.
  - Reject inactive, missing, or out-of-stock products.
  - Verify `address_id` belongs to the current WeChat user.
  - Store server-side price and label snapshots.
  - Add current-user order list and order detail endpoints.
  - Keep status values limited to first-slice states; Mini Program input cannot
    create paid or fulfilled states.
  - _Requirements: 3, 8_

- [ ] 8. Build app install request APIs
  - Add `caseInstallService` with stable statuses: `not_compatible`,
    `release_inactive`, `device_offline`, `requested`, and `sent`.
  - Add `POST /api/market/install`.
  - Verify case is active, release is active, device belongs to the current user,
    and board type is compatible.
  - Resolve firmware from `AppCaseFirmwareLink` server-side.
  - Reject client-supplied artifact URL, SHA, firmware version, and arbitrary
    command payload.
  - Record `device_offline` when the device is offline.
  - Record `requested` or `sent` without duplicating firmware artifact data.
  - Add current-user install request history endpoint.
  - _Requirements: 4, 5, 6, 8_

- [ ] 9. Add backend tests for new product rules
  - Test case compatibility filtering.
  - Test public product and case listing.
  - Test pagination, max limit, and list field projection.
  - Test order rejection for inactive/out-of-stock products.
  - Test cross-user address/order/install access failures.
  - Test address ownership validation during order creation.
  - Test install rejection for unowned device, incompatible board, inactive case,
    and inactive firmware.
  - Test public browse with invalid optional token falls back to anonymous output.
  - Test response JSON excludes private fields such as `openid`, tokens, and
    other users' addresses.
  - Test app case responses do not duplicate artifact URL, SHA, or size from
    firmware releases.
  - _Requirements: 3, 4, 5, 8, 9_

- [ ] 10. Expand Mini Program API wrapper
  - Add `utils/api.js` methods for market, mall, profile, address, order, and
    install request endpoints.
  - Preserve the existing login and device APIs.
  - Add a small static API contract test for new paths.
  - _Requirements: 1, 3, 4, 5_

- [ ] 11. Add Mini Program tab structure
  - Update `app.json` with Devices, Market, Mall, and Me tabs.
  - Keep `pages/index/index` as the Devices tab.
  - Add required page file groups for new tab pages.
  - Update the no-device empty state with three paths: bind owned board, buy
    compatible board, and browse runnable cases.
  - Add a static test that verifies tab pages exist.
  - _Requirements: 2_

- [ ] 12. Add Mini Program flow contract tests
  - Test tab entries, page file groups, and navigation targets.
  - Test login failure recoverability and no-device empty state.
  - Test disabled install/buy states.
  - Test device-to-market board type query propagation.
  - Test Market and Mall can render public list/cached content before login
    enrichment completes.
  - _Requirements: 1, 2, 4, 5, 6, 9_

- [ ] 13. Implement Market tab and case detail pages
  - Add case list page with compatible cases prioritized.
  - Add case detail page with supported boards, linked firmware summary, and
    compatible owned devices.
  - Disable install when no compatible online device or active release exists.
  - If no compatible bound device exists, show bind-board and buy-supported-board
    actions.
  - Add install status surface for offline, requested, sent, succeeded, and
    failed states with return, retry, history, and alternative-case actions.
  - _Requirements: 4, 5, 6_

- [ ] 14. Implement Mall tab and product detail pages
  - Add product list page with board type, capability summary, stock state, and
    price label.
  - Add product detail page with supported cases and buy action.
  - Show cases the board can run from product detail.
  - Route buy action to address selection first, then address editing only when
    missing or chosen.
  - After order creation, show next actions: view compatible cases and bind this
    board when it arrives.
  - _Requirements: 3, 4_

- [ ] 15. Implement Me tab, address, and order pages
  - Add profile summary page with nickname, device count, order count, and
    address entry.
  - Add minimal address editor.
  - Add order detail page for submitted order intent.
  - _Requirements: 1, 3, 8_

- [ ] 16. Connect device detail to compatible cases
  - Add a compatible cases entry from `pages/device/device`.
  - Use the device `board_type` to open the Market filtered view.
  - Avoid full-list reload for device detail by using cached summary or a
    targeted device detail API.
  - Keep the existing product-specific device page registry behavior.
  - _Requirements: 4, 6, 9_

- [ ] 17. Add publish-data validation
  - Validate product board keys, case board keys, and firmware release links in
    seed/admin scripts.
  - Prevent publishing active cases without compatibility and firmware link data
    when install is expected.
  - Keep full admin CRUD UI out of the first slice unless explicitly requested.
  - _Requirements: 7, 8_

- [ ] 18. Verify the first slice
  - Run backend tests.
  - Run Mini Program static tests.
  - Run Prisma generation/migration checks.
  - Manually inspect the Mini Program tab flow in WeChat Developer Tools when
    available.
  - Manually validate the five product loops: buy board, bind board, discover
    compatible case, install/run case, and return after install.
  - _Requirements: 1, 2, 3, 4, 5, 6, 8, 9_
