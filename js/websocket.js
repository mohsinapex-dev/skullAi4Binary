// ===== SKULL AI - WebSocket Data Feed =====
const DataFeed = {
    ws: null,
    connected: false,
    currentPair: null,
    currentTF: '5m',
    candles: [],
    lastPrice: 0,
    basePrice: {},
    candleInterval: null,
    tickInterval: null,
    reconnectTimer: null,
    useSimulation: true, // Fallback when WS requires auth
    onTick: null,
    onCandle: null,
    onConnect: null,
    onDisconnect: null,

    // Base prices for simulation (realistic OTC starting points)
    initBasePrices() {
        this.basePrice = {
            'EURUSD': 1.0850, 'GBPUSD': 1.2650, 'USDJPY': 149.50,
            'AUDUSD': 0.6580, 'USDCAD': 1.3620, 'EURJPY': 162.30,
            'EURGBP': 0.8580, 'USDCHF': 0.8820, 'NZDUSD': 0.6050,
            'GBPJPY': 189.20, 'AUDCAD': 0.8960, 'AUDJPY': 98.40,
            'CADJPY': 109.70, 'USDINR': 83.25, 'USDBRL': 5.05,
            'USDTRY': 32.40, 'USDZAR': 18.65, 'EURAUD': 1.6500,
            'BTCUSD': 67500, 'ETHUSD': 3250, 'LTCUSD': 72.50,
            'XRPUSD': 0.5850, 'XAUUSD': 2385, 'XAGUSD': 28.50,
            'USOIL': 78.50
        };
    },

    connect() {
        this.initBasePrices();
        this.updateStatus('connecting');

        try {
            this.ws = new WebSocket(CONFIG.WS_URL);

            this.ws.onopen = () => {
                this.connected = true;
                this.useSimulation = false;
                this.updateStatus('connected');
                if (this.onConnect) this.onConnect();
                console.log('[SkullAI] WebSocket connected to TradoWix');
            };

            this.ws.onmessage = (event) => {
                this.handleMessage(event.data);
            };

            this.ws.onclose = () => {
                this.connected = false;
                this.updateStatus('disconnected');
                if (this.onDisconnect) this.onDisconnect();
                console.log('[SkullAI] WebSocket disconnected, falling back to simulation');
                this.startSimulation();
            };

            this.ws.onerror = () => {
                console.log('[SkullAI] WebSocket error, using simulation mode');
                this.startSimulation();
            };

            // Timeout fallback - if no connection in 3s, use simulation
            setTimeout(() => {
                if (!this.connected) {
                    this.startSimulation();
                }
            }, 3000);

        } catch (e) {
            console.log('[SkullAI] WS connection failed, using simulation:', e);
            this.startSimulation();
        }
    },

    handleMessage(data) {
        try {
            const msg = JSON.parse(data);
            // Handle TradoWix message types
            if (msg.type === 'otcStatusUpdate' && msg.data) {
                this.processTick(msg.data);
            } else if (msg.type === 'liveTrades' && msg.data) {
                this.processTick(msg.data);
            } else if (msg.type === 'snapshot' && msg.data) {
                this.processSnapshot(msg.data);
            } else if (msg.type === 'patch' && msg.data) {
                this.processTick(msg.data);
            } else if (msg.price && msg.symbol) {
                this.processTick(msg);
            }
        } catch (e) {
            // Non-JSON message, ignore
        }
    },

    processSnapshot(data) {
        if (data.candles && Array.isArray(data.candles)) {
            this.candles = data.candles.map(c => ({
                time: c.time || c.t,
                open: c.open || c.o,
                high: c.high || c.h,
                low: c.low || c.l,
                close: c.close || c.c,
                volume: c.volume || c.v || 0
            }));
            if (this.onCandle) this.onCandle(this.candles);
        }
    },

    processTick(data) {
        const symbol = data.symbol || data.s;
        const price = data.price || data.p || data.close;
        if (!price) return;

        this.lastPrice = price;
        if (this.onTick) this.onTick({ price, symbol, time: Date.now() });
    },

    subscribe(pair, timeframe) {
        this.currentPair = pair;
        this.currentTF = timeframe;
        this.candles = [];

        if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) {
            // Send subscription message
            const subMsg = {
                type: 'subscribe',
                symbol: normalizeSymbol(pair.symbol),
                timeframe: CONFIG.CANDLE_TYPES[timeframe],
                otc: pair.type === 'otc'
            };
            try {
                this.ws.send(JSON.stringify(subMsg));
            } catch (e) {
                console.log('[SkullAI] Subscribe failed:', e);
            }
        }

        // Always start simulation as backup / primary
        this.startSimulation();
    },

    unsubscribe() {
        if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN && this.currentPair) {
            try {
                this.ws.send(JSON.stringify({
                    type: 'unsubscribe',
                    symbol: normalizeSymbol(this.currentPair.symbol)
                }));
            } catch (e) {}
        }
        this.stopSimulation();
    },

    // ===== Simulation Mode (realistic price movement) =====
    startSimulation() {
        this.stopSimulation();
        this.useSimulation = true;
        this.updateStatus(this.connected ? 'connected' : 'simulation');

        if (!this.currentPair) return;

        const base = this.basePrice[this.currentPair.base] || 1.0;
        const tfSeconds = CONFIG.CANDLE_TYPES[this.currentTF] || 300;

        // Generate initial candle history
        this.candles = this.generateHistory(base, tfSeconds, 100);

        if (this.onCandle) this.onCandle(this.candles);

        // Start tick generation
        let currentPrice = this.candles[this.candles.length - 1].close;
        let trendBias = (Math.random() - 0.5) * 0.0008;
        let trendCounter = 0;
        let trendDuration = 20 + Math.random() * 40;

        const tickSpeed = this.getTickSpeed();

        this.tickInterval = setInterval(() => {
            // Occasionally change trend
            trendCounter++;
            if (trendCounter > trendDuration) {
                trendBias = (Math.random() - 0.5) * 0.0012;
                trendCounter = 0;
                trendDuration = 20 + Math.random() * 40;
            }

            // Random walk with trend bias and volatility
            const volatility = this.getVolatility();
            const change = (Math.random() - 0.5) * volatility + trendBias;
            currentPrice = currentPrice * (1 + change);
            currentPrice = Math.max(0.0001, currentPrice);

            this.lastPrice = currentPrice;

            // Update current candle
            const last = this.candles[this.candles.length - 1];
            last.close = currentPrice;
            last.high = Math.max(last.high, currentPrice);
            last.low = Math.min(last.low, currentPrice);
            last.volume = (last.volume || 0) + Math.floor(Math.random() * 50) + 10;

            if (this.onTick) this.onTick({ price: currentPrice, symbol: this.currentPair.symbol, time: Date.now() });
        }, tickSpeed);

        // Start new candle interval
        this.candleInterval = setInterval(() => {
            const lastClose = this.candles[this.candles.length - 1].close;
            const newCandle = {
                time: Date.now(),
                open: lastClose,
                high: lastClose,
                low: lastClose,
                close: lastClose,
                volume: 0
            };
            this.candles.push(newCandle);
            if (this.candles.length > CONFIG.MAX_CANDLES) this.candles.shift();
            if (this.onCandle) this.onCandle(this.candles);
        }, tfSeconds * 1000 / 50); // Accelerated for demo (real TF / 50)
    },

    stopSimulation() {
        if (this.tickInterval) { clearInterval(this.tickInterval); this.tickInterval = null; }
        if (this.candleInterval) { clearInterval(this.candleInterval); this.candleInterval = null; }
    },

    generateHistory(basePrice, tfSeconds, count) {
        const candles = [];
        let price = basePrice;
        const now = Date.now();
        let trendBias = (Math.random() - 0.5) * 0.0005;
        let trendCount = 0;
        let trendDur = 15 + Math.random() * 30;

        for (let i = count; i > 0; i--) {
            const open = price;
            let high = price, low = price;
            const ticks = 10;
            for (let t = 0; t < ticks; t++) {
                trendCount++;
                if (trendCount > trendDur) {
                    trendBias = (Math.random() - 0.5) * 0.0008;
                    trendCount = 0;
                    trendDur = 15 + Math.random() * 30;
                }
                const vol = this.getVolatility();
                price = price * (1 + (Math.random() - 0.5) * vol + trendBias);
                price = Math.max(0.0001, price);
                high = Math.max(high, price);
                low = Math.min(low, price);
            }
            candles.push({
                time: now - i * tfSeconds * 1000,
                open: open,
                high: high,
                low: low,
                close: price,
                volume: Math.floor(Math.random() * 1000) + 100
            });
        }
        return candles;
    },

    getVolatility() {
        if (!this.currentPair) return 0.0005;
        const cat = this.currentPair.category;
        if (cat === 'crypto') return 0.002;
        if (cat === 'commodity') return 0.001;
        return 0.0006;
    },

    getTickSpeed() {
        const tf = this.currentTF;
        if (tf === '5s' || tf === '15s') return 200;
        if (tf === '30s' || tf === '1m') return 500;
        return 1000;
    },

    updateStatus(status) {
        const dot = document.getElementById('ws-status');
        const text = document.getElementById('ws-status-text');
        if (!dot || !text) return;

        dot.className = 'status-dot';
        switch (status) {
            case 'connected':
                dot.classList.add('connected');
                text.textContent = 'LIVE';
                text.style.color = 'var(--green)';
                break;
            case 'simulation':
                dot.classList.add('connected');
                text.textContent = 'SIM MODE';
                text.style.color = 'var(--yellow)';
                break;
            case 'connecting':
                text.textContent = 'CONNECTING...';
                text.style.color = 'var(--yellow)';
                break;
            default:
                text.textContent = 'OFFLINE';
                text.style.color = 'var(--text-dim)';
        }
    },

    disconnect() {
        this.stopSimulation();
        if (this.ws) {
            try { this.ws.close(); } catch (e) {}
        }
        this.connected = false;
    }
};