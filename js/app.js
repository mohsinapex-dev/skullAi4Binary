// ===== SKULL AI - Main Application =====
const App = {
    currentPair: null,
    currentTimeframe: '5m',
    currentFilter: 'all',
    searchQuery: '',
    prevPrice: 0,
    liveUpdateInterval: null,

    init() {
        this.setupBoot();
        this.setupPairs();
        this.setupTimeframes();
        this.setupBacktest();
        this.setupLive();
        this.setupIndicators();
        this.setupFooter();
        this.setupTheme();
        this.startClock();
        this.renderStrategies();
    },

    // ===== Boot Sequence =====
    setupBoot() {
        const logs = [
            '> Initializing Skull AI system...',
            '> Loading neural network modules...',
            '> Connecting to TradoWix data feed...',
            '> Loading OTC pair database...',
            '> Calibrating technical indicators...',
            '> Setting up backtest engine...',
            '> AI analysis engine ready.',
            '> System online. Welcome.'
        ];

        const logEl = document.getElementById('boot-log');
        const barFill = document.getElementById('boot-bar-fill');
        const bootScreen = document.getElementById('boot-screen');
        const app = document.getElementById('app');

        let logIdx = 0;
        let progress = 0;

        const bootInterval = setInterval(() => {
            if (logIdx < logs.length) {
                const div = document.createElement('div');
                div.textContent = logs[logIdx];
                logEl.appendChild(div);
                logIdx++;
                progress = (logIdx / logs.length) * 100;
                barFill.style.width = progress + '%';
            } else {
                clearInterval(bootInterval);
                setTimeout(() => {
                    bootScreen.classList.add('fade-out');
                    app.classList.remove('hidden');
                    setTimeout(() => {
                        bootScreen.style.display = 'none';
                        this.postBoot();
                    }, 800);
                }, 500);
            }
        }, 350);
    },

    postBoot() {
        Chart.init();
        Matrix.init();
        DataFeed.connect();

        // Set callbacks
        DataFeed.onTick = (tick) => this.onTick(tick);
        DataFeed.onCandle = (candles) => this.onCandles(candles);

        // Auto-select first OTC pair
        this.selectPair(PAIRS[0]);
    },

    // ===== Pair Selection =====
    setupPairs() {
        this.renderPairs();

        const search = document.getElementById('pair-search');
        search.addEventListener('input', (e) => {
            this.searchQuery = e.target.value.toLowerCase();
            this.renderPairs();
        });

        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentFilter = btn.dataset.filter;
                this.renderPairs();
            });
        });
    },

    renderPairs() {
        const list = document.getElementById('pair-list');
        list.innerHTML = '';

        const filtered = PAIRS.filter(p => {
            // Filter by category
            if (this.currentFilter === 'otc' && p.type !== 'otc') return false;
            if (this.currentFilter === 'forex' && p.category !== 'forex') return false;
            if (this.currentFilter === 'crypto' && p.category !== 'crypto') return false;
            if (this.currentFilter === 'commodity' && p.category !== 'commodity') return false;
            // Filter by search
            if (this.searchQuery && !p.symbol.toLowerCase().includes(this.searchQuery)) return false;
            return true;
        });

        filtered.forEach(pair => {
            const div = document.createElement('div');
            div.className = 'pair-item';
            if (this.currentPair && this.currentPair.symbol === pair.symbol) div.classList.add('active');
            div.innerHTML = `
                <span>${pair.symbol}</span>
                ${pair.type === 'otc' ? '<span class="otc-tag">OTC</span>' : ''}
            `;
            div.addEventListener('click', () => this.selectPair(pair));
            list.appendChild(div);
        });
    },

    selectPair(pair) {
        this.currentPair = pair;
        document.getElementById('chart-pair').textContent = pair.symbol;
        document.getElementById('chart-overlay').classList.add('hidden');
        this.renderPairs();

        // Reset AI state
        AI.stopLive();
        this.resetLiveButton();
        AI.ready = false;
        this.resetAIStatus();
        document.getElementById('backtest-result').classList.add('hidden');
        document.getElementById('live-signal').classList.add('hidden');

        // Subscribe to new pair
        DataFeed.subscribe(pair, this.currentTimeframe);
        this.notify('Connected to ' + pair.symbol);
    },

    // ===== Timeframe =====
    setupTimeframes() {
        document.querySelectorAll('.tf-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tf-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentTimeframe = btn.dataset.tf;
                if (this.currentPair) {
                    DataFeed.subscribe(this.currentPair, this.currentTimeframe);
                }
            });
        });
    },

    // ===== Backtest =====
    setupBacktest() {
        document.querySelectorAll('.bt-time-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.bt-time-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                Backtest.selectedTime = btn.dataset.bt;
            });
        });

        document.getElementById('btn-backtest').addEventListener('click', () => {
            this.runBacktest();
        });

        Backtest.onProgress = (progress) => {
            document.getElementById('bt-progress-fill').style.width = progress + '%';
            document.getElementById('bt-progress-text').textContent = Math.round(progress) + '%';
        };

        Backtest.onComplete = (results) => {
            this.displayBacktestResults(results);
        };
    },

    async runBacktest() {
        if (!this.currentPair) {
            this.notify('Select a pair first', 'error');
            return;
        }
        if (Backtest.running) return;

        const btn = document.getElementById('btn-backtest');
        btn.disabled = true;
        btn.textContent = '⏳ Backtesting...';
        document.getElementById('backtest-progress').classList.remove('hidden');
        document.getElementById('backtest-result').classList.add('hidden');

        const candles = [...DataFeed.candles];
        const results = await Backtest.run(candles, Backtest.selectedTime, this.currentPair);

        btn.disabled = false;
        btn.textContent = '▶ Run Backtest';
        document.getElementById('backtest-progress').classList.add('hidden');

        if (results) {
            this.displayBacktestResults(results);
            AI.activate();
            document.getElementById('btn-live').disabled = false;
            this.notify('Backtest complete! AI is ready for trade.');
        }
    },

    displayBacktestResults(results) {
        const el = document.getElementById('backtest-result');
        el.classList.remove('hidden');
        const stats = document.getElementById('bt-stats');
        stats.innerHTML = `
            <div><span>Win Rate:</span><span style="color:var(--green)">${results.winRate.toFixed(1)}%</span></div>
            <div><span>Trades:</span><span>${results.totalTrades}</span></div>
            <div><span>Wins:</span><span style="color:var(--green)">${results.wins}</span></div>
            <div><span>Losses:</span><span style="color:var(--red)">${results.losses}</span></div>
            <div><span>Profit Factor:</span><span>${results.profitFactor.toFixed(2)}</span></div>
            <div><span>Max Win Streak:</span><span>${results.maxConsecutiveWins}</span></div>
            <div><span>Max Loss Streak:</span><span>${results.maxConsecutiveLosses}</span></div>
        `;
    },

    // ===== Live AI Analysis =====
    setupLive() {
        document.getElementById('btn-live').addEventListener('click', () => {
            this.toggleLive();
        });
    },

    toggleLive() {
        const btn = document.getElementById('btn-live');
        if (AI.liveMode) {
            AI.stopLive();
            this.resetLiveButton();
            document.getElementById('live-signal').classList.add('hidden');
            this.notify('Live AI analysis stopped');
        } else {
            if (AI.startLive()) {
                btn.classList.add('active');
                btn.textContent = '⏹ Stop Live AI';
                document.getElementById('live-signal').classList.remove('hidden');
                this.notify('Live AI analysis started!');
            }
        }
    },

    resetLiveButton() {
        const btn = document.getElementById('btn-live');
        btn.classList.remove('active');
        btn.textContent = 'Start Live AI Analysis';
    },

    resetAIStatus() {
        const status = document.getElementById('ai-status');
        status.classList.remove('active');
        status.innerHTML = '<div class="ai-idle">AI STANDBY</div><div class="ai-hint">Run backtest to activate</div>';
    },

    // ===== Data Callbacks =====
    onTick(tick) {
        if (!this.currentPair) return;
        const price = tick.price;
        const priceEl = document.getElementById('chart-price');
        const changeEl = document.getElementById('chart-change');

        priceEl.textContent = this.formatPrice(price);

        if (this.prevPrice > 0) {
            const change = ((price - this.prevPrice) / this.prevPrice) * 100;
            changeEl.textContent = (change >= 0 ? '+' : '') + change.toFixed(3) + '%';
            changeEl.className = 'chart-change ' + (change >= 0 ? 'up' : 'down');
        }
        this.prevPrice = price;

        // Update chart
        Chart.updateLastCandle(tick);

        // Live AI analysis
        if (AI.liveMode && DataFeed.candles.length > CONFIG.AI_MIN_CANDLES) {
            AI.processLiveSignal(DataFeed.candles, this.currentPair);
        }
    },

    onCandles(candles) {
        Chart.setCandles(candles);
    },

    // ===== Display Signal =====
    displaySignal(signal) {
        const el = document.getElementById('live-signal');
        el.classList.remove('hidden');
        const valEl = document.getElementById('signal-value');
        const confEl = document.getElementById('signal-confidence');
        const timeEl = document.getElementById('signal-time');

        valEl.className = 'signal-value ' + signal.action.toLowerCase();
        valEl.textContent = signal.action;
        confEl.textContent = 'Confidence: ' + signal.confidence + '%';
        timeEl.textContent = new Date(signal.time).toLocaleTimeString();
    },

    // ===== Signal Log =====
    addLogEntry(signal) {
        const log = document.getElementById('signal-log');
        const entry = document.createElement('div');
        entry.className = 'log-entry';
        entry.innerHTML = `
            <span class="log-time">${new Date(signal.time).toLocaleTimeString()}</span>
            <span class="log-signal ${signal.action.toLowerCase()}">${signal.action}</span>
            <span class="log-pair">${signal.pair}</span>
            <span class="log-conf">${signal.confidence}%</span>
        `;
        log.insertBefore(entry, log.firstChild);
        if (log.children.length > 30) log.removeChild(log.lastChild);
    },

    // ===== Market Structure =====
    updateMarketStructure(analysis) {
        if (!analysis) return;
        const set = (id, value, cls) => {
            const el = document.getElementById(id);
            if (el) {
                el.textContent = value;
                el.className = cls || '';
            }
        };

        const trendText = {
            'bullish': 'BULLISH', 'bearish': 'BEARISH',
            'slightly_bullish': 'SLIGHT BULL', 'slightly_bearish': 'SLIGHT BEAR',
            'neutral': 'NEUTRAL'
        };
        const trendClass = {
            'bullish': 'bullish', 'slightly_bullish': 'bullish',
            'bearish': 'bearish', 'slightly_bearish': 'bearish',
            'neutral': 'neutral'
        };
        set('ms-trend', trendText[analysis.trend] || '--', trendClass[analysis.trend]);

        const mom = analysis.momentum;
        set('ms-momentum', mom.toFixed(2) + '%', mom > 0 ? 'bullish' : 'bearish');

        set('ms-volatility', analysis.volatility.toFixed(0) + '%', analysis.volatility > 70 ? 'bearish' : 'neutral');

        set('ms-volume', 'Normal', 'neutral');

        if (analysis.rsi !== null) {
            const rsiCls = analysis.rsi < 30 ? 'bullish' : analysis.rsi > 70 ? 'bearish' : 'neutral';
            set('ms-rsi', analysis.rsi.toFixed(1), rsiCls);
        }

        if (analysis.ema9 !== null && analysis.ema21 !== null) {
            const cross = analysis.ema9 > analysis.ema21 ? 'BULLISH CROSS' : 'BEARISH CROSS';
            set('ms-ema', cross, analysis.ema9 > analysis.ema21 ? 'bullish' : 'bearish');
        }

        if (analysis.sr) {
            set('ms-support', this.formatPrice(analysis.sr.support), 'bullish');
            set('ms-resistance', this.formatPrice(analysis.sr.resistance), 'bearish');
        }

        // Update chart indicator badges
        const indEl = document.getElementById('chart-indicators');
        let badges = '';
        if (analysis.rsi !== null) badges += `<span>RSI ${analysis.rsi.toFixed(0)}</span>`;
        if (analysis.macd) badges += `<span>MACD ${analysis.macd.histogram > 0 ? '↑' : '↓'}</span>`;
        if (analysis.pattern && analysis.pattern !== 'normal' && analysis.pattern !== 'none') {
            badges += `<span>${analysis.pattern}</span>`;
        }
        indEl.innerHTML = badges;
    },

    // ===== Indicators Toggle =====
    setupIndicators() {
        const toggles = [
            { id: 'ind-ema', prop: 'showEMA' },
            { id: 'ind-rsi', prop: 'showRSI' },
            { id: 'ind-macd', prop: 'showMACD' },
            { id: 'ind-bb', prop: 'showBB' },
            { id: 'ind-vwap', prop: 'showVWAP' }
        ];
        toggles.forEach(t => {
            document.getElementById(t.id).addEventListener('change', (e) => {
                Chart[t.prop] = e.target.checked;
                Chart.render();
            });
        });
    },

    // ===== Strategies =====
    renderStrategies() {
        const list = document.getElementById('strategy-list');
        const strategies = Backtest.getStrategies();

        if (strategies.length === 0) {
            list.innerHTML = '<div class="empty-state">No saved strategies yet</div>';
            return;
        }

        list.innerHTML = '';
        strategies.forEach(s => {
            const div = document.createElement('div');
            div.className = 'strategy-item';
            div.innerHTML = `
                <div class="strategy-name">${s.pair} · ${s.timeframe}</div>
                <div class="strategy-info">
                    Win: ${s.winRate.toFixed(1)}% | Trades: ${s.totalTrades} | PF: ${s.profitFactor.toFixed(2)}<br>
                    ${new Date(s.timestamp).toLocaleString()}
                </div>
            `;
            list.appendChild(div);
        });
    },

    // ===== Footer =====
    setupFooter() {
        document.getElementById('link-clear-data').addEventListener('click', (e) => {
            e.preventDefault();
            if (confirm('Clear all saved strategies?')) {
                Backtest.clearStrategies();
                this.renderStrategies();
                this.notify('Saved data cleared');
            }
        });
    },

    // ===== Theme =====
    setupTheme() {
        document.getElementById('theme-toggle').addEventListener('click', () => {
            document.body.classList.toggle('light-theme');
            this.notify('Theme toggled');
        });
    },

    // ===== Clock =====
    startClock() {
        const update = () => {
            const now = new Date();
            const h = String(now.getHours()).padStart(2, '0');
            const m = String(now.getMinutes()).padStart(2, '0');
            const s = String(now.getSeconds()).padStart(2, '0');
            document.getElementById('clock').textContent = `${h}:${m}:${s}`;
        };
        update();
        setInterval(update, 1000);
    },

    // ===== Utilities =====
    formatPrice(price) {
        if (price > 1000) return price.toFixed(2);
        if (price > 10) return price.toFixed(3);
        if (price > 1) return price.toFixed(4);
        return price.toFixed(5);
    },

    notify(message, type = 'success') {
        const el = document.getElementById('notification');
        el.textContent = message;
        el.className = 'notification show' + (type === 'error' ? ' error' : '');
        setTimeout(() => {
            el.classList.remove('show');
        }, 3000);
    }
};

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}