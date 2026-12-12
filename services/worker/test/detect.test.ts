import { describe, expect, it } from 'vitest';

import { classify } from '../src/detect';
import { CANARY, depositTx, FUNDER, SKR, theftTx, THIEF } from './helpers';

describe('classify: the alarm rule', () => {
  it('a transaction signed by the canary key is "used", whoever pays the fee', () => {
    const v = classify(theftTx(), CANARY);
    expect(v.kind).toBe('used');
    expect(v.takers).toEqual([THIEF]);
    expect(v.solOut).toBe('1500000');
    expect(v.tokensOut).toEqual([{ mint: SKR, amount: '234000000', decimals: 6 }]);
  });

  it('a deposit without the canary signature is only a visit, never an alarm', () => {
    const v = classify(depositTx(), CANARY);
    expect(v.kind).toBe('visit');
    expect(v.solIn).toBe('2000000');
    expect(v.takers).toEqual([]);
  });

  it('a failed transaction signed by the canary still proves the key leaked', () => {
    const tx = theftTx();
    tx.meta.err = { InstructionError: [0, 'Custom'] } as never;
    const v = classify(tx, CANARY);
    expect(v.kind).toBe('used');
    expect(v.failed).toBe(true);
  });

  it('a transaction that does not touch the canary is ignored', () => {
    expect(classify(depositTx(), FUNDER.replace('H', 'J')).kind).toBe('none');
    expect(classify(null, CANARY).kind).toBe('none');
  });

  it('token accounts that gain rent are not takers', () => {
    const v = classify(theftTx(), CANARY);
    expect(v.takers).not.toContain('Cx3Wq5yGkLmR4vB2sN8tPq7uE1nTbPpKFq2zv3Gn6XQW');
  });
});
