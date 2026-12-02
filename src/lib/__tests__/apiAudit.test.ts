import { describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
vi.mock('../config', () => ({ getApiKey: () => 'lf_test_not_logged', getApiEndpoint: () => 'https://api.licenseflow.dev/v1' }));
import { createClient } from '../api.js';

describe('CLI transport activity', () => {
  it('records one final entry when canonical routing falls back', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lf-cli-http-'));
    vi.stubEnv('LICENSEFLOW_AUDIT_LOG', '1');
    vi.stubEnv('LICENSEFLOW_AUDIT_DIR', dir);
    try {
      const client = createClient();
      let calls = 0;
      client.defaults.adapter = async config => {
        calls++;
        const response = { config, status: calls === 1 ? 404 : 200, statusText: '', headers: new AxiosHeaders(calls === 1 ? {} : { 'x-request-id': 'request-fallback' }), data: { valid: true } };
        if (calls === 1) throw new AxiosError('Unknown route', 'ERR_BAD_REQUEST', config, undefined, response);
        return response;
      };
      await client.post('/verify-license', { licenseKey: 'LF-SECRET-9A2C' });
      await vi.waitFor(() => expect(readdirSync(dir)).toHaveLength(1));
      const file = readdirSync(dir)[0];
      if (!file) throw new Error('Missing activity file');
      const lines = readFileSync(join(dir,file),'utf8').trim().split('\n');
      expect(calls).toBe(2);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('status=200');
      expect(lines[0]).toContain('request_id=request-fallback');
      expect(lines[0]).not.toContain('SECRET');
      expect(lines[0]).not.toContain('lf_test_not_logged');
    } finally { vi.unstubAllEnvs(); }
  });
});