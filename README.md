<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=200&section=header&text=Crypto%20Arbitrage%20Scanner&fontSize=40&fontColor=fff&animation=twinkling&desc=Real-Time%20Price%20Monitoring%20%7C%20Multi-Exchange%20%7C%20Profit%20Calculator&descAlignY=62&descSize=16" width="100%" />

<br/>

[![Typing SVG](https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=18&pause=1000&color=9333EA&center=true&vCenter=true&width=600&lines=Crypto+Arbitrage+Scanner;Binance+%7C+Coinbase+%7C+Kraken+%7C+Bitfinex;Real-Time+WebSocket+Updates+%7C+Fee-Adjusted+Profit;FastAPI+Backend+%7C+React+Live+Dashboard)](https://git.io/typing-svg)

<br/>

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![WebSocket](https://img.shields.io/badge/WebSocket-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-9333EA?style=for-the-badge)

</div>

---

## What Is This?

A full-stack real-time crypto arbitrage scanner that monitors prices for the same asset across **4 major exchanges** simultaneously — Binance, Coinbase, Kraken, and Bitfinex — and automatically detects profitable trade routes after accounting for each exchange's trading fees.

All data is streamed live to a React dashboard via WebSocket, refreshed every 5 seconds.

---

## Features

- **Multi-Exchange Price Feed** — Binance, Coinbase, Kraken, Bitfinex via public REST APIs (no API keys needed)
- **Fee-Adjusted Profit Calculation** — gross spread minus buy + sell fees = real net profit
- **8 Tracked Symbols** — BTC, ETH, BNB, SOL, ADA, XRP, DOGE, AVAX
- **WebSocket Live Dashboard** — React frontend updates in real time via `/ws` endpoint
- **Opportunity Flash Animations** — new arbitrage rows flash green when they appear
- **Profit Calculator** — click any opportunity row, enter investment amount, see exact profit
- **Dark Theme UI** — exchange cards, sortable opportunity table, stats bar
- **No API Keys Required** — 100% public endpoints

---

## Architecture

```
crypto-arbitrage-scanner/
├── backend/
│   ├── main.py                  # FastAPI app + WebSocket
│   ├── scanner/
│   │   ├── exchanges.py         # Exchange API clients (parallel fetch)
│   │   ├── arbitrage.py         # Opportunity detection + profit calc
│   │   └── monitor.py           # Background price polling loop (5s)
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx              # Live dashboard, WebSocket client
        └── App.css              # Dark theme styles
```

### How It Works

1. `PriceMonitor` runs as a background asyncio task on startup
2. Every 5 seconds it fetches prices for all 8 symbols across 4 exchanges in parallel threads
3. `find_opportunities()` checks all (buy, sell) exchange pairs — includes only opportunities with `net_profit > 0.1%` after fees
4. FastAPI pushes the snapshot via WebSocket `/ws`
5. React receives the update, flashes new rows, recalculates profit in the calculator

### Fee Structure

| Exchange  | Trading Fee |
|-----------|------------|
| Binance   | 0.10%      |
| Coinbase  | 0.60%      |
| Kraken    | 0.26%      |
| Bitfinex  | 0.20%      |

---

## Installation

### Prerequisites

- Python 3.11+
- Node.js 18+

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## API Endpoints

| Method    | Path              | Description                                 |
|-----------|-------------------|---------------------------------------------|
| GET       | `/snapshot`       | Full state: prices + opportunities          |
| GET       | `/prices/{symbol}`| Exchange prices for a single symbol         |
| GET       | `/opportunities`  | All current arbitrage opportunities         |
| WebSocket | `/ws`             | Live push every 5 seconds                   |

### Example Response — `/opportunities`

```json
{
  "opportunities": [
    {
      "symbol": "BTC",
      "buy_exchange": "binance",
      "sell_exchange": "coinbase",
      "buy_price": 67420.50,
      "sell_price": 67891.00,
      "gross_spread_pct": 0.6978,
      "buy_fee_pct": 0.1,
      "sell_fee_pct": 0.6,
      "net_profit_pct": -0.0022,
      "profit_per_1000_usd": -0.22,
      "timestamp": "2024-11-01T14:23:01.123456+00:00"
    }
  ],
  "count": 1,
  "last_updated": "2024-11-01T14:23:01.123456+00:00"
}
```

---

## Profit Calculation Logic

```
coins_bought = investment_usd × (1 − buy_fee) / buy_price
revenue      = coins_bought × sell_price × (1 − sell_fee)
profit       = revenue − investment_usd
net_profit%  = gross_spread% − buy_fee% − sell_fee%
```

Only opportunities where `net_profit_pct > 0.1%` are shown to filter out noise.

---

## Usage

1. Start the backend (`uvicorn main:app --reload`)
2. Start the frontend (`npm run dev`)
3. Select a symbol tab (BTC, ETH, SOL…) to view exchange prices
4. Watch the Opportunities table for highlighted arbitrage routes
5. Click any opportunity row to open the Profit Calculator
6. Enter your investment amount to see exact profit projection

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=100&section=footer" width="100%" />
</div>
