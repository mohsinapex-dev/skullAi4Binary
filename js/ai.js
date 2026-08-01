// ===== SKULL AI - Deep Analysis Engine =====
const AI = {
    ready: false,
    liveMode: false,
    lastSignal: null,
    signalHistory: [],
    minConfidence: CONFIG.AI_CONFIDENCE_THRESHOLD,

    // Deep multi-factor analysis
    analyze(candles) {
        if (candles.length < CONFIG.AI_MIN_CANDLES) {
            return { action: 'WAIT', confidence: 0, reasons: ['Insufficient data'] };
        }

        const analysis = Indicators.fullAnalysis(candles);
        let bullScore = 0;
        let bearScore = 0;
        const reasons = [];

        // 1. Trend Analysis (weight: 20)
        if (analysis.trend === 'bullish') {
            bullScore += 20;
            reasons.push('Strong uptrend (EMA 9>21>50)');
        } else if (analysis.trend === 'bearish') {
            bearScore += 20;
            reasons.push('Strong downtrend (EMA 9<21<50)');
        } else if (analysis.trend === 'slightly_bullish') {
            bullScore += 10;
            reasons.push('Slight uptrend (EMA9>EMA21)');
        } else if (analysis.trend === 'slightly_bearish') {
            bearScore += 10;
            reasons.push('Slight downtrend (EMA9<EMA21)');
        }

        // 2. RSI Analysis (weight: 15)
        if (analysis.rsi !== null) {
            if (analysis.rsi < 30) {
                bullScore += 15;
                reasons.push('RSI oversold (' + analysis.rsi.toFixed(0) + ')');
            } else if (analysis.rsi > 70) {
                bearScore += 15;
                reasons.push('RSI overbought (' + analysis.rsi.toFixed(0) + ')');
            } else if (analysis.rsi < 45) {
                bullScore += 5;
            } else if (analysis.rsi > 55) {
                bearScore += 5;
            }
        }

        // 3. MACD Analysis (weight: 15)
        if (analysis.macd) {
            if (analysis.macd.histogram > 0 && analysis.macd.macd > analysis.macd.signal) {
                bullScore += 15;
                reasons.push('MACD bullish crossover');
            } else if (analysis.macd.histogram < 0 && analysis.macd.macd < analysis.macd.signal) {
                bearScore += 15;
                reasons.push('MACD bearish crossover');
            }
        }

        // 4. Bollinger Bands (weight: 10)
        if (analysis.bollinger) {
            const price = candles[candles.length - 1].close;
            if (price <= analysis.bollinger.lower) {
                bullScore += 10;
                reasons.push('Price at lower Bollinger Band');
            } else if (price >= analysis.bollinger.upper) {
                bearScore += 10;
                reasons.push('Price at upper Bollinger Band');
            }
        }

        // 5. Stochastic (weight: 10)
        if (analysis.stochastic !== null) {
            if (analysis.stochastic < 20) {
                bullScore += 10;
                reasons.push('Stochastic oversold');
            } else if (analysis.stochastic > 80) {
                bearScore += 10;
                reasons.push('Stochastic overbought');
            }
        }

        // 6. Candle Pattern (weight: 10)
        const pattern = analysis.pattern;
        if (pattern === 'hammer' || pattern === 'bullish_engulfing' || pattern === 'morning_star') {
            bullScore += 10;
            reasons.push('Bullish pattern: ' + pattern);
        } else if (pattern === 'shooting_star' || pattern === 'bearish_engulfing') {
            bearScore += 10;
            reasons.push('Bearish pattern: ' + pattern);
        } else if (pattern === 'doji') {
            reasons.push('Indecision (doji)');
        }

        // 7. Momentum (weight: 10)
        if (analysis.momentum > 0.1) {
            bullScore += 10;
            reasons.push('Positive momentum (' + analysis.momentum.toFixed(2) + '%)');
        } else if (analysis.momentum < -0.1) {
            bearScore += 10;
            reasons.push('Negative momentum (' + analysis.momentum.toFixed(2) + '%)');
        }

        // 8. VWAP (weight: 5)
        if (analysis.vwap) {
            const price = candles[candles.length - 1].close;
            if (price > analysis.vwap) {
                bullScore += 5;
                reasons.push('Price above VWAP');
            } else {
                bearScore += 5;
                reasons.push('Price below VWAP');
            }
        }

        // 9. Support/Resistance (weight: 5)
        if (analysis.sr && analysis.sr.support && analysis.sr.resistance) {
            const price = candles[candles.length - 1].close;
            const distToSupport = Math.abs(price - analysis.sr.support) / price;
            const distToResistance = Math.abs(price - analysis.sr.resistance) / price;
            if (distToSupport < 0.002) {
                bullScore += 5;
                reasons.push('Near support level');
            } else if (distToResistance < 0.002) {
                bearScore += 5;
                reasons.push('Near resistance level');
            }
        }

        // Calculate final signal
        const totalScore = bullScore + bearScore;
        const confidence = totalScore > 0 ? Math.max(bullScore, bearScore) / totalScore * 100 : 0;
        let action = 'WAIT';

        if (bullScore > bearScore && confidence >= this.minConfidence && bullScore >= 40) {
            action = 'BUY';
        } else if (bearScore > bullScore && confidence >= this.minConfidence && bearScore >= 40) {
            action = 'SELL';
        }

        // Volatility filter - avoid trading in extreme volatility
        if (analysis.volatility > 85 && action !== 'WAIT') {
            reasons.push('High volatility - caution');
        }

        return {
            action: action,
            confidence: Math.round(confidence),
            bullScore: bullScore,
            bearScore: bearScore,
            reasons: reasons,
            analysis: analysis
        };
    },

    // Activate AI after backtest
    activate() {
        this.ready = true;
        const status = document.getElementById('ai-status');
        if (status) {
            status.classList.add('active');
            status.innerHTML = '<div class="ai-idle">AI ACTIVE</div><div class="ai-hint">Ready for live analysis</div>';
        }
    },

    // Start live analysis mode
    startLive() {
        if (!this.ready) {
            App.notify('Run backtest first to activate AI', 'error');
            return false;
        }
        this.liveMode = true;
        return true;
    },

    stopLive() {
        this.liveMode = false;
    },

    // Process live tick for signal
    processLiveSignal(candles, pair) {
        if (!this.liveMode || !this.ready) return;

        const signal = this.analyze(candles);

        // Only signal on new candle or significant change
        if (signal.action !== 'WAIT' && signal.confidence >= this.minConfidence) {
            const now = Date.now();
            // Prevent duplicate signals within 10 seconds
            if (this.lastSignal && (now - this.lastSignal.time) < 10000 && this.lastSignal.action === signal.action) {
                return;
            }

            this.lastSignal = {
                action: signal.action,
                confidence: signal.confidence,
                pair: pair.symbol,
                time: now,
                reasons: signal.reasons
            };

            this.signalHistory.unshift(this.lastSignal);
            if (this.signalHistory.length > 50) this.signalHistory.pop();

            App.displaySignal(this.lastSignal);
            App.addLogEntry(this.lastSignal);
        } else if (signal.action === 'WAIT') {
            App.displaySignal({
                action: 'WAIT',
                confidence: signal.confidence,
                pair: pair.symbol,
                time: Date.now()
            });
        }

        // Update market structure display
        App.updateMarketStructure(signal.analysis);
    }
};