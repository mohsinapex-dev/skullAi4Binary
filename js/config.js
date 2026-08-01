// ===== SKULL AI - Configuration =====
const CONFIG = {
    // TradoWix WebSocket endpoint (found from site scan)
    WS_URL: 'wss://api.tradowix.com/ws',
    API_BASE: 'https://api.tradowix.com',
    TRADOWIX_URL: 'https://tradowix.com/trading',

    // Chart settings
    MAX_CANDLES: 200,
    CANDLE_TYPES: {
        '5s': 5, '15s': 15, '30s': 30, '1m': 60, '5m': 300,
        '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400
    },

    // Backtest time options in seconds
    BACKTEST_TIMES: {
        '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400
    },

    // AI settings
    AI_CONFIDENCE_THRESHOLD: 65,
    AI_MIN_CANDLES: 20,

    // Storage keys
    STORAGE_KEY: 'skull_ai_strategies',
    SETTINGS_KEY: 'skull_ai_settings'
};

// Trading pairs - OTC + standard (based on TradoWix asset list)
const PAIRS = [
    // OTC Forex
    { symbol: 'EUR/USD (OTC)', base: 'EURUSD', type: 'otc', category: 'forex' },
    { symbol: 'GBP/USD (OTC)', base: 'GBPUSD', type: 'otc', category: 'forex' },
    { symbol: 'USD/JPY (OTC)', base: 'USDJPY', type: 'otc', category: 'forex' },
    { symbol: 'AUD/USD (OTC)', base: 'AUDUSD', type: 'otc', category: 'forex' },
    { symbol: 'USD/CAD (OTC)', base: 'USDCAD', type: 'otc', category: 'forex' },
    { symbol: 'EUR/JPY (OTC)', base: 'EURJPY', type: 'otc', category: 'forex' },
    { symbol: 'EUR/GBP (OTC)', base: 'EURGBP', type: 'otc', category: 'forex' },
    { symbol: 'USD/CHF (OTC)', base: 'USDCHF', type: 'otc', category: 'forex' },
    { symbol: 'NZD/USD (OTC)', base: 'NZDUSD', type: 'otc', category: 'forex' },
    { symbol: 'GBP/JPY (OTC)', base: 'GBPJPY', type: 'otc', category: 'forex' },
    { symbol: 'AUD/CAD (OTC)', base: 'AUDCAD', type: 'otc', category: 'forex' },
    { symbol: 'AUD/JPY (OTC)', base: 'AUDJPY', type: 'otc', category: 'forex' },
    { symbol: 'CAD/JPY (OTC)', base: 'CADJPY', type: 'otc', category: 'forex' },
    { symbol: 'USD/INR (OTC)', base: 'USDINR', type: 'otc', category: 'forex' },
    { symbol: 'USD/BRL (OTC)', base: 'USDBRL', type: 'otc', category: 'forex' },
    { symbol: 'USD/TRY (OTC)', base: 'USDTRY', type: 'otc', category: 'forex' },
    { symbol: 'USD/ZAR (OTC)', base: 'USDZAR', type: 'otc', category: 'forex' },
    { symbol: 'EUR/AUD (OTC)', base: 'EURAUD', type: 'otc', category: 'forex' },

    // Standard Forex
    { symbol: 'EUR/USD', base: 'EURUSD', type: 'standard', category: 'forex' },
    { symbol: 'GBP/USD', base: 'GBPUSD', type: 'standard', category: 'forex' },
    { symbol: 'USD/JPY', base: 'USDJPY', type: 'standard', category: 'forex' },
    { symbol: 'AUD/USD', base: 'AUDUSD', type: 'standard', category: 'forex' },
    { symbol: 'USD/CAD', base: 'USDCAD', type: 'standard', category: 'forex' },
    { symbol: 'USD/CHF', base: 'USDCHF', type: 'standard', category: 'forex' },
    { symbol: 'NZD/USD', base: 'NZDUSD', type: 'standard', category: 'forex' },

    // Crypto
    { symbol: 'BTC/USD (OTC)', base: 'BTCUSD', type: 'otc', category: 'crypto' },
    { symbol: 'ETH/USD (OTC)', base: 'ETHUSD', type: 'otc', category: 'crypto' },
    { symbol: 'LTC/USD (OTC)', base: 'LTCUSD', type: 'otc', category: 'crypto' },
    { symbol: 'XRP/USD (OTC)', base: 'XRPUSD', type: 'otc', category: 'crypto' },
    { symbol: 'BTC/USD', base: 'BTCUSD', type: 'standard', category: 'crypto' },
    { symbol: 'ETH/USD', base: 'ETHUSD', type: 'standard', category: 'crypto' },

    // Commodities
    { symbol: 'GOLD (OTC)', base: 'XAUUSD', type: 'otc', category: 'commodity' },
    { symbol: 'SILVER (OTC)', base: 'XAGUSD', type: 'otc', category: 'commodity' },
    { symbol: 'OIL (OTC)', base: 'USOIL', type: 'otc', category: 'commodity' },
    { symbol: 'GOLD', base: 'XAUUSD', type: 'standard', category: 'commodity' },
    { symbol: 'SILVER', base: 'XAGUSD', type: 'standard', category: 'commodity' },
    { symbol: 'OIL', base: 'USOIL', type: 'standard', category: 'commodity' }
];

// Helper: get pair by symbol
function getPair(symbol) {
    return PAIRS.find(p => p.symbol === symbol);
}

// Helper: normalize OTC symbol for API
function normalizeSymbol(symbol) {
    return symbol.replace(/\s*\(OTC\)\s*/gi, '').replace(/-OTC$/i, '').replace(/\s+OTC$/i, '').trim();
}