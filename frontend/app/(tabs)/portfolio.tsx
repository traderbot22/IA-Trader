import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SIZES, SPACING, RADIUS } from '../../constants/theme';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Balance {
  asset: string;
  free: number;
  locked: number;
  total: number;
}

interface Trade {
  symbol: string;
  side: string;
  quantity: number;
  price: number;
  total_usdt: number;
  status: string;
  profit_loss?: number;
  profit_loss_pct?: number;
  signal?: string;
  confidence?: number;
  stop_loss?: number;
  take_profit?: number;
  created_at: string;
}

const ASSET_COLORS: Record<string, string> = {
  BTC: '#F7931A', ETH: '#627EEA', BNB: '#F3BA2F', SOL: '#9945FF',
  USDT: '#26A17B', XRP: '#346CC8', ADA: '#0033AD', BNB2: '#F0B90B',
};

function getAssetColor(asset: string): string {
  return ASSET_COLORS[asset] || COLORS.primary;
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return dateStr;
  }
}

export default function PortfolioScreen() {
  const [balances, setBalances] = useState<Balance[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasKeys, setHasKeys] = useState(false);
  const [totalUSDT, setTotalUSDT] = useState(0);
  const [activeTab, setActiveTab] = useState<'balances' | 'trades'>('balances');

  const fetchData = useCallback(async () => {
    try {
      const [accountRes, tradesRes, settingsRes] = await Promise.all([
        fetch(`${API_URL}/api/account`),
        fetch(`${API_URL}/api/trades?limit=50`),
        fetch(`${API_URL}/api/settings`),
      ]);
      const [accountData, tradesData, settingsData] = await Promise.all([
        accountRes.json(),
        tradesRes.json(),
        settingsRes.json(),
      ]);

      if (accountData.balances) {
        setBalances(accountData.balances);
        setHasKeys(true);
        // Calculate total in USDT (approximate)
        const usdt = accountData.balances.find((b: Balance) => b.asset === 'USDT');
        setTotalUSDT(usdt?.total || 0);
      } else if (accountData.error === 'geo_restriction') {
        setHasKeys(settingsData?.has_keys || false);
        // Show geo restriction message but don't show "no keys" warning
        if (settingsData?.has_keys) setHasKeys(true);
      } else {
        setHasKeys(settingsData?.has_keys || false);
      }

      setTrades(tradesData.trades || []);
    } catch (e) {
      console.error('Portfolio error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  // Calculate P&L
  const closedTrades = trades.filter(t => t.status === 'CLOSED');
  const totalPnL = closedTrades.reduce((acc, t) => acc + (t.profit_loss || 0), 0);
  const winTrades = closedTrades.filter(t => (t.profit_loss || 0) > 0).length;
  const winRate = closedTrades.length > 0 ? (winTrades / closedTrades.length) * 100 : 0;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Portfolio</Text>
        </View>

        {/* No Keys Warning */}
        {!hasKeys && (
          <View style={styles.warningCard} testID="no-keys-warning">
            <Ionicons name="key-outline" size={24} color={COLORS.warning} />
            <View style={styles.warningText}>
              <Text style={styles.warningTitle}>Conecte sua Binance</Text>
              <Text style={styles.warningDesc}>Configure as API Keys nas Configurações para ver seus saldos reais.</Text>
            </View>
          </View>
        )}

        {/* Summary Cards */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { flex: 1 }]}>
            <Text style={styles.summaryLabel}>Saldo USDT</Text>
            <Text style={styles.summaryValue}>${totalUSDT.toFixed(2)}</Text>
          </View>
          <View style={[styles.summaryCard, styles.summaryCardPnL, { flex: 1 }]}>
            <Text style={styles.summaryLabel}>P&L Total</Text>
            <Text style={[styles.summaryValue, { color: totalPnL >= 0 ? COLORS.success : COLORS.danger }]}>
              {totalPnL >= 0 ? '+' : ''}{totalPnL.toFixed(2)} USDT
            </Text>
          </View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{trades.length}</Text>
            <Text style={styles.statLabel}>Total Trades</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{closedTrades.length}</Text>
            <Text style={styles.statLabel}>Fechados</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: winRate > 50 ? COLORS.success : COLORS.danger }]}>
              {winRate.toFixed(0)}%
            </Text>
            <Text style={styles.statLabel}>Win Rate</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{trades.filter(t => t.status === 'OPEN').length}</Text>
            <Text style={styles.statLabel}>Abertas</Text>
          </View>
        </View>

        {/* Tab Selector */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            testID="tab-balances"
            onPress={() => setActiveTab('balances')}
            style={[styles.tabBtn, activeTab === 'balances' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabBtnText, activeTab === 'balances' && styles.tabBtnTextActive]}>
              Ativos
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="tab-trades"
            onPress={() => setActiveTab('trades')}
            style={[styles.tabBtn, activeTab === 'trades' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabBtnText, activeTab === 'trades' && styles.tabBtnTextActive]}>
              Histórico ({trades.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Balances Tab */}
        {activeTab === 'balances' && (
          <View style={styles.section}>
            {balances.length > 0 ? (
              balances.map((b) => (
                <View key={b.asset} style={styles.balanceRow} testID={`balance-${b.asset}`}>
                  <View style={[styles.assetIcon, { backgroundColor: `${getAssetColor(b.asset)}22` }]}>
                    <Text style={[styles.assetIconText, { color: getAssetColor(b.asset) }]}>
                      {b.asset.charAt(0)}
                    </Text>
                  </View>
                  <View style={styles.assetInfo}>
                    <Text style={styles.assetName}>{b.asset}</Text>
                    <Text style={styles.assetFree}>Disponível: {b.free.toFixed(6)}</Text>
                    {b.locked > 0 && (
                      <Text style={styles.assetLocked}>Bloqueado: {b.locked.toFixed(6)}</Text>
                    )}
                  </View>
                  <Text style={styles.assetTotal}>{b.total.toFixed(6)}</Text>
                </View>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="wallet-outline" size={48} color={COLORS.textTertiary} />
                <Text style={styles.emptyText}>
                  {hasKeys ? 'Nenhum ativo encontrado' : 'Configure as API Keys para ver ativos'}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Trades Tab */}
        {activeTab === 'trades' && (
          <View style={styles.section}>
            {trades.length > 0 ? (
              trades.map((t, i) => (
                <View key={i} style={styles.tradeCard} testID={`trade-${i}`}>
                  <View style={styles.tradeHeader}>
                    <View style={styles.tradeHeaderLeft}>
                      <View style={[styles.tradeSide, { backgroundColor: t.side === 'BUY' ? `${COLORS.success}22` : `${COLORS.danger}22` }]}>
                        <Text style={[styles.tradeSideText, { color: t.side === 'BUY' ? COLORS.success : COLORS.danger }]}>
                          {t.side === 'BUY' ? '▲' : '▼'} {t.side}
                        </Text>
                      </View>
                      <Text style={styles.tradeSymbol}>{t.symbol}</Text>
                    </View>
                    <View style={[
                      styles.tradeStatusBadge,
                      { backgroundColor: t.status === 'OPEN' ? `${COLORS.warning}22` : `${COLORS.secondary}22` }
                    ]}>
                      <Text style={[styles.tradeStatusText, { color: t.status === 'OPEN' ? COLORS.warning : COLORS.textSecondary }]}>
                        {t.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.tradeDetails}>
                    <View style={styles.tradeDetailItem}>
                      <Text style={styles.tradeDetailLabel}>Quantidade</Text>
                      <Text style={styles.tradeDetailValue}>{t.quantity?.toFixed(6)}</Text>
                    </View>
                    <View style={styles.tradeDetailItem}>
                      <Text style={styles.tradeDetailLabel}>Preço</Text>
                      <Text style={styles.tradeDetailValue}>${t.price?.toFixed(2)}</Text>
                    </View>
                    <View style={styles.tradeDetailItem}>
                      <Text style={styles.tradeDetailLabel}>Total</Text>
                      <Text style={styles.tradeDetailValue}>${t.total_usdt?.toFixed(2)}</Text>
                    </View>
                    {t.profit_loss !== undefined && t.profit_loss !== null && (
                      <View style={styles.tradeDetailItem}>
                        <Text style={styles.tradeDetailLabel}>P&L</Text>
                        <Text style={[styles.tradeDetailValue, { color: t.profit_loss >= 0 ? COLORS.success : COLORS.danger }]}>
                          {t.profit_loss >= 0 ? '+' : ''}{t.profit_loss?.toFixed(2)}
                        </Text>
                      </View>
                    )}
                  </View>

                  {(t.stop_loss || t.take_profit) && (
                    <View style={styles.tradeLevels}>
                      {t.stop_loss && (
                        <Text style={styles.tradeLevelText}>SL: ${t.stop_loss?.toFixed(2)}</Text>
                      )}
                      {t.take_profit && (
                        <Text style={[styles.tradeLevelText, { color: COLORS.success }]}>TP: ${t.take_profit?.toFixed(2)}</Text>
                      )}
                    </View>
                  )}

                  {t.signal && (
                    <Text style={styles.tradeSignalText}>
                      Sinal IA: {t.signal} ({t.confidence?.toFixed(0)}%)
                    </Text>
                  )}

                  <Text style={styles.tradeDate}>{formatDate(t.created_at)}</Text>
                </View>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="swap-horizontal-outline" size={48} color={COLORS.textTertiary} />
                <Text style={styles.emptyText}>Nenhuma operação registrada ainda</Text>
                <Text style={styles.emptySubText}>Inicie o bot ou faça uma operação manual</Text>
              </View>
            )}
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  loadingContainer: { flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },

  header: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm },
  headerTitle: { color: COLORS.textPrimary, fontSize: SIZES.xl, fontWeight: '700' },

  warningCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: SPACING.lg, marginBottom: SPACING.md,
    backgroundColor: `${COLORS.warning}11`, borderRadius: RADIUS.lg,
    padding: SPACING.md, borderWidth: 1, borderColor: `${COLORS.warning}44`,
  },
  warningText: { flex: 1 },
  warningTitle: { color: COLORS.warning, fontSize: SIZES.sm, fontWeight: '700', marginBottom: 2 },
  warningDesc: { color: COLORS.textSecondary, fontSize: SIZES.xs, lineHeight: 16 },

  summaryRow: { flexDirection: 'row', paddingHorizontal: SPACING.lg, gap: 10, marginBottom: 10 },
  summaryCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  summaryCardPnL: {},
  summaryLabel: { color: COLORS.textSecondary, fontSize: SIZES.xs, fontWeight: '600', letterSpacing: 0.5, marginBottom: 6 },
  summaryValue: { color: COLORS.textPrimary, fontSize: SIZES.xl, fontWeight: '700', fontFamily: FONTS.mono },

  statsRow: {
    flexDirection: 'row', marginHorizontal: SPACING.lg, marginBottom: SPACING.md,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: COLORS.border, paddingVertical: SPACING.md,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { color: COLORS.textPrimary, fontSize: SIZES.lg, fontWeight: '700', fontFamily: FONTS.mono },
  statLabel: { color: COLORS.textTertiary, fontSize: SIZES.xs, marginTop: 2 },
  statDivider: { width: 1, backgroundColor: COLORS.border },

  tabRow: {
    flexDirection: 'row', marginHorizontal: SPACING.lg, marginBottom: SPACING.md,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: 4,
    borderWidth: 1, borderColor: COLORS.border,
  },
  tabBtn: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.sm - 2 },
  tabBtnActive: { backgroundColor: COLORS.surfaceHighlight },
  tabBtnText: { color: COLORS.textSecondary, fontSize: SIZES.sm, fontWeight: '600' },
  tabBtnTextActive: { color: COLORS.textPrimary, fontWeight: '700' },

  section: { paddingHorizontal: SPACING.lg },

  balanceRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    padding: SPACING.md, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border,
  },
  assetIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  assetIconText: { fontSize: SIZES.lg, fontWeight: '700' },
  assetInfo: { flex: 1 },
  assetName: { color: COLORS.textPrimary, fontSize: SIZES.md, fontWeight: '600' },
  assetFree: { color: COLORS.textSecondary, fontSize: SIZES.xs, marginTop: 2, fontFamily: FONTS.mono },
  assetLocked: { color: COLORS.warning, fontSize: SIZES.xs, fontFamily: FONTS.mono },
  assetTotal: { color: COLORS.textPrimary, fontSize: SIZES.md, fontWeight: '700', fontFamily: FONTS.mono },

  tradeCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    padding: SPACING.md, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border,
  },
  tradeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  tradeHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tradeSide: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.sm },
  tradeSideText: { fontSize: SIZES.sm, fontWeight: '700' },
  tradeSymbol: { color: COLORS.textPrimary, fontSize: SIZES.md, fontWeight: '600' },
  tradeStatusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.sm },
  tradeStatusText: { fontSize: SIZES.xs, fontWeight: '600' },
  tradeDetails: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 6 },
  tradeDetailItem: {},
  tradeDetailLabel: { color: COLORS.textTertiary, fontSize: SIZES.xs },
  tradeDetailValue: { color: COLORS.textPrimary, fontSize: SIZES.sm, fontWeight: '600', fontFamily: FONTS.mono },
  tradeLevels: { flexDirection: 'row', gap: 12, marginBottom: 4 },
  tradeLevelText: { color: COLORS.danger, fontSize: SIZES.xs, fontFamily: FONTS.mono },
  tradeSignalText: { color: COLORS.textTertiary, fontSize: SIZES.xs, marginBottom: 2 },
  tradeDate: { color: COLORS.textTertiary, fontSize: SIZES.xs },

  emptyState: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { color: COLORS.textSecondary, fontSize: SIZES.md, marginTop: 12, textAlign: 'center' },
  emptySubText: { color: COLORS.textTertiary, fontSize: SIZES.sm, marginTop: 4, textAlign: 'center' },
});
