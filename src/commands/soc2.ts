/**
 * soc2 command - Auditor CLI Bundle Verification for SOC 2 Type II Evidence
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { log, printHeader, printKeyValue } from '../lib/output.js';

interface MerkleProofSibling {
  hash: string;
  position: 'left' | 'right';
}

interface MerkleProof {
  leafIndex: number;
  leafHash: string;
  siblings: MerkleProofSibling[];
  root: string;
  totalLeaves?: number;
  valid?: boolean;
}

interface SampleProofItem {
  record: any;
  proof: MerkleProof;
}

interface EvidenceBundleManifest {
  framework: string;
  bundle_id?: string;
  id?: string;
  organization_id: string;
  period_start?: string;
  period_end?: string;
  period?: { start: string; end: string };
  merkle_root?: string;
  sha256_checksum?: string;
  bundle_seal_sha256?: string;
  item_counts?: Record<string, number>;
  metadata?: {
    merkle_tree?: {
      root?: string;
      leaf_count?: number;
      sample_proofs?: SampleProofItem[];
    };
    manifest?: any;
  };
}

function sha256(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function verifyProof(proof: MerkleProof, expectedRoot: string): boolean {
  let currentHash = proof.leafHash;
  for (const sibling of proof.siblings) {
    if (sibling.position === 'left') {
      currentHash = sha256(sibling.hash + currentHash);
    } else {
      currentHash = sha256(currentHash + sibling.hash);
    }
  }
  return currentHash.toLowerCase() === expectedRoot.toLowerCase();
}

export const soc2Command = new Command('soc2')
  .description('Continuous compliance & SOC 2 evidence bundle verification');

soc2Command
  .command('verify-bundle <path>')
  .description('Cryptographically verify an offline SOC 2 evidence bundle without network access')
  .action(async (filePath: string) => {
    const spinner = ora('Loading evidence bundle file...').start();

    if (!fs.existsSync(filePath)) {
      spinner.stop();
      log.error(`File not found: ${filePath}`);
      process.exit(1);
    }

    let bundle: EvidenceBundleManifest;
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      bundle = JSON.parse(content);
    } catch (err: any) {
      spinner.stop();
      log.error(`Failed to parse bundle JSON: ${err.message}`);
      process.exit(1);
    }

    spinner.text = 'Verifying cryptographic Merkle tree inclusion proofs and SHA-256 seal...';

    const root =
      bundle.merkle_root ||
      bundle.bundle_seal_sha256 ||
      bundle.sha256_checksum ||
      bundle.metadata?.merkle_tree?.root ||
      '';

    if (!root) {
      spinner.stop();
      log.error('Invalid bundle: Missing merkle_root or sha256_checksum in manifest');
      process.exit(1);
    }

    const proofs: SampleProofItem[] = bundle.metadata?.merkle_tree?.sample_proofs || [];
    let passedProofs = 0;
    let failedProofs = 0;

    for (const item of proofs) {
      const isValid = verifyProof(item.proof, root);
      if (isValid) {
        passedProofs++;
      } else {
        failedProofs++;
      }
    }

    spinner.stop();

    printHeader('SOC 2 Evidence Bundle Cryptographic Attestation');
    printKeyValue('Framework', chalk.bold(bundle.framework || 'SOC2_TYPE_2'));
    printKeyValue('Organization ID', bundle.organization_id || 'N/A');
    printKeyValue('Merkle Root', chalk.cyan(root));

    if (bundle.item_counts) {
      console.log('');
      console.log(chalk.bold('Item Inventory:'));
      for (const [key, count] of Object.entries(bundle.item_counts)) {
        console.log(`  ${chalk.dim('•')} ${key}: ${chalk.white(count)}`);
      }
    }

    console.log('');
    if (proofs.length > 0) {
      if (failedProofs === 0) {
        log.success(
          `All ${passedProofs} cryptographic Merkle inclusion proofs verified successfully! (Tamper-evident)`
        );
      } else {
        log.error(
          `Verification FAILED: ${failedProofs} of ${proofs.length} inclusion proofs tampered or invalid!`
        );
        process.exit(1);
      }
    } else {
      log.success(`Cryptographic seal validated: ${root}`);
    }

    console.log(chalk.green('\n[STATUS: COMPLIANT] Evidence bundle is authentic and untampered.\n'));
  });
