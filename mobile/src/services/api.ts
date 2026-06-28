import { mobileConfig } from './config';
import { useAppConfigStore } from '@/store/app-config';
import type {
  ApiErrorBody,
  AuthMeResponse,
  AuthTokenResponse,
  BindDeviceResponse,
  CaseCompatibilityResponse,
  CaseDeployment,
  CreateCaseDeploymentResponse,
  CreateProvisioningSessionResponse,
  DeviceDetailResponse,
  DeviceSummary,
  FirmwareRelease,
  PaginatedResponse,
  PublicCaseDetailResponse,
  PublicCaseSummary,
  PublicMallRecommendation,
  PublicMallRecommendationDetailResponse,
} from './contracts';

export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

type RequestOptions = {
  token?: string | null;
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
};

function buildUrl(path: string, query?: RequestOptions['query']) {
  const apiBaseUrl = useAppConfigStore.getState().apiBaseUrl || mobileConfig.apiBaseUrl;
  const url = new URL(`${apiBaseUrl}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function parseJson(response: Response) {
  const text = await response.text();
  if (!text) {
    return null;
  }
  return JSON.parse(text) as unknown;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    'message' in value &&
    'requestId' in value
  );
}

async function request<T>(path: string, options: RequestOptions = {}) {
  const response = await fetch(buildUrl(path, options.query), {
    method: options.method ?? 'GET',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const payload = await parseJson(response);

  if (!response.ok) {
    if (isApiErrorBody(payload)) {
      throw new ApiError(response.status, payload);
    }
    throw new ApiError(response.status, {
      code: 'internal_error',
      message: `Request failed with status ${response.status}`,
      requestId: response.headers.get('x-request-id') ?? 'unknown',
    });
  }

  return payload as T;
}

export const api = {
  exchangeAuthingCode: (input: {
    code: string;
    redirectUri: string;
    codeVerifier: string;
  }) =>
    request<AuthTokenResponse>('/api/auth/token', {
      method: 'POST',
      body: input,
    }),
  me: (token: string) => request<AuthMeResponse>('/api/auth/me', { token }),
  devices: (token: string, cursor?: string | null) =>
    request<PaginatedResponse<DeviceSummary>>('/api/devices', {
      token,
      query: { cursor },
    }),
  device: (token: string, id: string) =>
    request<DeviceDetailResponse>(`/api/devices/${encodeURIComponent(id)}`, { token }),
  createProvisioningSession: (token: string) =>
    request<CreateProvisioningSessionResponse>('/api/provisioning/sessions', {
      token,
      method: 'POST',
    }),
  bindDevice: (token: string, provisioningSessionId: string) =>
    request<BindDeviceResponse>('/api/devices/bind', {
      token,
      method: 'POST',
      body: { provisioningSessionId },
    }),
  cases: (cursor?: string | null) =>
    request<PaginatedResponse<PublicCaseSummary>>('/api/cases', { query: { cursor } }),
  caseDetail: (slug: string) =>
    request<PublicCaseDetailResponse>(`/api/cases/${encodeURIComponent(slug)}`),
  caseCompatibility: (token: string, slug: string, deviceId: string) =>
    request<CaseCompatibilityResponse>(
      `/api/cases/${encodeURIComponent(slug)}/compatibility`,
      { token, query: { deviceId } },
    ),
  deployments: (token: string, cursor?: string | null) =>
    request<PaginatedResponse<CaseDeployment>>('/api/case-deployments', {
      token,
      query: { cursor },
    }),
  createDeployment: (token: string, deviceId: string, caseSlug: string) =>
    request<CreateCaseDeploymentResponse>('/api/case-deployments', {
      token,
      method: 'POST',
      body: { deviceId, caseSlug },
    }),
  mallRecommendations: (cursor?: string | null) =>
    request<PaginatedResponse<PublicMallRecommendation>>('/api/mall-recommendations', {
      query: { cursor },
    }),
  mallRecommendation: (slug: string) =>
    request<PublicMallRecommendationDetailResponse>(
      `/api/mall-recommendations/${encodeURIComponent(slug)}`,
    ),
  otaReleases: (cursor?: string | null) =>
    request<PaginatedResponse<FirmwareRelease>>('/api/ota/releases', {
      query: { cursor },
    }),
};
