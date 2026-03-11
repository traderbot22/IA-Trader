import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Image, ActivityIndicator, Alert, Platform, Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { COLORS, FONTS, SIZES, SPACING, RADIUS } from '../constants/theme';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface AnalysisResult {
  signal: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  trend: 'BULLISH' | 'BEARISH' | 'SIDEWAYS';
  trend_strength: 'STRONG' | 'MODERATE' | 'WEAK';
  patterns: string[];
  support_levels: number[];
  resistance_levels: number[];
  analysis: string;
  entry_zone: string;
  stop_loss: string;
  take_profit: string;
  risk_reward: string;
  timeframe_detected: string;
  indicators_visible: Record<string, string>;
  key_observation: string;
  analyzed_at: string;
}

const signalColor = (s?: string) =>
  s === 'BUY' ? COLORS.success : s === 'SELL' ? COLORS.danger : COLORS.warning;

const signalIcon = (s?: string) =>
  s === 'BUY' ? 'trending-up' : s === 'SELL' ? 'trending-down' : 'remove';

const trendIcon = (t?: string) =>
  t === 'BULLISH' ? '📈' : t === 'BEARISH' ? '📉' : '➡️';

const strengthColor = (s?: string) =>
  s === 'STRONG' ? COLORS.success : s === 'MODERATE' ? COLORS.warning : COLORS.textSecondary;

export default function AnalyzeScreen() {
  const router = useRouter();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageType, setImageType] = useState<string>('image/jpeg');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const requestPermission = async (type: 'camera' | 'gallery') => {
    if (Platform.OS !== 'web') {
      if (type === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permissão Necessária', 'Precisamos de acesso à câmera para tirar fotos de gráficos.');
          return false;
        }
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permissão Necessária', 'Precisamos de acesso à galeria para selecionar imagens.');
          return false;
        }
      }
    }
    return true;
  };

  const pickFromGallery = useCallback(async () => {
    const hasPermission = await requestPermission('gallery');
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setSelectedImage(asset.uri);
        setImageBase64(asset.base64 || null);
        const mime = asset.mimeType || 'image/jpeg';
        setImageType(mime);
        setResult(null);
      }
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível abrir a galeria');
    }
  }, []);

  const pickFromCamera = useCallback(async () => {
    const hasPermission = await requestPermission('camera');
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setSelectedImage(asset.uri);
        setImageBase64(asset.base64 || null);
        setImageType(asset.mimeType || 'image/jpeg');
        setResult(null);
      }
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível abrir a câmera');
    }
  }, []);

  const analyzeImage = useCallback(async () => {
    if (!imageBase64) {
      Alert.alert('⚠️ Sem imagem', 'Selecione ou tire uma foto de um gráfico para analisar');
      return;
    }

    setAnalyzing(true);
    setResult(null);

    try {
      const res = await fetch(`${API_URL}/api/analyze-image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_base64: imageBase64,
          content_type: imageType,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Erro na análise');
      }

      const data: AnalysisResult = await res.json();
      setResult(data);
    } catch (e: any) {
      Alert.alert('❌ Erro na Análise', e.message || 'Não foi possível analisar a imagem. Tente novamente.');
    } finally {
      setAnalyzing(false);
    }
  }, [imageBase64, imageType]);

  const clearImage = () => {
    setSelectedImage(null);
    setImageBase64(null);
    setResult(null);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Análise Visual IA</Text>
            <Text style={styles.headerSub}>Foto de gráfico → Sinal em segundos</Text>
          </View>
          <View style={styles.aiBadge}>
            <Ionicons name="eye-outline" size={14} color={COLORS.primary} />
            <Text style={styles.aiBadgeText}>VISION</Text>
          </View>
        </View>

        {/* Instructions */}
        {!selectedImage && (
          <View style={styles.instructionCard}>
            <Text style={styles.instructionTitle}>Como usar:</Text>
            <View style={styles.instructionRow}>
              <Text style={styles.instructionNum}>1.</Text>
              <Text style={styles.instructionText}>Tire uma foto do seu gráfico ou importe da galeria</Text>
            </View>
            <View style={styles.instructionRow}>
              <Text style={styles.instructionNum}>2.</Text>
              <Text style={styles.instructionText}>O Claude AI analisa todos os indicadores visíveis</Text>
            </View>
            <View style={styles.instructionRow}>
              <Text style={styles.instructionNum}>3.</Text>
              <Text style={styles.instructionText}>Receba sinal (BUY/SELL/HOLD), padrões, suporte e resistência</Text>
            </View>
            <View style={styles.supportedFormats}>
              <Text style={styles.supportedText}>✅ Funciona com: TradingView, MetaTrader, Binance, qualquer gráfico</Text>
            </View>
          </View>
        )}

        {/* Image Picker Buttons */}
        <View style={styles.pickerRow}>
          <TouchableOpacity
            testID="pick-gallery-btn"
            onPress={pickFromGallery}
            style={[styles.pickerBtn, { flex: 1 }]}
          >
            <Ionicons name="images-outline" size={22} color={COLORS.primary} />
            <Text style={styles.pickerBtnText}>Galeria</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="pick-camera-btn"
            onPress={pickFromCamera}
            style={[styles.pickerBtn, styles.pickerBtnCamera, { flex: 1 }]}
          >
            <Ionicons name="camera-outline" size={22} color={COLORS.primaryText} />
            <Text style={[styles.pickerBtnText, { color: COLORS.primaryText }]}>Câmera</Text>
          </TouchableOpacity>
        </View>

        {/* Selected Image Preview */}
        {selectedImage && (
          <View style={styles.imageContainer} testID="image-preview">
            <Image
              source={{ uri: selectedImage }}
              style={styles.imagePreview}
              resizeMode="contain"
            />
            <TouchableOpacity testID="clear-image-btn" onPress={clearImage} style={styles.clearImageBtn}>
              <Ionicons name="close-circle" size={28} color={COLORS.danger} />
            </TouchableOpacity>
            <View style={styles.imageBadge}>
              <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
              <Text style={styles.imageBadgeText}>Imagem selecionada</Text>
            </View>
          </View>
        )}

        {/* Analyze Button */}
        {selectedImage && (
          <TouchableOpacity
            testID="analyze-btn"
            onPress={analyzeImage}
            disabled={analyzing}
            style={[styles.analyzeBtn, analyzing && styles.analyzeBtnLoading]}
          >
            {analyzing ? (
              <View style={styles.analyzingRow}>
                <ActivityIndicator color={COLORS.primaryText} size="small" />
                <Text style={styles.analyzeBtnText}>Analisando com Claude AI...</Text>
              </View>
            ) : (
              <View style={styles.analyzingRow}>
                <Ionicons name="hardware-chip-outline" size={20} color={COLORS.primaryText} />
                <Text style={styles.analyzeBtnText}>Analisar com IA</Text>
              </View>
            )}
          </TouchableOpacity>
        )}

        {/* Analysis Results */}
        {result && (
          <View style={styles.resultContainer} testID="analysis-result">
            {/* Main Signal */}
            <View style={[styles.signalCard, { borderColor: signalColor(result.signal) }]}>
              <View style={styles.signalRow}>
                <View style={[styles.signalBadge, { backgroundColor: `${signalColor(result.signal)}22`, borderColor: signalColor(result.signal) }]}>
                  <Ionicons name={signalIcon(result.signal) as any} size={22} color={signalColor(result.signal)} />
                  <Text style={[styles.signalText, { color: signalColor(result.signal) }]}>
                    {result.signal === 'BUY' ? 'COMPRAR' : result.signal === 'SELL' ? 'VENDER' : 'AGUARDAR'}
                  </Text>
                </View>
                <View style={styles.signalStats}>
                  <Text style={styles.confidenceLabel}>Confiança</Text>
                  <Text style={[styles.confidenceValue, { color: signalColor(result.signal) }]}>
                    {result.confidence}%
                  </Text>
                </View>
                <View style={styles.trendBox}>
                  <Text style={styles.trendEmoji}>{trendIcon(result.trend)}</Text>
                  <Text style={[styles.trendText, { color: strengthColor(result.trend_strength) }]}>
                    {result.trend === 'BULLISH' ? 'ALTA' : result.trend === 'BEARISH' ? 'BAIXA' : 'LATERAL'}
                  </Text>
                  <Text style={[styles.strengthText, { color: strengthColor(result.trend_strength) }]}>
                    {result.trend_strength === 'STRONG' ? 'FORTE' : result.trend_strength === 'MODERATE' ? 'MODERADO' : 'FRACO'}
                  </Text>
                </View>
              </View>

              {/* Timeframe */}
              {result.timeframe_detected && (
                <View style={styles.timeframeRow}>
                  <Ionicons name="time-outline" size={12} color={COLORS.textTertiary} />
                  <Text style={styles.timeframeText}>Timeframe detectado: {result.timeframe_detected}</Text>
                </View>
              )}
            </View>

            {/* Key Observation */}
            {result.key_observation && (
              <View style={styles.observationCard}>
                <View style={styles.obsHeader}>
                  <Ionicons name="bulb-outline" size={16} color={COLORS.warning} />
                  <Text style={styles.obsTitle}>OBSERVAÇÃO CHAVE</Text>
                </View>
                <Text style={styles.obsText}>{result.key_observation}</Text>
              </View>
            )}

            {/* Trade Levels */}
            <View style={styles.levelsCard}>
              <Text style={styles.sectionTitle}>NÍVEIS DE OPERAÇÃO</Text>
              <View style={styles.levelsGrid}>
                {result.entry_zone && (
                  <View style={styles.levelItem}>
                    <Text style={styles.levelLabel}>Entrada</Text>
                    <Text style={[styles.levelValue, { color: COLORS.primary }]}>{result.entry_zone}</Text>
                  </View>
                )}
                {result.stop_loss && (
                  <View style={styles.levelItem}>
                    <Text style={styles.levelLabel}>Stop Loss</Text>
                    <Text style={[styles.levelValue, { color: COLORS.danger }]}>{result.stop_loss}</Text>
                  </View>
                )}
                {result.take_profit && (
                  <View style={styles.levelItem}>
                    <Text style={styles.levelLabel}>Take Profit</Text>
                    <Text style={[styles.levelValue, { color: COLORS.success }]}>{result.take_profit}</Text>
                  </View>
                )}
                {result.risk_reward && (
                  <View style={styles.levelItem}>
                    <Text style={styles.levelLabel}>Risco/Retorno</Text>
                    <Text style={[styles.levelValue, { color: COLORS.textPrimary }]}>{result.risk_reward}</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Patterns */}
            {result.patterns && result.patterns.length > 0 && (
              <View style={styles.patternsCard}>
                <Text style={styles.sectionTitle}>PADRÕES DETECTADOS</Text>
                <View style={styles.tagsRow}>
                  {result.patterns.map((p, i) => (
                    <View key={i} style={styles.patternTag} testID={`pattern-${i}`}>
                      <Ionicons name="shapes-outline" size={12} color={COLORS.primary} />
                      <Text style={styles.patternText}>{p}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Support & Resistance */}
            {((result.support_levels && result.support_levels.length > 0) ||
              (result.resistance_levels && result.resistance_levels.length > 0)) && (
              <View style={styles.srCard}>
                <Text style={styles.sectionTitle}>SUPORTE & RESISTÊNCIA</Text>
                <View style={styles.srRow}>
                  {result.support_levels && result.support_levels.length > 0 && (
                    <View style={styles.srColumn}>
                      <Text style={[styles.srLabel, { color: COLORS.success }]}>
                        <Ionicons name="arrow-up" size={11} /> SUPORTE
                      </Text>
                      {result.support_levels.map((s, i) => (
                        <Text key={i} style={[styles.srValue, { color: COLORS.success }]}>
                          {s.toLocaleString()}
                        </Text>
                      ))}
                    </View>
                  )}
                  {result.resistance_levels && result.resistance_levels.length > 0 && (
                    <View style={styles.srColumn}>
                      <Text style={[styles.srLabel, { color: COLORS.danger }]}>
                        <Ionicons name="arrow-down" size={11} /> RESISTÊNCIA
                      </Text>
                      {result.resistance_levels.map((r, i) => (
                        <Text key={i} style={[styles.srValue, { color: COLORS.danger }]}>
                          {r.toLocaleString()}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Indicators Visible */}
            {result.indicators_visible && Object.keys(result.indicators_visible).length > 0 && (
              <View style={styles.indicatorsCard}>
                <Text style={styles.sectionTitle}>INDICADORES VISÍVEIS</Text>
                {Object.entries(result.indicators_visible).map(([key, val]) => (
                  <View key={key} style={styles.indicatorRow}>
                    <Text style={styles.indicatorKey}>{key.toUpperCase()}</Text>
                    <Text style={styles.indicatorVal}>{val}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Full Analysis */}
            <View style={styles.analysisCard}>
              <View style={styles.analysisHeader}>
                <Ionicons name="document-text-outline" size={16} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>ANÁLISE COMPLETA</Text>
              </View>
              <Text style={styles.analysisText}>{result.analysis}</Text>
            </View>

            {/* Analyze Another */}
            <TouchableOpacity
              testID="analyze-another-btn"
              onPress={clearImage}
              style={styles.analyzeAnotherBtn}
            >
              <Ionicons name="refresh-outline" size={16} color={COLORS.primary} />
              <Text style={styles.analyzeAnotherText}>Analisar outro gráfico</Text>
            </TouchableOpacity>

            <View style={{ height: 30 }} />
          </View>
        )}

        {/* Empty state */}
        {!selectedImage && !analyzing && (
          <View style={styles.emptyState}>
            <Ionicons name="scan-outline" size={64} color={COLORS.textTertiary} />
            <Text style={styles.emptyTitle}>Nenhum gráfico selecionado</Text>
            <Text style={styles.emptyText}>
              Selecione um screenshot de gráfico ou tire uma foto para análise com IA
            </Text>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flex: 1 },

  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm, paddingBottom: SPACING.md, gap: 12,
  },
  backBtn: { padding: 4 },
  headerCenter: { flex: 1 },
  headerTitle: { color: COLORS.textPrimary, fontSize: SIZES.lg, fontWeight: '700' },
  headerSub: { color: COLORS.textSecondary, fontSize: SIZES.xs, marginTop: 2 },
  aiBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: `${COLORS.primary}22`, borderRadius: RADIUS.sm,
    paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: `${COLORS.primary}55`,
  },
  aiBadgeText: { color: COLORS.primary, fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 0.5 },

  instructionCard: {
    marginHorizontal: SPACING.lg, marginBottom: SPACING.lg,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  instructionTitle: { color: COLORS.textPrimary, fontSize: SIZES.md, fontWeight: '700', marginBottom: SPACING.sm },
  instructionRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  instructionNum: { color: COLORS.primary, fontSize: SIZES.sm, fontWeight: '700', width: 18 },
  instructionText: { color: COLORS.textSecondary, fontSize: SIZES.sm, flex: 1, lineHeight: 18 },
  supportedFormats: {
    marginTop: SPACING.sm, backgroundColor: `${COLORS.success}11`,
    borderRadius: RADIUS.sm, padding: SPACING.sm,
  },
  supportedText: { color: COLORS.success, fontSize: SIZES.xs },

  pickerRow: {
    flexDirection: 'row', gap: 10,
    marginHorizontal: SPACING.lg, marginBottom: SPACING.lg,
  },
  pickerBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    height: 52, borderWidth: 1, borderColor: COLORS.primary,
  },
  pickerBtnCamera: { backgroundColor: COLORS.primary },
  pickerBtnText: { color: COLORS.primary, fontSize: SIZES.md, fontWeight: '600' },

  imageContainer: {
    marginHorizontal: SPACING.lg, marginBottom: SPACING.lg,
    borderRadius: RADIUS.lg, overflow: 'hidden',
    position: 'relative', borderWidth: 2, borderColor: COLORS.border,
  },
  imagePreview: {
    width: '100%', height: SCREEN_WIDTH * 0.6,
    backgroundColor: COLORS.surface,
  },
  clearImageBtn: {
    position: 'absolute', top: 8, right: 8,
    backgroundColor: 'rgba(11,14,17,0.7)', borderRadius: 14,
  },
  imageBadge: {
    position: 'absolute', bottom: 8, left: 8,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(14,203,129,0.9)', borderRadius: RADIUS.sm,
    paddingHorizontal: 8, paddingVertical: 4,
  },
  imageBadgeText: { color: '#fff', fontSize: SIZES.xs, fontWeight: '600' },

  analyzeBtn: {
    marginHorizontal: SPACING.lg, marginBottom: SPACING.lg,
    backgroundColor: COLORS.primary, height: 56, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center',
  },
  analyzeBtnLoading: { backgroundColor: `${COLORS.primary}88` },
  analyzingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  analyzeBtnText: { color: COLORS.primaryText, fontSize: SIZES.lg, fontWeight: '700' },

  resultContainer: { paddingHorizontal: SPACING.lg },

  signalCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 2, marginBottom: SPACING.md,
  },
  signalRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  signalBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 8,
  },
  signalText: { fontSize: SIZES.lg, fontWeight: '700', letterSpacing: 0.5 },
  signalStats: { flex: 1, alignItems: 'center' },
  confidenceLabel: { color: COLORS.textTertiary, fontSize: SIZES.xs, marginBottom: 2 },
  confidenceValue: { fontSize: SIZES.xxxl, fontWeight: '700', fontFamily: FONTS.mono },
  trendBox: { alignItems: 'center' },
  trendEmoji: { fontSize: 22, marginBottom: 2 },
  trendText: { fontSize: SIZES.sm, fontWeight: '700', letterSpacing: 0.3 },
  strengthText: { fontSize: SIZES.xs, marginTop: 1 },
  timeframeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 },
  timeframeText: { color: COLORS.textTertiary, fontSize: SIZES.xs },

  observationCard: {
    backgroundColor: `${COLORS.warning}11`, borderRadius: RADIUS.lg,
    padding: SPACING.md, borderWidth: 1, borderColor: `${COLORS.warning}44`, marginBottom: SPACING.md,
  },
  obsHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  obsTitle: { color: COLORS.warning, fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 1 },
  obsText: { color: COLORS.textPrimary, fontSize: SIZES.sm, lineHeight: 18, fontWeight: '500' },

  levelsCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.md,
  },
  levelsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  levelItem: { width: '45%' },
  levelLabel: { color: COLORS.textTertiary, fontSize: SIZES.xs, marginBottom: 4 },
  levelValue: { fontSize: SIZES.md, fontWeight: '700', fontFamily: FONTS.mono },

  patternsCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.md,
  },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  patternTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: `${COLORS.primary}22`, borderRadius: RADIUS.full,
    paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: `${COLORS.primary}44`,
  },
  patternText: { color: COLORS.primary, fontSize: SIZES.xs, fontWeight: '600' },

  srCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.md,
  },
  srRow: { flexDirection: 'row', gap: 24, marginTop: 10 },
  srColumn: { flex: 1 },
  srLabel: { fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 0.5, marginBottom: 6 },
  srValue: { fontSize: SIZES.md, fontWeight: '600', fontFamily: FONTS.mono, marginBottom: 4 },

  indicatorsCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.md,
  },
  indicatorRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  indicatorKey: { color: COLORS.textSecondary, fontSize: SIZES.xs, fontWeight: '600', letterSpacing: 0.5 },
  indicatorVal: { color: COLORS.textPrimary, fontSize: SIZES.sm, fontWeight: '500' },

  analysisCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.md,
  },
  analysisHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  analysisText: { color: COLORS.textSecondary, fontSize: SIZES.sm, lineHeight: 22 },

  sectionTitle: { color: COLORS.textSecondary, fontSize: SIZES.xs, fontWeight: '700', letterSpacing: 1 },

  analyzeAnotherBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderColor: COLORS.primary, borderRadius: RADIUS.md,
    height: 48, marginBottom: SPACING.md, backgroundColor: `${COLORS.primary}11`,
  },
  analyzeAnotherText: { color: COLORS.primary, fontSize: SIZES.sm, fontWeight: '600' },

  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: SPACING.xl },
  emptyTitle: { color: COLORS.textSecondary, fontSize: SIZES.lg, fontWeight: '600', marginTop: 16, marginBottom: 8 },
  emptyText: { color: COLORS.textTertiary, fontSize: SIZES.sm, textAlign: 'center', lineHeight: 20 },
});
