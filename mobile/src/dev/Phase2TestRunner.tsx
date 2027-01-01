import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Phase2TestReport } from '../lib/phase2.test';

function setWebResult(value: unknown) {
  if (Platform.OS === 'web') {
    (globalThis as unknown as { __PHASE2_TEST_RESULTS__?: unknown }).__PHASE2_TEST_RESULTS__ = value;
  }
}

export function Phase2TestRunner() {
  const [running, setRunning] = useState(true);
  const [report, setReport] = useState<Phase2TestReport | null>(null);
  const [fatalError, setFatalError] = useState<string | null>(null);

  const runTests = useCallback(async () => {
    setRunning(true);
    setReport(null);
    setFatalError(null);
    setWebResult({ status: 'running' });
    try {
      const { runPhase2VerificationTests } = await import('../lib/phase2.test');
      const result = await runPhase2VerificationTests();
      setReport(result);
      setWebResult({ status: 'done', ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setFatalError(message);
      setWebResult({ status: 'error', error: message });
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    runTests();
  }, [runTests]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.headerTitleBox}>
            <Text style={styles.title}>Phase 2 Verification Suite</Text>
            <Text style={styles.subtitle}>
              Development-only tests for emergency calling, GPS, SOS messaging, contact validation, and offline behaviour.
            </Text>
          </View>
          <TouchableOpacity style={styles.runButton} onPress={runTests} disabled={running}>
            <Ionicons name="refresh" size={18} color="#FFFFFF" />
            <Text style={styles.runButtonText}>{running ? 'Running' : 'Run Again'}</Text>
          </TouchableOpacity>
        </View>

        {running && (
          <View style={styles.runningBox}>
            <ActivityIndicator color="#DC2626" />
            <Text style={styles.runningText}>Running emergency assistance tests...</Text>
          </View>
        )}

        {fatalError && (
          <View style={styles.fatalBox}>
            <Text style={styles.fatalTitle}>FATAL ERROR</Text>
            <Text style={styles.fatalText}>{fatalError}</Text>
          </View>
        )}

        {report && (
          <>
            <View style={[styles.summaryBox, report.failed === 0 ? styles.summaryPass : styles.summaryFail]}>
              <Ionicons
                name={report.failed === 0 ? 'checkmark-circle' : 'close-circle'}
                size={28}
                color={report.failed === 0 ? '#059669' : '#DC2626'}
              />
              <View style={styles.summaryTextWrap}>
                <Text style={[styles.summaryTitle, report.failed === 0 ? styles.passText : styles.failText]}>
                  {report.failed === 0 ? 'ALL TESTS PASSED' : 'TESTS FAILED'}
                </Text>
                <Text style={styles.summarySub}>
                  {report.passed} passed • {report.failed} failed • {report.results.length} total
                </Text>
              </View>
            </View>

            {report.results.map((result, index) => (
              <View key={`${result.name}-${index}`} style={styles.resultRow}>
                <Ionicons
                  name={result.status === 'PASS' ? 'checkmark-circle' : 'close-circle'}
                  size={22}
                  color={result.status === 'PASS' ? '#059669' : '#DC2626'}
                />
                <View style={styles.resultBody}>
                  <Text style={styles.resultName}>{result.name}</Text>
                  <Text style={[styles.resultStatus, result.status === 'PASS' ? styles.passText : styles.failText]}>
                    {result.status}
                  </Text>
                  {result.error && <Text style={styles.errorText}>{result.error}</Text>}
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  content: { padding: 16, paddingBottom: 32 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  headerTitleBox: { flex: 1, marginRight: 12 },
  title: { fontSize: 20, fontWeight: '900', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6B7280', marginTop: 4 },
  runButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  runButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13, marginLeft: 6 },
  runningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  runningText: { marginLeft: 12, fontSize: 15, fontWeight: '700', color: '#374151' },
  fatalBox: { backgroundColor: '#FEF2F2', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#FCA5A5' },
  fatalTitle: { fontWeight: '900', color: '#991B1B', marginBottom: 6 },
  fatalText: { color: '#991B1B' },
  summaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
  },
  summaryPass: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  summaryFail: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  summaryTextWrap: { marginLeft: 12, flex: 1 },
  summaryTitle: { fontSize: 18, fontWeight: '900' },
  summarySub: { fontSize: 13, color: '#4B5563', marginTop: 2 },
  resultRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  resultBody: { flex: 1, marginLeft: 10 },
  resultName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  resultStatus: { fontSize: 11, fontWeight: '900', letterSpacing: 1, marginTop: 4 },
  passText: { color: '#059669' },
  failText: { color: '#DC2626' },
  errorText: { fontSize: 12, color: '#991B1B', marginTop: 6 },
});
