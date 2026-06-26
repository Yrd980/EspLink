import React, { useState } from 'react';
import { Layout, Menu, Avatar, Dropdown, theme } from 'antd';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  DashboardOutlined, MobileOutlined, LogoutOutlined, UserOutlined, RobotOutlined,
  CloudUploadOutlined, AppstoreOutlined, FileImageOutlined, AuditOutlined,
  DeploymentUnitOutlined, ShoppingOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../../store';

const { Sider, Header, Content } = Layout;

const navItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: '/cases', icon: <AppstoreOutlined />, label: '案例' },
  { key: '/case-deployments', icon: <DeploymentUnitOutlined />, label: '案例部署' },
  { key: '/mall-recommendations', icon: <ShoppingOutlined />, label: '商城推荐' },
  { key: '/media-assets', icon: <FileImageOutlined />, label: '媒体资产' },
  { key: '/devices', icon: <MobileOutlined />, label: '设备管理' },
  { key: '/ota', icon: <CloudUploadOutlined />, label: 'OTA' },
  { key: '/audit', icon: <AuditOutlined />, label: '审计日志' },
];

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { username, logout } = useAuthStore();
  const { token: { colorBgContainer } } = theme.useToken();

  const userMenu = {
    items: [{ key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true }],
    onClick: ({ key }) => key === 'logout' && (logout(), navigate('/login')),
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} theme="dark">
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
        <Header style={{ background: colorBgContainer, padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', borderBottom: '1px solid #f0f0f0' }}>
          <Dropdown menu={userMenu} placement="bottomRight">
            <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar icon={<UserOutlined />} size="small" />
              <span>{username}</span>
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
