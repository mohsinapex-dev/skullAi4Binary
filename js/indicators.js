// ===== SKULL AI - Technical Indicators =====
const Indicators = {

    // Simple Moving Average
    SMA(data, period) {
        if (data.length < period) return null;
        const slice = data.slice(-period);
        return slice.reduce((a, b) => a + b, 0) / period;
    },

    // Exponential Moving Average - returns array
    EMA(data, period) {
        if (data.length < period) return [];
        const k = 2 / (period + 1);
        const result = [];
        let ema = data.slice(0, period).reduce((a, b) => a + b, 0) / period;
        result.push(ema);
        for (let i = period; i < data.length; i++) {
            ema = data[i] * k + ema * (1 - k);
            result.push(ema);
        }
        return result;
    },

    // EMA single value (latest)
    EMAValue(data, period) {
        const arr = this.EMA(data, period);
        return arr.length > 0 ? arr[arr.length - 1] : null;
    },

    // RSI (Relative Strength Index)
    RSI(candles, period = 14) {
        if (candles.length < period + 1) return null;
        let gains = 0, losses = 0;
        for (let i = candles.length - period; i < candles.length; i++) {
            const change = candles[i].close - candles[i - 1].close;
            if (change >= 0) gains += change;
            else losses -= change;
        }
        const avgGain = gains / period;
        const avgLoss = losses / period;
        if (avgLoss === 0) return 100;
        const rs = avgGain / avgLoss;
        return 100 - (100 / (1 + rs));
    },

    // RSI array
    RSIArray(candles, period = 14) {
        const result = [];
        for (let i = period; i < candles.length; i++) {
            let gains = 0, losses = 0;
            for (let j = i - period + 1; j <= i; j++) {
                const change = candles[j].close - candles[j - 1].close;
                if (change >= 0) gains += change;
                else losses -= change;
            }
            const avgGain = gains / period;
            const avgLoss = losses / period;
            if (avgLoss === 0) result.push(100);
            else result.push(100 - (100 / (1 + avgGain / avgLoss)));
        }
        return result;
    },

    // MACD
    MACD(data, fast = 12, slow = 26, signal = 9) {
        if (data.length < slow + signal) return null;
        const emaFast = this.EMA(data, fast);
        const emaSlow = this.EMA(data, slow);
        const macdLine = [];
        const offset = slow - fast;
        for (let i = 0; i < emaFast.length - offset; i++) {
            macdLine.push(emaFast[i + offset] - emaSlow[i]);
        }
        const signalLine = this.EMA(macdLine, signal);
        const histogram = macdLine[macdLine.length - 1] - signalLine[signalLine.length - 1];
        return {
            macd: macdLine[macdLine.length - 1],
            signal: signalLine[signalLine.length - 1],
            histogram: histogram
        };
    },

    // Bollinger Bands
    BollingerBands(data, period = 20, stdDev = 2) {
        if (data.length < period) return null;
        const slice = data.slice(-period);
        const sma = slice.reduce((a, b) => a + b, 0) / period;
        const variance = slice.reduce((a, b) => a + Math.pow(b - sma, 2), 0) / period;
        const sd = Math.sqrt(variance);
        return {
            upper: sma + stdDev * sd,
            middle: sma,
            lower: sma - stdDev * sd,
            bandwidth: (4 * sd) / sma
        };
    },

    // VWAP (Volume Weighted Average Price)
    VWAP(candles) {
        if (candles.length === 0) return null;
        let cumPV = 0, cumV = 0;
        for (const c of candles) {
            const typical = (c.high + c.low + c.close) / 3;
            const vol = c.volume || 1;
            cumPV += typical * vol;
            cumV += vol;
        }
        return cumV > 0 ? cumPV / cumV : null;
    },

    // ATR (Average True Range) - volatility
    ATR(candles, period = 14) {
        if (candles.length < period + 1) return null;
        const trs = [];
        for (let i = candles.length - period; i < candles.length; i++) {
            const c = candles[i];
            const prev = candles[i - 1];
            const tr = Math.max(
                c.high - c.low,
                Math.abs(c.high - prev.close),
                Math.abs(c.low - prev.close)
            );
            trs.push(tr);
        }
        return trs.reduce((a, b) => a + b, 0) / period;
    },

    // Stochastic Oscillator
    Stochastic(candles, period = 14) {
        if (candles.length < period) return null;
        const slice = candles.slice(-period);
        const highest = Math.max(...slice.map(c => c.high));
        const lowest = Math.min(...slice.map(c => c.low));
        const current = candles[candles.length - 1].close;
        if (highest === lowest) return 50;
        return ((current - lowest) / (highest - lowest)) * 100;
    },

    // Support & Resistance levels
    SupportResistance(candles, lookback = 50) {
        if (candles.length < 5) return { support: null, resistance: null };
        const slice = candles.slice(-Math.min(lookback, candles.length));
        const highs = slice.map(c => c.high).sort((a, b) => b - a);
        const lows = slice.map(c => c.low).sort((a, b) => a - b);
        return {
            resistance: highs[0],
            support: lows[0],
            resistance2: highs[Math.floor(highs.length * 0.15)],
            support2: lows[Math.floor(lows.length * 0.15)]
        };
    },

    // Trend detection
    detectTrend(candles) {
        if (candles.length < 20) return 'neutral';
        const closes = candles.map(c => c.close);
        const ema9 = this.EMAValue(closes, 9);
        const ema21 = this.EMAValue(closes, 21);
        const ema50 = this.EMAValue(closes, 50);
        const price = closes[closes.length - 1];

        if (ema9 > ema21 && ema21 > ema50 && price > ema9) return 'bullish';
        if (ema9 < ema21 && ema21 < ema50 && price < ema9) return 'bearish';
        if (ema9 > ema21) return 'slightly_bullish';
        if (ema9 < ema21) return 'slightly_bearish';
        return 'neutral';
    },

    // Momentum
    momentum(candles, period = 10) {
        if (candles.length < period + 1) return 0;
        const current = candles[candles.length - 1].close;
        const past = candles[candles.length - 1 - period].close;
        return ((current - past) / past) * 100;
    },

    // Volatility score (0-100)
    volatilityScore(candles) {
        const atr = this.ATR(candles, 14);
        if (!atr) return 0;
        const price = candles[candles.length - 1].close;
        const atrPct = (atr / price) * 100;
        // Normalize: 0.01% = low, 0.5%+ = high
        return Math.min(100, Math.max(0, (atrPct / 0.5) * 100));
    },

    // Candle pattern detection
    candlePattern(candles) {
        if (candles.length < 3) return 'none';
        const c = candles[candles.length - 1];
        const prev = candles[candles.length - 2];
        const body = Math.abs(c.close - c.open);
        const upperWick = c.high - Math.max(c.close, c.open);
        const lowerWick = Math.min(c.close, c.open) - c.low;
        const range = c.high - c.low || 0.0001;

        // Doji
        if (body / range < 0.1) return 'doji';
        // Hammer / Hanging man
        if (lowerWick > body * 2 && upperWick < body * 0.5) return 'hammer';
        // Shooting star
        if (upperWick > body * 2 && lowerWick < body * 0.5) return 'shooting_star';
        // Bullish engulfing
        if (prev.close < prev.open && c.close > c.open && c.close > prev.open && c.open < prev.close) return 'bullish_engulfing';
        // Bearish engulfing
        if (prev.close > prev.open && c.close < c.open && c.close < prev.open && c.open > prev.close) return 'bearish_engulfing';
        // Morning star
        if (candles.length >= 3) {
            const p2 = candles[candles.length - 3];
            if (p2.close < p2.open && Math.abs(prev.close - prev.open) < Math.abs(p2.close - p2.open) * 0.5 && c.close > c.open && c.close > (p2.open + p2.close) / 2) return 'morning_star';
        }
        return 'normal';
    },

    // Full analysis bundle
    fullAnalysis(candles) {
        const closes = candles.map(c => c.close);
        return {
            rsi: this.RSI(candles, 14),
            macd: this.MACD(closes),
            bollinger: this.BollingerBands(closes),
            vwap: this.VWAP(candles),
            atr: this.ATR(candles),
            stochastic: this.Stochastic(candles),
            sr: this.SupportResistance(candles),
            trend: this.detectTrend(candles),
            momentum: this.momentum(candles),
            volatility: this.volatilityScore(candles),
            pattern: this.candlePattern(candles),
            ema9: this.EMAValue(closes, 9),
            ema21: this.EMAValue(closes, 21),
            ema50: this.EMAValue(closes, 50)
        };
    }
};