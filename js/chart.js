// ===== SKULL AI - Chart Engine =====
const Chart = {
    canvas: null,
    ctx: null,
    candles: [],
    width: 0,
    height: 0,
    padding: { top: 20, right: 70, bottom: 30, left: 10 },
    showEMA: true,
    showRSI: true,
    showMACD: false,
    showBB: false,
    showVWAP: false,
    priceRange: { min: 0, max: 0 },

    init() {
        this.canvas = document.getElementById('chart-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.resize();
        window.addEventListener('resize', () => this.resize());
    },

    resize() {
        if (!this.canvas) return;
        const rect = this.canvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';
        this.ctx.scale(dpr, dpr);
        this.width = rect.width;
        this.height = rect.height;
        this.render();
    },

    setCandles(candles) {
        this.candles = candles;
        this.render();
    },

    addCandle(candle) {
        this.candles.push(candle);
        if (this.candles.length > CONFIG.MAX_CANDLES) {
            this.candles.shift();
        }
        this.render();
    },

    updateLastCandle(tick) {
        if (this.candles.length === 0) return;
        const last = this.candles[this.candles.length - 1];
        last.close = tick.price;
        last.high = Math.max(last.high, tick.price);
        last.low = Math.min(last.low, tick.price);
        last.volume = (last.volume || 0) + 1;
        this.render();
    },

    render() {
        if (!this.ctx || this.width === 0) return;
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        this.drawGrid();

        if (this.candles.length < 2) {
            ctx.fillStyle = '#5a8a5a';
            ctx.font = '12px "Share Tech Mono"';
            ctx.textAlign = 'center';
            ctx.fillText('Waiting for data...', this.width / 2, this.height / 2);
            return;
        }

        this.calcPriceRange();

        if (this.showBB) this.drawBollingerBands();
        if (this.showVWAP) this.drawVWAP();
        this.drawCandles();
        if (this.showEMA) this.drawEMA();
        if (this.showRSI) this.drawRSIPanel();
        if (this.showMACD) this.drawMACDPanel();
        this.drawPriceAxis();
        this.drawLastPriceLine();
    },

    calcPriceRange() {
        let min = Infinity, max = -Infinity;
        for (const c of this.candles) {
            if (c.low < min) min = c.low;
            if (c.high > max) max = c.high;
        }
        const buffer = (max - min) * 0.1 || 0.0001;
        this.priceRange = { min: min - buffer, max: max + buffer };
    },

    drawGrid() {
        const ctx = this.ctx;
        ctx.strokeStyle = '#1a2a1a';
        ctx.lineWidth = 0.5;
        ctx.font = '10px "Share Tech Mono"';
        ctx.fillStyle = '#5a8a5a';

        const lines = 6;
        for (let i = 0; i <= lines; i++) {
            const y = this.padding.top + (this.height - this.padding.top - this.padding.bottom) * (i / lines);
            ctx.beginPath();
            ctx.moveTo(this.padding.left, y);
            ctx.lineTo(this.width - this.padding.right, y);
            ctx.stroke();
        }

        const vlines = 8;
        for (let i = 0; i <= vlines; i++) {
            const x = this.padding.left + (this.width - this.padding.left - this.padding.right) * (i / vlines);
            ctx.beginPath();
            ctx.moveTo(x, this.padding.top);
            ctx.lineTo(x, this.height - this.padding.bottom);
            ctx.stroke();
        }
    },

    drawCandles() {
        const ctx = this.ctx;
        const chartW = this.width - this.padding.left - this.padding.right;
        const chartH = this.height - this.padding.top - this.padding.bottom;
        const candleW = chartW / this.candles.length;
        const bodyW = Math.max(2, candleW * 0.6);
        const range = this.priceRange.max - this.priceRange.min || 0.0001;

        for (let i = 0; i < this.candles.length; i++) {
            const c = this.candles[i];
            const x = this.padding.left + i * candleW + candleW / 2;
            const yOpen = this.padding.top + chartH - ((c.open - this.priceRange.min) / range) * chartH;
            const yClose = this.padding.top + chartH - ((c.close - this.priceRange.min) / range) * chartH;
            const yHigh = this.padding.top + chartH - ((c.high - this.priceRange.min) / range) * chartH;
            const yLow = this.padding.top + chartH - ((c.low - this.priceRange.min) / range) * chartH;

            const isBull = c.close >= c.open;
            const color = isBull ? '#00ff41' : '#ff003c';
            const fillColor = isBull ? 'rgba(0, 255, 65, 0.3)' : 'rgba(255, 0, 60, 0.3)';

            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, yHigh);
            ctx.lineTo(x, yLow);
            ctx.stroke();

            ctx.fillStyle = fillColor;
            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(1, Math.abs(yClose - yOpen));
            ctx.fillRect(x - bodyW / 2, bodyTop, bodyW, bodyH);
            ctx.strokeRect(x - bodyW / 2, bodyTop, bodyW, bodyH);
        }
    },

    drawEMA() {
        const closes = this.candles.map(c => c.close);
        const chartH = this.height - this.padding.top - this.padding.bottom;
        const range = this.priceRange.max - this.priceRange.min || 0.0001;

        const drawLine = (data, period, color) => {
            const ema = Indicators.EMA(closes, period);
            if (ema.length < 2) return;
            const ctx = this.ctx;
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            const chartW = this.width - this.padding.left - this.padding.right;
            const candleW = chartW / this.candles.length;
            const offset = this.candles.length - ema.length;
            for (let i = 0; i < ema.length; i++) {
                const x = this.padding.left + (i + offset) * candleW + candleW / 2;
                const y = this.padding.top + chartH - ((ema[i] - this.priceRange.min) / range) * chartH;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
        };

        drawLine(closes, 9, '#00ff41');
        drawLine(closes, 21, '#ffcc00');
        drawLine(closes, 50, '#ff003c');
    },

    drawBollingerBands() {
        const closes = this.candles.map(c => c.close);
        const ctx = this.ctx;
        const chartH = this.height - this.padding.top - this.padding.bottom;
        const range = this.priceRange.max - this.priceRange.min || 0.0001;
        const chartW = this.width - this.padding.left - this.padding.right;
        const candleW = chartW / this.candles.length;

        const drawBand = (period, stdDev, color, fill) => {
            const points = [];
            for (let i = period - 1; i < closes.length; i++) {
                const bb = Indicators.BollingerBands(closes.slice(0, i + 1), period, stdDev);
                if (bb) points.push(bb);
            }
            if (points.length < 2) return;
            const offset = closes.length - points.length;

            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 0; i < points.length; i++) {
                const val = fill === 'upper' ? points[i].upper : fill === 'lower' ? points[i].lower : points[i].middle;
                const x = this.padding.left + (i + offset) * candleW + candleW / 2;
                const y = this.padding.top + chartH - ((val - this.priceRange.min) / range) * chartH;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
        };

        drawBand(20, 2, 'rgba(0, 255, 65, 0.3)', 'upper');
        drawBand(20, 2, 'rgba(0, 255, 65, 0.3)', 'lower');
        drawBand(20, 2, 'rgba(255, 204, 0, 0.3)', 'middle');
    },

    drawVWAP() {
        const vwap = Indicators.VWAP(this.candles);
        if (!vwap) return;
        const ctx = this.ctx;
        const chartH = this.height - this.padding.top - this.padding.bottom;
        const range = this.priceRange.max - this.priceRange.min || 0.0001;
        const y = this.padding.top + chartH - ((vwap - this.priceRange.min) / range) * chartH;

        ctx.strokeStyle = 'rgba(0, 200, 255, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(this.padding.left, y);
        ctx.lineTo(this.width - this.padding.right, y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#00c8ff';
        ctx.font = '10px "Share Tech Mono"';
        ctx.textAlign = 'left';
        ctx.fillText('VWAP', this.padding.left + 5, y - 5);
    },

    drawRSIPanel() {
        const ctx = this.ctx;
        const panelH = 60;
        const panelY = this.height - this.padding.bottom - panelH;
        const panelW = this.width - this.padding.left - this.padding.right;

        ctx.fillStyle = 'rgba(12, 18, 12, 0.8)';
        ctx.fillRect(this.padding.left, panelY, panelW, panelH);
        ctx.strokeStyle = '#1a2a1a';
        ctx.strokeRect(this.padding.left, panelY, panelW, panelH);

        const rsiArr = Indicators.RSIArray(this.candles, 14);
        if (rsiArr.length < 2) return;

        ctx.strokeStyle = '#ffcc00';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const candleW = panelW / this.candles.length;
        const offset = this.candles.length - rsiArr.length;
        for (let i = 0; i < rsiArr.length; i++) {
            const x = this.padding.left + (i + offset) * candleW + candleW / 2;
            const y = panelY + panelH - (rsiArr[i] / 100) * panelH;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 0, 60, 0.3)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(this.padding.left, panelY + panelH * 0.2);
        ctx.lineTo(this.padding.left + panelW, panelY + panelH * 0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(this.padding.left, panelY + panelH * 0.8);
        ctx.lineTo(this.padding.left + panelW, panelY + panelH * 0.8);
        ctx.stroke();
        ctx.setLineDash([]);

        const lastRSI = rsiArr[rsiArr.length - 1];
        ctx.fillStyle = '#ffcc00';
        ctx.font = '10px "Share Tech Mono"';
        ctx.textAlign = 'left';
        ctx.fillText('RSI: ' + lastRSI.toFixed(1), this.padding.left + 5, panelY + 12);
    },

    drawMACDPanel() {
        const ctx = this.ctx;
        const panelH = 50;
        const panelY = this.height - this.padding.bottom - 120;
        const panelW = this.width - this.padding.left - this.padding.right;

        ctx.fillStyle = 'rgba(12, 18, 12, 0.8)';
        ctx.fillRect(this.padding.left, panelY, panelW, panelH);
        ctx.strokeStyle = '#1a2a1a';
        ctx.strokeRect(this.padding.left, panelY, panelW, panelH);

        const closes = this.candles.map(c => c.close);
        if (closes.length < 35) return;

        const macdData = [];
        for (let i = 35; i <= closes.length; i++) {
            const m = Indicators.MACD(closes.slice(0, i));
            if (m) macdData.push(m);
        }
        if (macdData.length < 2) return;

        const maxVal = Math.max(...macdData.map(m => Math.abs(m.histogram))) || 0.0001;
        const candleW = panelW / this.candles.length;
        const offset = this.candles.length - macdData.length;
        const zeroY = panelY + panelH / 2;

        for (let i = 0; i < macdData.length; i++) {
            const x = this.padding.left + (i + offset) * candleW + candleW / 2;
            const h = (macdData[i].histogram / maxVal) * (panelH / 2);
            ctx.fillStyle = macdData[i].histogram >= 0 ? 'rgba(0, 255, 65, 0.5)' : 'rgba(255, 0, 60, 0.5)';
            ctx.fillRect(x - 2, h >= 0 ? zeroY - h : zeroY, 4, Math.abs(h));
        }

        ctx.strokeStyle = '#2a4a2a';
        ctx.beginPath();
        ctx.moveTo(this.padding.left, zeroY);
        ctx.lineTo(this.padding.left + panelW, zeroY);
        ctx.stroke();

        ctx.fillStyle = '#00c8ff';
        ctx.font = '10px "Share Tech Mono"';
        ctx.textAlign = 'left';
        ctx.fillText('MACD', this.padding.left + 5, panelY + 12);
    },

    drawPriceAxis() {
        const ctx = this.ctx;
        const chartH = this.height - this.padding.top - this.padding.bottom;
        const range = this.priceRange.max - this.priceRange.min || 0.0001;
        const decimals = range < 0.1 ? 5 : range < 1 ? 4 : range < 10 ? 3 : 2;

        ctx.fillStyle = '#5a8a5a';
        ctx.font = '10px "Share Tech Mono"';
        ctx.textAlign = 'left';

        const lines = 6;
        for (let i = 0; i <= lines; i++) {
            const price = this.priceRange.max - (range * i / lines);
            const y = this.padding.top + (chartH * i / lines);
            ctx.fillText(price.toFixed(decimals), this.width - this.padding.right + 5, y + 3);
        }
    },

    drawLastPriceLine() {
        if (this.candles.length === 0) return;
        const ctx = this.ctx;
        const lastPrice = this.candles[this.candles.length - 1].close;
        const chartH = this.height - this.padding.top - this.padding.bottom;
        const range = this.priceRange.max - this.priceRange.min || 0.0001;
        const y = this.padding.top + chartH - ((lastPrice - this.priceRange.min) / range) * chartH;
        const decimals = range < 0.1 ? 5 : range < 1 ? 4 : range < 10 ? 3 : 2;

        ctx.strokeStyle = '#00ff41';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(this.padding.left, y);
        ctx.lineTo(this.width - this.padding.right, y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#00ff41';
        ctx.fillRect(this.width - this.padding.right, y - 8, this.padding.right, 16);
        ctx.fillStyle = '#0a0e0a';
        ctx.font = 'bold 10px "Share Tech Mono"';
        ctx.textAlign = 'center';
        ctx.fillText(lastPrice.toFixed(decimals), this.width - this.padding.right / 2, y + 3);
    },

    clear() {
        this.candles = [];
        if (this.ctx) this.ctx.clearRect(0, 0, this.width, this.height);
    }
};
