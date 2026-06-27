import { Text, View } from 'react-native';

type StatusPillProps = {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
};

const tones = {
  neutral: { background: '#EEF2F6', color: '#405064' },
  success: { background: '#E8F4EE', color: '#1C7C54' },
  warning: { background: '#FFF4DE', color: '#8A5A00' },
  danger: { background: '#FDECEC', color: '#B42318' },
};

export function StatusPill({ label, tone = 'neutral' }: StatusPillProps) {
  const palette = tones[tone];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        borderRadius: 6,
        backgroundColor: palette.background,
        paddingHorizontal: 8,
        paddingVertical: 4,
      }}
    >
      <Text style={{ color: palette.color, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}
