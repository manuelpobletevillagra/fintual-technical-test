# Portfolio rebalance

A small TypeScript module that proposes trades to reach a target stock allocation.

## Setup and tests

Requires Node.js 20 or later and npm.

```sh
npm install
npm run build
npm test
```

`npm run build` compiles the module to `dist/`. `npm test` also builds it before running the tests.

## Example

After building, save the following as `example.cjs` in the project root and run `node example.cjs`:

```js
const { Portfolio, Stock } = require("./dist/index.js");

const meta = new Stock("META", 100);
const old = new Stock("OLD", 100);
const aapl = new Stock("AAPL", 200);

const portfolio = new Portfolio(
  [{ stock: meta, quantity: 10 }, { stock: old, quantity: 5 }],
  [{ ticker: "META", weight: 0.4 }, { ticker: "AAPL", weight: 0.6 }],
  [aapl],
);
console.log(portfolio.rebalance());
```

Output:

```text
[
  { ticker: 'META', action: 'sell', quantity: 4 },
  { ticker: 'OLD', action: 'sell', quantity: 5 },
  { ticker: 'AAPL', action: 'buy', quantity: 4.5 }
]
```

The portfolio is worth 1,500, so its target values are 600 for META and 900 for AAPL. OLD is sold because it has no target allocation. Each trade is the difference between target and current value divided by the stock price. `rebalance()` returns suggestions without changing holdings or executing trades.

## Decisions and precision

- The caller supplies the latest price when constructing each `Stock`. Holdings carry their own stocks; provide stocks for new targets in the third constructor argument. Required prices must be finite and positive. Missing, invalid or conflicting prices cause an error.
- Fractional shares are allowed. There are no cash contributions, commissions or taxes. A zero-value portfolio returns no trades.
- Weights must be finite, nonnegative and sum to 1 within `1e-9`. Accepted weights are normalized to sum to 1. Quantities must be finite and nonnegative; tickers are case-sensitive, nonempty and unique within each input collection.
- JavaScript floating-point arithmetic is used. Differences no greater than `1e-12` of the total portfolio value are omitted; omitting multiple small trades can leave a small residual.

## AI assistance

AI was used to discuss the design, implement the solution and review it. Full conversation: [conversation URL to be added](https://chatgpt.com/s/cx_6b19f14107108191ba5de43491bac6b6).
