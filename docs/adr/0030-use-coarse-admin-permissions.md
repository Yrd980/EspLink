# Use Coarse Admin Permissions

Admin APIs will authorize with coarse Authing permissions: `cases:manage`, `recommendations:manage`, `devices:read`, `devices:manage`, `ota:manage`, `users:read`, and `audit:read`. The first release avoids both a single local `isAdmin` boolean and overly fine-grained permissions, giving each admin surface a clear operator capability without turning permission design into a blocking taxonomy project.
