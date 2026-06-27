import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Avatar, Dropdown, Layout, Menu, Space, Tag, theme } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AppstoreOutlined,
  AuditOutlined,
  CloudUploadOutlined,
  DashboardOutlined,
  DeploymentUnitOutlined,
  FileImageOutlined,
  LogoutOutlined,
  MobileOutlined,
  RobotOutlined,
  ShoppingOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { adminApi } from '../../api';
import { useAuthStore } from '../../store';

const { Sider, Header, Content } = Layout;

const navItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
  { key: '/users', icon: <TeamOutlined />, label: 'Users' },
  { key: '/devices', icon: <MobileOutlined />, label: 'Devices' },
  { key: '/cases', icon: <AppstoreOutlined />, label: 'Cases' },
  { key: '/case-deployments', icon: <DeploymentUnitOutlined />, label: 'Deployments' },
  { key: '/mall-recommendations', icon: <ShoppingOutlined />, label: 'Mall Recommendations' },
  { key: '/media-assets', icon: <FileImageOutlined />, label: 'Media Assets' },
  { key: '/ota', icon: <CloudUploadOutlined />, label: 'OTA Releases' },
  { key: '/audit', icon: <AuditOutlined />, label: 'Audit Logs' },
];

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { admin, setAdmin, logout } = useAuthStore();
  const { token: { colorBgContainer } } = theme.useToken();

  const meQuery = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: () => adminApi.me(),
  });

  useEffect(() => {
    if (meQuery.data?.admin) {
      setAdmin(meQuery.data.admin);
    }
  }, [meQuery.data, setAdmin]);

  const userMenu = {
    items: [{ key: 'logout', icon: <LogoutOutlined />, label: 'Sign out', danger: true }],
    onClick: ({ key }: { key: string }) => {
      if (key === 'logout') {
        logout();
        navigate('/login', { replace: true });
      }
    },
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} theme="dark" width={248}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <RobotOutlined style={{ color: '#1677ff', fontSize: 22 }} />
          {!collapsed && <span style={{ color: '#fff', fontWeight: 600, fontSize: 15 }}>EspLink Admin</span>}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={navItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>

      <Layout>
        <Header style={{ background: colorBgContainer, padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f0f0f0' }}>
          <Space size={8} wrap>
            {(admin?.permissions ?? []).map((permission) => (
              <Tag key={permission}>{permission}</Tag>
            ))}
          </Space>
          <Dropdown menu={userMenu} placement="bottomRight">
            <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar icon={<UserOutlined />} size="small" />
              <span>{admin?.authingSubject ?? 'Authing Admin'}</span>
            </div>
          </Dropdown>
        </Header>

        <Content style={{ margin: 24, minHeight: 280 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
