// The one rule behind every alarm: a transaction signed by the canary's key.
// Nobody honest knows that key, so a signature is proof the fake backup was
// read; a deposit without the key's signature is only a visit.

type Key = string | { pubkey: string; signer?: boolean };
type TokenBalance = { accountIndex: number; mint: string; owner?: string; uiTokenAmount: { amount: string; decimals: number } };

export type ParsedTx = {
  slot?: number;
  blockTime?: number | null;
  meta: {
    err: unknown;
    fee?: number;
    preBalances: number[];
    postBalances: number[];
    preTokenBalances?: TokenBalance[] | null;
    postTokenBalances?: TokenBalance[] | null;
  } | null;
  transaction: { signatures: string[]; message: { accountKeys: Key[] } };
};

export type TokenMove = { mint: string; amount: string; decimals: number };

export type Verdict = {
  /** used: signed by the canary key. visit: something arrived without it. none: nothing for this canary. */
  kind: 'used' | 'visit' | 'none';
  /** Wallets that gained SOL or tokens in a `used` transaction, canary excluded. */
  takers: string[];
  /** Lamports that left the canary (fee included), as a string. */
  solOut: string;
  tokensOut: TokenMove[];
  /** Lamports that arrived in a visit. */
  solIn: string;
  failed: boolean;
};

const keyOf = (k: Key) => (typeof k === 'string' ? { pubkey: k, signer: false } : { pubkey: k.pubkey, signer: Boolean(k.signer) });

function tokenDeltas(meta: NonNullable<ParsedTx['meta']>) {
  const sum = new Map<string, { owner: string; mint: string; delta: bigint; decimals: number }>();
  const add = (list: TokenBalance[] | null | undefined, sign: bigint) => {
    for (const b of list ?? []) {
      if (!b.owner) continue;
      const k = `${b.owner}:${b.mint}`;
      const cur = sum.get(k) ?? { owner: b.owner, mint: b.mint, delta: 0n, decimals: b.uiTokenAmount.decimals };
      cur.delta += sign * BigInt(b.uiTokenAmount.amount);
      sum.set(k, cur);
    }
  };
  add(meta.preTokenBalances, -1n);
  add(meta.postTokenBalances, 1n);
  return [...sum.values()];
}

export function classify(tx: ParsedTx | null, canary: string): Verdict {
  const none: Verdict = { kind: 'none', takers: [], solOut: '0', tokensOut: [], solIn: '0', failed: false };
  if (!tx?.meta) return none;
  const keys = tx.transaction.message.accountKeys.map(keyOf);
  const i = keys.findIndex((k) => k.pubkey === canary);
  const tokens = tokenDeltas(tx.meta);
  const mine = tokens.filter((t) => t.owner === canary);
  if (i < 0 && mine.length === 0) return none;

  const lamports = i >= 0 ? BigInt(tx.meta.postBalances[i] ?? 0) - BigInt(tx.meta.preBalances[i] ?? 0) : 0n;
  const failed = tx.meta.err != null;

  if (i >= 0 && keys[i].signer) {
    // Token accounts gain rent when created; only wallets count as takers.
    const tokenAccounts = new Set(
      [...(tx.meta.preTokenBalances ?? []), ...(tx.meta.postTokenBalances ?? [])].map((b) => keys[b.accountIndex]?.pubkey),
    );
    const takers = new Set<string>();
    keys.forEach((k, j) => {
      if (j === i || tokenAccounts.has(k.pubkey)) return;
      if ((tx.meta!.postBalances[j] ?? 0) > (tx.meta!.preBalances[j] ?? 0)) takers.add(k.pubkey);
    });
    for (const t of tokens) if (t.owner !== canary && t.delta > 0n) takers.add(t.owner);
    return {
      kind: 'used',
      takers: [...takers],
      solOut: (lamports < 0n ? -lamports : 0n).toString(),
      tokensOut: mine.filter((t) => t.delta < 0n).map((t) => ({ mint: t.mint, amount: (-t.delta).toString(), decimals: t.decimals })),
      solIn: '0',
      failed,
    };
  }
  if (!failed && (lamports > 0n || mine.some((t) => t.delta > 0n))) {
    return { ...none, kind: 'visit', solIn: (lamports > 0n ? lamports : 0n).toString() };
  }
  return none;
}
