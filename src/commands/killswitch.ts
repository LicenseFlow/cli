/**
 * kill-switch command - Autonomous Emergency Cutoff, Diagnostic Probes, and Swarm Quarantine
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { getApiEndpoint, getApiKey } from '../lib/config.js';
import { log, printHeader, printKeyValue } from '../lib/output.js';

export const killSwitchCommand = new Command('kill-switch')
  .description('Autonomous emergency kill switches, diagnostic probes, and swarm quarantine');

// 1. licenseflow kill-switch test <target>
killSwitchCommand
  .command('test <target>')
  .description('Probe and verify whether a subject, agent, license, tool, or resource is actively quarantined')
  .option('-t, --type <type>', 'Target type: subject, agent, license, tool, resource', 'subject')
  .option('-e, --environment <env>', 'Operational environment', 'production')
  .option('--json', 'Output response in JSON format')
  .action(async (target: string, options: { type: string; environment: string; json?: boolean }) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      log.error('API key required. Run `licenseflow config set apiKey <key>` first.');
      process.exit(1);
    }

    const spinner = ora(`Probing kill-switch status for [${options.type}] '${target}'...`).start();
    const startTime = performance.now();

    try {
      const endpoint = getApiEndpoint();

      // Probe 1: Fetch active revocation feed snapshot
      const streamRes = await fetch(`${endpoint}/functions/v1/v1-stream-revocations`, {
        headers: {
          'x-api-key': apiKey,
          'Authorization': `Bearer ${apiKey}`,
        },
      });

      let activeRevocation: any = null;
      let feedSnapshot: any = null;
      if (streamRes.ok) {
        feedSnapshot = (await streamRes.json()) as any;
        const events: any[] = feedSnapshot?.events || feedSnapshot?.kill_switches || [];
        activeRevocation = events.find(
          (e: any) =>
            e.identifier === target ||
            e.target_identifier === target ||
            e.identifier === '*' ||
            e.identifier === 'org_all' ||
            (options.type === 'license' && e.type === 'license' && (e.identifier === target || e.target_identifier === target))
        );
      }

      // Probe 2: Pre-flight dry-run authorization check through the control plane
      const authRes = await fetch(`${endpoint}/functions/v1/authorize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          subject: options.type === 'subject' || options.type === 'agent' ? target : `probe_${target}`,
          resource: options.type === 'tool' ? `tool:${target}` : (options.type === 'resource' ? target : 'diagnostic:probe'),
          action: 'execute',
          environment: options.environment,
          license_key: options.type === 'license' ? target : undefined,
          dry_run: true,
        }),
      });

      const authData = (await authRes.json()) as any;
      const totalLatency = Math.round((performance.now() - startTime) * 100) / 100;
      spinner.stop();

      const isQuarantined =
        !!activeRevocation ||
        authData?.decision === 'DENY' && (authData?.code === 'EMERGENCY_REVOKED' || authData?.code === 'EMERGENCY_QUARANTINE');

      const result = {
        target,
        type: options.type,
        environment: options.environment,
        status: isQuarantined ? 'QUARANTINED' : 'OPERATIONAL',
        decision: isQuarantined ? 'DENY' : (authData?.decision || 'ALLOW'),
        code: isQuarantined ? (authData?.code || 'EMERGENCY_REVOKED') : (authData?.code || 'PERMITTED'),
        reason: activeRevocation?.reason || authData?.reason || (isQuarantined ? 'Active kill switch engaged' : 'Target is active and permitted'),
        kill_switch_id: activeRevocation?.kill_switch_id || activeRevocation?.id || null,
        probe_latency_ms: totalLatency,
        active_switches_count: feedSnapshot?.count ?? 0,
        evaluated_at: new Date().toISOString(),
      };

      if (options.json) {
        console.log(JSON.stringify(result, null, 2));
        return;
      }

      printHeader('Kill Switch Diagnostic Probe & Attestation');
      printKeyValue('Target Identifier', chalk.bold(target));
      printKeyValue('Target Scope', options.type);
      printKeyValue('Environment', options.environment);
      printKeyValue(
        'Quarantine Status',
        isQuarantined ? chalk.red.bold('QUARANTINED (BLOCKED)') : chalk.green.bold('OPERATIONAL (PERMITTED)')
      );
      printKeyValue(
        'Policy Decision',
        isQuarantined ? chalk.red.bold(result.decision) : chalk.green.bold(result.decision)
      );
      printKeyValue('Decision Code', chalk.cyan(result.code));
      printKeyValue('Reason / Policy', result.reason);
      printKeyValue('Probe Latency', `${totalLatency} ms`);
      printKeyValue('Active Org Kill Switches', String(result.active_switches_count));

      if (isQuarantined) {
        console.log('');
        log.error(`Target '${target}' is actively halted. All downstream tool invocations will instantly fail closed.`);
      } else {
        console.log('');
        log.success(`Target '${target}' is healthy and entitled to execute.`);
      }
    } catch (err: any) {
      spinner.stop();
      log.error(`Kill switch diagnostic probe failed: ${err.message}`);
      process.exit(1);
    }
  });

// 2. licenseflow kill-switch trigger <target>
killSwitchCommand
  .command('trigger <target>')
  .description('Trigger sub-second kill switch on an agent, subject, license, or tool')
  .option('-s, --scope <scope>', 'Target scope: subject, agent, license, mcp_tool, model, tenant', 'subject')
  .option('-r, --reason <string>', 'Audit reason for emergency trigger', 'Manual operator shutdown')
  .option('--ttl <seconds>', 'Time-to-live in seconds', '86400')
  .option('--json', 'Output response in JSON format')
  .action(async (target: string, options: { scope: string; reason: string; ttl: string; json?: boolean }) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      log.error('API key required. Run `licenseflow config set apiKey <key>` first.');
      process.exit(1);
    }

    const spinner = ora(`Triggering kill switch on [${options.scope}] '${target}'...`).start();
    try {
      const endpoint = getApiEndpoint();
      const res = await fetch(`${endpoint}/functions/v1/v1-kill-switch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          scope: options.scope,
          identifier: target,
          reason: options.reason,
          propagate_to_edge: true,
          notify_sdk_clients: true,
        }),
      });

      const data = (await res.json()) as any;
      spinner.stop();

      if (options.json) {
        console.log(JSON.stringify(data, null, 2));
        return;
      }

      if (!res.ok) {
        log.error(`Kill switch error: ${data.message || data.error || 'Failed to trigger kill switch'}`);
        process.exit(1);
      }

      printHeader('Emergency Kill Switch Activated');
      printKeyValue('Kill Switch ID', chalk.cyan(data.kill_switch_id || 'active'));
      printKeyValue('Target', target);
      printKeyValue('Scope', options.scope);
      printKeyValue('Reason', options.reason);
      printKeyValue('Edge Propagation', data.propagated_to_edge ? chalk.green('✓ sub-200ms') : chalk.yellow('DB only'));
      log.success(`Target '${target}' successfully quarantined.`);
    } catch (err: any) {
      spinner.stop();
      log.error(`Failed to activate kill switch: ${err.message}`);
      process.exit(1);
    }
  });

// 3. licenseflow kill-switch panic
killSwitchCommand
  .command('panic')
  .description('Trigger immediate global panic shutdown across all agent swarms and regions')
  .option('--confirm-global', 'Acknowledge global disruption')
  .action(async (options: { confirmGlobal?: boolean }) => {
    if (!options.confirmGlobal) {
      log.warn('Global panic will terminate ALL autonomous swarms and credentials.');
      log.warn('Rerun with --confirm-global to execute.');
      return;
    }

    const apiKey = getApiKey();
    if (!apiKey) {
      log.error('API key required.');
      process.exit(1);
    }

    const spinner = ora('Broadcasting GLOBAL PANIC kill signal...').start();
    try {
      const endpoint = getApiEndpoint();
      const res = await fetch(`${endpoint}/functions/v1/v1-kill-switch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          scope: 'tenant',
          identifier: '*',
          reason: 'Global Emergency Quarantine Operator Triggered',
          propagate_to_edge: true,
          notify_sdk_clients: true,
        }),
      });

      const data = (await res.json()) as any;
      spinner.stop();
      log.error('GLOBAL PANIC IN EFFECT. All edge gateway routes revoked.');
    } catch (err: any) {
      spinner.stop();
      log.error(`Global panic failed: ${err.message}`);
    }
  });

// 4. licenseflow kill-switch list
killSwitchCommand
  .command('list')
  .description('List currently active kill switches and quarantined targets')
  .option('--json', 'Output response in JSON format')
  .action(async (options: { json?: boolean }) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      log.error('API key required.');
      process.exit(1);
    }

    const spinner = ora('Fetching active kill switches...').start();
    try {
      const endpoint = getApiEndpoint();
      const res = await fetch(`${endpoint}/functions/v1/v1-stream-revocations`, {
        headers: {
          'x-api-key': apiKey,
          'Authorization': `Bearer ${apiKey}`,
        },
      });

      const data = (await res.json()) as any;
      spinner.stop();

      const items: any[] = data?.events || data?.kill_switches || [];

      if (options.json) {
        console.log(JSON.stringify(items, null, 2));
        return;
      }

      printHeader('Active Emergency Kill Switches');
      if (items.length === 0) {
        log.success('No active kill switches. All systems operating normally.');
        return;
      }

      for (const item of items) {
        console.log(`  ${chalk.red('•')} [${chalk.bold(item.type || item.scope)}] ${chalk.white.bold(item.identifier || item.target_identifier)}`);
        console.log(`    ${chalk.dim('Reason:')} ${item.reason}`);
        if (item.revoked_at) console.log(`    ${chalk.dim('Revoked At:')} ${item.revoked_at}`);
        console.log('');
      }
      log.info(`Total active kill switches: ${items.length}`);
    } catch (err: any) {
      spinner.stop();
      log.error(`Failed to fetch active kill switches: ${err.message}`);
    }
  });
