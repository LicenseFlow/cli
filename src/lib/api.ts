/**
 * API Client for LicenseFlow Edge Functions
 */

import axios, { AxiosInstance, AxiosError } from 'axios';
import { AuditLogger } from './auditLog.js';
import { canonicalUrlFor } from './endpoints.js';
import { getApiEndpoint, getApiKey } from './config.js';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  details?: unknown;
}

export interface ActivationResponse {
  success: boolean;
  activation_id: string;
  license: {
    id: string;
    status: string;
    expires_at?: string;
  };
}

export interface ValidationResponse {
  valid: boolean;
  licenseKey?: string;
  status?: string;
  productName?: string;
  maxActivations?: number;
  currentActivations?: number;
  expiresAt?: string;
  entitlements?: Record<string, unknown>;
  proof?: string;
  error?: string;
}

export interface CheckoutResponse {
  success: boolean;
  lease: {
    lease_key: string;
    license_id: string;
    checked_out_at: string;
    expires_at: string;
    duration_seconds: number;
  };
  message: string;
}

export interface CheckinResponse {
  success: boolean;
  lease: {
    lease_key: string;
    status: string;
    checked_in_at: string;
    used_seconds: number;
  };
  message: string;
}

export interface LeaseStatusResponse {
  lease: {
    lease_key: string;
    status: string;
    remaining_seconds: number;
    expires_at: string;
    requester_id: string;
  };
  license: {
    license_id: string;
    status: string;
  };
  is_valid: boolean;
}

export function createClient(): AxiosInstance {
  const apiKey = getApiKey();
  const endpoint = getApiEndpoint();

  const client = axios.create({
    baseURL: endpoint,
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey && { 'apikey': apiKey }),
    },
    timeout: 30000,
  });

  const audit = new AuditLogger({ actor: 'user' });
  // v2.3: canonical REST paths on the LicenseFlow gateway, one legacy fallback.
  client.interceptors.request.use((req) => {
    const url = req.url ?? '';
    (req as any).__lfStarted ??= Date.now();
    (req as any).__lfAction ??= url.split('?')[0].split('/').filter(Boolean).slice(0, 3).join('.');
    if (!(req as any).__lfLegacy && !/^https?:/i.test(url)) {
      const canonical = canonicalUrlFor(req.baseURL ?? endpoint, url);
      if (canonical) {
        (req as any).__lfLegacyUrl = url;
        req.url = canonical;
      }
    }
    return req;
  });
  const record = (req: any, status?: number, requestId?: string) => {
    let body: Record<string, unknown> = {};
    try { body = typeof req?.data === 'string' ? JSON.parse(req.data) : req?.data ?? {}; } catch { /* no payload logging */ }
    void audit.write({ action: req?.__lfAction ?? 'request', license: String(body.license_key ?? body.licenseKey ?? ''),
      status, result: status && status < 400 ? 'ok' : 'error', durationMs: Date.now() - (req?.__lfStarted ?? Date.now()), requestId });
  };
  client.interceptors.response.use((response) => {
    if (!(response.config as any).__lfAuditDone) {
      (response.config as any).__lfAuditDone = true;
      record(response.config, response.status, response.headers['x-request-id']);
    }
    return response;
  }, (error: AxiosError) => {
    const req: any = error.config;
    if (error.response?.status === 404 && !error.response.headers?.['x-licenseflow-route'] && req?.__lfLegacyUrl && !req.__lfLegacy) {
      return client.request({ ...req, url: req.__lfLegacyUrl, __lfLegacy: true });
    }
    if (req && !req.__lfAuditDone) { req.__lfAuditDone = true; record(req, error.response?.status, error.response?.headers?.['x-request-id']); }
    return Promise.reject(error);
  });
  return client;
}

export async function activateLicense(
  licenseKey: string,
  deviceId: string,
  deviceName?: string,
  fingerprint?: Record<string, unknown>
): Promise<ApiResponse<ActivationResponse>> {
  try {
    const client = createClient();
    const response = await client.post('/activate-license', {
      license_key: licenseKey,
      device_id: deviceId,
      device_name: deviceName,
      fingerprint,
    });
    return { success: true, data: response.data };
  } catch (error) {
    return handleError(error);
  }
}

export async function deactivateLicense(
  licenseKey: string,
  deviceId: string
): Promise<ApiResponse> {
  try {
    const client = createClient();
    const response = await client.post('/deactivate-license', {
      license_key: licenseKey,
      device_id: deviceId,
    });
    return { success: true, data: response.data };
  } catch (error) {
    return handleError(error);
  }
}

export async function validateLicense(
  licenseKey: string,
  environmentId?: string
): Promise<ApiResponse<ValidationResponse>> {
  try {
    const client = createClient();
    const response = await client.post('/verify-license', {
      licenseKey,
      ...(environmentId && { environmentId }),
    });
    return { success: true, data: response.data };
  } catch (error) {
    return handleError(error);
  }
}

export async function checkoutLicense(
  licenseKey: string,
  requesterId: string,
  durationSeconds: number = 7200,
  requesterType: 'ci_job' | 'machine' | 'user' = 'ci_job',
  metadata?: Record<string, unknown>
): Promise<ApiResponse<CheckoutResponse>> {
  try {
    const client = createClient();
    const response = await client.post('/checkout-license', {
      license_key: licenseKey,
      requester_id: requesterId,
      duration_seconds: durationSeconds,
      requester_type: requesterType,
      metadata,
    });
    return { success: true, data: response.data };
  } catch (error) {
    return handleError(error);
  }
}

export async function checkinLicense(
  leaseKey: string
): Promise<ApiResponse<CheckinResponse>> {
  try {
    const client = createClient();
    const response = await client.post('/checkin-license', {
      lease_key: leaseKey,
    });
    return { success: true, data: response.data };
  } catch (error) {
    return handleError(error);
  }
}

export async function getLeaseStatus(
  leaseKey: string
): Promise<ApiResponse<LeaseStatusResponse>> {
  try {
    const client = createClient();
    const response = await client.get('/lease-status', {
      params: { lease_key: leaseKey },
    });
    return { success: true, data: response.data };
  } catch (error) {
    return handleError(error);
  }
}

export async function importLicensesBatch(
  licenses: Array<{
    license_key: string;
    status?: string;
    product_id?: string;
    policy_id?: string;
    customer_email?: string;
    max_activations?: number;
    expires_at?: string | null;
    metadata?: Record<string, unknown>;
  }>
): Promise<ApiResponse<{ imported: number; failed: number; errors?: any[] }>> {
  try {
    const client = createClient();
    const response = await client.post('/import-licenses-batch', {
      licenses,
    });
    return { success: true, data: response.data };
  } catch (error) {
    return handleError(error);
  }
}

export interface MeterOptions {
  metadata?: Record<string, unknown>;
  idempotencyKey?: string;
  customerId?: string;
  dimensions?: Record<string, unknown>;
}

export interface MeterResponse {
  success: boolean;
  accepted?: boolean;
  event_id?: string;
  is_duplicate?: boolean;
  metric?: string;
  value?: number;
  current_usage?: number;
  usage_limit?: number | null;
  remaining_tokens?: number | null;
  model?: string;
  message?: string;
  status?: 'normal' | 'warning' | 'critical' | 'exceeded';
  action?: 'ALLOW' | 'WARN' | 'BLOCK';
  usage?: {
    current: number;
    limit: number | null;
    remaining: number | null;
    percentage: number | null;
  };
}

export async function meterUsage(
  licenseKeyOrToken: string,
  metric: string,
  value: number = 1,
  options?: MeterOptions | Record<string, unknown>
): Promise<ApiResponse<MeterResponse>> {
  try {
    const client = createClient();
    const isToken = licenseKeyOrToken.startsWith('lft_');
    const headers: Record<string, string> = {};
    if (isToken) {
      headers['x-client-token'] = licenseKeyOrToken;
    }

    const opts: MeterOptions = (options && ('idempotencyKey' in options || 'customerId' in options || 'dimensions' in options))
      ? (options as MeterOptions)
      : { metadata: options as Record<string, unknown> };

    const response = await client.post('/record-usage', {
      license_key: isToken ? undefined : licenseKeyOrToken,
      client_token: isToken ? licenseKeyOrToken : undefined,
      event_name: metric,
      metric,
      quantity: value,
      value,
      idempotency_key: opts.idempotencyKey,
      customer_id: opts.customerId,
      dimensions: opts.dimensions,
      metadata: opts.metadata,
    }, { headers });
    return { success: true, data: response.data };
  } catch (error) {
    return handleError(error);
  }
}

function handleError<T>(error: unknown): ApiResponse<T> {
  if (error instanceof AxiosError) {
    const message = error.response?.data?.error || error.message;
    const details = error.response?.data?.details;
    return { success: false, error: message, details };
  }
  return { success: false, error: String(error) };
}
