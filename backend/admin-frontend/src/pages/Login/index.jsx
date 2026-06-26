import React, { useEffect } from 'react';
import { Form, Input, Button, Card, Alert } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store';

export default function Login() {
  const navigate = useNavigate();
  const { setAuth, token } = useAuthStore();
  const [form] = Form.useForm();

  useEffect(() => {
    if (token) navigate('/dashboard', { replace: true });
  }, [token, navigate]);

  function onFinish({ token: accessToken }) {
    setAuth(accessToken, 'Authing Admin');
    navigate('/dashboard', { replace: true });
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0f2f5' }}>
      <Card style={{ width: 380, boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <RobotOutlined style={{ fontSize: 48, color: '#1677ff' }} />
          <h2 style={{ marginTop: 12, marginBottom: 4 }}>EspLink Admin</h2>
          <p style={{ color: '#888', fontSize: 13 }}>Authing permission protected admin client</p>
        </div>
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 20 }}
          message="Development auth"
          description="Legacy username/password login has been removed. Paste a development Authing access token while the Authing admin login flow is wired."
        />
        <Form form={form} onFinish={onFinish} layout="vertical" size="large">
          <Form.Item name="token" rules={[{ required: true, message: 'Paste an Authing access token' }]}>
            <Input.TextArea placeholder="Authing access token" autoSize={{ minRows: 4, maxRows: 8 }} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>Use token</Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}
