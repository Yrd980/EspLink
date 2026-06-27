import { useAuthStore } from '../store';
import type {
  AdminAuthMeResponse,
  AdminCase,
  AdminCaseVersion,
  AdminDeviceDetailResponse,
  AdminMallRecommendation,
  AdminMediaAsset,
  AdminUser,
  ApiErrorBody,
  AuditLog,
  CaseDeployment,
  DeviceSummary,
  FirmwareRelease,
  PaginatedResponse,
} from '../types/contracts';
import { isHeaderSafeToken } from '../utils/auth-token';

export class ApiClientError extends Error {
  readonly body: ApiErrorBody;
  readonly status?: number;

  constructor(body: ApiErrorBody, status?: number) {
    super(body.message);
    this.name = 'ApiClientError';
    this.body = body;
    this.status = status;
  }
}

export type CursorParams = {
  cursor?: string;
  limit?: number;
};

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<ApiErrorBody>;
  return typeof candidate.code === 'string'
    && typeof candidate.message === 'string'
    && typeof candidate.requestId === 'string';
}

type RequestConfig = {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT';
  url: string;
  params?: Record<string, string | number | boolean | undefined>;
  data?: unknown;
};

function buildUrl(path: string, params?: RequestConfig['params']) {
  const url = new URL(`/api/admin${path}`, window.location.origin);

  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  return `${url.pathname}${url.search}`;
}

async function parseResponseBody(response: Response) {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

async function request<T>(config: RequestConfig): Promise<T> {
  const token = useAuthStore.getState().token;
  const headers = new Headers();

  headers.set('Accept', 'application/json');
  if (config.data !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    if (!isHeaderSafeToken(token)) {
      useAuthStore.getState().logout();
      throw new ApiClientError({
        code: 'unauthorized',
        message: 'Stored Authing access token is invalid. Sign in again.',
        requestId: 'client',
      });
    }
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(config.url, config.params), {
      method: config.method,
      headers,
      body: config.data === undefined ? undefined : JSON.stringify(config.data),
    });
  } catch (error) {
    throw new ApiClientError({
      code: 'internal_error',
      message: error instanceof Error ? error.message : 'Network request failed',
      requestId: 'client',
    });
  }

  const body = await parseResponseBody(response);

  if (!response.ok) {
    const apiError = new ApiClientError(
      isApiErrorBody(body)
        ? body
        : {
            code: response.status === 401 ? 'unauthorized' : 'internal_error',
            message: response.statusText || 'Request failed',
            requestId: response.headers.get('x-request-id') ?? 'client',
          },
      response.status,
    );

    if (apiError.body.code === 'unauthorized') {
      useAuthStore.getState().logout();
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    throw apiError;
  }

  return body as T;
}

export function describeApiError(error: unknown) {
  if (error instanceof ApiClientError) {
    const details = error.body.details
      ? ` Details: ${JSON.stringify(error.body.details)}`
      : '';
    return `${error.body.code}: ${error.body.message} (request ${error.body.requestId}).${details}`;
  }
  return error instanceof Error ? error.message : 'Unknown error';
}

export const adminApi = {
  me: () => request<AdminAuthMeResponse>({ method: 'GET', url: '/auth/me' }),

  listDevices: (params?: CursorParams) =>
    request<PaginatedResponse<DeviceSummary>>({ method: 'GET', url: '/devices', params }),
  getDevice: (id: string) =>
    request<AdminDeviceDetailResponse>({ method: 'GET', url: `/devices/${id}` }),

  listUsers: (params?: CursorParams) =>
    request<PaginatedResponse<AdminUser>>({ method: 'GET', url: '/users', params }),

  listCases: (params?: CursorParams) =>
    request<PaginatedResponse<AdminCase>>({ method: 'GET', url: '/cases', params }),
  createCase: (body: Record<string, unknown>) =>
    request<{ case: AdminCase }>({ method: 'POST', url: '/cases', data: body }),
  getCase: (slug: string) =>
    request<{ case: AdminCase; versions: AdminCaseVersion[] }>({ method: 'GET', url: `/cases/${slug}` }),
  updateCase: (slug: string, body: Record<string, unknown>) =>
    request<{ case: AdminCase }>({ method: 'PATCH', url: `/cases/${slug}`, data: body }),
  updateCaseImages: (slug: string, images: Array<{ mediaAssetId: string; sortOrder?: number }>) =>
    request<{ case: AdminCase }>({ method: 'PUT', url: `/cases/${slug}/images`, data: { images } }),
  createCaseVersion: (slug: string, body: Record<string, unknown>) =>
    request<{ version: AdminCaseVersion }>({ method: 'POST', url: `/cases/${slug}/versions`, data: body }),
  publishCaseVersion: (slug: string, versionId: string) =>
    request<{ version: AdminCaseVersion }>({
      method: 'POST',
      url: `/cases/${slug}/versions/${versionId}/publish`,
    }),

  listCaseDeployments: (params?: CursorParams) =>
    request<PaginatedResponse<CaseDeployment>>({ method: 'GET', url: '/case-deployments', params }),

  listMallRecommendations: (params?: CursorParams) =>
    request<PaginatedResponse<AdminMallRecommendation>>({
      method: 'GET',
      url: '/mall-recommendations',
      params,
    }),
  createMallRecommendation: (body: Record<string, unknown>) =>
    request<{ recommendation: AdminMallRecommendation }>({
      method: 'POST',
      url: '/mall-recommendations',
      data: body,
    }),
  updateMallRecommendation: (slug: string, body: Record<string, unknown>) =>
    request<{ recommendation: AdminMallRecommendation }>({
      method: 'PATCH',
      url: `/mall-recommendations/${slug}`,
      data: body,
    }),

  listMediaAssets: (params?: CursorParams) =>
    request<PaginatedResponse<AdminMediaAsset>>({ method: 'GET', url: '/media-assets', params }),
  createMediaAsset: (body: Record<string, unknown>) =>
    request<{ asset: AdminMediaAsset }>({ method: 'POST', url: '/media-assets', data: body }),
  createLocalMediaAsset: (body: Record<string, unknown>) =>
    request<{ asset: AdminMediaAsset }>({ method: 'POST', url: '/media-assets/local', data: body }),

  listFirmwareReleases: (params?: CursorParams) =>
    request<PaginatedResponse<FirmwareRelease>>({ method: 'GET', url: '/ota/releases', params }),
  createFirmwareRelease: (body: Record<string, unknown>) =>
    request<{ release: FirmwareRelease }>({ method: 'POST', url: '/ota/releases', data: body }),
  getFirmwareRelease: (id: string) =>
    request<{ release: FirmwareRelease }>({ method: 'GET', url: `/ota/releases/${id}` }),
  publishFirmwareRelease: (id: string) =>
    request<{ release: FirmwareRelease }>({ method: 'POST', url: `/ota/releases/${id}/publish` }),
  updateFirmwareReleaseStatus: (id: string, lifecycleStatus: 'disabled' | 'archived') =>
    request<{ release: FirmwareRelease }>({
      method: 'PATCH',
      url: `/ota/releases/${id}/status`,
      data: { lifecycleStatus },
    }),
  rollbackFirmwareRelease: (targetReleaseId: string) =>
    request<{ release: FirmwareRelease }>({
      method: 'POST',
      url: '/ota/releases/rollback',
      data: { targetReleaseId },
    }),

  listAuditLogs: (params?: CursorParams & Record<string, string | number | undefined>) =>
    request<PaginatedResponse<AuditLog>>({ method: 'GET', url: '/audit/logs', params }),
};
