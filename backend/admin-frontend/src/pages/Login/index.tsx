import { useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Card, Form, Input, Space, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { adminApi, describeApiError } from '../../api';
import { useAuthStore } from '../../store';

type LoginForm = {
  token: string;
};

export default function LoginPage() {
  const navigate = useNavigate();
  const { token, setToken, setSession } = useAuthStore();
  const [form] = Form.useForm<LoginForm>();

  const verifyToken = useMutation({
    mutationFn: async ({ token: accessToken }: LoginForm) => {
      setToken(accessToken.trim());
      return adminApi.me();
    },
    onSuccess: (data, variables) => {
      setSession(variables.token.trim(), data.admin);
      navigate('/dashboard', { replace: true });
    },
  });

  useEffect(() => {
    if (token) {
      navigate('/dashboard', { replace: true });
    }
  }, [token, navigate]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0f2f5' }}>
      <Card style={{ width: 420, boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }}>
        <Space direction="vertical" size={20} style={{ width: '100%' }}>
          <div style={{ textAlign: 'center' }}>
            <RobotOutlined style={{ fontSize: 48, color: '#1677ff' }} />
            <Typography.Title level={3} style={{ marginTop: 12, marginBottom: 4 }}>EspLink Admin</Typography.Title>
            <Typography.Text type="secondary">Authing permission protected admin client</Typography.Text>
          </div>
          <Alert
            type="info"
            showIcon
            message="Development auth"
            description="Paste an Authing access token. Username/password login and legacy admin JWT are not supported."
          />
          {verifyToken.error ? (
            <Alert type="error" showIcon message="Token verification failed" description={describeApiError(verifyToken.error)} />
          ) : null}
          <Form form={form} onFinish={(values) => verifyToken.mutate(values)} layout="vertical" size="large">
            <Form.Item name="token" rules={[{ required: true, message: 'Paste an Authing access token' }]}>
              <Input.TextArea placeholder="Authing access token" autoSize={{ minRows: 4, maxRows: 8 }} />
            </Form.Item>
            <Form.Item style={{ marginBottom: 0 }}>
              <Button type="primary" htmlType="submit" block loading={verifyToken.isPending}>Verify token</Button>
            </Form.Item>
          </Form>
        </Space>
      </Card>
    </div>
  );
}
