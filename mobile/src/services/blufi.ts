import { PermissionsAndroid, Platform } from 'react-native';
import { BleManager, Device, State } from 'react-native-ble-plx';

export type ProvisioningDevice = {
  id: string;
  name: string;
  rssi: number | null;
};

export type WifiProvisioningInput = {
  deviceId: string;
  ssid: string;
  password: string;
  provisioningSessionId: string;
};

const DEVICE_NAME_PREFIX = 'Device-';
const SCAN_TIMEOUT_MS = 10_000;
const BLUFI_SERVICE_UUID = '0000ffff-0000-1000-8000-00805f9b34fb';
const BLUFI_WRITE_CHARACTERISTIC_UUID = '0000ff01-0000-1000-8000-00805f9b34fb';
const BLUFI_FRAME_CONTROL_NONE = 0x00;
const BLUFI_TYPE_CONTROL = 0x00;
const BLUFI_TYPE_DATA = 0x01;
const BLUFI_CONTROL_SET_WIFI_MODE = 0x02;
const BLUFI_CONTROL_CONNECT_TO_AP = 0x03;
const BLUFI_DATA_STA_SSID = 0x02;
const BLUFI_DATA_STA_PASSWORD = 0x03;
const BLUFI_DATA_CUSTOM = 0x13;
const WIFI_MODE_STA = 0x01;

let manager: BleManager | null = null;

function getManager() {
  manager ??= new BleManager();
  return manager;
}

function base64Encode(bytes: Uint8Array) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';

  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1] ?? 0;
    const third = bytes[index + 2] ?? 0;
    const combined = (first << 16) | (second << 8) | third;

    output += alphabet[(combined >> 18) & 0x3f];
    output += alphabet[(combined >> 12) & 0x3f];
    output += index + 1 < bytes.length ? alphabet[(combined >> 6) & 0x3f] : '=';
    output += index + 2 < bytes.length ? alphabet[combined & 0x3f] : '=';
  }

  return output;
}

function textBytes(value: string) {
  const bytes: number[] = [];

  for (const character of value) {
    const codePoint = character.codePointAt(0)!;
    if (codePoint <= 0x7f) {
      bytes.push(codePoint);
    } else if (codePoint <= 0x7ff) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint <= 0xffff) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }

  return Uint8Array.from(bytes);
}

function blufiType(type: number, subtype: number) {
  return ((subtype & 0x3f) << 2) | (type & 0x03);
}

function buildFrame(type: number, subtype: number, sequence: number, data: Uint8Array) {
  if (data.length > 255) {
    throw new Error('BluFi payload is too large for a single frame');
  }

  const frame = new Uint8Array(4 + data.length);
  frame[0] = blufiType(type, subtype);
  frame[1] = BLUFI_FRAME_CONTROL_NONE;
  frame[2] = sequence & 0xff;
  frame[3] = data.length;
  frame.set(data, 4);
  return base64Encode(frame);
}

async function requestBluetoothPermissions() {
  if (Platform.OS !== 'android') {
    return;
  }

  const sdkInt = Number(Platform.Version);
  const permissions =
    sdkInt >= 31
      ? [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];

  const result = await PermissionsAndroid.requestMultiple(permissions);
  const denied = permissions.filter(
    (permission) => result[permission] !== PermissionsAndroid.RESULTS.GRANTED,
  );

  if (denied.length > 0) {
    throw new Error('Bluetooth permissions were denied');
  }
}

async function assertBluetoothReady() {
  const ble = getManager();
  const state = await ble.state();

  if (state !== State.PoweredOn) {
    throw new Error(`Bluetooth is not ready: ${state}`);
  }
}

function toProvisioningDevice(device: Device): ProvisioningDevice | null {
  const name = device.name ?? device.localName;

  if (!name?.startsWith(DEVICE_NAME_PREFIX)) {
    return null;
  }

  return {
    id: device.id,
    name,
    rssi: device.rssi ?? null,
  };
}

export async function scanProvisioningDevices() {
  await requestBluetoothPermissions();
  await assertBluetoothReady();

  const ble = getManager();
  const devices = new Map<string, ProvisioningDevice>();

  return await new Promise<ProvisioningDevice[]>((resolve, reject) => {
    const timeout = setTimeout(() => {
      ble.stopDeviceScan();
      resolve(
        [...devices.values()].sort(
          (left, right) => (right.rssi ?? -999) - (left.rssi ?? -999),
        ),
      );
    }, SCAN_TIMEOUT_MS);

    ble.startDeviceScan(null, null, (error, device) => {
      if (error) {
        clearTimeout(timeout);
        ble.stopDeviceScan();
        reject(error);
        return;
      }

      if (!device) {
        return;
      }

      const provisioningDevice = toProvisioningDevice(device);
      if (provisioningDevice) {
        devices.set(provisioningDevice.id, provisioningDevice);
      }
    });
  });
}

export async function sendWifiProvisioningPayload(input: WifiProvisioningInput) {
  await requestBluetoothPermissions();
  await assertBluetoothReady();

  if (Platform.OS === 'web') {
    throw new Error('BLE provisioning requires an Expo development build on iOS or Android');
  }

  const ble = getManager();
  const device = await ble.connectToDevice(input.deviceId);

  try {
    await device.discoverAllServicesAndCharacteristics();

    const frames = [
      buildFrame(
        BLUFI_TYPE_CONTROL,
        BLUFI_CONTROL_SET_WIFI_MODE,
        0,
        Uint8Array.of(WIFI_MODE_STA),
      ),
      buildFrame(
        BLUFI_TYPE_DATA,
        BLUFI_DATA_CUSTOM,
        1,
        textBytes(input.provisioningSessionId),
      ),
      buildFrame(BLUFI_TYPE_DATA, BLUFI_DATA_STA_SSID, 2, textBytes(input.ssid)),
      buildFrame(BLUFI_TYPE_DATA, BLUFI_DATA_STA_PASSWORD, 3, textBytes(input.password)),
      buildFrame(BLUFI_TYPE_CONTROL, BLUFI_CONTROL_CONNECT_TO_AP, 4, new Uint8Array()),
    ];

    for (const frame of frames) {
      await device.writeCharacteristicWithResponseForService(
        BLUFI_SERVICE_UUID,
        BLUFI_WRITE_CHARACTERISTIC_UUID,
        frame,
      );
    }
  } finally {
    await device.cancelConnection().catch(() => undefined);
  }
}
