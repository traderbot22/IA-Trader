import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { COLORS, FONTS, SIZES, SPACING, RADIUS } from '../../constants/theme';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface PriceData {
  symbol: string;
  price: number;
  change_24h: number;
  volume: number;
  high_24h: number;
  low_24h: number;
}

interface SignalData {
  symbol: string;
  signal: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  analysis: string;
  stop_loss_pct: number;
  take_profit_pct: number;
  price: number;
  timestamp?: string;
}

const SYMBOL_ICONS: Record<string, string> = {
  BTCUSDT: '₿', ETHUSDT: 'Ξ', BNBUSDT: 'B', SOLUSDT: '◎', XRPUSDT: '✕',
};

function formatPrice(price: number): string {
  if (price >= 1000) return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 1) return price.toFixed(4);
  return price.toFixed(6);
}

function formatSymbol(sym: string): string {
  return sym.replace('USDT', '/USDT');
}

export default function DashboardScreen() {
  const router = useRouter();
  const [prices, setPrices] = useState<Record<string, PriceData>>({});
  const [lastSignal, setLastSignal] = useState<SignalData | null>(null);
  const [botStatus, setBotStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasKeys, setHasKeys] = useState(false);
  const [loadingSignal, setLoadingSignal] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [pricesRes, botRes, settingsRes] = await Promise.all([
        fetch(`${API_URL}/api/prices`),
        fetch(`${API_URL}/api/bot`),
        fetch(`${API_URL}/api/settings`),
      ]);
      const [pricesData, botData, settingsData] = await Promise.all([
        pricesRes.json(),
        botRes.json(),
        settingsRes.json(),
      ]);
      setPrices(pricesData);
      setBotStatus(botData);
      setHasKeys(settingsData?.has_keys || false);
      if (botData?.last_signal) setLastSignal(botData.last_signal);
    } catch (e) {
      console.error('Fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchSignal = useCallback(async () => {
    setLoadingSignal(true);
    try {
      const res = await fetch(`${API_URL}/api/signal/BTCUSDT?interval=1h`);
      const data = await res.json();
      setLastSignal(data);
    } catch (e) {
      console.error('Signal error:', e);
    } finally {
      setLoadingSignal(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  const signalColor = (s: string) =>
    s === 'BUY' ? COLORS.success : s === 'SELL' ? COLORS.danger : COLORS.warning;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Carregando mercado...</Text>
      </View>
    );
  }

  const priceList = Object.values(prices);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>TraderAI Pro</Text>
            <View style={styles.liveRow}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          </View>
          <View style={styles.headerRight}>
            {botStatus?.is_running && (
              <View style={styles.botBadge}>
                <Ionicons name="hardware-chip" size={12} color={COLORS.success} />
                <Text style={styles.botBadgeText}>BOT ATIVO</Text>
              </View>
            )}
            {!hasKeys && (
              <View style={[styles.botBadge, { backgroundColor: 'rgba(246,70,93,0.15)', borderColor: COLORS.danger }]}>
                <Ionicons name="warning" size={12} color={COLORS.danger} />
                <Text style={[styles.botBadgeText, { color: COLORS.danger }]}>SEM CHAVES</Text>
              </View>
            )}
          </View>
        </View>

        {/* Visual Analysis Banner */}
        <TouchableOpacity
          testID="visual-analysis-banner"
          onPress={() => router.push('/analyze')}
          style={styles.analysisBanner}
        >
          <View style={styles.analysisBannerLeft}>
            <Ionicons name="scan" size={28} color={COLORS.primary} />
            <View>
              <Text style={styles.analysisBannerTitle}>Análise Visual IA</Text>
              <Text style={styles.analysisBannerSub}>Foto do gráfico → Sinal em segundos</Text>
            </View>
          </View>
          <View style={styles.analysisBannerRight}>
            <Text style={styles.analysisBannerBadge}>NOVO</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
          </View>
        </TouchableOpacity>

        {/* AI Signal Card */}
        <View style={styles.signalCard} testID="signal-card">
          <View style={styles.signalHeader}>
            <View style={styles.signalTitleRow}>
              <Ionicons name="hardware-chip-outline" size={16} color={COLORS.primary} />
              <Text style={styles.signalTitle}>SINAL IA - BTC/USDT</Text>
            </View>
            <TouchableOpacity
              testID="get-signal-btn"
              onPress={fetchSignal}
              disabled={loadingSignal}
              style={styles.signalBtn}
            >
              {loadingSignal ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <Text style={styles.signalBtnText}>Analisar</Text>
              )}
            </TouchableOpacity>
          </View>

          {lastSignal ? (
            <>
              <View style={styles.signalBody}>
                <View style={[styles.signalBadge, { backgroundColor: `${signalColor(lastSignal.signal)}22`, borderColor: signalColor(lastSignal.signal) }]}>
                  <Text style={[styles.signalAction, { color: signalColor(lastSignal.signal) }]}>
                    {lastSignal.signal === 'BUY' ? '▲ COMPRAR' : lastSignal.signal === 'SELL' ? '▼ VENDER' : '◆ AGUARDAR'}
                  </Text>
                </View>
                <View style={styles.confidenceContainer}>
                  <Text style={styles.confidenceLabel}>Confiança</Text>
                  <Text style={[styles.confidenceValue, { color: signalColor(lastSignal.signal) }]}>
                    {lastSignal.confidence}%
                  </Text>
                </View>
              </View>
              <Text style={styles.signalAnalysis}>{lastSignal.analysis}</Text>
              {lastSignal.stop_loss_pct && (
                <View style={styles.signalLevels}>
                  <View style={styles.levelItem}>
                    <Text style={styles.levelLabel}>Stop Loss</Text>
                    <Text style={[styles.levelValue, { color: COLORS.danger }]}>-{lastSignal.stop_loss_pct}%</Text>
                  </View>
                  <View style={styles.levelDivider} />
                  <View style={styles.levelItem}>
                    <Text style={styles.levelLabel}>Take Profit</Text>
                    <Text style={[styles.levelValue, { color: COLORS.success }]}>+{lastSignal.take_profit_pct}%</Text>
                  </View>
                </View>
              )}
            </>
          ) : (
            <Text style={styles.noSignalText}>Toque em "Analisar" para obter um sinal de IA</Text>
          )}
        </View>

        {/* Prices Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>MERCADO</Text>
          <Text style={styles.sectionSub}>Atualizado a cada 15s</Text>
        </View>

        {priceList.length > 0 ? (
          priceList.map((item) => (
            <View key={item.symbol} style={styles.priceRow} testID={`price-${item.symbol}`}>
              <View style={styles.priceIconContainer}>
                <Text style={styles.priceIcon}>{SYMBOL_ICONS[item.symbol] || '○'}</Text>
              </View>
              <View style={styles.priceInfo}>
                <Text style={styles.priceSymbol}>{formatSymbol(item.symbol)}</Text>
                <Text style={styles.priceVolume}>
                  Vol: {(item.volume / 1000000).toFixed(1)}M
                </Text>
              </View>
              <View style={styles.priceValues}>
                <Text style={styles.priceValue}>${formatPrice(item.price)}</Text>
                <Text style={[styles.priceChange, { color: item.change_24h >= 0 ? COLORS.success : COLORS.danger }]}>
                  {item.change_24h >= 0 ? '+' : ''}{item.change_24h.toFixed(2)}%
                </Text>
              </View>
            </View>
          ))
        ) : (
          <View style={styles.errorCard}>
            <Ionicons name="wifi-outline" size={32} color={COLORS.textTertiary} />
            <Text style={styles.errorText}>Erro ao carregar preços</Text>
          </View>
        )}

        {/* Bot Status */}
        {botStatus && (
          <View style={styles.botStatusCard} testID="bot-status-card">
            <Text style={styles.sectionTitle}>STATUS DO BOT</Text>
            <View style={styles.botStatusRow}>
              <View style={styles.botStatusItem}>
                <Text style={styles.botStatusLabel}>Par</Text>
                <Text style={styles.botStatusValue}>{botStatus.config?.symbol || 'BTCUSDT'}</Text>
              </View>
              <View style={styles.botStatusItem}>
                <Text style={styles.botStatusLabel}>Estratégia</Text>
                <Text style={styles.botStatusValue}>{botStatus.config?.strategy || 'AI'}</Text>
              </View>
              <View style={styles.botStatusItem}>
                <Text style={styles.botStatusLabel}>Status</Text>
                <Text style={[styles.botStatusValue, { color: botStatus.is_running ? COLORS.success : COLORS.textSecondary }]}>
                  {botStatus.is_running ? 'ATIVO' : 'PARADO'}
                </Text>
              </View>
              <View style={styles.botStatusItem}>
                <Text style={styles.botStatusLabel}>Intervalo</Text>
                <Text style={styles.botStatusValue}>{botStatus.config?.interval || '1h'}</Text>
              </View>
            </View>
          </View>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flex: 1 },
  loadingContainer: { flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: COLORS.textSecondary, marginTop: 12, fontSize: SIZES.md },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm,
  },
  headerTitle: { color: COLORS.primary, fontSize: SIZES.xl, fontWeight: '700', letterSpacing: 0.5 },
  headerRight: { flexDirection: 'row', gap: 8 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.success },
  liveText: { color: COLORS.success, fontSize: SIZES.xs, fontWeight: '600', letterSpacing: 1 },

  botBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(14,203,129,0.12)', borderRadius: RADIUS.sm,
    paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: COLORS.success,
  },
  botBadgeText: { color: COLORS.success, fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 0.5 },

  signalCard: {
    marginHorizontal: SPACING.lg, marginBottom: SPACING.lg,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  signalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  signalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  signalTitle: { color: COLORS.textSecondary, fontSize: SIZES.sm, fontWeight: '600', letterSpacing: 0.5 },
  signalBtn: {
    backgroundColor: `${COLORS.primary}22`, borderWidth: 1, borderColor: COLORS.primary,
    borderRadius: RADIUS.sm, paddingHorizontal: 12, paddingVertical: 6, minWidth: 70, alignItems: 'center',
  },
  signalBtnText: { color: COLORS.primary, fontSize: SIZES.sm, fontWeight: '600' },

  signalBody: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.sm },
  signalBadge: {
    borderRadius: RADIUS.md, borderWidth: 1,
    paddingHorizontal: 16, paddingVertical: 8,
  },
  signalAction: { fontSize: SIZES.lg, fontWeight: '700', letterSpacing: 1 },
  confidenceContainer: { alignItems: 'flex-end' },
  confidenceLabel: { color: COLORS.textSecondary, fontSize: SIZES.xs, marginBottom: 2 },
  confidenceValue: { fontSize: SIZES.xxl, fontWeight: '700', fontFamily: FONTS.mono },
  signalAnalysis: { color: COLORS.textSecondary, fontSize: SIZES.sm, lineHeight: 18, marginBottom: SPACING.sm },
  signalLevels: {
    flexDirection: 'row', backgroundColor: COLORS.surfaceHighlight,
    borderRadius: RADIUS.md, padding: SPACING.sm, alignItems: 'center',
  },
  levelItem: { flex: 1, alignItems: 'center' },
  levelDivider: { width: 1, height: 24, backgroundColor: COLORS.border },
  levelLabel: { color: COLORS.textSecondary, fontSize: SIZES.xs, marginBottom: 2 },
  levelValue: { fontSize: SIZES.sm, fontWeight: '700', fontFamily: FONTS.mono },
  noSignalText: { color: COLORS.textTertiary, fontSize: SIZES.sm, textAlign: 'center', paddingVertical: 12 },

  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, marginBottom: SPACING.sm,
  },
  sectionTitle: { color: COLORS.textSecondary, fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 1 },
  sectionSub: { color: COLORS.textTertiary, fontSize: SIZES.xs },

  priceRow: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: SPACING.lg, marginBottom: SPACING.sm,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border,
  },
  priceIconContainer: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: COLORS.surfaceHighlight, alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  priceIcon: { fontSize: 18, color: COLORS.primary },
  priceInfo: { flex: 1 },
  priceSymbol: { color: COLORS.textPrimary, fontSize: SIZES.md, fontWeight: '600' },
  priceVolume: { color: COLORS.textTertiary, fontSize: SIZES.xs, marginTop: 2 },
  priceValues: { alignItems: 'flex-end' },
  priceValue: { color: COLORS.textPrimary, fontSize: SIZES.md, fontWeight: '600', fontFamily: FONTS.mono },
  priceChange: { fontSize: SIZES.sm, fontWeight: '600', fontFamily: FONTS.mono, marginTop: 2 },

  errorCard: {
    alignItems: 'center', marginHorizontal: SPACING.lg,
    padding: SPACING.xl, backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
  },
  errorText: { color: COLORS.textTertiary, marginTop: 8, fontSize: SIZES.sm },

  botStatusCard: {
    marginHorizontal: SPACING.lg, marginTop: SPACING.lg,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  botStatusRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.sm },
  botStatusItem: { alignItems: 'center' },
  botStatusLabel: { color: COLORS.textTertiary, fontSize: SIZES.xs, marginBottom: 4 },
  botStatusValue: { color: COLORS.textPrimary, fontSize: SIZES.sm, fontWeight: '600', fontFamily: FONTS.mono },
});
