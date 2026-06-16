"""Exchange API clients using public REST endpoints — no API keys required."""

import requests
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Optional

EXCHANGES = {
    "binance": {
        "base_url": "https://api.binance.com",
        "fee": 0.001,  # 0.1%
    },
    "coinbase": {
        "base_url": "https://api.coinbase.com/v2",
        "fee": 0.006,  # 0.6%
    },
    "kraken": {
        "base_url": "https://api.kraken.com/0/public",
        "fee": 0.0026,  # 0.26%
    },
    "bitfinex": {
        "base_url": "https://api-pub.bitfinex.com/v2",
        "fee": 0.002,  # 0.2%
    },
}

TIMEOUT = 5  # seconds


def get_binance_price(symbol: str) -> float:
    """Fetch spot price from Binance public API."""
    url = f"https://api.binance.com/api/v3/ticker/price?symbol={symbol}USDT"
    response = requests.get(url, timeout=TIMEOUT)
    response.raise_for_status()
    data = response.json()
    return float(data["price"])


def get_coinbase_price(symbol: str) -> float:
    """Fetch spot price from Coinbase public API."""
    url = f"https://api.coinbase.com/v2/prices/{symbol}-USD/spot"
    response = requests.get(url, timeout=TIMEOUT)
    response.raise_for_status()
    data = response.json()
    return float(data["data"]["amount"])


def get_kraken_price(symbol: str) -> float:
    """Fetch spot price from Kraken public API."""
    # Kraken uses XBT for Bitcoin
    kraken_symbol = "XBT" if symbol == "BTC" else symbol
    url = f"https://api.kraken.com/0/public/Ticker?pair={kraken_symbol}USD"
    response = requests.get(url, timeout=TIMEOUT)
    response.raise_for_status()
    data = response.json()
    if data.get("error"):
        raise ValueError(f"Kraken error: {data['error']}")
    result = data["result"]
    first_key = next(iter(result))
    return float(result[first_key]["c"][0])


def get_bitfinex_price(symbol: str) -> float:
    """Fetch spot price from Bitfinex public API."""
    url = f"https://api-pub.bitfinex.com/v2/ticker/t{symbol}USD"
    response = requests.get(url, timeout=TIMEOUT)
    response.raise_for_status()
    data = response.json()
    # data[6] is the last price
    return float(data[6])


def fetch_all_prices(symbol: str) -> dict:
    """
    Fetch prices from all exchanges in parallel.
    Returns dict {exchange_name: price | None}
    None is returned for any exchange that fails or times out.
    """
    fetchers = {
        "binance": lambda: get_binance_price(symbol),
        "coinbase": lambda: get_coinbase_price(symbol),
        "kraken": lambda: get_kraken_price(symbol),
        "bitfinex": lambda: get_bitfinex_price(symbol),
    }

    results = {exchange: None for exchange in fetchers}

    with ThreadPoolExecutor(max_workers=4) as executor:
        future_to_exchange = {
            executor.submit(fn): exchange for exchange, fn in fetchers.items()
        }
        for future in as_completed(future_to_exchange, timeout=TIMEOUT + 1):
            exchange = future_to_exchange[future]
            try:
                results[exchange] = future.result()
            except Exception:
                results[exchange] = None

    return results
