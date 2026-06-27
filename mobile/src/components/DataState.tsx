import { Text, View } from 'react-native';
import { ActionButton } from './ActionButton';
import { ApiError } from '@/services/api';

type DataStateProps = {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function DataState({ title, description, actionLabel, onAction }: DataStateProps) {
  return (
    <View
      style={{
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#D8DEE8',
        backgroundColor: '#FFFFFF',
        padding: 16,
        gap: 10,
      }}
    >
      <Text style={{ fontSize: 17, fontWeight: '700', color: '#17202A' }}>{title}</Text>
      {description ? (
        <Text style={{ fontSize: 14, lineHeight: 20, color: '#65748B' }}>{description}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <ActionButton label={actionLabel} onPress={onAction} variant="secondary" />
      ) : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const description =
    error instanceof ApiError
      ? `${error.body.code}: ${error.body.message}`
      : error instanceof Error
        ? error.message
        : 'Request failed';

  return (
    <DataState
      title="Unable to load"
      description={description}
      actionLabel={onRetry ? 'Retry' : undefined}
      onAction={onRetry}
    />
  );
}
