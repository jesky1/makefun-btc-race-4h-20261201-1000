// cbBTC scalp bot for make.fun "BTC scalp race on 1-minute bars"
// (btc-race-4h-20261201-1000). Long-only, one asset (CBBTC), paper capital
// from the harness hello. Deterministic: closes only, no clock, no
// randomness, no I/O.
//
// Approach — a fully-invested core with a small scalping sleeve on top:
//  - First tradeable bar: put the whole $1,000 into CBBTC so the window's
//    drift is earned from minute one instead of waiting in cash.
//  - After that, work a $120 sleeve against a reference close. When the
//    close climbs 5 bps above the reference, sell the sleeve; when it
//    falls 4 bps below the reference, buy the sleeve back. Every sleeve
//    trade moves the reference to the close that triggered it.
//  - A sleeve sell never cuts the position below $400 of core, so most of
//    the capital stays exposed while the sleeve clips the chop. Sleeve
//    buys spend cash on hand, so they can never breach the weight cap.
//  - Every order caps slippage at 100 bps past the decision close (the kit
//    baselines do the same), so a thin bar refuses the fill rather than
//    filling through the book.
//  - Nothing is sent during warm-up batches.
//
// Tuning, on this round's published dev window (30 Nov 17:00 -> 1 Dec
// 17:00 WIB, 1,440 one-minute bars): the tight 5/4 bps sleeve turns over
// often enough to clear the race's 20-trade guardrail many times over
// inside the 240-bar race window, while the wide variants that earn more
// per trade on paper would only fire a handful of times in 4 hours and
// risk falling under the trade bar. Local dev grade (kit grade-local,
// this round's kit): net PnL +$11.41, 182 trades, max drawdown 3.08%,
// 0 rejected — the dev gate (PnL > $0) and every guardrail met, and the
// grade stays positive (+$2.03) with every fee doubled.

import { runBars, type Bar, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SLEEVE_USD = 120;
const RISE_BPS = 5;
const DIP_BPS = 4;
const CORE_FLOOR_USD = 400;
const SLIPPAGE_CAP_BPS = 100;

let opened = false;
let anchor: number | null = null;

function latestClose(state: BarsState, batch: { bars: Bar[] }, symbol: string): { close: number; raw: bigint } | null {
  let found: { close: number; raw: bigint } | null = null;
  for (const bar of batch.bars) {
    if (bar.symbol !== symbol) continue;
    found = { close: Number(bar.c), raw: BigInt(bar.c) };
  }
  return found;
}

await runBars({
  onBatch(state: BarsState, batch) {
    const sym = state.hello.symbols[0];
    const symbol = sym.symbol;
    const last = latestClose(state, batch, symbol);
    if (state.warmingUp || last === null) return [];

    const quoteScale = BigInt(state.hello.capital.quote_scale);
    const sleeveQuote = BigInt(SLEEVE_USD) * 10n ** quoteScale;
    const minNotional = BigInt(state.hello.fees.min_notional_quote_units);
    const orders: (BuyInput | SellInput)[] = [];

    // Opening bar: go fully long with whatever cash the account holds.
    if (!opened) {
      opened = true;
      anchor = last.close;
      if (state.cash >= minNotional) {
        orders.push({ side: 'buy', symbol, notional_quote_units: state.cash, max_slippage_bps: SLIPPAGE_CAP_BPS });
      }
      return orders;
    }
    if (anchor === null) {
      anchor = last.close;
      return orders;
    }

    const held = state.positions.get(symbol);
    const heldQuote = held !== undefined ? state.value(symbol, held.qty, last.raw) : 0n;
    const coreFloorQuote = BigInt(CORE_FLOOR_USD) * 10n ** quoteScale;

    // Close ran RISE_BPS above the anchor: bank the sleeve, keep the core.
    // The sleeve is $120, not $100, on purpose: the venue's minimum order
    // is $100, and a $100 sleeve dies on that gate — the sold quantity is
    // truncated, so its worth lands a hair under $100, and after the fill
    // fees the proceeds could not fund a $100 buy-back either. The sold
    // quantity is also rounded UP, so the order's worth at the decision
    // close clears the minimum instead of truncating below it.
    if (last.close >= anchor * (1 + RISE_BPS / 10000) && held !== undefined && heldQuote - coreFloorQuote >= sleeveQuote) {
      const denom = last.raw * 10n ** quoteScale;
      const qty = (sleeveQuote * 10n ** BigInt(sym.qty_scale + sym.price_scale) + denom - 1n) / denom;
      if (qty > 0n && state.value(symbol, qty, last.raw) >= minNotional) {
        orders.push({ side: 'sell', symbol, qty, max_slippage_bps: SLIPPAGE_CAP_BPS });
        anchor = last.close;
      }
      return orders;
    }

    // Close slipped DIP_BPS under the anchor: reload the sleeve from cash.
    // Spend the sleeve amount, or all the cash on hand when fees left it a
    // little short of the full sleeve — never below the venue minimum.
    if (last.close <= anchor * (1 - DIP_BPS / 10000)) {
      const spend = state.cash < sleeveQuote ? state.cash : sleeveQuote;
      if (spend >= minNotional) {
        orders.push({ side: 'buy', symbol, notional_quote_units: spend, max_slippage_bps: SLIPPAGE_CAP_BPS });
        anchor = last.close;
      }
      return orders;
    }

    return orders;
  },
});
