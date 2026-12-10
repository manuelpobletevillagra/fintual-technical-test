/** A stock and its last available price, supplied by the caller. */
export class Stock {
  constructor(public readonly ticker: string, private readonly price: number) {
    if (!ticker.trim()) throw new Error("Ticker must not be empty");
  }

  currentPrice(): number {
    return this.price;
  }
}

export type Holding = { stock: Stock; quantity: number };
export type Allocation = { ticker: string; weight: number };
export type Trade = { ticker: string; action: "buy" | "sell"; quantity: number };

const WEIGHT_TOLERANCE = 1e-9;
const VALUE_TOLERANCE = 1e-12;

/** Calculates proposed trades without executing them or changing the holdings. */
export class Portfolio {
  constructor(
    private readonly holdings: readonly Holding[],
    private readonly allocations: readonly Allocation[],
    private readonly stocks: readonly Stock[],
  ) {}

  rebalance(): Trade[] {
    const weights = new Map<string, number>();
    let weightSum = 0;
    for (const { ticker, weight } of this.allocations) {
      if (!ticker.trim()) throw new Error("Ticker must not be empty");
      if (weights.has(ticker)) throw new Error(`Duplicate allocation for ${ticker}`);
      if (!Number.isFinite(weight) || weight < 0) throw new Error(`Invalid weight for ${ticker}`);
      weights.set(ticker, weight);
      weightSum += weight;
    }
    if (!Number.isFinite(weightSum) || Math.abs(weightSum - 1) > WEIGHT_TOLERANCE) {
      throw new Error("Allocation weights must sum to 1");
    }

    const prices = new Map<string, number>();
    for (const stock of this.stocks) {
      if (prices.has(stock.ticker)) throw new Error(`Duplicate stock for ${stock.ticker}`);
      prices.set(stock.ticker, stock.currentPrice());
    }

    const quantities = new Map<string, number>();
    let total = 0;
    for (const { stock, quantity } of this.holdings) {
      const ticker = stock.ticker;
      if (quantities.has(ticker)) throw new Error(`Duplicate holding for ${ticker}`);
      if (!Number.isFinite(quantity) || quantity < 0) throw new Error(`Invalid quantity for ${ticker}`);
      quantities.set(ticker, quantity);
      const price = stock.currentPrice();
      if (prices.has(ticker) && prices.get(ticker) !== price) {
        throw new Error(`Inconsistent prices for ${ticker}`);
      }
      prices.set(ticker, price);
      if (quantity > 0) {
        this.requirePrice(prices, ticker);
        total += quantity * price;
      }
    }
    if (!Number.isFinite(total)) throw new Error("Portfolio value must be finite");
    if (total === 0) return [];

    const trades: Trade[] = [];
    // Include both sets: removed holdings have zero target weight, and new targets
    // have zero current quantity. Sales fund purchases at the supplied prices.
    const tickers = new Set([...quantities.keys(), ...weights.keys()]);
    for (const ticker of tickers) {
      const quantity = quantities.get(ticker) ?? 0;
      // Accepted rounding error must not create or consume cash.
      const weight = (weights.get(ticker) ?? 0) / weightSum;
      if (quantity === 0 && weight === 0) continue;
      const price = this.requirePrice(prices, ticker);
      const difference = total * weight - quantity * price;
      if (Math.abs(difference) <= total * VALUE_TOLERANCE) continue;
      trades.push({ ticker, action: difference > 0 ? "buy" : "sell", quantity: Math.abs(difference) / price });
    }
    return trades;
  }

  private requirePrice(prices: Map<string, number>, ticker: string): number {
    const price = prices.get(ticker);
    if (price === undefined || !Number.isFinite(price) || price <= 0) {
      throw new Error(`Missing or invalid price for ${ticker}`);
    }
    return price;
  }
}
