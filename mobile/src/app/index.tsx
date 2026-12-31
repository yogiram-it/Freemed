import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, SafeAreaView, Linking } from 'react-native';
import { Link, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function HomeScreen() {
  const handleEmergencyCall = () => {
    Linking.openURL('tel:911');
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
        <TouchableOpacity style={styles.emergencyBanner} onPress={handleEmergencyCall} activeOpacity={0.9}>
          <Ionicons name="call" size={32} color="#FFFFFF" />
          <View style={styles.emergencyTextContainer}>
            <Text style={styles.emergencyTitle}>CALL 911 NOW</Text>
            <Text style={styles.emergencySubtitle}>Tap for immediate emergency dispatch</Text>
          </View>
        </TouchableOpacity>

        {/* Offline Status Badge */}
        <View style={styles.statusRow}>
          <View style={styles.badge}>
            <View style={styles.greenDot} />
            <Text style={styles.badgeText}>Offline Ready (Local DB Active)</Text>
          </View>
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
            >
              <Ionicons name={item.icon as any} size={36} color={item.color} />
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Secondary Navigation */}
        <View style={styles.footerNav}>
          <TouchableOpacity 
            style={styles.footerButton} 
            onPress={() => router.push('/kit')}
          >
            <Ionicons name="medkit-outline" size={24} color="#1F2937" />
            <Text style={styles.footerButtonText}>First Aid Kit</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.footerButton} 
            onPress={() => router.push('/report')}
          >
            <Ionicons name="document-text-outline" size={24} color="#1F2937" />
            <Text style={styles.footerButtonText}>Incident Report</Text>
          </TouchableOpacity>
        </View>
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
  },
  emergencyBanner: {
    backgroundColor: '#DC2626',
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  emergencyTextContainer: {
    marginLeft: 16,
  },
  emergencyTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  emergencySubtitle: {
    color: '#FEE2E2',
    fontSize: 13,
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  badgeText: {
    color: '#065F46',
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '800',
    color: '#374151',
    letterSpacing: 1,
  },
  sectionSub: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 12,
  },
  grid: {
    gap: 12,
    marginBottom: 24,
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
  footerNav: {
    flexDirection: 'row',
    gap: 12,
  },
  footerButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  footerButtonText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
});
