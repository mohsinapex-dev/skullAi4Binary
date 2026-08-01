// ===== SKULL AI - Backtest Engine =====
const Backtest = {
    running: false,
    results: null,
    selectedTime: '5m',
    onProgress: null,
    onComplete: null,

    // Run backtest on historical candles
    async run(candles, timeKey, pair) {
        if (this.running) return;
        if (candles.length < CONFIG.AI_MIN_CANDLES) {
            App.notify('Not enough data for backtest. Need at least ' + CONFIG.AI_MIN_CANDLES + ' candles.', 'error');
            return null;
        }

        this.running = true;
        const timeSeconds = CONFIG.BACKTEST_TIMES[timeKey] || 300;
        const totalCandles = candles.length;

        // Determine how many candles to backtest based on selected time
        const tfSeconds = CONFIG.CANDLE_TYPES[DataFeed.currentTF] || 300;
        const candlesToTest = Math.min(totalCandles, Math.ceil(timeSeconds / tfSeconds * 10) + 50);

        const testCandles = candles.slice(-candlesToTest);
        const trades = [];
        let wins = 0, losses = 0;
        let totalProfit = 0;
        let maxDrawdown = 0;
        let peakProfit = 0;
        let consecutiveWins = 0, maxConsecutiveWins = 0;
        let consecutiveLosses = 0, maxConsecutiveLosses = 0;

        // Simulate trading through historical data
        for (let i = 50; i < testCandles.length - 1; i++) {
            const slice = testCandles.slice(0, i + 1);
            const signal = AI.analyze(slice);

            if (signal.action === 'WAIT' || signal.confidence < CONFIG.AI_CONFIDENCE_THRESHOLD) {
                continue;
            }

            // Simulate trade: next candle direction
            const entryCandle = testCandles[i];
            const exitCandle = testCandles[i + 1];
            const priceChange = exitCandle.close - entryCandle.close;
            const isCall = signal.action === 'BUY';
            const won = isCall ? priceChange > 0 : priceChange < 0;

            // Payout simulation (85% for OTC)
            const payout = 0.85;
            const profit = won ? payout : -1;
            totalProfit += profit;

            if (won) {
                wins++;
                consecutiveWins++;
                consecutiveLosses = 0;
                maxConsecutiveWins = Math.max(maxConsecutiveWins, consecutiveWins);
            } else {
                losses++;
                consecutiveLosses++;
                consecutiveWins = 0;
                maxConsecutiveLosses = Math.max(maxConsecutiveLosses, consecutiveLosses);
            }

            peakProfit = Math.max(peakProfit, totalProfit);
            maxDrawdown = Math.min(maxDrawdown, totalProfit - peakProfit);

            trades.push({
                index: i,
                action: signal.action,
                confidence: signal.confidence,
                won: won,
                profit: profit,
                reasons: signal.reasons
            });

            // Update progress
            const progress = ((i - 50) / (testCandles.length - 51)) * 100;
            if (this.onProgress) this.onProgress(Math.min(100, progress));

            // Small delay for visual effect
            if (i % 5 === 0) await this.sleep(30);
        }

        const totalTrades = wins + losses;
        const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0;
        const profitFactor = losses > 0 ? (wins * 0.85) / (losses * 1) : wins > 0 ? 99 : 0;

        this.results = {
            pair: pair.symbol,
            timeframe: DataFeed.currentTF,
            backtestTime: timeKey,
            totalTrades,
            wins,
            losses,
            winRate,
            totalProfit,
            profitFactor,
            maxDrawdown,
            maxConsecutiveWins,
            maxConsecutiveLosses,
            trades,
            timestamp: Date.now()
        };

        // Save strategy
        this.saveStrategy(this.results);

        this.running = false;
        if (this.onProgress) this.onProgress(100);
        if (this.onComplete) this.onComplete(this.results);

        return this.results;
    },

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    },

    saveStrategy(results) {
        let strategies = [];
        try {
            strategies = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEY) || '[]');
        } catch (e) {}

        const strategy = {
            id: 'strat_' + Date.now(),
            pair: results.pair,
            timeframe: results.timeframe,
            backtestTime: results.backtestTime,
            winRate: results.winRate,
            totalTrades: results.totalTrades,
            profitFactor: results.profitFactor,
            timestamp: results.timestamp
        };

        strategies.unshift(strategy);
        if (strategies.length > 20) strategies = strategies.slice(0, 20);

        localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(strategies));
        App.renderStrategies();
    },

    getStrategies() {
        try {
            return JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEY) || '[]');
        } catch (e) {
            return [];
        }
    },

    clearStrategies() {
        localStorage.removeItem(CONFIG.STORAGE_KEY);
    }
};