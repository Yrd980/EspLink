import { ScrollView, Text, View, type ViewStyle } from 'react-native';

type ScreenProps = {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
};

export function Screen({ title, subtitle, children, scroll = true, style }: ScreenProps) {
  const content = (
    <View style={[{ flex: 1, padding: 16, gap: 14, backgroundColor: '#F7F8FA' }, style]}>
      {title ? (
        <View style={{ gap: 4 }}>
          <Text style={{ fontSize: 26, fontWeight: '700', color: '#17202A' }}>{title}</Text>
          {subtitle ? (
            <Text style={{ fontSize: 14, lineHeight: 20, color: '#65748B' }}>{subtitle}</Text>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );

  if (!scroll) {
    return content;
  }

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }} style={{ backgroundColor: '#F7F8FA' }}>
      {content}
    </ScrollView>
  );
}
