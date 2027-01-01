import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { EmergencyContact } from '../../types';
import { getEmergencyContacts } from '../../lib/db';
import { openPhoneNumber } from '../../lib/emergency';
import {
  LocationLookupResult,
  buildMapLink,
  formatAccuracy,
  formatCoordinates,
  formatLocationTimestamp,
  getLocationWarning,
  retrieveLocation,
} from '../../lib/location';
import { ShareOutcome, buildSosMessage, shareSosMessage } from '../../lib/sos';
import { describeNetworkStatus, useNetworkStatus } from '../../lib/network';

type LocationUiState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'result'; result: LocationLookupResult };

export default function SosScreen() {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const [locationState, setLocationState] = useState<LocationUiState>({ kind: 'idle' });
  const [note, setNote] = useState('');
  const [sharing, setSharing] = useState(false);
  const [shareOutcome, setShareOutcome] = useState<ShareOutcome | null>(null);
  const networkStatus = useNetworkStatus();
  const networkDescription = describeNetworkStatus(networkStatus);

  const loadContacts = useCallback(async () => {
    setContactsLoading(true);
    setContactsError(null);
    try {
      const rows = await getEmergencyContacts();
      setContacts(rows);
    } catch (error) {
      setContactsError(error instanceof Error ? error.message : String(error));
    } finally {
      setContactsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadContacts();
    }, [loadContacts])
  );

  const handleGetLocation = async () => {
    setLocationState({ kind: 'loading' });
    setShareOutcome(null);
    try {
      const result = await retrieveLocation();
      setLocationState({ kind: 'result', result });
    } catch (error) {
      setLocationState({
        kind: 'result',
        result: {
          status: 'error',
          message: `Unable to retrieve location: ${error instanceof Error ? error.message : String(error)}`,
        },
      });
    }
  };

  const availableLocation =
    locationState.kind === 'result' && locationState.result.status === 'available'
      ? locationState.result.location
      : null;

  const preparedMessage = useMemo(
    () => buildSosMessage({ location: availableLocation, note }),
    [availableLocation, note]
  );

  const handleShare = async () => {
    setSharing(true);
    setShareOutcome(null);
    try {
      const outcome = await shareSosMessage(preparedMessage);
      setShareOutcome(outcome);
    } finally {
      setSharing(false);
    }
  };

  const handleOpenMap = async () => {
    if (!availableLocation) return;
    try {
      await Linking.openURL(buildMapLink(availableLocation.latitude, availableLocation.longitude));
    } catch (error) {
      Alert.alert(
        'Unable to open map',
        `The map link could not be opened. The coordinates are displayed above.${
          error instanceof Error ? ` (${error.message})` : ''
        }`
      );
    }
  };

  const handleCallContact = async (phone: string) => {
    const result = await openPhoneNumber(phone);
    if (!result.ok) {
      Alert.alert('Unable to open dialler', result.message);
    }
  };

  const locationWarning = availableLocation ? getLocationWarning(availableLocation) : null;
  const isLastKnown = availableLocation?.source === 'last-known';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.honestyCard}>
          <Ionicons name="information-circle" size={24} color="#1E3A8A" />
          <View style={styles.honestyTextWrap}>
            <Text style={styles.honestyTitle}>Silent SOS works without placing a call</Text>
            <Text style={styles.honestyText}>
              This screen does not call 112, does not send messages automatically, and does not notify emergency
              services. It prepares a message with your permission. You choose whether to open the native share sheet.
              This app cannot confirm that anyone received the message or that emergency services received your GPS
              coordinates.
            </Text>
          </View>
        </View>

        <View style={styles.networkRow}>
          <View
            style={[
              styles.networkBadge,
              networkDescription.state === 'offline' ? styles.networkBadgeOffline : styles.networkBadgeOnline,
            ]}
          >
            <Ionicons
              name={networkDescription.state === 'offline' ? 'cloud-offline-outline' : 'cloud-outline'}
              size={16}
              color="#1F2937"
            />
            <Text style={styles.networkText}>{networkDescription.label}</Text>
          </View>
        </View>
        <Text style={styles.offlineNote}>
          Message preparation, saved contacts, and GPS work offline when device location services are available. Opening
          a map link or sending through another app may require connectivity and an installed app that can share text.
        </Text>

        {/* Location section */}
        <Text style={styles.sectionHeader}>CURRENT LOCATION</Text>
        <View style={styles.infoCard}>
          <Text style={styles.infoText}>
            Why location is needed: coordinates and a map link can help someone find you if you choose to share this
            message. Permission is requested only when you tap Get Current Location. Background location is never
            requested.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.primaryButton, locationState.kind === 'loading' && styles.buttonDisabled]}
          onPress={handleGetLocation}
          disabled={locationState.kind === 'loading'}
          accessibilityRole="button"
          accessibilityLabel={
            locationState.kind === 'result' && locationState.result.status === 'available'
              ? 'Retry GPS location'
              : 'Get current GPS location'
          }
        >
          {locationState.kind === 'loading' ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Ionicons name="locate-outline" size={20} color="#FFFFFF" />
          )}
          <Text style={styles.primaryButtonText}>
            {locationState.kind === 'loading'
              ? 'Getting location...'
              : locationState.kind === 'result' && locationState.result.status === 'available'
                ? 'Retry Location'
                : 'Get Current Location'}
          </Text>
        </TouchableOpacity>

        {locationState.kind === 'result' && locationState.result.status === 'available' && (
          <View style={styles.locationCard}>
            <View style={styles.locationHeader}>
              <Ionicons name="location" size={22} color="#047857" />
              <Text style={styles.locationSource}>
                {isLastKnown ? 'Last Known Location' : 'Current Location'}
              </Text>
            </View>
            <Text style={styles.coordsText}>{formatCoordinates(availableLocation!)}</Text>
            <Text style={styles.locationMeta}>
              Accuracy: {formatAccuracy(availableLocation!.accuracy)}
            </Text>
            <Text style={styles.locationMeta}>
              Recorded: {formatLocationTimestamp(availableLocation!.timestamp)}
            </Text>
            {locationWarning && (
              <View style={styles.warningBox} accessible accessibilityLiveRegion="polite">
                <Ionicons name="warning-outline" size={18} color="#92400E" />
                <Text style={styles.warningText}>{locationWarning}</Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.mapButton}
              onPress={handleOpenMap}
              accessibilityRole="link"
              accessibilityLabel="Open location in map app or browser"
            >
              <Ionicons name="map-outline" size={18} color="#1D4ED8" />
              <Text style={styles.mapButtonText}>Open Map Link</Text>
            </TouchableOpacity>
            <Text style={styles.mapUrlText} selectable>
              {buildMapLink(availableLocation!.latitude, availableLocation!.longitude)}
            </Text>
          </View>
        )}

        {locationState.kind === 'result' && locationState.result.status === 'permission-denied' && (
          <View style={styles.errorCard}>
            <View style={styles.locationHeader}>
              <Ionicons name="lock-closed-outline" size={20} color="#991B1B" />
              <Text style={styles.errorTitle}>Location Permission Denied</Text>
            </View>
            <Text style={styles.errorText}>
              Location permission was denied, so no GPS coordinates were retrieved. You can still prepare and share an
              SOS message without coordinates. Grant foreground location permission in device settings or retry if
              allowed.
            </Text>
          </View>
        )}

        {locationState.kind === 'result' && locationState.result.status === 'services-disabled' && (
          <View style={styles.errorCard}>
            <View style={styles.locationHeader}>
              <Ionicons name="navigate-circle-outline" size={20} color="#991B1B" />
              <Text style={styles.errorTitle}>Location Services Unavailable</Text>
            </View>
            <Text style={styles.errorText}>{locationState.result.message}</Text>
          </View>
        )}

        {locationState.kind === 'result' && locationState.result.status === 'unavailable' && (
          <View style={styles.errorCard}>
            <View style={styles.locationHeader}>
              <Ionicons name="navigate-circle-outline" size={20} color="#991B1B" />
              <Text style={styles.errorTitle}>Location Unavailable</Text>
            </View>
            <Text style={styles.errorText}>{locationState.result.message}</Text>
          </View>
        )}

        {locationState.kind === 'result' && locationState.result.status === 'error' && (
          <View style={styles.errorCard}>
            <View style={styles.locationHeader}>
              <Ionicons name="alert-circle-outline" size={20} color="#991B1B" />
              <Text style={styles.errorTitle}>Location Retrieval Failed</Text>
            </View>
            <Text style={styles.errorText}>{locationState.result.message}</Text>
          </View>
        )}

        {/* Contacts */}
        <Text style={styles.sectionHeader}>SAVED EMERGENCY CONTACTS</Text>
        <View style={styles.contactsHeaderRow}>
          <Text style={styles.contactsSub}>Loaded from local SQLite storage; available offline.</Text>
          <TouchableOpacity
            style={styles.manageButton}
            onPress={() => router.push('/contacts')}
            accessibilityRole="button"
            accessibilityLabel="Manage emergency contacts"
          >
            <Text style={styles.manageButtonText}>Manage</Text>
          </TouchableOpacity>
        </View>

        {contactsLoading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator color="#B91C1C" />
            <Text style={styles.loadingText}>Loading saved contacts...</Text>
          </View>
        )}

        {contactsError && (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Could not load contacts</Text>
            <Text style={styles.errorText}>{contactsError}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={loadContacts}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {!contactsLoading && !contactsError && contacts.length === 0 && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No emergency contacts saved yet. Add contacts so they are easy to reference during an emergency. The share
              sheet does not automatically send messages to these contacts.
            </Text>
          </View>
        )}

        {!contactsLoading &&
          !contactsError &&
          contacts.map((contact) => (
            <View key={contact.id} style={styles.contactCard}>
              <View style={styles.contactInfo}>
                <Text style={styles.contactName}>{contact.name}</Text>
                <Text style={styles.contactPhone}>{contact.phone}</Text>
                <Text style={styles.contactRelation}>{contact.relationship}</Text>
              </View>
              <TouchableOpacity
                style={styles.callButton}
                onPress={() => handleCallContact(contact.phone)}
                accessibilityRole="button"
                accessibilityLabel={`Call ${contact.name}`}
              >
                <Ionicons name="call-outline" size={20} color="#B91C1C" />
              </TouchableOpacity>
            </View>
          ))}

        {/* Message preparation */}
        <Text style={styles.sectionHeader}>PREPARED EMERGENCY MESSAGE</Text>
        <Text style={styles.label}>Optional note (only include details you choose to share)</Text>
        <TextInput
          style={styles.noteInput}
          placeholder="e.g., I have fallen and need help at my current location."
          placeholderTextColor="#9CA3AF"
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
          maxLength={500}
        />

        <View style={styles.previewCard}>
          <Text style={styles.previewText} selectable>
            {preparedMessage}
          </Text>
        </View>

        {!availableLocation && (
          <Text style={styles.noLocationHint}>
            No GPS location is included yet. Tap Get Current Location to add coordinates and a map link before sharing.
            You can still share a message without coordinates.
          </Text>
        )}

        <TouchableOpacity
          style={[styles.shareButton, sharing && styles.buttonDisabled]}
          onPress={handleShare}
          disabled={sharing}
          accessibilityRole="button"
          accessibilityLabel="Share prepared SOS message"
          accessibilityHint="Opens the native share sheet; it does not send automatically"
        >
          {sharing ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="share-outline" size={22} color="#FFFFFF" />}
          <Text style={styles.shareButtonText}>{sharing ? 'Opening share sheet...' : 'Share SOS Message'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => router.replace('/')}
          accessibilityRole="button"
          accessibilityLabel="Cancel and return home without sharing"
        >
          <Text style={styles.cancelButtonText}>Cancel (Do Not Share)</Text>
        </TouchableOpacity>

        {shareOutcome && (
          <View
            style={[
              styles.outcomeCard,
              shareOutcome.status === 'error'
                ? styles.outcomeError
                : shareOutcome.status === 'cancelled'
                  ? styles.outcomeCancelled
                  : styles.outcomeShared,
            ]}
            accessible
            accessibilityLiveRegion="polite"
          >
            <Ionicons
              name={
                shareOutcome.status === 'error'
                  ? 'alert-circle-outline'
                  : shareOutcome.status === 'cancelled'
                    ? 'close-circle-outline'
                    : 'information-circle-outline'
              }
              size={20}
              color={shareOutcome.status === 'error' ? '#991B1B' : '#1F2937'}
            />
            <View style={styles.outcomeTextWrap}>
              <Text style={styles.outcomeTitle}>
                {shareOutcome.status === 'error'
                  ? 'Share Sheet Error'
                  : shareOutcome.status === 'cancelled'
                    ? 'Sharing Cancelled'
                    : 'Share Sheet Closed'}
              </Text>
              <Text style={styles.outcomeText}>{shareOutcome.message}</Text>
              {shareOutcome.error && <Text style={styles.outcomeErrorText}>{shareOutcome.error}</Text>}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  content: { padding: 16, paddingBottom: 40 },
  honestyCard: {
    flexDirection: 'row',
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  honestyTextWrap: { flex: 1, marginLeft: 10 },
  honestyTitle: { fontSize: 15, fontWeight: '800', color: '#1E3A8A' },
  honestyText: { fontSize: 13, color: '#1E3A8A', lineHeight: 19, marginTop: 4 },
  networkRow: { flexDirection: 'row', marginBottom: 8 },
  networkBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  networkBadgeOnline: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  networkBadgeOffline: { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' },
  networkText: { fontSize: 12, fontWeight: '700', color: '#1F2937', marginLeft: 6 },
  offlineNote: { fontSize: 12, color: '#6B7280', lineHeight: 17, marginBottom: 18 },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '900',
    color: '#374151',
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 8,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
  },
  infoText: { fontSize: 13, color: '#4B5563', lineHeight: 19 },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1D4ED8',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginLeft: 8 },
  buttonDisabled: { opacity: 0.65 },
  locationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginBottom: 16,
  },
  locationHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  locationSource: { fontSize: 14, fontWeight: '800', color: '#065F46', marginLeft: 6 },
  coordsText: { fontSize: 18, fontWeight: '900', color: '#111827', marginBottom: 6 },
  locationMeta: { fontSize: 13, color: '#4B5563', marginTop: 2 },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  warningText: { flex: 1, fontSize: 12, color: '#92400E', marginLeft: 6, lineHeight: 17, fontWeight: '600' },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 12,
  },
  mapButtonText: { color: '#1D4ED8', fontSize: 13, fontWeight: '700', marginLeft: 6 },
  mapUrlText: { fontSize: 11, color: '#6B7280', marginTop: 6 },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    marginBottom: 14,
  },
  errorTitle: { fontSize: 14, fontWeight: '800', color: '#991B1B', marginLeft: 6 },
  errorText: { fontSize: 13, color: '#7F1D1D', lineHeight: 19, marginTop: 6 },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#991B1B',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  retryButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  contactsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  contactsSub: { flex: 1, fontSize: 12, color: '#6B7280' },
  manageButton: {
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    marginLeft: 8,
  },
  manageButtonText: { color: '#B91C1C', fontSize: 13, fontWeight: '800' },
  loadingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  loadingText: { fontSize: 13, color: '#4B5563', marginLeft: 8 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 14,
  },
  emptyText: { fontSize: 13, color: '#4B5563', lineHeight: 19 },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 8,
  },
  contactInfo: { flex: 1 },
  contactName: { fontSize: 15, fontWeight: '800', color: '#111827' },
  contactPhone: { fontSize: 13, color: '#374151', marginTop: 2 },
  contactRelation: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  callButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 6 },
  noteInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#1F2937',
    minHeight: 84,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    padding: 12,
    marginBottom: 10,
  },
  previewText: { fontSize: 13, color: '#111827', lineHeight: 19 },
  noLocationHint: { fontSize: 12, color: '#92400E', lineHeight: 17, marginBottom: 12 },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#B91C1C',
    borderRadius: 10,
    paddingVertical: 15,
    paddingHorizontal: 16,
    marginTop: 6,
  },
  shareButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', marginLeft: 8 },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 6,
  },
  cancelButtonText: { color: '#374151', fontSize: 14, fontWeight: '800' },
  outcomeCard: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    marginTop: 8,
  },
  outcomeShared: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  outcomeCancelled: { backgroundColor: '#F3F4F6', borderColor: '#D1D5DB' },
  outcomeError: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  outcomeTextWrap: { flex: 1, marginLeft: 8 },
  outcomeTitle: { fontSize: 13, fontWeight: '800', color: '#111827' },
  outcomeText: { fontSize: 13, color: '#374151', lineHeight: 18, marginTop: 2 },
  outcomeErrorText: { fontSize: 12, color: '#991B1B', marginTop: 4 },
});
