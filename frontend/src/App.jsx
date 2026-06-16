import { useState, useEffect, useRef, useCallback } from 'react'

const SYMBOLS = ['BTC', 'ETH', 'BNB', 'SOL', 'ADA', 'XRP', 'DOGE', 'AVAX']

const EXCHANGE_META = {
  binance:  { logo: '🟡', fee: 0.1,  color: '#F0B90B' },
  coinbase: { logo: '🔵', fee: 0.6,  color: '#0052FF' },
  kraken:   { logo: '🟣', fee: 0.26, color: '#5741D9' },
  bitfinex: { logo: '🟢', fee: 0.2,  color: '#16B157' },
}

function formatPrice(price) {
  if (price == null) return null
  if (price >= 1000) return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  if (price >= 1) return `$${price.toFixed(4)}`
  return `$${price.toFixed(6)}`
}

function formatProfit(val) {
  if (val == null) return '—'
  return `${val >= 0 ? '+' : ''}${val.toFixed(4)}%`
}

// ===== Exchange Card =====
function ExchangeCard({ exchange, price }) {
  const meta = EXCHANGE_META[exchange] || { logo: '⚪', fee: 0.1, color: '#64748b' }
  const hasData = price != null

  return (
    <div className={`exchange-card ${!hasData ? 'no-data' : ''}`}>
      <div className="exchange-name">
        <span>{exchange.charAt(0).toUpperCase() + exchange.slice(1)}</span>
        <span className="exchange-logo">{meta.logo}</span>
      </div>
      {hasData ? (
        <div className="exchange-price">{formatPrice(price)}</div>
      ) : (
        <div className="exchange-price loading">Unavailable</div>
      )}
      <div className="exchange-fee">
        Trading fee <span className="fee-pill">{meta.fee}%</span>
      </div>
    </div>
  )
}

// ===== Opportunities Table =====
function OpportunitiesTable({ opportunities, onSelectOpportunity, selectedOpp }) {
  const prevOppIds = useRef(new Set())
  const [flashIds, setFlashIds] = useState(new Set())

  useEffect(() => {
    const currentIds = new Set(
      opportunities.map(o => `${o.symbol}-${o.buy_exchange}-${o.sell_exchange}`)
    )
    const newIds = [...currentIds].filter(id => !prevOppIds.current.has(id))
    if (newIds.length > 0) {
      setFlashIds(new Set(newIds))
      const timer = setTimeout(() => setFlashIds(new Set()), 1500)
      return () => clearTimeout(timer)
    }
    prevOppIds.current = currentIds
  }, [opportunities])

  if (opportunities.length === 0) {
    return (
      <div className="opportunities-container">
        <div className="opportunities-empty">
          <div className="empty-icon">🔍</div>
          <p>No arbitrage opportunities found above 0.1% net profit threshold.</p>
          <p style={{ marginTop: 6, fontSize: 12 }}>Scanning all {SYMBOLS.length} symbols across 4 exchanges…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="opportunities-container">
      <table className="opp-table">
        <thead>
          <tr>
            <th>Asset</th>
            <th>Route</th>
            <th>Buy Price</th>
            <th>Sell Price</th>
            <th>Gross Spread</th>
            <th>Fees</th>
            <th>Net Profit</th>
            <th>Profit / $1K</th>
          </tr>
        </thead>
        <tbody>
          {opportunities.map((opp) => {
            const id = `${opp.symbol}-${opp.buy_exchange}-${opp.sell_exchange}`
            const isSelected = selectedOpp && selectedOpp.symbol === opp.symbol &&
              selectedOpp.buy_exchange === opp.buy_exchange &&
              selectedOpp.sell_exchange === opp.sell_exchange
            const isFlash = flashIds.has(id)
            const totalFees = opp.buy_fee_pct + opp.sell_fee_pct
            const barWidth = Math.min(opp.net_profit_pct * 20, 80)

            return (
              <tr
                key={id}
                className={`${isFlash ? 'flash-new' : ''}`}
                onClick={() => onSelectOpportunity(isSelected ? null : opp)}
                style={isSelected ? { background: 'rgba(147,51,234,0.12)' } : {}}
              >
                <td><span className="symbol-chip">{opp.symbol}</span></td>
                <td>
                  <div className="trade-flow">
                    <span className="trade-buy">{opp.buy_exchange.charAt(0).toUpperCase() + opp.buy_exchange.slice(1)}</span>
                    <span className="trade-arrow">→</span>
                    <span className="trade-sell">{opp.sell_exchange.charAt(0).toUpperCase() + opp.sell_exchange.slice(1)}</span>
                  </div>
                </td>
                <td style={{ color: '#94a3b8' }}>{formatPrice(opp.buy_price)}</td>
                <td style={{ color: '#94a3b8' }}>{formatPrice(opp.sell_price)}</td>
                <td>
                  <div className="spread-bar-container">
                    <div className="spread-bar" style={{ width: barWidth }} />
                    <span className="profit-value positive">+{opp.gross_spread_pct.toFixed(4)}%</span>
                  </div>
                </td>
                <td style={{ color: '#f59e0b' }}>−{totalFees.toFixed(4)}%</td>
                <td>
                  <span className={`profit-value ${opp.net_profit_pct > 0 ? 'positive' : 'negative'}`}>
                    {formatProfit(opp.net_profit_pct)}
                  </span>
                </td>
                <td>
                  <span className={`profit-value ${opp.profit_per_1000_usd > 0 ? 'positive' : 'negative'}`}>
                    {opp.profit_per_1000_usd > 0 ? '+' : ''}${opp.profit_per_1000_usd.toFixed(2)}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ===== Profit Calculator =====
function ProfitCalculator({ selectedOpp }) {
  const [investment, setInvestment] = useState(1000)

  if (!selectedOpp) {
    return (
      <div className="calculator-card">
        <div className="section-header">
          <h2 className="section-title"><span className="icon">🧮</span> Profit Calculator</h2>
        </div>
        <div className="calculator-no-selection">
          Click any row in the Opportunities table to calculate profit for a specific trade.
        </div>
      </div>
    )
  }

  const buyFee = selectedOpp.buy_fee_pct / 100
  const sellFee = selectedOpp.sell_fee_pct / 100
  const coinsBought = (investment * (1 - buyFee)) / selectedOpp.buy_price
  const revenue = coinsBought * selectedOpp.sell_price * (1 - sellFee)
  const profit = revenue - investment
  const profitPct = (profit / investment) * 100

  return (
    <div className="calculator-card">
      <div className="section-header">
        <h2 className="section-title"><span className="icon">🧮</span> Profit Calculator</h2>
      </div>
      <div className="selected-opp-info">
        <span className="symbol-chip">{selectedOpp.symbol}</span>
        <span style={{ color: '#00d4a0', fontWeight: 700 }}>{selectedOpp.buy_exchange.charAt(0).toUpperCase() + selectedOpp.buy_exchange.slice(1)}</span>
        <span style={{ color: '#64748b' }}>→</span>
        <span style={{ color: '#ff4d6d', fontWeight: 700 }}>{selectedOpp.sell_exchange.charAt(0).toUpperCase() + selectedOpp.sell_exchange.slice(1)}</span>
        <span style={{ marginLeft: 'auto', color: '#00d4a0', fontWeight: 700 }}>{formatProfit(selectedOpp.net_profit_pct)} net</span>
      </div>
      <div className="calc-grid">
        <div className="calc-input-group">
          <label>Investment (USD)</label>
          <input
            className="calc-input"
            type="number"
            value={investment}
            min={1}
            onChange={e => setInvestment(Math.max(1, parseFloat(e.target.value) || 0))}
          />
        </div>
        <div className="calc-input-group">
          <label>Buy Price ({selectedOpp.buy_exchange})</label>
          <input className="calc-input" type="text" readOnly value={formatPrice(selectedOpp.buy_price)} />
        </div>
        <div className="calc-results">
          <div className="calc-result-item">
            <div className="calc-result-label">Coins Bought</div>
            <div className="calc-result-value">{coinsBought.toFixed(6)}</div>
          </div>
          <div className="calc-result-item">
            <div className="calc-result-label">Revenue (USD)</div>
            <div className="calc-result-value">${revenue.toFixed(2)}</div>
          </div>
          <div className="calc-result-item">
            <div className="calc-result-label">Net Profit</div>
            <div className={`calc-result-value ${profit >= 0 ? 'positive' : 'negative'}`}>
              {profit >= 0 ? '+' : ''}${profit.toFixed(2)}
            </div>
          </div>
          <div className="calc-result-item">
            <div className="calc-result-label">Return %</div>
            <div className={`calc-result-value ${profitPct >= 0 ? 'positive' : 'negative'}`}>
              {profitPct >= 0 ? '+' : ''}{profitPct.toFixed(4)}%
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ===== Main App =====
export default function App() {
  const [connected, setConnected] = useState(false)
  const [snapshot, setSnapshot] = useState(null)
  const [activeSymbol, setActiveSymbol] = useState('BTC')
  const [selectedOpp, setSelectedOpp] = useState(null)
  const wsRef = useRef(null)
  const reconnectTimer = useRef(null)

  const connect = useCallback(() => {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const wsHost = window.location.hostname
    const wsPort = import.meta.env.DEV ? '8000' : window.location.port
    const wsUrl = `${wsProtocol}://${wsHost}:${wsPort}/ws`

    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current)
        reconnectTimer.current = null
      }
    }

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        setSnapshot(data)
      } catch (e) {
        console.error('Failed to parse WS message', e)
      }
    }

    ws.onclose = () => {
      setConnected(false)
      reconnectTimer.current = setTimeout(connect, 3000)
    }

    ws.onerror = () => {
      ws.close()
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      if (wsRef.current) wsRef.current.close()
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
    }
  }, [connect])

  const symbolPrices = snapshot?.prices?.[activeSymbol] ?? {}
  const allOpportunities = snapshot?.opportunities ?? []
  const lastUpdated = snapshot?.last_updated
    ? new Date(snapshot.last_updated).toLocaleTimeString()
    : null

  const totalExchanges = 4
  const availableExchanges = Object.values(symbolPrices).filter(p => p != null).length
  const bestOpp = allOpportunities[0]

  return (
    <div className="app">
      {/* Top Bar */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="logo">
            <span className="logo-icon">₿</span>
            <span className="logo-text">Crypto Arbitrage Scanner</span>
          </div>
        </div>
        <div className="topbar-right">
          {lastUpdated && (
            <span className="last-updated">Updated {lastUpdated}</span>
          )}
          <div className={`status-badge ${connected ? 'connected' : 'disconnected'}`}>
            <div className="status-dot" />
            {connected ? 'WS Connected' : 'Reconnecting…'}
          </div>
        </div>
      </header>

      <main className="main-content">
        {/* Stats Bar */}
        <div className="stats-bar">
          <div className="stat-card">
            <div className="stat-label">Symbols Tracked</div>
            <div className="stat-value purple">{SYMBOLS.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Exchanges Active</div>
            <div className="stat-value">{totalExchanges}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Opportunities</div>
            <div className="stat-value green">{allOpportunities.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Best Net Profit</div>
            <div className="stat-value green">
              {bestOpp ? `+${bestOpp.net_profit_pct.toFixed(3)}%` : '—'}
            </div>
          </div>
        </div>

        {/* Symbol Selector + Price Grid */}
        <div>
          <div className="section-header">
            <h2 className="section-title"><span className="icon">📊</span> Live Prices</h2>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {availableExchanges}/{totalExchanges} exchanges online
            </span>
          </div>
          <div className="symbol-tabs" style={{ marginBottom: 16 }}>
            {SYMBOLS.map(sym => (
              <button
                key={sym}
                className={`symbol-tab ${activeSymbol === sym ? 'active' : ''}`}
                onClick={() => setActiveSymbol(sym)}
              >
                {sym}
              </button>
            ))}
          </div>
          <div className="price-grid">
            {Object.entries(EXCHANGE_META).map(([exchange]) => (
              <ExchangeCard
                key={exchange}
                exchange={exchange}
                price={symbolPrices[exchange] ?? null}
              />
            ))}
          </div>
        </div>

        {/* Opportunities Table */}
        <div>
          <div className="section-header">
            <h2 className="section-title">
              <span className="icon">⚡</span> Arbitrage Opportunities
              {allOpportunities.length > 0 && (
                <span className="badge-count">{allOpportunities.length}</span>
              )}
            </h2>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Threshold: &gt;0.1% net after fees · Click row to calculate profit
            </span>
          </div>
          <OpportunitiesTable
            opportunities={allOpportunities}
            onSelectOpportunity={setSelectedOpp}
            selectedOpp={selectedOpp}
          />
        </div>

        {/* Profit Calculator */}
        <ProfitCalculator selectedOpp={selectedOpp} />
      </main>
    </div>
  )
}
