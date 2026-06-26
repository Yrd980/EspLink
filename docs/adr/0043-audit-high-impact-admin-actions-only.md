# Audit High-impact Admin Actions Only

Audit Log records high-impact Admin actions and privileged authorization denials, not ordinary user browsing, mall CTA taps, or Case Deployment history. The first release audits case management, Case Version and artifact metadata changes, Mall Recommendation and CTA changes, device administrative changes, OTA release changes, and admin permission denials.

This keeps `audit:read` focused on operator accountability while leaving user-facing business histories in their own domain records.
