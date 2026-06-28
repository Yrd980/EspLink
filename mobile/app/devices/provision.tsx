import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { ActionButton } from '@/components/ActionButton';
import { DataState, ErrorState } from '@/components/DataState';
import { Screen } from '@/components/Screen';
import { api } from '@/services/api';
import {
  scanProvisioningDevices,
  sendWifiProvisioningPayload,
  type ProvisioningDevice,
} from '@/services/blufi';
import type { CreateProvisioningSessionResponse } from '@/services/contracts';
import { useRequireSession } from '@/features/auth/useRequireSession';

export default function ProvisionScreen() {
  const accessToken = useRequireSession();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<CreateProvisioningSessionResponse | null>(null);
  const [sessionIdInput, setSessionIdInput] = useState('');
  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [selectedDevice, setSelectedDevice] = useState<ProvisioningDevice | null>(null);

  const createSession = useMutation({
    mutationFn: () => api.createProvisioningSession(accessToken!),
    onSuccess: (created) => {
      setSession(created);
      setSessionIdInput(created.id);
    },
  });

  const bindDevice = useMutation({
    mutationFn: () => api.bindDevice(accessToken!, sessionIdInput.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['devices'] });
    },
  });

  const scanDevices = useMutation({
    mutationFn: scanProvisioningDevices,
    onSuccess: (devices) => {
      setSelectedDevice(devices[0] ?? null);
    },
  });

  const sendProvisioningPayload = useMutation({
    mutationFn: () =>
      sendWifiProvisioningPayload({
        deviceId: selectedDevice!.id,
        ssid,
        password,
        provisioningSessionId: sessionIdInput.trim(),
      }),
  });

  if (!accessToken) {
    return null;
  }

  return (
    <Screen
      title="Provision"
      subtitle="Create a session and bind the matched device."
    >
      <View
        style={{
          borderRadius: 8,
          borderWidth: 1,
          borderColor: '#D8DEE8',
          backgroundColor: '#FFFFFF',
          padding: 16,
          gap: 12,
        }}
      >
        <ActionButton
          label="Create provisioning session"
          loading={createSession.isPending}
          onPress={() => createSession.mutate()}
        />
        {session ? (
          <View style={{ gap: 6 }}>
            <Text style={{ fontWeight: '700', color: '#17202A' }}>Session id</Text>
            <Text selectable style={{ color: '#17202A', lineHeight: 20 }}>
              {session.id}
            </Text>
            <Text style={{ color: '#65748B' }}>
              Expires {new Date(session.expiresAt).toLocaleString()}
            </Text>
          </View>
        ) : null}
        {createSession.isError ? <ErrorState error={createSession.error} /> : null}
      </View>

      <View
        style={{
          borderRadius: 8,
          borderWidth: 1,
          borderColor: '#D8DEE8',
          backgroundColor: '#FFFFFF',
          padding: 16,
          gap: 12,
        }}
      >
        <Text style={{ fontSize: 17, fontWeight: '700', color: '#17202A' }}>BLE provisioning</Text>
        <ActionButton
          label="Scan Device-*"
          loading={scanDevices.isPending}
          onPress={() => scanDevices.mutate()}
        />
        {scanDevices.data?.length ? (
          <View style={{ gap: 8 }}>
            {scanDevices.data.map((device) => (
              <ActionButton
                key={device.id}
                label={`${device.name}${device.rssi ? ` (${device.rssi})` : ''}`}
                onPress={() => setSelectedDevice(device)}
                style={{
                  backgroundColor: selectedDevice?.id === device.id ? '#0F172A' : '#4B5D73',
                }}
              />
            ))}
          </View>
        ) : null}
        {selectedDevice ? (
          <Text style={{ color: '#65748B' }}>Selected {selectedDevice.name}</Text>
        ) : null}
        <TextInput
          value={ssid}
          onChangeText={setSsid}
          autoCapitalize="none"
          placeholder="WiFi SSID"
          style={{
            minHeight: 44,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: '#D8DEE8',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 12,
          }}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          secureTextEntry
          placeholder="WiFi password"
          style={{
            minHeight: 44,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: '#D8DEE8',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 12,
          }}
        />
        <ActionButton
          label="Send provisioning payload"
          disabled={!selectedDevice || !ssid.trim() || !sessionIdInput.trim()}
          loading={sendProvisioningPayload.isPending}
          onPress={() => sendProvisioningPayload.mutate()}
        />
        {sendProvisioningPayload.isSuccess ? (
          <DataState
            title="WiFi payload sent"
            description="Wait for the device to register with the backend, then bind the matched session."
          />
        ) : null}
        {scanDevices.isError ? <ErrorState error={scanDevices.error} /> : null}
        {sendProvisioningPayload.isError ? (
          <ErrorState error={sendProvisioningPayload.error} />
        ) : null}
      </View>

      <View
        style={{
          borderRadius: 8,
          borderWidth: 1,
          borderColor: '#D8DEE8',
          backgroundColor: '#FFFFFF',
          padding: 16,
          gap: 12,
        }}
      >
        <Text style={{ fontSize: 17, fontWeight: '700', color: '#17202A' }}>Bind matched device</Text>
        <TextInput
          value={sessionIdInput}
          onChangeText={setSessionIdInput}
          autoCapitalize="none"
          placeholder="Provisioning session UUID"
          style={{
            minHeight: 44,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: '#D8DEE8',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 12,
          }}
        />
        <ActionButton
          label="Bind device"
          disabled={!sessionIdInput.trim()}
          loading={bindDevice.isPending}
          onPress={() => bindDevice.mutate()}
        />
        {bindDevice.isSuccess ? (
          <DataState
            title="Device bound"
            description="The device list will include the newly bound device."
          />
        ) : null}
        {bindDevice.isError ? <ErrorState error={bindDevice.error} /> : null}
      </View>
    </Screen>
  );
}
