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

3. The app reads the backend API URL from Expo config. By default `app.config.js`
   infers the current LAN address and uses port `8088`. Override it only when
   needed:

   ```bash
   EXPO_PUBLIC_API_BASE_URL=http://10.0.0.10:8088 bun run start -- --host lan
   ```

   Or set the host and port separately:

   ```bash
   EXPO_PUBLIC_API_HOST=10.0.0.10 EXPO_PUBLIC_API_PORT=8088 bun run start -- --host lan
   ```

4. Build and install the Android development build:

   ```bash
   cd ../mobile
   bun install
   bun run android
   ```

Expo Go is not enough for BLE because `react-native-ble-plx` requires a native development build.

On Windows, native debug builds with the React Native new architecture can exceed
Ninja's path length limit from a deep checkout path. Keep `newArchEnabled=true`
and run Gradle from a short drive mapping when building manually:

```powershell
subst R: C:\Users\Yrd98\project\EspLink
cd R:\mobile\android
.\gradlew.bat app:assembleDebug -x lint -x test --configure-on-demand --build-cache -PreactNativeDevServerPort=8081 -PreactNativeArchitectures=arm64-v8a
```

Do not use a globally installed Gradle for this build; use the Android wrapper.

## Provisioning smoke test

1. Sign in with Authing, or use the development token from `backend/.env`.
2. Open Devices, then Provision and bind device.
3. Create a provisioning session.
4. Scan for a `Device-*` BLE device.
5. Send WiFi SSID, password, and the provisioning session.
6. After the device registers, tap Bind device.

Do not treat BLE send success as binding success. The backend bind step is the confirmation that the firmware registered against the provisioning session.
