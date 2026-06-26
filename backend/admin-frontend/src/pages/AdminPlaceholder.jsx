import React from 'react';
import { Card, Typography } from 'antd';

export default function AdminPlaceholder({ title, description }) {
  return (
    <Card>
      <Typography.Title level={4}>{title}</Typography.Title>
      <Typography.Paragraph type="secondary">
        {description ?? 'This page is being migrated to the new Hono Admin API contract.'}
      </Typography.Paragraph>
    </Card>
  );
}
