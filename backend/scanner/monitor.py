"""Background price polling loop and state management."""

import asyncio
import logging
from datetime import datetime, timezone
from typing import Optional

from scanner.exchanges import fetch_all_prices, EXCHANGES
from scanner.arbitrage import find_opportunities

logger = logging.getLogger(__name__)

TRACKED_SYMBOLS = ["BTC", "ETH", "BNB", "SOL", "ADA", "XRP", "DOGE", "AVAX"]
POLL_INTERVAL = 5  # seconds


class PriceMonitor:
    def __init__(self):
        self.latest_prices: dict = {}
        self.latest_opportunities: list = []
        self.last_updated: Optional[str] = None
        self._running = False
        self._fees = {exchange: config["fee"] for exchange, config in EXCHANGES.items()}

    def get_snapshot(self) -> dict:
        """Return current state snapshot."""
        return {
            "prices": self.latest_prices,
            "opportunities": [opp.to_dict() for opp in self.latest_opportunities],
            "last_updated": self.last_updated,
            "symbols_tracked": TRACKED_SYMBOLS,
        }

    def _fetch_symbol(self, symbol: str) -> tuple[str, dict]:
        """Synchronously fetch prices for a single symbol."""
        try:
            prices = fetch_all_prices(symbol)
            return symbol, prices
        except Exception as e:
            logger.error(f"Error fetching {symbol}: {e}")
            return symbol, {ex: None for ex in EXCHANGES}

    async def _poll_once(self):
        """Single poll cycle: fetch all symbols in parallel threads."""
        loop = asyncio.get_event_loop()

        # Run all symbol fetches concurrently via thread pool
        tasks = [
            loop.run_in_executor(None, self._fetch_symbol, symbol)
            for symbol in TRACKED_SYMBOLS
        ]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        new_prices = {}
        all_opportunities = []

        for result in results:
            if isinstance(result, Exception):
                logger.error(f"Poll task error: {result}")
                continue
            symbol, prices = result
            new_prices[symbol] = prices

            # Find opportunities for this symbol
            opps = find_opportunities(prices, symbol, self._fees)
            all_opportunities.extend(opps)

        # Sort all opportunities across symbols by net profit descending
        all_opportunities.sort(key=lambda o: o.net_profit_pct, reverse=True)

        self.latest_prices = new_prices
        self.latest_opportunities = all_opportunities
        self.last_updated = datetime.now(timezone.utc).isoformat()

        if all_opportunities:
            logger.info(
                f"Found {len(all_opportunities)} opportunity(ies). "
                f"Best: {all_opportunities[0].symbol} "
                f"{all_opportunities[0].buy_exchange} -> {all_opportunities[0].sell_exchange} "
                f"({all_opportunities[0].net_profit_pct:.4f}%)"
            )

    async def start(self):
        """Start the async polling loop."""
        self._running = True
        logger.info(f"PriceMonitor starting. Tracking: {TRACKED_SYMBOLS}")
        while self._running:
            try:
                await self._poll_once()
            except Exception as e:
                logger.error(f"Poll cycle error: {e}")
            await asyncio.sleep(POLL_INTERVAL)

    def stop(self):
        self._running = False
