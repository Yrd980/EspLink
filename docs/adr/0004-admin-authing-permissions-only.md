# Use Authing Permissions for Admin Access

The Hono backend will not preserve the legacy admin username/password JWT flow. Admin APIs will use Authing permission claims from the start of the new backend so the system has one external identity provider and separate UserPrincipal, DevicePrincipal, and AdminPrincipal authorization paths instead of carrying a second historical admin login model.
