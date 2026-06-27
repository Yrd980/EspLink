import { Alert, Button, Card, Space, Typography } from 'antd';
import type { ReactNode } from 'react';
import { describeApiError } from '../api';

type PageProps = {
  title: string;
  extra?: ReactNode;
  children: ReactNode;
};

export function AdminPage({ title, extra, children }: PageProps) {
  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>{title}</Typography.Title>
        {extra}
      </div>
      {children}
    </Space>
  );
}

export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) {
    return null;
  }

  return (
    <Alert
      type="error"
      showIcon
      message="API request failed"
      description={describeApiError(error)}
    />
  );
}

export function CursorPager({
  canPrev,
  canNext,
  loading,
  onPrev,
  onNext,
}: {
  canPrev: boolean;
  canNext: boolean;
  loading?: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <Space>
      <Button disabled={!canPrev || loading} onClick={onPrev}>Previous</Button>
      <Button disabled={!canNext || loading} onClick={onNext}>Next</Button>
    </Space>
  );
}

export function JsonCard({ title, value }: { title: string; value: unknown }) {
  return (
    <Card title={title} size="small">
      <pre style={{ margin: 0, maxHeight: 360, overflow: 'auto', whiteSpace: 'pre-wrap' }}>
        {JSON.stringify(value, null, 2)}
      </pre>
    </Card>
  );
}
