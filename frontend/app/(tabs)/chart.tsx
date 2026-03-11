import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  ActivityIndicator, Platform, Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { COLORS, FONTS, SIZES, SPACING, RADIUS } from '../../constants/theme';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { height: SCREEN_HEIGHT } = Dimensions.get('window');

// Dynamic WebView import only for non-web
let WebView: any = null;
if (Platform.OS !== 'web') {
  WebView = require('react-native-webview').WebView;
}

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT'];
const INTERVALS = ['15m', '1h', '4h', '1d'];
const INTERVAL_LABELS: Record<string, string> = {
  '15m': '15min', '1h': '1H', '4h': '4H', '1d': '1D',
};

function generateChartHTML(candles: any[] = [], ema20Series: any[] = [], ema50Series: any[] = []): string {
  return `<!DOCTYPE html>
<html><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { background: #0B0E11; width: 100%; height: 100%; overflow: hidden; }
#chart { width: 100%; height: 100%; }
#loading { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); color: #848E9C; font-family: monospace; font-size: 13px; text-align: center; }
</style>
</head><body>
<div id="chart"></div>
<div id="loading">⏳ Carregando gráfico...</div>
<script src="https://unpkg.com/lightweight-charts@4.1.1/dist/lightweight-charts.standalone.production.js"></script>
<script>
var INITIAL_CANDLES = ${JSON.stringify(candles)};
var INITIAL_EMA20 = ${JSON.stringify(ema20Series)};
var INITIAL_EMA50 = ${JSON.stringify(ema50Series)};
var chart, candleSeries, ema20S, ema50S, initialized = false;
function init() {
  if (initialized) return;
  initialized = true;
  var container = document.getElementById('chart');
  chart = LightweightCharts.createChart(container, {
    width: window.innerWidth, height: window.innerHeight,
    layout: { background: { type: 'solid', color: '#0B0E11' }, textColor: '#848E9C', fontSize: 11 },
    grid: { vertLines: { color: '#1E2329', style: 1 }, horzLines: { color: '#1E2329', style: 1 } },
    crosshair: {
      mode: 1,
      vertLine: { color: '#FCD535', style: 1, width: 1, labelBackgroundColor: '#FCD535' },
      horzLine: { color: '#FCD535', style: 1, width: 1, labelBackgroundColor: '#FCD535' }
    },
    rightPriceScale: { borderColor: '#2B3139', scaleMargins: { top: 0.1, bottom: 0.1 } },
    timeScale: { borderColor: '#2B3139', timeVisible: true, secondsVisible: false },
    handleScroll: { vertTouchDrag: true },
    handleScale: { pinch: true, mouseWheel: true }
  });
  candleSeries = chart.addCandlestickSeries({
    upColor: '#0ECB81', downColor: '#F6465D', borderVisible: false,
    wickUpColor: '#0ECB81', wickDownColor: '#F6465D'
  });
  ema20S = chart.addLineSeries({ color: '#F0B90B', lineWidth: 1, title: 'EMA20', priceLineVisible: false, lastValueVisible: false });
  ema50S = chart.addLineSeries({ color: '#1890FF', lineWidth: 1, title: 'EMA50', priceLineVisible: false, lastValueVisible: false });
  window.addEventListener('resize', function() {
    chart.applyOptions({ width: window.innerWidth, height: window.innerHeight });
  });
  if (INITIAL_CANDLES.length > 0) {
    document.getElementById('loading').style.display = 'none';
    candleSeries.setData(INITIAL_CANDLES);
    if (INITIAL_EMA20.length > 0) ema20S.setData(INITIAL_EMA20);
    if (INITIAL_EMA50.length > 0) ema50S.setData(INITIAL_EMA50);
    chart.timeScale().fitContent();
  }
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
}
function handleData(data) {
  if (!initialized) init();
  if (data.type === 'candles' && data.candles && data.candles.length > 0) {
    document.getElementById('loading').style.display = 'none';
    candleSeries.setData(data.candles);
    if (data.ema20_series && data.ema20_series.length > 0) ema20S.setData(data.ema20_series);
    if (data.ema50_series && data.ema50_series.length > 0) ema50S.setData(data.ema50_series);
    chart.timeScale().fitContent();
  }
}
function onMsg(e) { try { handleData(JSON.parse(e.data)); } catch(err) {} }
window.addEventListener('message', onMsg);
document.addEventListener('message', onMsg);
window.addEventListener('load', init);
setTimeout(init, 100);
</script></body></html>`;
}

// Static HTML for initial WebView load (mobile)
const CHART_HTML_STATIC = generateChartHTML();

interface IndicatorData {
  current_price?: number;
  rsi?: number;
  macd?: number;
  macd_signal?: number;
  macd_hist?: number;
  ema20?: number;
  ema50?: number;
  bb_upper?: number;
  bb_lower?: number;
  stoch_k?: number;
  candles?: any[];
  ema20_series?: any[];
  ema50_series?: any[];
  volume?: number;
}

interface SignalData {
  signal: string;
  confidence: number;
  analysis: string;
  stop_loss_pct: number;
  take_profit_pct: number;
}

export default function ChartScreen() {
  const router = useRouter();
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [interval, setInterval] = useState('1h');
  const [indicators, setIndicators] = useState<IndicatorData | null>(null);
  const [signal, setSignal] = useState<SignalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSignal, setLoadingSignal] = useState(false);
  const [webViewReady, setWebViewReady] = useState(false);
  const webViewRef = useRef<WebView>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/indicators/${symbol}?interval=${interval}`);
      const data: IndicatorData = await res.json();
      setIndicators(data);
      if (data.candles && webViewRef.current) {
        const chartData = {
          type: 'candles',
          candles: data.candles,
          ema20_series: data.ema20_series || [],
          ema50_series: data.ema50_series || [],
        };
        webViewRef.current.postMessage(JSON.stringify(chartData));
      }
    } catch (e) {
      console.error('Indicators error:', e);
    } finally {
      setLoading(false);
    }
  }, [symbol, interval, webViewReady]);

  const sendDataToChart = useCallback(() => {
    if (indicators?.candles && webViewRef.current) {
      const chartData = {
        type: 'candles',
        candles: indicators.candles,
        ema20_series: indicators.ema20_series || [],
        ema50_series: indicators.ema50_series || [],
      };
      webViewRef.current.postMessage(JSON.stringify(chartData));
    }
  }, [indicators]);

  const fetchSignal = useCallback(async () => {
    setLoadingSignal(true);
    try {
      const res = await fetch(`${API_URL}/api/signal/${symbol}?interval=${interval}`);
      const data = await res.json();
      setSignal(data);
    } catch (e) {
      console.error('Signal error:', e);
    } finally {
      setLoadingSignal(false);
    }
  }, [symbol, interval]);

  useEffect(() => {
    fetchData();
  }, [symbol, interval]);

  useEffect(() => {
    if (webViewReady) sendDataToChart();
  }, [webViewReady, indicators]);

  const onWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'ready') {
        setWebViewReady(true);
      }
    } catch {}
  };

  const fmt = (v?: number, decimals = 2) => v != null ? v.toFixed(decimals) : '--';
  const signalColor = (s?: string) => s === 'BUY' ? COLORS.success : s === 'SELL' ? COLORS.danger : COLORS.warning;

  const rsiColor = (rsi?: number) => {
    if (!rsi) return COLORS.textPrimary;
    if (rsi > 70) return COLORS.danger;
    if (rsi < 30) return COLORS.success;
    return COLORS.textPrimary;
  };

  const macdColor = (macd?: number) => macd && macd > 0 ? COLORS.success : COLORS.danger;

  const chartHeight = SCREEN_HEIGHT * 0.42;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Gráfico</Text>
        <View style={styles.headerRight}>
          {indicators?.current_price && (
            <Text style={styles.currentPrice}>${indicators.current_price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
          )}
          <TouchableOpacity
            testID="open-analyze-btn"
            onPress={() => router.push('/analyze')}
            style={styles.scanBtn}
          >
            <Ionicons name="scan-outline" size={20} color={COLORS.primaryText} />
            <Text style={styles.scanBtnText}>Scan IA</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Symbol Selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.symbolScroll} contentContainerStyle={styles.symbolContainer}>
        {SYMBOLS.map(s => (
          <TouchableOpacity
            key={s}
            testID={`symbol-${s}`}
            onPress={() => { setSymbol(s); setWebViewReady(false); setSignal(null); }}
            style={[styles.symbolBtn, symbol === s && styles.symbolBtnActive]}
          >
            <Text style={[styles.symbolBtnText, symbol === s && styles.symbolBtnTextActive]}>
              {s.replace('USDT', '')}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Interval Selector */}
      <View style={styles.intervalRow}>
        {INTERVALS.map(iv => (
          <TouchableOpacity
            key={iv}
            testID={`interval-${iv}`}
            onPress={() => { setInterval(iv); setWebViewReady(false); }}
            style={[styles.intervalBtn, interval === iv && styles.intervalBtnActive]}
          >
            <Text style={[styles.intervalText, interval === iv && styles.intervalTextActive]}>
              {INTERVAL_LABELS[iv]}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          testID="get-ai-signal-btn"
          onPress={fetchSignal}
          disabled={loadingSignal}
          style={styles.aiBtn}
        >
          {loadingSignal ? (
            <ActivityIndicator size="small" color={COLORS.primaryText} />
          ) : (
            <>
              <Ionicons name="hardware-chip-outline" size={12} color={COLORS.primaryText} />
              <Text style={styles.aiBtnText}>IA</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Chart */}
      <View style={[styles.chartContainer, { height: chartHeight }]}>
        {loading && (
          <View style={styles.chartLoading}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        )}
        {Platform.OS === 'web' ? (
          // Web: Use iframe with embedded candle data (no cross-origin postMessage)
          <iframe
            key={`${symbol}-${interval}-${loading ? 'loading' : (indicators?.candles?.length || 0)}`}
            srcDoc={generateChartHTML(
              indicators?.candles || [],
              indicators?.ema20_series || [],
              indicators?.ema50_series || []
            )}
            style={{
              border: 'none',
              width: '100%',
              height: '100%',
              backgroundColor: COLORS.background,
            } as any}
            sandbox="allow-scripts allow-same-origin"
          />
        ) : (
          // Mobile: Use WebView with postMessage
          WebView && (
            <WebView
              ref={webViewRef}
              source={{ html: CHART_HTML_STATIC }}
              style={styles.webView}
              onMessage={onWebViewMessage}
              javaScriptEnabled
              domStorageEnabled
              scrollEnabled={false}
              originWhitelist={['*']}
              onError={(e: any) => console.error('WebView error:', e.nativeEvent)}
            />
          )
        )}
      </View>

      {/* AI Signal Strip */}
      {signal && (
        <View style={[styles.signalStrip, { borderColor: signalColor(signal.signal) }]}>
          <View style={[styles.signalBadgeSmall, { backgroundColor: `${signalColor(signal.signal)}22` }]}>
            <Text style={[styles.signalBadgeText, { color: signalColor(signal.signal) }]}>
              {signal.signal}
            </Text>
          </View>
          <Text style={styles.signalConf}>{signal.confidence}% confiança</Text>
          <View style={styles.signalLevelsSmall}>
            <Text style={styles.signalLevelText}>SL: -{signal.stop_loss_pct}%</Text>
            <Text style={[styles.signalLevelText, { color: COLORS.success }]}>TP: +{signal.take_profit_pct}%</Text>
          </View>
        </View>
      )}

      {/* Indicators Panel */}
      {indicators && (
        <ScrollView style={styles.indicatorsScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.indicatorsGrid}>
            <IndicatorCell
              label="RSI(14)"
              value={fmt(indicators.rsi)}
              valueColor={rsiColor(indicators.rsi)}
              subtext={indicators.rsi ? (indicators.rsi > 70 ? 'Sobrecomprado' : indicators.rsi < 30 ? 'Sobrevendido' : 'Neutro') : ''}
            />
            <IndicatorCell
              label="MACD"
              value={fmt(indicators.macd, 4)}
              valueColor={macdColor(indicators.macd)}
              subtext={`Sinal: ${fmt(indicators.macd_signal, 4)}`}
            />
            <IndicatorCell
              label="EMA 20"
              value={`$${indicators.ema20?.toFixed(2) || '--'}`}
              valueColor={indicators.current_price && indicators.ema20 && indicators.current_price > indicators.ema20 ? COLORS.success : COLORS.danger}
              subtext={indicators.current_price && indicators.ema20 ? (indicators.current_price > indicators.ema20 ? '↑ Acima' : '↓ Abaixo') : ''}
            />
            <IndicatorCell
              label="EMA 50"
              value={`$${indicators.ema50?.toFixed(2) || '--'}`}
              valueColor={indicators.current_price && indicators.ema50 && indicators.current_price > indicators.ema50 ? COLORS.success : COLORS.danger}
              subtext={indicators.current_price && indicators.ema50 ? (indicators.current_price > indicators.ema50 ? '↑ Acima' : '↓ Abaixo') : ''}
            />
            <IndicatorCell
              label="BB Superior"
              value={`$${indicators.bb_upper?.toFixed(2) || '--'}`}
              valueColor={COLORS.textSecondary}
              subtext=""
            />
            <IndicatorCell
              label="BB Inferior"
              value={`$${indicators.bb_lower?.toFixed(2) || '--'}`}
              valueColor={COLORS.textSecondary}
              subtext=""
            />
          </View>

          {signal && (
            <View style={styles.signalAnalysisCard}>
              <Text style={styles.signalAnalysisTitle}>ANÁLISE DA IA</Text>
              <Text style={styles.signalAnalysisText}>{signal.analysis}</Text>
            </View>
          )}
          <View style={{ height: 20 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function IndicatorCell({ label, value, valueColor, subtext }: {
  label: string; value: string; valueColor: string; subtext: string;
}) {
  return (
    <View style={styles.indicatorCell}>
      <Text style={styles.indicatorLabel}>{label}</Text>
      <Text style={[styles.indicatorValue, { color: valueColor }]}>{value}</Text>
      {subtext ? <Text style={styles.indicatorSubtext}>{subtext}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: SPACING.xs,
  },
  headerTitle: { color: COLORS.textPrimary, fontSize: SIZES.xl, fontWeight: '700' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  currentPrice: { color: COLORS.primary, fontSize: SIZES.md, fontWeight: '700', fontFamily: FONTS.mono },
  scanBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: COLORS.primary, borderRadius: RADIUS.sm,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  scanBtnText: { color: COLORS.primaryText, fontSize: SIZES.xs, fontWeight: '700' },

  symbolScroll: { flexGrow: 0 },
  symbolContainer: { paddingHorizontal: SPACING.lg, gap: 8, paddingVertical: 4 },
  symbolBtn: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
  },
  symbolBtnActive: { backgroundColor: `${COLORS.primary}22`, borderColor: COLORS.primary },
  symbolBtnText: { color: COLORS.textSecondary, fontSize: SIZES.sm, fontWeight: '600' },
  symbolBtnTextActive: { color: COLORS.primary },

  intervalRow: {
    flexDirection: 'row', paddingHorizontal: SPACING.lg, gap: 6,
    paddingVertical: 6, alignItems: 'center',
  },
  intervalBtn: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
  },
  intervalBtnActive: { backgroundColor: COLORS.surfaceHighlight, borderColor: COLORS.primary },
  intervalText: { color: COLORS.textSecondary, fontSize: SIZES.sm, fontWeight: '500' },
  intervalTextActive: { color: COLORS.primary, fontWeight: '700' },
  aiBtn: {
    marginLeft: 'auto' as any, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: COLORS.primary, borderRadius: RADIUS.sm, paddingHorizontal: 12, paddingVertical: 6,
  },
  aiBtnText: { color: COLORS.primaryText, fontSize: SIZES.sm, fontWeight: '700' },

  chartContainer: { position: 'relative', backgroundColor: COLORS.background },
  chartLoading: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 10, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  webView: { flex: 1, backgroundColor: 'transparent' },

  signalStrip: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.lg, paddingVertical: 8,
    backgroundColor: COLORS.surface, gap: 10, borderTopWidth: 1, borderBottomWidth: 1,
    borderColor: COLORS.success,
  },
  signalBadgeSmall: { borderRadius: RADIUS.sm, paddingHorizontal: 8, paddingVertical: 3 },
  signalBadgeText: { fontSize: SIZES.sm, fontWeight: '700', letterSpacing: 0.5 },
  signalConf: { color: COLORS.textSecondary, fontSize: SIZES.xs, flex: 1 },
  signalLevelsSmall: { flexDirection: 'row', gap: 8 },
  signalLevelText: { color: COLORS.danger, fontSize: SIZES.xs, fontFamily: FONTS.mono, fontWeight: '600' },

  indicatorsScroll: { flex: 1 },
  indicatorsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.sm, gap: 6,
  },
  indicatorCell: {
    width: '31%', backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    padding: SPACING.sm, borderWidth: 1, borderColor: COLORS.border,
  },
  indicatorLabel: { color: COLORS.textTertiary, fontSize: 9, fontWeight: '600', letterSpacing: 0.5, marginBottom: 4 },
  indicatorValue: { fontSize: SIZES.sm, fontWeight: '700', fontFamily: FONTS.mono },
  indicatorSubtext: { color: COLORS.textTertiary, fontSize: 9, marginTop: 2 },

  signalAnalysisCard: {
    margin: SPACING.sm, backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border,
  },
  signalAnalysisTitle: { color: COLORS.textSecondary, fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 1, marginBottom: 6 },
  signalAnalysisText: { color: COLORS.textSecondary, fontSize: SIZES.sm, lineHeight: 18 },
});
