import React from 'react';
import { Card, Col, Row, Typography } from 'antd';

const modules = [
  'cases',
  'case-deployments',
  'mall-recommendations',
  'media-assets',
  'devices',
  'ota',
  'audit',
];

export default function Dashboard() {
  return (
    <div>
      <Typography.Title level={4} style={{ marginBottom: 24 }}>EspLink Admin</Typography.Title>
      <Row gutter={[16, 16]}>
        {modules.map((module) => (
          <Col xs={24} sm={12} lg={8} key={module}>
            <Card title={module}>
              <Typography.Text type="secondary">
                Managed through the new Hono Admin API contract.
              </Typography.Text>
            </Card>
          </Col>
        ))}
      </Row>
    </div>
  );
}
