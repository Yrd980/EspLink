import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ColorValue } from 'react-native';

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(name: IconName) {
  return ({ color, size }: { color: ColorValue; size: number }) => (
    <Ionicons name={name} color={String(color)} size={size} />
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#F7F8FA' },
        headerShadowVisible: false,
        tabBarActiveTintColor: '#1C7C54',
        tabBarInactiveTintColor: '#65748B',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Devices', tabBarIcon: tabIcon('hardware-chip-outline') }}
      />
      <Tabs.Screen
        name="cases"
        options={{ title: 'Cases', tabBarIcon: tabIcon('albums-outline') }}
      />
      <Tabs.Screen
        name="mall"
        options={{ title: 'Mall', tabBarIcon: tabIcon('compass-outline') }}
      />
      <Tabs.Screen
        name="ota"
        options={{ title: 'OTA', tabBarIcon: tabIcon('cloud-download-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: tabIcon('person-circle-outline') }}
      />
    </Tabs>
  );
}
