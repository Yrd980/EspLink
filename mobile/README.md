# EspLink Mobile

Expo React Native client for Android and iOS.

## Android device run

1. Start the backend on the computer:

   ```bash
   cd ../backend
   bun run dev
   ```

2. For local Authing-free testing, set a non-secret development token in `backend/.env` and restart the backend:

   ```env
   DEV_AUTH_TOKEN=replace-with-a-local-random-value
   DEV_AUTH_SUBJECT=android-test-user
   ```

3. Find the computer LAN IP address and use it in the app, for example `http://192.168.1.20:8088`.

4. Build and install the Android development build:

   ```bash
   cd ../mobile
   bun install
   bun run android
   ```

Expo Go is not enough for BLE because `react-native-ble-plx` requires a native development build.

## Provisioning smoke test

1. Sign in with Authing, or use the development token from `backend/.env`.
2. Open Devices, then Provision and bind device.
3. Create a provisioning session.
4. Scan for a `Device-*` BLE device.
5. Send WiFi SSID, password, and the provisioning session.
6. After the device registers, tap Bind device.

Do not treat BLE send success as binding success. The backend bind step is the confirmation that the firmware registered against the provisioning session.
