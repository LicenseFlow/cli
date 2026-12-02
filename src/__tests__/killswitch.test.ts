import { describe, it, expect } from 'vitest';
import { killSwitchCommand } from '../commands/killswitch.js';
import { aiCommand } from '../commands/ai.js';

describe('Auditor & SRE CLI: Kill Switch Diagnostics & Commands', () => {
  it('registers kill-switch top-level command with subcommands', () => {
    expect(killSwitchCommand.name()).toBe('kill-switch');
    const subcommands = killSwitchCommand.commands.map(c => c.name());
    expect(subcommands).toContain('test');
    expect(subcommands).toContain('trigger');
    expect(subcommands).toContain('panic');
    expect(subcommands).toContain('list');
  });

  it('configures kill-switch test subcommand with appropriate options', () => {
    const testCmd = killSwitchCommand.commands.find(c => c.name() === 'test');
    expect(testCmd).toBeDefined();
    const optNames = testCmd!.options.map(o => o.long);
    expect(optNames).toContain('--type');
    expect(optNames).toContain('--environment');
    expect(optNames).toContain('--json');
  });

  it('configures ai kill-switch:test subcommand', () => {
    const aiTestCmd = aiCommand.commands.find(c => c.name() === 'kill-switch:test');
    expect(aiTestCmd).toBeDefined();
    const optNames = aiTestCmd!.options.map(o => o.long);
    expect(optNames).toContain('--type');
    expect(optNames).toContain('--environment');
    expect(optNames).toContain('--json');
  });
});
