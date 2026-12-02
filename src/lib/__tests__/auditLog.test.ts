import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AuditLogger, formatAuditLine, maskLicense } from '../auditLog.js';

describe('CLI activity files', () => {
  it('keeps only the last four license characters', () => {
    expect(maskLicense('LF-SECRET-9A2C')).toBe('LF-****-9A2C');
    expect(maskLicense('tiny')).toBe('****');
  });
  it('redacts credential-like error details', () => {
    const line = formatAuditLine({ action: 'licenses.verify', result: 'error', detail: 'Bearer abc.def.ghi lf_live_private' });
    expect(line).not.toContain('abc.def.ghi');
    expect(line).not.toContain('lf_live_private');
  });
  it('writes nothing when disabled', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lf-cli-'));
    await new AuditLogger({ enabled: false, directory: dir }).write({ action: 'verify', result: 'ok' });
    expect(readdirSync(dir)).toEqual([]);
  });
  it('writes a dated file with user attribution and request correlation', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lf-cli-'));
    await new AuditLogger({ enabled: true, directory: dir, actor: 'user' }).write({ action: 'verify', license: 'LF-SECRET-9A2C', result: 'ok', status: 200, requestId: 'request-123' });
    const file = readdirSync(dir)[0];
    if (!file) throw new Error('No audit file');
    expect(file).toMatch(/^licenseflow-audit-\d{4}-\d{2}-\d{2}\.txt$/);
    const line = readFileSync(join(dir,file),'utf8');
    expect(line).toContain('actor=user');
    expect(line).toContain('request_id=request-123');
    expect(line).not.toContain('SECRET');
  });
  it('rotates at the configured size and removes expired files', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lf-cli-'));
    const day = new Date().toISOString().slice(0,10);
    writeFileSync(join(dir,`licenseflow-audit-${day}.txt`),'full');
    const expired = join(dir,'licenseflow-audit-2000-01-01.txt');
    writeFileSync(expired,'old'); utimesSync(expired,0,0);
    await new AuditLogger({ enabled: true, directory: dir, maxBytes: 4 }).write({ action: 'verify', result: 'ok' });
    expect(readdirSync(dir)).toContain(`licenseflow-audit-${day}.1.txt`);
    expect(readdirSync(dir)).not.toContain('licenseflow-audit-2000-01-01.txt');
  });
});