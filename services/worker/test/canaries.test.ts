import { afterEach, describe, expect, it, vi } from 'vitest';

import { check, get, lookup, register, verdict } from '../src/canaries';
import { touched } from '../src/hooks';
import { CANARY, depositTx, env, theftTx, THIEF } from './helpers';

function chain(txs: Record<string, unknown>, sigs: { signature: string; blockTime: number }[]) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const body = JSON.parse(String((init as RequestInit).body)) as { method: string; params: unknown[] };
    const result = body.method === 'getSignaturesForAddress' ? sigs : txs[body.params[0] as string];
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }));
  });
}

afterEach(() => vi.restoreAllMocks());

describe('a canary from funding to alarm', () => {
  it('funding puts it in place, the key signature raises the alarm and writes Proof and the registry', async () => {
    const e = env();
    await register(e, { address: CANARY, owner: 'wallet1', spot: 'notes', cluster: 'mainnet', voter: 'sgt-mint-1' });
    expect((await get(e.STATE, CANARY))!.no).toBe('0001');

    chain({ dust1: depositTx() }, [{ signature: 'dust1', blockTime: 1 }]);
    let c = await check(e, (await get(e.STATE, CANARY))!);
    expect(c.state).toBe('in_place');
    vi.restoreAllMocks();

    chain({ theft1: theftTx() }, [{ signature: 'theft1', blockTime: 2 }]);
    c = await check(e, (await get(e.STATE, CANARY))!, new Date(1_797_000_004_000));
    expect(c.state).toBe('used');
    expect(c.used!.takers).toEqual([THIEF]);

    const proof = JSON.parse((await e.STATE.get('proof'))!);
    expect(proof[0]).toMatchObject({ no: '0001', sig: 'theft1', detectSeconds: 4 });
    expect((await lookup(e, THIEF)).level).toBe('decoy');
    expect(JSON.parse((await e.STATE.get('active'))!)).toEqual([]);
  });

  it('a second visit after funding is a yellow warning, not an alarm', async () => {
    const e = env();
    await register(e, { address: CANARY, owner: 'wallet1', spot: 'gallery', cluster: 'mainnet', fundSig: 'fund' });
    chain({ fund: depositTx('fund'), dust2: depositTx('dust2', 2000) }, [
      { signature: 'dust2', blockTime: 2 },
      { signature: 'fund', blockTime: 1 },
    ]);
    const c = await check(e, (await get(e.STATE, CANARY))!);
    expect(c.state).toBe('visited');
    expect(c.visit!.sig).toBe('dust2');
  });

  it('demo canaries never reach the registry', async () => {
    const e = env();
    await register(e, { address: CANARY, owner: 'install:x', spot: 'demo', cluster: 'devnet', demo: true });
    chain({ theft1: theftTx() }, [{ signature: 'theft1', blockTime: 2 }]);
    await check(e, (await get(e.STATE, CANARY))!);
    expect((await lookup(e, THIEF)).level).toBe('none');
  });

  it('refuses a second registration of the same canary', async () => {
    const e = env();
    await register(e, { address: CANARY, owner: 'w', spot: 'notes', cluster: 'mainnet' });
    await expect(register(e, { address: CANARY, owner: 'w2', spot: 'notes', cluster: 'mainnet' })).rejects.toThrow('already');
  });
});

describe('registry verdict: facts, not accusations', () => {
  it('STOP needs two different owners whose canaries were planted 7+ days', () => {
    expect(verdict([]).level).toBe('none');
    expect(verdict([{ at: '', sig: 'a', voter: 'v1', canaryAgeDays: 30 }]).level).toBe('decoy');
    expect(
      verdict([
        { at: '', sig: 'a', voter: 'v1', canaryAgeDays: 30 },
        { at: '', sig: 'b', voter: 'v1', canaryAgeDays: 30 },
      ]).level,
    ).toBe('decoy');
    expect(
      verdict([
        { at: '', sig: 'a', voter: 'v1', canaryAgeDays: 30 },
        { at: '', sig: 'b', voter: 'v2', canaryAgeDays: 2 },
      ]).level,
    ).toBe('decoy');
    expect(
      verdict([
        { at: '', sig: 'a', voter: 'v1', canaryAgeDays: 30 },
        { at: '', sig: 'b', voter: 'v2', canaryAgeDays: 9 },
      ]).level,
    ).toBe('stop');
  });
});

describe('Helius webhook', () => {
  it('collects every account a transaction touched', () => {
    expect(touched([{ accountData: [{ account: 'a' }], nativeTransfers: [{ fromUserAccount: 'b', toUserAccount: 'c' }] }]).sort()).toEqual(['a', 'b', 'c']);
  });
});
