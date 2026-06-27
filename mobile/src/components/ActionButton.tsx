import { ActivityIndicator, Pressable, Text, ViewStyle } from 'react-native';

type ActionButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  style?: ViewStyle;
};

const colors = {
  primary: { background: '#1C7C54', text: '#FFFFFF', border: '#1C7C54' },
  secondary: { background: '#FFFFFF', text: '#17202A', border: '#D8DEE8' },
  danger: { background: '#B42318', text: '#FFFFFF', border: '#B42318' },
};

export function ActionButton({
  label,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  style,
}: ActionButtonProps) {
  const palette = colors[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 44,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: palette.border,
          backgroundColor: palette.background,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: isDisabled ? 0.55 : pressed ? 0.82 : 1,
          paddingHorizontal: 14,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <Text style={{ color: palette.text, fontSize: 15, fontWeight: '700' }}>{label}</Text>
      )}
    </Pressable>
  );
}
