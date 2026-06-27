import { Pressable, Text, View } from 'react-native';

type EntityCardProps = {
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  onPress?: () => void;
  children?: React.ReactNode;
};

export function EntityCard({ title, subtitle, meta, onPress, children }: EntityCardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#D8DEE8',
        backgroundColor: '#FFFFFF',
        padding: 14,
        gap: 8,
        opacity: pressed ? 0.82 : 1,
      })}
    >
      <View style={{ gap: 3 }}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: '#17202A' }}>{title}</Text>
        {subtitle ? (
          <Text style={{ fontSize: 14, lineHeight: 20, color: '#65748B' }}>{subtitle}</Text>
        ) : null}
        {meta ? <Text style={{ fontSize: 12, color: '#7A8699' }}>{meta}</Text> : null}
      </View>
      {children}
    </Pressable>
  );
}
