import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Card, Space, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { adminApi, describeApiError } from '../../api';
import { completeAuthingLogin, startAuthingLogin } from '../../auth/oidc';
import { useAuthStore } from '../../store';

let authingCallbackStarted = false;

export default function LoginPage() {
  const navigate = useNavigate();
  const { token, setToken, setSession, logout } = useAuthStore();
  const handledCallbackRef = useRef(authingCallbackStarted);
  const [startLoginError, setStartLoginError] = useState<unknown>(null);

  const completeLogin = useMutation({
    mutationFn: async () => {
      const accessToken = await completeAuthingLogin(window.location.search);
      if (!accessToken) {
        return null;
      }
      setToken(accessToken);
      const me = await adminApi.me();
      return { accessToken, me };
    },
    onSuccess: (result) => {
      if (!result) {
        return;
      }
      setSession(result.accessToken, result.me.admin);
      navigate('/dashboard', { replace: true });
    },
  });

  useEffect(() => {
    const isCallback = window.location.search.includes('code=') || window.location.search.includes('error=');

    if (isCallback && !handledCallbackRef.current) {
      handledCallbackRef.current = true;
      authingCallbackStarted = true;
      logout();
      completeLogin.mutate();
      return;
    }

    if (token && !isCallback && !completeLogin.isPending) {
      navigate('/dashboard', { replace: true });
    }
  }, [completeLogin, logout, navigate, token]);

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
            message="Authing sign-in"
            description="Use the Authing login page and choose account/password there. Legacy local username/password login is not supported."
          />
          {completeLogin.error || startLoginError ? (
            <Alert
              type="error"
              showIcon
              message="Authing login failed"
              description={describeApiError(completeLogin.error ?? startLoginError)}
            />
          ) : null}
          <Button
            type="primary"
            block
            size="large"
            loading={completeLogin.isPending}
            onClick={() => {
              try {
                setStartLoginError(null);
                startAuthingLogin();
              } catch (error) {
                setStartLoginError(error);
              }
            }}
          >
            Sign in with Authing
          </Button>
        </Space>
      </Card>
    </div>
  );
}
