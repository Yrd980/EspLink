import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Space, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { adminApi, describeApiError } from '../../api';
import { completeAuthingLogin, startAuthingLogin } from '../../auth/oidc';
import { useAuthStore } from '../../store';

const LOGIN_CALLBACK_TIMEOUT_MS = 25000;

async function withLoginCallbackTimeout<T>(task: () => Promise<T>) {
  let timeoutId: number | undefined;

  try {
    return await Promise.race([
      task(),
      new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(
          () => reject(new Error('Authing login callback timed out. Check that the backend is running and try again.')),
          LOGIN_CALLBACK_TIMEOUT_MS,
        );
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) {
      window.clearTimeout(timeoutId);
    }
  }
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { token, setSession, logout } = useAuthStore();
  const handledCallbackRef = useRef(false);
  const [startLoginError, setStartLoginError] = useState<unknown>(null);
  const [callbackError, setCallbackError] = useState<unknown>(null);
  const [callbackStep, setCallbackStep] = useState<string | null>(null);
  const [loginPending, setLoginPending] = useState(false);

  useEffect(() => {
    const isCallback = window.location.search.includes('code=') || window.location.search.includes('error=');

    if (isCallback && !handledCallbackRef.current) {
      handledCallbackRef.current = true;
      logout();
      setCallbackError(null);
      setStartLoginError(null);
      setLoginPending(true);

      void withLoginCallbackTimeout(async () => {
        setCallbackStep('Completing Authing sign-in');
        const accessToken = await completeAuthingLogin(window.location.search);

        if (!accessToken) {
          return null;
        }

        setCallbackStep('Verifying admin permissions');
        const me = await adminApi.me(accessToken);

        return { accessToken, me };
      })
        .then((result) => {
          setCallbackStep(null);

          if (!result) {
            return;
          }

          setSession(result.accessToken, result.me.admin);
          navigate('/dashboard', { replace: true });
        })
        .catch((error: unknown) => {
          handledCallbackRef.current = false;
          setCallbackError(error);
          logout();
          window.history.replaceState({}, document.title, '/login');
        })
        .finally(() => {
          setCallbackStep(null);
          setLoginPending(false);
        });
      return;
    }
  }, [logout, navigate, setSession]);

  useEffect(() => {
    const isCallback = window.location.search.includes('code=') || window.location.search.includes('error=');

    if (token && !isCallback && !loginPending) {
      navigate('/dashboard', { replace: true });
    }
  }, [loginPending, navigate, token]);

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
          {callbackError || startLoginError ? (
            <Alert
              type="error"
              showIcon
              message="Authing login failed"
              description={describeApiError(callbackError ?? startLoginError)}
            />
          ) : null}
          {callbackStep ? (
            <Alert
              type="info"
              showIcon
              message="Signing in"
              description={callbackStep}
            />
          ) : null}
          <Button
            type="primary"
            block
            size="large"
            loading={loginPending}
            onClick={() => {
              try {
                handledCallbackRef.current = false;
                setCallbackError(null);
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
