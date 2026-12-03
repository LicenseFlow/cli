#!/usr/bin/env node
/**
 * LicenseFlow CLI
 * 
 * Commands:
 *   activate    - Activate a license on this machine
 *   deactivate  - Deactivate a license
 *   validate    - Validate a license key
 *   checkout    - Checkout a temporary license lease (for CI/CD)
 *   checkin     - Release a license lease
 *   status      - Check license or lease status
 *   fingerprint - Generate hardware fingerprint
 *   config      - Manage CLI configuration
 */

import { Command } from 'commander';
import { activateCommand } from './commands/activate.js';
import { deactivateCommand } from './commands/deactivate.js';
import { validateCommand } from './commands/validate.js';
import { checkoutCommand } from './commands/checkout.js';
import { checkinCommand } from './commands/checkin.js';
import { statusCommand } from './commands/status.js';
import { fingerprintCommand } from './commands/fingerprint.js';
import { configCommand } from './commands/config.js';
import { creditsCommand } from './commands/credits.js';
import { entitlementsCommand } from './commands/entitlements.js';
import { releasesCommand } from './commands/releases.js';
import { registerIdentityCommands } from './commands/identity.js';
import { registerSeatsCommands } from './commands/seats.js';
import { cacheCommand } from './commands/cache.js';
import { importCommand } from './commands/import.js';
import { meterCommand } from './commands/meter.js';
import { verifyOfflineCommand } from './commands/verify-offline.js';
import { aiCommand } from './commands/ai.js';
import { policyCommand } from './commands/policy.js';
import { airgapCommand } from './commands/airgap.js';
import { auditCommand } from './commands/audit.js';
import { providerCommand } from './commands/provider.js';
import { soc2Command } from './commands/soc2.js';
import { killSwitchCommand } from './commands/killswitch.js';

const program = new Command();

program
  .name('licenseflow')
  .description('LicenseFlow CLI - Entitlement, governance, and license control plane')
  .version('2.3.1');

// Register all commands
program.addCommand(activateCommand);
program.addCommand(deactivateCommand);
program.addCommand(validateCommand);
program.addCommand(checkoutCommand);
program.addCommand(checkinCommand);
program.addCommand(statusCommand);
program.addCommand(fingerprintCommand);
program.addCommand(configCommand);
program.addCommand(creditsCommand);
program.addCommand(entitlementsCommand);
program.addCommand(releasesCommand);
registerIdentityCommands(program);
registerSeatsCommands(program);
program.addCommand(cacheCommand);
program.addCommand(importCommand);
program.addCommand(meterCommand);
program.addCommand(verifyOfflineCommand);
program.addCommand(aiCommand);
program.addCommand(policyCommand);
program.addCommand(providerCommand);
program.addCommand(airgapCommand);
program.addCommand(auditCommand);
program.addCommand(soc2Command);
program.addCommand(killSwitchCommand);

// Parse arguments
program.parse(process.argv);
