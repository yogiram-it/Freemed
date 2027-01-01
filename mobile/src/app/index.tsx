import React, { useCallback, useState } from 'react';
import {
  Alert,
  ScrollView,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { openEmergencyDialer, getEmergencyAssistanceStatus } from '../lib/emergency';
import { describeNetworkStatus, useNetworkStatus } from '../lib/network';
import { isSupabaseConfigured } from '../lib/supabase';

type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unavailable';

function getPermissionLabel(state: PermissionState): string {
  switch (state) {
    case 'granted':
      return 'Granted — SOS can include your coordinates';
    case 'denied':
      return 'Denied — SOS can still be shared without coordinates';
    case 'undetermined':
      return 'Not requested — SOS asks only when you tap Get Location';
    default:
      return 'Status unavailable';
  }
}

export default function HomeScreen() {
  const [callFeedback, setCallFeedback] = useState<string | null>(null);
  const [permissionState, setPermissionState] = useState<PermissionState>('undetermined');
  const networkStatus = useNetworkStatus();
  const networkDescription = describeNetworkStatus(networkStatus);
  const assistanceStatus = getEmergencyAssistanceStatus({
    isOnline:
      networkDescription.state === 'online' ? true : networkDescription.state === 'offline' ? false : null,
    supabaseConfigured: isSupabaseConfigured,
  });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Location.getForegroundPermissionsAsync()
        .then((permission) => {
          if (!active) return;
          if (permission.status === 'granted') {
            setPermissionState('granted');
          } else if (permission.status === 'denied') {
            setPermissionState('denied');
          } else {
            setPermissionState('undetermined');
          }
        })
        .catch(() => {
          if (active) setPermissionState('unavailable');
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const handleEmergencyCall = async () => {
    const result = await openEmergencyDialer();
    setCallFeedback(result.message);
    if (!result.ok) {
      Alert.alert('Unable to open dialler', result.message);
    }
  };

  const protocols = [
    { id: 'cpr', title: 'CPR & Choking', icon: 'heart-outline', color: '#DC2626' },
    { id: 'bleeding', title: 'Severe Bleeding', icon: 'water-outline', color: '#B91C1C' },
    { id: 'burns', title: 'Burns & Scalds', icon: 'flame-outline', color: '#C2410C' },
    { id: 'falls', title: 'Falls & Head Injury', icon: 'warning-outline', color: '#D97706' },
    { id: 'snakebite', title: 'Snakebite & Poison', icon: 'bug-outline', color: '#4B5563' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Emergency Call Banner */}
        <TouchableOpacity
          style={styles.emergencyBanner}
          onPress={handleEmergencyCall}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel="Call 112 now"
          accessibilityHint="Opens the phone dialler with India's emergency number 112"
        >
          <Ionicons name="call" size={40} color="#FFFFFF" />
          <View style={styles.emergencyTextContainer}>
            <Text style={styles.emergencyTitle}>CALL 112 NOW</Text>
            <Text style={styles.emergencySubtitle}>
              Opens your phone dialler • No login, internet, or GPS needed
            </Text>
          </View>
        </TouchableOpacity>

        {callFeedback && (
          <View style={styles.feedbackBox} accessible accessibilityLiveRegion="polite">
            <Ionicons name="information-circle-outline" size={18} color="#1E3A8A" />
            <Text style={styles.feedbackText}>{callFeedback}</Text>
          </View>
        )}

        {/* Silent SOS */}
        <TouchableOpacity
          style={styles.sosButton}
          onPress={() => router.push('/sos')}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel="Open silent SOS assistance"
          accessibilityHint="Prepare and share an emergency message without placing a call"
        >
          <View style={styles.sosIconWrap}>
            <Ionicons name="shield-checkmark-outline" size={30} color="#FFFFFF" />
          </View>
          <View style={styles.sosTextContainer}>
            <Text style={styles.sosTitle}>EMERGENCY SOS</Text>
            <Text style={styles.sosSubtitle}>
              Prepare &amp; share your location — never calls or sends automatically
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Emergency Assistance Status */}
        <View style={styles.statusCard} accessible accessibilityLabel={assistanceStatus.headline}>
          <View style={styles.statusHeaderRow}>
            <Ionicons name="checkmark-circle" size={22} color="#047857" />
            <Text style={styles.statusTitle}>{assistanceStatus.headline}</Text>
          </View>
          <Text style={styles.statusDetails}>{assistanceStatus.details}</Text>
          <View style={styles.statusBadgeRow}>
            <View
              style={[
                styles.badge,
                networkDescription.state === 'offline'
                  ? styles.badgeOffline
                  : networkDescription.state === 'online'
                    ? styles.badgeOnline
                    : styles.badgeUnknown,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  networkDescription.state === 'offline'
                    ? styles.dotOffline
                    : networkDescription.state === 'online'
                      ? styles.dotOnline
                      : styles.dotUnknown,
                ]}
              />
              <Text style={styles.badgeText}>{networkDescription.label}</Text>
            </View>
          </View>
        </View>

        {/* Location Permission Status */}
        <TouchableOpacity
          style={styles.locationCard}
          onPress={() => router.push('/sos')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Location permission: ${getPermissionLabel(permissionState)}. Open SOS location screen.`}
        >
          <View style={styles.locationHeaderRow}>
            <Ionicons name="location-outline" size={22} color="#1D4ED8" />
            <Text style={styles.locationTitle}>Location Permission Status</Text>
            <Ionicons name="chevron-forward" size={20} color="#6B7280" />
          </View>
          <Text style={styles.locationValue}>{getPermissionLabel(permissionState)}</Text>
          <Text style={styles.locationSub}>
            Location is requested only when you tap Get Current Location in Silent SOS. No background location is requested.
          </Text>
        </TouchableOpacity>

        {/* Quick Actions */}
        <Text style={styles.sectionHeader}>QUICK ACTIONS</Text>
        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => router.push('/contacts')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Emergency Contacts"
          >
            <Ionicons name="people-outline" size={28} color="#B91C1C" />
            <Text style={styles.quickActionText}>Emergency Contacts</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => router.push('/kit')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="First Aid Kit"
          >
            <Ionicons name="medkit-outline" size={28} color="#1F2937" />
            <Text style={styles.quickActionText}>First Aid Kit</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => router.push('/report')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Incident Report"
          >
            <Ionicons name="document-text-outline" size={28} color="#1F2937" />
            <Text style={styles.quickActionText}>Incident Report</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionHeader}>EMERGENCY PROTOCOLS</Text>
        <Text style={styles.sectionSub}>Select an emergency category for instant voice guidance</Text>

        {/* Protocol Grid */}
        <View style={styles.grid}>
          {protocols.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.card, { borderLeftColor: item.color }]}
              onPress={() => router.push(`/protocol/${item.id}`)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`${item.title} emergency protocol`}
            >
              <Ionicons name={item.icon as any} size={36} color={item.color} />
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.footerNote}>
          Emergency calling and saved contacts work without internet or Supabase. This app does not confirm calls,
          message delivery, or that emergency services received your location.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  emergencyBanner: {
    backgroundColor: '#DC2626',
    borderRadius: 14,
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  emergencyTextContainer: {
    marginLeft: 16,
    flex: 1,
  },
  emergencyTitle: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  emergencySubtitle: {
    color: '#FEE2E2',
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  feedbackText: {
    flex: 1,
    color: '#1E3A8A',
    fontSize: 13,
    marginLeft: 8,
    lineHeight: 18,
  },
  sosButton: {
    backgroundColor: '#7F1D1D',
    borderRadius: 14,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    elevation: 4,
  },
  sosIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosTextContainer: {
    flex: 1,
    marginLeft: 14,
  },
  sosTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  sosSubtitle: {
    color: '#FECACA',
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  statusHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#065F46',
    marginLeft: 8,
    flex: 1,
  },
  statusDetails: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 19,
    marginTop: 8,
  },
  statusBadgeRow: {
    flexDirection: 'row',
    marginTop: 10,
    flexWrap: 'wrap',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeOnline: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  badgeOffline: { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' },
  badgeUnknown: { backgroundColor: '#F3F4F6', borderColor: '#D1D5DB' },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  dotOnline: { backgroundColor: '#10B981' },
  dotOffline: { backgroundColor: '#D97706' },
  dotUnknown: { backgroundColor: '#6B7280' },
  badgeText: { color: '#1F2937', fontSize: 12, fontWeight: '700' },
  locationCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  locationHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#1E3A8A',
    marginLeft: 8,
  },
  locationValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1D4ED8',
    marginTop: 8,
  },
  locationSub: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
    lineHeight: 17,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '800',
    color: '#374151',
    letterSpacing: 1,
    marginBottom: 10,
  },
  sectionSub: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: -4,
    marginBottom: 12,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },
  quickAction: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    minHeight: 96,
    justifyContent: 'center',
  },
  quickActionText: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
  },
  grid: {
    gap: 12,
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginLeft: 16,
  },
  footerNote: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 18,
    textAlign: 'center',
  },
});
