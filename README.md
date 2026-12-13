# TailRadar — Solana Long-Tail Agent

**Everyone fights over the top 100 coins. The other 51 million tokens are the long tail — and that's where Solana moves first.**

TailRadar scans **250 Solana-ecosystem tokens** from the CoinGecko API, computes a transparent **Tail Score (0–100)** for each one, and publishes the result two ways:

1. A **leaderboard for humans** — filters (momentum, volume spike, far from ATH, trending), search, and a per-token detail card with the full score breakdown.
2. An **Agent Brief for AI agents** — one click produces structured JSON (top movers, scores, reasons, verification links) that any agent can ingest. `agent.json` and `llms.txt` in this repo describe how agents should use TailRadar.

Built for the **Long Tail Hackathon** (CoinGecko API × Superteam, Solana), **AI Agents track**.

![TailRadar](screenshot.png)

## The problem

CoinGecko tracks tens of millions of tokens. Humans and agents alike stare at the top 100 by market cap, because scanning the tail manually is impossible and raw price lists don't explain *why* a token deserves attention. Small Solana tokens regularly turn over their entire market cap in a day while nobody is watching — and when people do notice, symbol spoofing makes it dangerous to act without verification links.

## The solution

A zero-build, single-page radar:

- **Live data** from CoinGecko `/coins/markets?category=solana-ecosystem` (250 tokens, 24h/7d/30d changes) plus `/search/trending`.
- **Transparent Tail Score** — every point is documented below and shown per token. No black box.
- **Stablecoins and wrapped majors excluded** automatically (USDT, USDC, wSOL, cbBTC…) — they are not long-tail opportunities.
- **Agent-native output** — the Agent Brief JSON includes the formula, the top 15 movers with reasons, and Solscan verification links.
- **Never blank** — results cache for 10 minutes; if the CoinGecko API rate-limits, a bundled snapshot (`snapshot.js`) renders instead, clearly labelled with its capture time.

## Tail Score formula (0–100)

| Component | Points | How |
|---|---|---|
| Momentum 24h | 0–20 | 24h change mapped from −10% → 0 to +30% → 20 |
| Momentum 7d | 0–15 | 7d change mapped from −20% → 0 to +60% → 15 |
| Volume / market cap | 0–25 | Log-scaled turnover ratio — the core long-tail signal |
| Distance from ATH | 0–15 | Sweet spot ≈ −70% from ATH: room to run, not dead |
| Long-tail rank bonus | 0–10 | Rank >500: 10 · >200: 8 · >100: 6 · unranked: 8 |
| Liquidity | 0–10 | Log-scaled absolute 24h volume |
| Trending | 0–5 | On CoinGecko trending right now |

## Role of the CoinGecko API

CoinGecko is the sole data source and the heart of the product:

- `GET /api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=250&price_change_percentage=24h,7d,30d` — the 250-token Solana universe with price, market cap, volume, rank, ATH distance and multi-window changes. The `solana-ecosystem` category is what makes a true long-tail scan possible in one call.
- `GET /api/v3/search/trending` — the trending bonus signal.

Without CoinGecko's category coverage of the tail, this radar would need dozens of DEX indexers stitched together.

## How it uses Solana

Every token ranked lives in the **Solana ecosystem**. TailRadar is the discovery layer *before* the trade: detail cards link to **Solscan search** (verify the mint — long-tail symbols are easy to spoof) and the CoinGecko coin page, so the next step is a safe swap on Jupiter or another Solana DEX. The Agent Brief carries the same verification links so agents never act on an unverified symbol.

## Run it

No build step, no dependencies:

```bash
git clone https://github.com/Rian0net/tailradar-solana.git
cd tailradar-solana
python3 -m http.server 8000   # or just open index.html
# open http://localhost:8000
```

## For AI agents

- `agent.json` — machine-readable capability description.
- `llms.txt` — plain-text instructions for LLM agents.
- In the app: **Generate Agent Brief** → copy or download the JSON.

## Disclaimer

Attention/momentum ranking only — **not financial advice**. Long-tail tokens are illiquid and can go to zero. Always verify mint addresses before trading.

## License

MIT
