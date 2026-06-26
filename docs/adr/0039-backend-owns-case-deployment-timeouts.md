# Backend Owns Case Deployment Timeouts

Case Deployment timeout is decided by the backend, not by the mobile app. A `queued` attempt fails after 24 hours without being claimed by the device, while `sent_to_device`, `downloading`, and `applying` fail after 15 minutes without device progress; timeout failures preserve the last device-reported state when available.

This keeps retry eligibility, Active Case preservation, and the one-non-terminal-deployment rule consistent across devices, app sessions, and reconnects.
