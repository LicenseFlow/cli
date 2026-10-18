import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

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

describe('Auditor CLI: SOC 2 Bundle Offline Verification', () => {
  const fixturePath = path.resolve(__dirname, '../../fixtures/evidence-bundle.json');

  it('loads valid evidence bundle fixture from disk', () => {
    expect(fs.existsSync(fixturePath)).toBe(true);
    const content = JSON.parse(fs.readFileSync(fixturePath, 'utf-8'));
    expect(content.framework).toBe('SOC2_TYPE_2');
    expect(content.merkle_root).toBeDefined();
    expect(content.metadata.merkle_tree.sample_proofs).toHaveLength(2);
  });

  it('cryptographically validates all Merkle inclusion proofs in the bundle', () => {
    const bundle = JSON.parse(fs.readFileSync(fixturePath, 'utf-8'));
    const expectedRoot = bundle.merkle_root;
    const proofs = bundle.metadata.merkle_tree.sample_proofs;

    for (const item of proofs) {
      const isValid = verifyProof(item.proof, expectedRoot);
      expect(isValid).toBe(true);
    }
  });

  it('rejects tampered leaf records or corrupted hashes', () => {
    const bundle = JSON.parse(fs.readFileSync(fixturePath, 'utf-8'));
    const expectedRoot = bundle.merkle_root;
    const proof = bundle.metadata.merkle_tree.sample_proofs[0].proof;

    // Tamper with single character in leaf hash
    const tamperedProof: MerkleProof = {
      ...proof,
      leafHash: 'f' + proof.leafHash.substring(1),
    };

    const isValid = verifyProof(tamperedProof, expectedRoot);
    expect(isValid).toBe(false);
  });

  it('rejects forged Merkle root', () => {
    const bundle = JSON.parse(fs.readFileSync(fixturePath, 'utf-8'));
    const proof = bundle.metadata.merkle_tree.sample_proofs[0].proof;
    const forgedRoot = '0000000000000000000000000000000000000000000000000000000000000000';

    const isValid = verifyProof(proof, forgedRoot);
    expect(isValid).toBe(false);
  });
});
