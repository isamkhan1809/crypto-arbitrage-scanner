"""Arbitrage opportunity detection and profit calculation."""

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Optional
import itertools


@dataclass
class ArbitrageOpportunity:
    symbol: str
    buy_exchange: str
    sell_exchange: str
    buy_price: float
    sell_price: float
    gross_spread_pct: float
    buy_fee_pct: float
    sell_fee_pct: float
    net_profit_pct: float
    profit_per_1000_usd: float
    timestamp: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    def to_dict(self) -> dict:
        return {
            "symbol": self.symbol,
            "buy_exchange": self.buy_exchange,
            "sell_exchange": self.sell_exchange,
            "buy_price": self.buy_price,
            "sell_price": self.sell_price,
            "gross_spread_pct": round(self.gross_spread_pct, 4),
            "buy_fee_pct": round(self.buy_fee_pct, 4),
            "sell_fee_pct": round(self.sell_fee_pct, 4),
            "net_profit_pct": round(self.net_profit_pct, 4),
            "profit_per_1000_usd": round(self.profit_per_1000_usd, 4),
            "timestamp": self.timestamp,
        }


def calculate_profit(
    buy_price: float,
    sell_price: float,
    buy_fee: float,
    sell_fee: float,
    investment_usd: float = 1000.0,
) -> dict:
    """
    Calculate detailed profit metrics for an arbitrage trade.

    Args:
        buy_price: Price to buy the asset
        sell_price: Price to sell the asset
        buy_fee: Fee fraction for buying (e.g., 0.001 for 0.1%)
        sell_fee: Fee fraction for selling
        investment_usd: Starting capital in USD

    Returns:
        dict with coins_bought, revenue, profit, profit_pct
    """
    coins_bought = investment_usd * (1 - buy_fee) / buy_price
    revenue = coins_bought * sell_price * (1 - sell_fee)
    profit = revenue - investment_usd
    profit_pct = (profit / investment_usd) * 100

    return {
        "coins_bought": coins_bought,
        "revenue": round(revenue, 4),
        "profit": round(profit, 4),
        "profit_pct": round(profit_pct, 4),
    }


def find_opportunities(
    prices: dict,
    symbol: str,
    fees: dict,
) -> list:
    """
    Find arbitrage opportunities across all exchange pairs.

    Args:
        prices: {exchange_name: price | None}
        symbol: Trading symbol (e.g., "BTC")
        fees: {exchange_name: fee_fraction}

    Returns:
        List of ArbitrageOpportunity sorted by net_profit_pct descending
    """
    # Filter out None prices
    valid_prices = {ex: p for ex, p in prices.items() if p is not None}

    if len(valid_prices) < 2:
        return []

    opportunities = []
    exchanges = list(valid_prices.keys())

    for buy_exchange, sell_exchange in itertools.permutations(exchanges, 2):
        buy_price = valid_prices[buy_exchange]
        sell_price = valid_prices[sell_exchange]

        if buy_price <= 0 or sell_price <= 0:
            continue

        buy_fee = fees.get(buy_exchange, 0.001)
        sell_fee = fees.get(sell_exchange, 0.001)

        gross_spread = (sell_price - buy_price) / buy_price * 100
        net_profit = gross_spread - buy_fee * 100 - sell_fee * 100

        # Only include meaningful opportunities after fees
        if net_profit > 0.1:
            profit_calc = calculate_profit(buy_price, sell_price, buy_fee, sell_fee, 1000)
            opportunity = ArbitrageOpportunity(
                symbol=symbol,
                buy_exchange=buy_exchange,
                sell_exchange=sell_exchange,
                buy_price=buy_price,
                sell_price=sell_price,
                gross_spread_pct=gross_spread,
                buy_fee_pct=buy_fee * 100,
                sell_fee_pct=sell_fee * 100,
                net_profit_pct=net_profit,
                profit_per_1000_usd=profit_calc["profit"],
            )
            opportunities.append(opportunity)

    opportunities.sort(key=lambda o: o.net_profit_pct, reverse=True)
    return opportunities
