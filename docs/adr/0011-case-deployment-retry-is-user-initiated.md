# Make Case Deployment Retry User-Initiated

Failed case deployment attempts will be recorded with their status and device-reported error details, but the backend will not retry indefinitely. Users can explicitly retry from the app, which keeps device-affecting operations controlled and avoids repeated deployments when network, compatibility, or device state problems persist.
