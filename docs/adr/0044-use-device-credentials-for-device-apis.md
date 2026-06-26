# Use Device Credentials for Device APIs

Devices authenticate to Device APIs with backend-issued `Device Credential`s and receive a `DevicePrincipal` authorization context. The credential represents only the device, not the owning User, and can fetch that device's pending deployment task, report status or capability facts, and request artifact access for its own deployment.

This keeps Authing user sessions, Admin permissions, Device Ownership, and device runtime authentication separate while allowing credential rotation and revocation when a factory reset or device security reset occurs.
