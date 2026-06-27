import { Card, Col, Row, Space, Statistic, Tag, Typography } from 'antd';
import { useAuthStore } from '../../store';
import { AdminPage } from '../../components/AdminScaffold';

const modules = [
  { title: 'Users', permission: 'users:read', path: '/api/admin/users' },
  { title: 'Devices', permission: 'devices:read', path: '/api/admin/devices' },
  { title: 'Cases', permission: 'cases:manage', path: '/api/admin/cases' },
  { title: 'Case Deployments', permission: 'cases:manage', path: '/api/admin/case-deployments' },
  { title: 'Mall Recommendations', permission: 'recommendations:manage', path: '/api/admin/mall-recommendations' },
  { title: 'Media Assets', permission: 'cases:manage', path: '/api/admin/media-assets' },
  { title: 'OTA Releases', permission: 'ota:manage', path: '/api/admin/ota/releases' },
  { title: 'Audit Logs', permission: 'audit:read', path: '/api/admin/audit/logs' },
];

export default function DashboardPage() {
  const admin = useAuthStore((state) => state.admin);

  return (
    <AdminPage title="EspLink Admin">
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card>
            <Statistic title="Admin user id" value={admin?.userId ?? '-'} valueStyle={{ fontSize: 14 }} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <Statistic title="Authing subject" value={admin?.authingSubject ?? '-'} valueStyle={{ fontSize: 14 }} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <Statistic title="Permissions" value={admin?.permissions.length ?? 0} />
          </Card>
        </Col>
        {modules.map((module) => (
          <Col xs={24} md={12} xl={6} key={module.title}>
            <Card title={module.title}>
              <Space direction="vertical" size={8}>
                <Tag>{module.permission}</Tag>
                <Typography.Text copyable type="secondary">{module.path}</Typography.Text>
              </Space>
            </Card>
          </Col>
        ))}
      </Row>
    </AdminPage>
  );
}
