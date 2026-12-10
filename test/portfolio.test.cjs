const test = require('node:test');
const assert = require('node:assert/strict');
const { Stock, Portfolio } = require('../dist/index.js');

const meta = new Stock('META', 100);
const old = new Stock('OLD', 100);
const aapl = new Stock('AAPL', 200);
const targets = [{ ticker: 'META', weight: 0.4 }, { ticker: 'AAPL', weight: 0.6 }];

test('sells removed holdings and buys a new target using fractional shares without mutation', () => {
  const holdings = [{ stock: meta, quantity: 10 }, { stock: old, quantity: 5 }];
  const portfolio = new Portfolio(holdings, targets, [aapl]);
  assert.deepEqual(portfolio.rebalance(), [
    { ticker: 'META', action: 'sell', quantity: 4 },
    { ticker: 'OLD', action: 'sell', quantity: 5 },
    { ticker: 'AAPL', action: 'buy', quantity: 4.5 },
  ]);
  assert.deepEqual(holdings.map(h => h.quantity), [10, 5]);
  assert.deepEqual(portfolio.rebalance(), portfolio.rebalance());
});

test('returns no trades for balanced and zero-value portfolios', () => {
  assert.deepEqual(new Portfolio([{ stock: meta, quantity: 6 }, { stock: aapl, quantity: 4.5 }], targets, []).rebalance(), []);
  assert.deepEqual(new Portfolio([], [{ ticker: 'NEW', weight: 1 }], []).rebalance(), []);
});

test('accepts small weight rounding differences and ignores insignificant value differences', () => {
  assert.deepEqual(new Portfolio([{ stock: meta, quantity: 1 }], [{ ticker: 'META', weight: 1 + 1e-13 }], []).rebalance(), []);
});

test('rejects invalid weights, quantities and duplicates', () => {
  for (const weight of [-0.1, NaN, Infinity, 0.9]) {
    assert.throws(() => new Portfolio([], [{ ticker: 'META', weight }], []).rebalance(), /weight/i);
  }
  for (const quantity of [-1, NaN, Infinity]) {
    assert.throws(() => new Portfolio([{ stock: meta, quantity }], [{ ticker: 'META', weight: 1 }], []).rebalance(), /quantity/i);
  }
  assert.throws(() => new Portfolio([], [{ ticker: 'X', weight: 0.5 }, { ticker: 'X', weight: 0.5 }], []).rebalance(), /Duplicate allocation/);
  assert.throws(() => new Portfolio([{ stock: meta, quantity: 1 }, { stock: meta, quantity: 1 }], [{ ticker: 'META', weight: 1 }], []).rebalance(), /Duplicate holding/);
  assert.throws(() => new Portfolio([], [{ ticker: 'META', weight: 1 }], [meta, meta]).rebalance(), /Duplicate stock/);
});

test('rejects missing, invalid and inconsistent necessary prices', () => {
  assert.throws(() => new Portfolio([{ stock: meta, quantity: 1 }], [{ ticker: 'NEW', weight: 1 }], []).rebalance(), /price for NEW/);
  for (const price of [0, -1, NaN, Infinity]) {
    assert.throws(() => new Portfolio([{ stock: new Stock('BAD', price), quantity: 1 }], [{ ticker: 'BAD', weight: 1 }], []).rebalance(), /price for BAD/);
    assert.throws(() => new Portfolio([{ stock: meta, quantity: 1 }], [{ ticker: 'BAD', weight: 1 }], [new Stock('BAD', price)]).rebalance(), /price for BAD/);
  }
  assert.throws(() => new Portfolio([{ stock: meta, quantity: 1 }], [{ ticker: 'META', weight: 1 }], [new Stock('META', 101)]).rebalance(), /Inconsistent prices for META/);
});

test('META/AAPL trades use their different prices and preserve the original positions', () => {
  const holdings = [{ stock: meta, quantity: 10 }, { stock: aapl, quantity: 5 }];
  const snapshot = holdings.map(h => ({ ...h }));
  const trades = new Portfolio(holdings, targets, []).rebalance();
  assert.deepEqual(trades, [
    { ticker: 'META', action: 'sell', quantity: 2 },
    { ticker: 'AAPL', action: 'buy', quantity: 1 },
  ]);
  assert.deepEqual(holdings, snapshot);
  const prices = { META: 100, AAPL: 200 };
  const purchases = trades.filter(t => t.action === 'buy').reduce((sum, t) => sum + t.quantity * prices[t.ticker], 0);
  const sales = trades.filter(t => t.action === 'sell').reduce((sum, t) => sum + t.quantity * prices[t.ticker], 0);
  assert.ok(Math.abs(purchases - sales) <= 2000 * 1e-12);
});

test('a removed stock is fully sold and a new target is bought at its own price', () => {
  const holdings = [{ stock: old, quantity: 3 }];
  assert.deepEqual(new Portfolio(holdings, [{ ticker: 'AAPL', weight: 1 }], [aapl]).rebalance(), [
    { ticker: 'OLD', action: 'sell', quantity: 3 },
    { ticker: 'AAPL', action: 'buy', quantity: 1.5 },
  ]);
});

test('accepted weight rounding cannot create or require money', () => {
  const holdings = [{ stock: meta, quantity: 10 }];
  const weights = [{ ticker: 'META', weight: 0.4 }, { ticker: 'AAPL', weight: 0.6000000005 }];
  const trades = new Portfolio(holdings, weights, [aapl]).rebalance();
  const sales = trades.filter(t => t.action === 'sell').reduce((sum, t) => sum + t.quantity * (t.ticker === 'META' ? 100 : 200), 0);
  const purchases = trades.filter(t => t.action === 'buy').reduce((sum, t) => sum + t.quantity * (t.ticker === 'META' ? 100 : 200), 0);
  assert.ok(Math.abs(purchases - sales) <= 1000 * 1e-12, `purchases=${purchases}, sales=${sales}`);
});
