# Migrate Backend to Hono With a Principal Model

The Authing migration will move the backend API from Express to Hono in the same refactor instead of adding the new identity model to the existing Express middleware stack first. This keeps authentication, request context, and error handling from being implemented twice, and lets the backend define separate UserPrincipal, DevicePrincipal, and AdminPrincipal flows as the foundation for the new API surface.
