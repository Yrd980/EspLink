# Implement BluFi Fragmentation in the First Release

The React Native mobile app will implement BluFi payload fragmentation in its first provisioning flow instead of rejecting credentials that do not fit in one BLE write. The existing Mini Program avoided fragmentation, but the native app must handle realistic SSID and password payloads across iOS and Android MTU behavior without coupling protocol limits to the UI.
