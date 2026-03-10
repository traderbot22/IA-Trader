# TraderAI Pro - PRD

## Problem Statement
Aplicativo de trader automatizado que opera no mercado via Binance usando técnicas e indicadores com IA de alta acertividade para iOS, Android e Web (notebook).

## Architecture
- **Frontend**: Expo React Native (iOS/Android/Web) - Tab Navigation
- **Backend**: FastAPI Python com WebSocket + REST
- **Database**: MongoDB (Motor async)
- **AI**: Claude Sonnet 4.5 via Emergent LLM Key (anthropic)
- **Market Data**: Binance.US API (público, sem restrição geográfica) + CryptoCompare (fallback)
- **Trading**: Binance.com API (autenticado, chaves do usuário)

## User Configuration
- Binance API Key/Secret: Configurados pelo usuário nas Settings
- Modo: Real Money (Mainnet)
- Note: Binance.com tem restrição geográfica no servidor cloud. Dados de mercado usam Binance.US. Trading execution requer conectividade com Binance.com.

## Core Requirements (Static)
1. Preços em tempo real para BTC, ETH, BNB, SOL, XRP
2. Gráficos de candlestick com indicadores técnicos
3. Sinais de IA via Claude Sonnet 4.5
4. Bot automático com stop-loss e take-profit
5. Histórico de operações e P&L
6. Portfolio com saldos Binance

## Technical Indicators Implemented
- RSI (14) - Relative Strength Index
- MACD (12/26/9) - Moving Average Convergence Divergence
- EMA 20/50/200 - Exponential Moving Average
- Bollinger Bands (20, 2σ)
- Stochastic Oscillator
- SMA 20

## What's Been Implemented

### Backend (server.py) - 2026-03-10
- ✅ GET /api/health - health check
- ✅ GET/POST /api/settings - Binance API keys CRUD
- ✅ POST /api/settings/test - test Binance connection
- ✅ GET /api/prices - real-time prices (Binance.US + CoinGecko fallback)
- ✅ GET /api/klines/{symbol} - candlestick OHLCV data
- ✅ GET /api/indicators/{symbol} - RSI, MACD, EMA, BB, Stoch
- ✅ GET /api/signal/{symbol} - AI trading signal via Claude Sonnet 4.5
- ✅ GET /api/account - Binance account balances (with geo-restriction handling)
- ✅ GET/POST /api/orders - order management
- ✅ DELETE /api/orders/{id} - cancel orders
- ✅ GET /api/trades - trade history from MongoDB
- ✅ GET/POST /api/bot - bot status and config
- ✅ POST /api/bot/start - start automated bot
- ✅ POST /api/bot/stop - stop bot
- ✅ POST /api/bot/run-once - manual bot cycle
- ✅ GET /api/signals - signal history

### Frontend - 2026-03-10
- ✅ Tab Navigation (5 tabs: Home, Chart, Bot, Portfolio, Config)
- ✅ Dashboard: real-time prices, AI signal card, bot status
- ✅ Chart: TradingView Lightweight Charts (WebView on mobile, iframe on web)
- ✅ Bot: configuration form, start/stop, last signal display
- ✅ Portfolio: balance summary, trade history, P&L stats
- ✅ Settings: API key management, test connection, AI info

### Bot Automation Strategies
- AI_COMBINED (default) - All indicators + Claude AI
- RSI - Oversold/Overbought
- MACD - Line crossovers
- EMA_CROSS - EMA 20/50 cross

## Known Limitations
- Binance.com geographic restriction on cloud server → account balance not available via API
- Chart (web preview): CDN loading may be slow in automated testing; works fine in real browsers
- Trading execution requires Binance.com connectivity

## Backlog (P0/P1/P2)

### P0 (Critical)
- [ ] WebSocket for real-time price streaming (currently polling every 15s)
- [ ] Push notifications via Expo Notifications when bot executes a trade

### P1 (Important)
- [ ] Multi-user support with authentication
- [ ] Backtesting module to test strategies on historical data
- [ ] Chart on web with alternative non-CDN chart library (victory-native or similar)
- [ ] More trading pairs (ADAUSDT, DOTUSDT, AVAXUSDT)

### P2 (Nice to have)
- [ ] TradingView Advanced Charts integration
- [ ] Fibonacci retracement levels on chart
- [ ] Multiple bot instances for different pairs
- [ ] Email/Telegram alerts
- [ ] Profit/Loss chart over time
- [ ] Dark/Light theme toggle

## Next Tasks
1. Add real-time WebSocket streaming for live price updates
2. Implement push notifications for trade alerts
3. Add backtesting module
4. Test on real iOS/Android device with Expo Go
