"""FastAPI app with REST endpoints and WebSocket for real-time updates."""

import asyncio
import json
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from scanner.monitor import PriceMonitor
from scanner.exchanges import fetch_all_prices, EXCHANGES
from scanner.arbitrage import find_opportunities

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

monitor = PriceMonitor()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Start background monitor on startup, stop on shutdown."""
    task = asyncio.create_task(monitor.start())
    logger.info("PriceMonitor background task started.")
    yield
    monitor.stop()
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
    logger.info("PriceMonitor stopped.")


app = FastAPI(
    title="Crypto Arbitrage Scanner",
    description="Real-time multi-exchange crypto arbitrage detection API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/snapshot")
async def get_snapshot():
    """Return current prices and opportunities for all tracked symbols."""
    return monitor.get_snapshot()


@app.get("/prices/{symbol}")
async def get_symbol_prices(symbol: str):
    """Return prices across all exchanges for a single symbol."""
    symbol = symbol.upper()
    snapshot = monitor.get_snapshot()
    prices = snapshot["prices"].get(symbol)

    if prices is None:
        # Fetch live if not yet in state
        loop = asyncio.get_event_loop()
        prices = await loop.run_in_executor(None, fetch_all_prices, symbol)

    return {
        "symbol": symbol,
        "prices": prices,
        "last_updated": snapshot["last_updated"],
    }


@app.get("/opportunities")
async def get_opportunities():
    """Return current arbitrage opportunities across all symbols."""
    snapshot = monitor.get_snapshot()
    return {
        "opportunities": snapshot["opportunities"],
        "count": len(snapshot["opportunities"]),
        "last_updated": snapshot["last_updated"],
    }


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint that pushes updated snapshots every 5 seconds."""
    await websocket.accept()
    logger.info(f"WebSocket client connected: {websocket.client}")
    try:
        while True:
            snapshot = monitor.get_snapshot()
            await websocket.send_text(json.dumps(snapshot))
            await asyncio.sleep(5)
    except WebSocketDisconnect:
        logger.info(f"WebSocket client disconnected: {websocket.client}")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        await websocket.close()
