import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Switch, ActivityIndicator, KeyboardAvoidingView, Platform, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS, FONTS, SIZES, SPACING, RADIUS } from '../../constants/theme';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const STRATEGIES = [
  { key: 'AI_COMBINED', label: 'IA Combinada', desc: 'Todos os indicadores + IA' },
  { key: 'RSI', label: 'RSI', desc: 'Sobrecomprado/Sobrevendido' },
  { key: 'MACD', label: 'MACD', desc: 'Cruzamento de linhas' },
  { key: 'EMA_CROSS', label: 'Cruzamento EMA', desc: 'EMA 20/50 cross' },
];

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT', 'ADAUSDT'];
const INTERVALS = ['15m', '30m', '1h', '4h', '1d'];

interface BotConfig {
  enabled: boolean;
  symbol: string;
  strategy: string;
  trade_amount_usdt: number;
  stop_loss_pct: number;
  take_profit_pct: number;
  max_risk_pct: number;
  interval: string;
}

interface BotStatus {
  config: BotConfig;
  is_running: boolean;
  last_signal: any;
}

export default function BotScreen() {
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [config, setConfig] = useState<BotConfig>({
    enabled: false, symbol: 'BTCUSDT', strategy: 'AI_COMBINED',
    trade_amount_usdt: 100, stop_loss_pct: 2, take_profit_pct: 4,
    max_risk_pct: 5, interval: '1h',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [trades, setTrades] = useState<any[]>([]);

  const fetchStatus = useCallback(async () => {
    try {
      const [botRes, tradesRes] = await Promise.all([
        fetch(`${API_URL}/api/bot`),
        fetch(`${API_URL}/api/trades?limit=5`),
      ]);
      const [botData, tradesData] = await Promise.all([botRes.json(), tradesRes.json()]);
      setStatus(botData);
      if (botData.config) setConfig(botData.config);
      setTrades(tradesData.trades || []);
    } catch (e) {
      console.error('Bot status error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const saveConfig = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/bot/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('✅ Sucesso', 'Configurações do bot salvas!');
        fetchStatus();
      }
    } catch (e) {
      Alert.alert('Erro', 'Falha ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  const toggleBot = async () => {
    const endpoint = status?.is_running ? '/api/bot/stop' : '/api/bot/start';
    setActionLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      const res = await fetch(`${API_URL}${endpoint}`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(status?.is_running ? '🛑 Bot Parado' : '🚀 Bot Iniciado', data.message);
        fetchStatus();
      } else if (data.detail) {
        Alert.alert('⚠️ Atenção', data.detail);
      }
    } catch (e) {
      Alert.alert('Erro', 'Falha ao controlar bot');
    } finally {
      setActionLoading(false);
    }
  };

  const runOnce = async () => {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/bot/run-once`, { method: 'POST' });
      const data = await res.json();
      Alert.alert('✅ Ciclo Executado', data.message || 'Bot executou um ciclo de análise');
      fetchStatus();
    } catch (e) {
      Alert.alert('Erro', 'Falha ao executar ciclo');
    } finally {
      setActionLoading(false);
    }
  };

  const signalColor = (s?: string) =>
    s === 'BUY' ? COLORS.success : s === 'SELL' ? COLORS.danger : COLORS.warning;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const isRunning = status?.is_running || false;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>Bot Automático</Text>
              <Text style={styles.headerSub}>Trader com IA</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: isRunning ? `${COLORS.success}22` : `${COLORS.secondary}22`, borderColor: isRunning ? COLORS.success : COLORS.secondary }]}>
              <View style={[styles.statusDot, { backgroundColor: isRunning ? COLORS.success : COLORS.textTertiary }]} />
              <Text style={[styles.statusText, { color: isRunning ? COLORS.success : COLORS.textTertiary }]}>
                {isRunning ? 'ATIVO' : 'INATIVO'}
              </Text>
            </View>
          </View>

          {/* Bot Control */}
          <View style={styles.controlCard}>
            <TouchableOpacity
              testID="bot-toggle-btn"
              onPress={toggleBot}
              disabled={actionLoading}
              style={[styles.toggleBtn, { backgroundColor: isRunning ? COLORS.danger : COLORS.success }]}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name={isRunning ? 'stop-circle' : 'play-circle'} size={22} color="#fff" />
                  <Text style={styles.toggleBtnText}>{isRunning ? 'PARAR BOT' : 'INICIAR BOT'}</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              testID="run-once-btn"
              onPress={runOnce}
              disabled={actionLoading}
              style={styles.runOnceBtn}
            >
              <Ionicons name="flash-outline" size={16} color={COLORS.primary} />
              <Text style={styles.runOnceBtnText}>Executar Agora</Text>
            </TouchableOpacity>
          </View>

          {/* Last Signal */}
          {status?.last_signal && (
            <View style={styles.signalCard} testID="last-signal-card">
              <Text style={styles.cardTitle}>ÚLTIMO SINAL</Text>
              <View style={styles.signalRow}>
                <View style={[styles.signalBadge, { backgroundColor: `${signalColor(status.last_signal.signal)}22`, borderColor: signalColor(status.last_signal.signal) }]}>
                  <Text style={[styles.signalText, { color: signalColor(status.last_signal.signal) }]}>
                    {status.last_signal.signal === 'BUY' ? '▲ COMPRAR' : status.last_signal.signal === 'SELL' ? '▼ VENDER' : '◆ AGUARDAR'}
                  </Text>
                </View>
                <Text style={[styles.signalConf, { color: signalColor(status.last_signal.signal) }]}>
                  {status.last_signal.confidence}%
                </Text>
              </View>
              {status.last_signal.analysis && (
                <Text style={styles.signalAnalysis}>{status.last_signal.analysis}</Text>
              )}
            </View>
          )}

          {/* Configuration */}
          <View style={styles.configCard}>
            <Text style={styles.cardTitle}>CONFIGURAÇÃO</Text>

            {/* Symbol */}
            <Text style={styles.fieldLabel}>Par de Negociação</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.optionScroll} contentContainerStyle={styles.optionContainer}>
              {SYMBOLS.map(s => (
                <TouchableOpacity
                  key={s}
                  testID={`bot-symbol-${s}`}
                  onPress={() => setConfig(c => ({ ...c, symbol: s }))}
                  style={[styles.optionBtn, config.symbol === s && styles.optionBtnActive]}
                >
                  <Text style={[styles.optionText, config.symbol === s && styles.optionTextActive]}>
                    {s.replace('USDT', '')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Strategy */}
            <Text style={styles.fieldLabel}>Estratégia</Text>
            {STRATEGIES.map(st => (
              <TouchableOpacity
                key={st.key}
                testID={`strategy-${st.key}`}
                onPress={() => setConfig(c => ({ ...c, strategy: st.key }))}
                style={[styles.strategyBtn, config.strategy === st.key && styles.strategyBtnActive]}
              >
                <View style={styles.strategyContent}>
                  <View style={[styles.strategyRadio, config.strategy === st.key && styles.strategyRadioActive]}>
                    {config.strategy === st.key && <View style={styles.strategyRadioDot} />}
                  </View>
                  <View>
                    <Text style={[styles.strategyLabel, config.strategy === st.key && { color: COLORS.primary }]}>
                      {st.label}
                    </Text>
                    <Text style={styles.strategyDesc}>{st.desc}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}

            {/* Interval */}
            <Text style={styles.fieldLabel}>Intervalo de Análise</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.optionScroll} contentContainerStyle={styles.optionContainer}>
              {INTERVALS.map(iv => (
                <TouchableOpacity
                  key={iv}
                  testID={`bot-interval-${iv}`}
                  onPress={() => setConfig(c => ({ ...c, interval: iv }))}
                  style={[styles.optionBtn, config.interval === iv && styles.optionBtnActive]}
                >
                  <Text style={[styles.optionText, config.interval === iv && styles.optionTextActive]}>{iv}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Amount */}
            <Text style={styles.fieldLabel}>Valor por Trade (USDT)</Text>
            <TextInput
              testID="trade-amount-input"
              style={styles.input}
              value={String(config.trade_amount_usdt)}
              onChangeText={v => setConfig(c => ({ ...c, trade_amount_usdt: parseFloat(v) || 0 }))}
              keyboardType="numeric"
              placeholderTextColor={COLORS.textTertiary}
            />

            {/* Risk Settings Row */}
            <View style={styles.riskRow}>
              <View style={styles.riskItem}>
                <Text style={styles.fieldLabel}>Stop Loss (%)</Text>
                <TextInput
                  testID="stop-loss-input"
                  style={styles.inputSmall}
                  value={String(config.stop_loss_pct)}
                  onChangeText={v => setConfig(c => ({ ...c, stop_loss_pct: parseFloat(v) || 0 }))}
                  keyboardType="numeric"
                  placeholderTextColor={COLORS.textTertiary}
                />
              </View>
              <View style={styles.riskItem}>
                <Text style={styles.fieldLabel}>Take Profit (%)</Text>
                <TextInput
                  testID="take-profit-input"
                  style={styles.inputSmall}
                  value={String(config.take_profit_pct)}
                  onChangeText={v => setConfig(c => ({ ...c, take_profit_pct: parseFloat(v) || 0 }))}
                  keyboardType="numeric"
                  placeholderTextColor={COLORS.textTertiary}
                />
              </View>
              <View style={styles.riskItem}>
                <Text style={styles.fieldLabel}>Risco Max (%)</Text>
                <TextInput
                  testID="max-risk-input"
                  style={styles.inputSmall}
                  value={String(config.max_risk_pct)}
                  onChangeText={v => setConfig(c => ({ ...c, max_risk_pct: parseFloat(v) || 0 }))}
                  keyboardType="numeric"
                  placeholderTextColor={COLORS.textTertiary}
                />
              </View>
            </View>

            <TouchableOpacity
              testID="save-config-btn"
              onPress={saveConfig}
              disabled={saving}
              style={styles.saveBtn}
            >
              {saving ? (
                <ActivityIndicator color={COLORS.primaryText} />
              ) : (
                <Text style={styles.saveBtnText}>Salvar Configurações</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Recent Bot Trades */}
          {trades.length > 0 && (
            <View style={styles.tradesCard}>
              <Text style={styles.cardTitle}>OPERAÇÕES RECENTES</Text>
              {trades.slice(0, 5).map((t, i) => (
                <View key={i} style={styles.tradeRow}>
                  <View style={[styles.tradeSideBadge, { backgroundColor: t.side === 'BUY' ? `${COLORS.success}22` : `${COLORS.danger}22` }]}>
                    <Text style={[styles.tradeSideText, { color: t.side === 'BUY' ? COLORS.success : COLORS.danger }]}>
                      {t.side}
                    </Text>
                  </View>
                  <View style={styles.tradeInfo}>
                    <Text style={styles.tradeSymbol}>{t.symbol}</Text>
                    <Text style={styles.tradeQty}>{t.quantity?.toFixed(6)} @ ${t.price?.toFixed(2)}</Text>
                  </View>
                  <Text style={[styles.tradeStatus, { color: t.status === 'OPEN' ? COLORS.warning : COLORS.textSecondary }]}>
                    {t.status}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={{ height: 30 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flex: 1 },
  loadingContainer: { flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm,
  },
  headerTitle: { color: COLORS.textPrimary, fontSize: SIZES.xl, fontWeight: '700' },
  headerSub: { color: COLORS.textSecondary, fontSize: SIZES.sm, marginTop: 2 },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: RADIUS.full, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 0.5 },

  controlCard: {
    marginHorizontal: SPACING.lg, marginBottom: SPACING.md, gap: 10,
  },
  toggleBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 52, borderRadius: RADIUS.md,
  },
  toggleBtnText: { color: '#fff', fontSize: SIZES.md, fontWeight: '700', letterSpacing: 0.5 },
  runOnceBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    height: 44, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primary,
    backgroundColor: `${COLORS.primary}11`,
  },
  runOnceBtnText: { color: COLORS.primary, fontSize: SIZES.sm, fontWeight: '600' },

  signalCard: {
    marginHorizontal: SPACING.lg, marginBottom: SPACING.md,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  cardTitle: { color: COLORS.textSecondary, fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 1, marginBottom: SPACING.sm },
  signalRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  signalBadge: { borderRadius: RADIUS.sm, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  signalText: { fontSize: SIZES.md, fontWeight: '700' },
  signalConf: { fontSize: SIZES.xxl, fontWeight: '700', fontFamily: FONTS.mono },
  signalAnalysis: { color: COLORS.textSecondary, fontSize: SIZES.sm, lineHeight: 18 },

  configCard: {
    marginHorizontal: SPACING.lg, marginBottom: SPACING.md,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  fieldLabel: { color: COLORS.textSecondary, fontSize: SIZES.xs, fontWeight: '600', letterSpacing: 0.5, marginBottom: 8, marginTop: 12 },
  optionScroll: { flexGrow: 0 },
  optionContainer: { gap: 8, paddingBottom: 4 },
  optionBtn: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceHighlight, borderWidth: 1, borderColor: COLORS.border,
  },
  optionBtnActive: { backgroundColor: `${COLORS.primary}22`, borderColor: COLORS.primary },
  optionText: { color: COLORS.textSecondary, fontSize: SIZES.sm, fontWeight: '600' },
  optionTextActive: { color: COLORS.primary },

  strategyBtn: {
    borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border,
    marginBottom: 6, padding: SPACING.sm, backgroundColor: COLORS.surfaceHighlight,
  },
  strategyBtnActive: { borderColor: COLORS.primary, backgroundColor: `${COLORS.primary}11` },
  strategyContent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  strategyRadio: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: COLORS.secondary,
    alignItems: 'center', justifyContent: 'center',
  },
  strategyRadioActive: { borderColor: COLORS.primary },
  strategyRadioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.primary },
  strategyLabel: { color: COLORS.textPrimary, fontSize: SIZES.sm, fontWeight: '600' },
  strategyDesc: { color: COLORS.textTertiary, fontSize: SIZES.xs, marginTop: 2 },

  input: {
    backgroundColor: COLORS.inputBackground, borderRadius: RADIUS.sm, height: 44,
    paddingHorizontal: 12, color: COLORS.textPrimary, fontSize: SIZES.md,
    borderWidth: 1, borderColor: COLORS.border, fontFamily: FONTS.mono,
  },
  riskRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  riskItem: { flex: 1 },
  inputSmall: {
    backgroundColor: COLORS.inputBackground, borderRadius: RADIUS.sm, height: 44,
    paddingHorizontal: 10, color: COLORS.textPrimary, fontSize: SIZES.sm,
    borderWidth: 1, borderColor: COLORS.border, fontFamily: FONTS.mono,
  },

  saveBtn: {
    backgroundColor: COLORS.primary, height: 48, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center', marginTop: SPACING.md,
  },
  saveBtnText: { color: COLORS.primaryText, fontSize: SIZES.md, fontWeight: '700' },

  tradesCard: {
    marginHorizontal: SPACING.lg, marginBottom: SPACING.md,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  tradeRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  tradeSideBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.sm },
  tradeSideText: { fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 0.5 },
  tradeInfo: { flex: 1 },
  tradeSymbol: { color: COLORS.textPrimary, fontSize: SIZES.sm, fontWeight: '600' },
  tradeQty: { color: COLORS.textTertiary, fontSize: SIZES.xs, fontFamily: FONTS.mono, marginTop: 2 },
  tradeStatus: { fontSize: SIZES.xs, fontWeight: '600' },
});
