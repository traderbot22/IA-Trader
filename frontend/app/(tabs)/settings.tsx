import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Switch, ActivityIndicator, KeyboardAvoidingView, Platform, Alert, Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS, FONTS, SIZES, SPACING, RADIUS } from '../../constants/theme';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function SettingsScreen() {
  const [apiKey, setApiKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [isTestnet, setIsTestnet] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showSecretKey, setShowSecretKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [hasKeys, setHasKeys] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'ok' | 'error'>('idle');

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/settings`);
      const data = await res.json();
      setHasKeys(data.has_keys || false);
      setIsTestnet(data.is_testnet || false);
      if (data.binance_api_key && data.binance_api_key !== '') {
        setApiKey(data.binance_api_key);
      }
      if (data.binance_secret_key && data.binance_secret_key !== '') {
        setSecretKey(data.binance_secret_key);
      }
    } catch (e) {
      console.error('Settings fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const saveSettings = async () => {
    if (!apiKey.trim() || !secretKey.trim()) {
      Alert.alert('⚠️ Atenção', 'Preencha tanto a API Key quanto a Secret Key');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          binance_api_key: apiKey.trim(),
          binance_secret_key: secretKey.trim(),
          is_testnet: isTestnet,
        }),
      });
      const data = await res.json();
      if (data.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setHasKeys(true);
        Alert.alert('✅ Salvo!', data.message || 'API Keys salvas com sucesso');
        fetchSettings();
      }
    } catch (e) {
      Alert.alert('Erro', 'Falha ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setConnectionStatus('idle');
    try {
      const res = await fetch(`${API_URL}/api/settings/test`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setConnectionStatus('ok');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('✅ Conexão OK!', `Binance conectada!\nCan Trade: ${data.can_trade ? 'Sim' : 'Não'}`);
      } else {
        setConnectionStatus('error');
        Alert.alert('❌ Erro', data.detail || 'Falha na conexão');
      }
    } catch (e: any) {
      setConnectionStatus('error');
      if (e.message?.includes('400') || e.message?.includes('detail')) {
        Alert.alert('❌ Erro de Conexão', 'Verifique suas API Keys e tente novamente');
      } else {
        Alert.alert('❌ Erro', 'Não foi possível conectar. Verifique as chaves.');
      }
    } finally {
      setTesting(false);
    }
  };

  const clearKeys = () => {
    Alert.alert(
      'Remover Keys',
      'Tem certeza que deseja remover as API Keys?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover', style: 'destructive',
          onPress: async () => {
            try {
              await fetch(`${API_URL}/api/settings`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ binance_api_key: '', binance_secret_key: '' }),
              });
              setApiKey('');
              setSecretKey('');
              setHasKeys(false);
              setConnectionStatus('idle');
            } catch (e) {}
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Configurações</Text>
          </View>

          {/* Connection Status Banner */}
          {hasKeys && (
            <View style={[
              styles.statusBanner,
              { borderColor: connectionStatus === 'ok' ? COLORS.success : connectionStatus === 'error' ? COLORS.danger : COLORS.border }
            ]}>
              <Ionicons
                name={connectionStatus === 'ok' ? 'checkmark-circle' : connectionStatus === 'error' ? 'close-circle' : 'link-outline'}
                size={20}
                color={connectionStatus === 'ok' ? COLORS.success : connectionStatus === 'error' ? COLORS.danger : COLORS.primary}
              />
              <Text style={[
                styles.statusBannerText,
                { color: connectionStatus === 'ok' ? COLORS.success : connectionStatus === 'error' ? COLORS.danger : COLORS.primary }
              ]}>
                {connectionStatus === 'ok' ? 'Binance conectada com sucesso' :
                  connectionStatus === 'error' ? 'Erro na conexão - verifique as chaves' :
                    'API Keys configuradas. Teste a conexão.'}
              </Text>
            </View>
          )}

          {/* Binance API Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="key-outline" size={18} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>BINANCE API</Text>
            </View>

            <View style={styles.infoBox}>
              <Ionicons name="information-circle-outline" size={16} color={COLORS.textSecondary} />
              <Text style={styles.infoText}>
                Para obter suas API Keys: acesse{' '}
                <Text style={styles.infoLink} onPress={() => Linking.openURL('https://www.binance.com/en/my/settings/api-management')}>
                  binance.com → Perfil → API Management
                </Text>
                . Habilite "Enable Spot & Margin Trading" nas permissões.
              </Text>
            </View>

            {/* API Key Input */}
            <Text style={styles.fieldLabel}>API Key</Text>
            <View style={styles.inputRow}>
              <TextInput
                testID="api-key-input"
                style={[styles.input, { flex: 1 }]}
                value={apiKey}
                onChangeText={setApiKey}
                placeholder="Cole sua API Key aqui..."
                placeholderTextColor={COLORS.textTertiary}
                secureTextEntry={!showApiKey}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                testID="toggle-api-key-btn"
                onPress={() => setShowApiKey(!showApiKey)}
                style={styles.eyeBtn}
              >
                <Ionicons name={showApiKey ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Secret Key Input */}
            <Text style={styles.fieldLabel}>Secret Key</Text>
            <View style={styles.inputRow}>
              <TextInput
                testID="secret-key-input"
                style={[styles.input, { flex: 1 }]}
                value={secretKey}
                onChangeText={setSecretKey}
                placeholder="Cole sua Secret Key aqui..."
                placeholderTextColor={COLORS.textTertiary}
                secureTextEntry={!showSecretKey}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                testID="toggle-secret-key-btn"
                onPress={() => setShowSecretKey(!showSecretKey)}
                style={styles.eyeBtn}
              >
                <Ionicons name={showSecretKey ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Testnet Toggle */}
            <View style={styles.toggleRow}>
              <View>
                <Text style={styles.toggleLabel}>Modo Testnet</Text>
                <Text style={styles.toggleSub}>Usar Binance Testnet (sem dinheiro real)</Text>
              </View>
              <Switch
                testID="testnet-switch"
                value={isTestnet}
                onValueChange={setIsTestnet}
                trackColor={{ false: COLORS.secondary, true: COLORS.primary }}
                thumbColor={isTestnet ? COLORS.primaryText : '#f4f3f4'}
              />
            </View>

            {isTestnet && (
              <View style={styles.testnetWarning}>
                <Ionicons name="flask-outline" size={14} color={COLORS.warning} />
                <Text style={styles.testnetWarningText}>
                  Modo Testnet ativado. Use keys do testnet.binance.vision
                </Text>
              </View>
            )}

            {!isTestnet && (
              <View style={[styles.testnetWarning, { borderColor: `${COLORS.danger}44`, backgroundColor: `${COLORS.danger}11` }]}>
                <Ionicons name="warning-outline" size={14} color={COLORS.danger} />
                <Text style={[styles.testnetWarningText, { color: COLORS.danger }]}>
                  Modo REAL ativado. As operações usarão dinheiro real.
                </Text>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                testID="save-keys-btn"
                onPress={saveSettings}
                disabled={saving}
                style={[styles.saveBtn, { flex: 2 }]}
              >
                {saving ? (
                  <ActivityIndicator color={COLORS.primaryText} />
                ) : (
                  <Text style={styles.saveBtnText}>Salvar Keys</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                testID="test-connection-btn"
                onPress={testConnection}
                disabled={testing || !hasKeys}
                style={[styles.testBtn, { flex: 1, opacity: !hasKeys ? 0.5 : 1 }]}
              >
                {testing ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Text style={styles.testBtnText}>Testar</Text>
                )}
              </TouchableOpacity>
            </View>

            {hasKeys && (
              <TouchableOpacity testID="clear-keys-btn" onPress={clearKeys} style={styles.clearBtn}>
                <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                <Text style={styles.clearBtnText}>Remover Keys</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* AI Configuration */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="hardware-chip-outline" size={18} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>INTELIGÊNCIA ARTIFICIAL</Text>
            </View>
            <View style={styles.aiInfoCard}>
              <View style={styles.aiInfoRow}>
                <Text style={styles.aiInfoLabel}>Modelo IA</Text>
                <Text style={styles.aiInfoValue}>Claude Sonnet 4.5</Text>
              </View>
              <View style={styles.aiInfoRow}>
                <Text style={styles.aiInfoLabel}>Provedor</Text>
                <Text style={styles.aiInfoValue}>Anthropic</Text>
              </View>
              <View style={styles.aiInfoRow}>
                <Text style={styles.aiInfoLabel}>Indicadores</Text>
                <Text style={styles.aiInfoValue}>RSI + MACD + EMA + BB</Text>
              </View>
              <View style={styles.aiInfoRow}>
                <Text style={styles.aiInfoLabel}>Status</Text>
                <View style={styles.aiStatusBadge}>
                  <View style={styles.aiStatusDot} />
                  <Text style={styles.aiStatusText}>Ativo</Text>
                </View>
              </View>
            </View>
          </View>

          {/* About */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="information-circle-outline" size={18} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>SOBRE</Text>
            </View>
            <View style={styles.aboutCard}>
              <Text style={styles.aboutTitle}>TraderAI Pro</Text>
              <Text style={styles.aboutVersion}>v1.0.0</Text>
              <Text style={styles.aboutDesc}>
                Aplicativo de trading automatizado com IA para Binance. Usa indicadores técnicos avançados (RSI, MACD, EMA, Bollinger Bands) combinados com análise de IA Claude Sonnet para alta precisão nas operações.
              </Text>
              <View style={styles.aboutWarning}>
                <Ionicons name="warning-outline" size={16} color={COLORS.danger} />
                <Text style={styles.aboutWarningText}>
                  AVISO: Trading envolve risco de perda. Use com responsabilidade. Este app não é aconselhamento financeiro.
                </Text>
              </View>
            </View>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flex: 1 },
  loadingContainer: { flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },

  header: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm },
  headerTitle: { color: COLORS.textPrimary, fontSize: SIZES.xl, fontWeight: '700' },

  statusBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: SPACING.lg, marginBottom: SPACING.md,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    padding: SPACING.md, borderWidth: 1,
  },
  statusBannerText: { fontSize: SIZES.sm, fontWeight: '500', flex: 1 },

  section: {
    marginHorizontal: SPACING.lg, marginBottom: SPACING.lg,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: SPACING.md },
  sectionTitle: { color: COLORS.textSecondary, fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 1 },

  infoBox: {
    flexDirection: 'row', gap: 8, backgroundColor: COLORS.surfaceHighlight,
    borderRadius: RADIUS.md, padding: SPACING.sm, marginBottom: SPACING.md,
    alignItems: 'flex-start',
  },
  infoText: { color: COLORS.textSecondary, fontSize: SIZES.xs, flex: 1, lineHeight: 16 },
  infoLink: { color: COLORS.primary, textDecorationLine: 'underline' },

  fieldLabel: { color: COLORS.textSecondary, fontSize: SIZES.xs, fontWeight: '600', letterSpacing: 0.5, marginBottom: 8, marginTop: 12 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    backgroundColor: COLORS.inputBackground, borderRadius: RADIUS.sm, height: 48,
    paddingHorizontal: 12, color: COLORS.textPrimary, fontSize: SIZES.sm,
    borderWidth: 1, borderColor: COLORS.border,
  },
  eyeBtn: { padding: 10, backgroundColor: COLORS.inputBackground, borderRadius: RADIUS.sm, height: 48, justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },

  toggleRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: SPACING.md, paddingVertical: SPACING.sm,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  toggleLabel: { color: COLORS.textPrimary, fontSize: SIZES.sm, fontWeight: '600' },
  toggleSub: { color: COLORS.textTertiary, fontSize: SIZES.xs, marginTop: 2 },

  testnetWarning: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8,
    backgroundColor: `${COLORS.warning}11`, borderRadius: RADIUS.sm,
    padding: SPACING.sm, borderWidth: 1, borderColor: `${COLORS.warning}44`,
  },
  testnetWarningText: { color: COLORS.warning, fontSize: SIZES.xs, flex: 1 },

  actionRow: { flexDirection: 'row', gap: 10, marginTop: SPACING.md },
  saveBtn: {
    backgroundColor: COLORS.primary, height: 48, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center',
  },
  saveBtnText: { color: COLORS.primaryText, fontSize: SIZES.md, fontWeight: '700' },
  testBtn: {
    backgroundColor: COLORS.surfaceHighlight, height: 48, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.primary,
  },
  testBtnText: { color: COLORS.primary, fontSize: SIZES.sm, fontWeight: '600' },
  clearBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginTop: 10, paddingVertical: 8,
  },
  clearBtnText: { color: COLORS.danger, fontSize: SIZES.sm },

  aiInfoCard: { gap: 2 },
  aiInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  aiInfoLabel: { color: COLORS.textSecondary, fontSize: SIZES.sm },
  aiInfoValue: { color: COLORS.textPrimary, fontSize: SIZES.sm, fontWeight: '600' },
  aiStatusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: `${COLORS.success}22`, borderRadius: RADIUS.sm, paddingHorizontal: 8, paddingVertical: 3 },
  aiStatusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.success },
  aiStatusText: { color: COLORS.success, fontSize: SIZES.xs, fontWeight: '600' },

  aboutCard: {},
  aboutTitle: { color: COLORS.primary, fontSize: SIZES.xl, fontWeight: '700', marginBottom: 2 },
  aboutVersion: { color: COLORS.textTertiary, fontSize: SIZES.sm, marginBottom: SPACING.sm },
  aboutDesc: { color: COLORS.textSecondary, fontSize: SIZES.sm, lineHeight: 20, marginBottom: SPACING.md },
  aboutWarning: {
    flexDirection: 'row', gap: 8, backgroundColor: `${COLORS.danger}11`,
    borderRadius: RADIUS.md, padding: SPACING.sm, borderWidth: 1, borderColor: `${COLORS.danger}33`,
    alignItems: 'flex-start',
  },
  aboutWarningText: { color: COLORS.danger, fontSize: SIZES.xs, flex: 1, lineHeight: 16 },
});
