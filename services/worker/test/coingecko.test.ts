import { describe, expect, it } from 'vitest';

import { check, ROUTES } from '../src/coingecko';

const A = '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1';

describe('CoinGecko proxy allowlist', () => {
  it('allows exactly six paths', () => {
    expect(ROUTES.map((r) => r.name)).toEqual(['wallet_balances', 'wallet_transfers', 'wallet_trades', 'token_info', 'token_price', 'pool']);
  });

  it('accepts the evacuation plan call and strips the local "fresh" flag', () => {
    const r = check(`onchain/wallets/${A}/balances`, new URLSearchParams('networks=solana&fresh=1'));
    expect(r.route.name).toBe('wallet_balances');
    expect(r.query).toBe('networks=solana');
    expect(r.fresh).toBe(true);
  });

  it('refuses other networks, other paths and unknown parameters', () => {
    expect(() => check(`onchain/wallets/${A}/balances`, new URLSearchParams('networks=eth'))).toThrow('networks');
    expect(() => check(`onchain/wallets/${A}/balances`, new URLSearchParams(''))).toThrow('Missing networks');
    expect(() => check('coins/markets', new URLSearchParams())).toThrow('Not an allowed');
    expect(() => check(`onchain/networks/eth/wallets/${A}/transfers`, new URLSearchParams())).toThrow('Not an allowed');
    expect(() => check(`onchain/networks/solana/wallets/${A}/transfers`, new URLSearchParams('x_cg_pro_api_key=1'))).toThrow('not allowed');
  });
});
