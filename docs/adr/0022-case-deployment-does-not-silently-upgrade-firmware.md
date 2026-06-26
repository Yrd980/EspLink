# Case Deployment Does Not Silently Upgrade Firmware

Cases may declare minimum firmware versions or recommended firmware releases, but case deployment will not silently trigger OTA. If a device firmware version is too low, the app should present an explicit firmware upgrade requirement and keep OTA as a separate flow.
