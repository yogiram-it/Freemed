import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { EmergencyContact } from '../../types';
import {
  createEmergencyContact,
  deleteEmergencyContact,
  getEmergencyContacts,
  updateEmergencyContact,
} from '../../lib/db';
import {
  EmergencyContactValidationErrors,
  validateEmergencyContactInput,
} from '../../lib/contacts';

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [errors, setErrors] = useState<EmergencyContactValidationErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const rows = await getEmergencyContacts();
      setContacts(rows);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadContacts();
    }, [loadContacts])
  );

  const resetForm = () => {
    setName('');
    setPhone('');
    setRelationship('');
    setEditingId(null);
    setErrors({});
    setFormError(null);
  };

  const startEdit = (contact: EmergencyContact) => {
    if (contact.id === undefined) return;
    setEditingId(contact.id);
    setName(contact.name);
    setPhone(contact.phone);
    setRelationship(contact.relationship);
    setErrors({});
    setFormError(null);
    setStatusMessage(null);
    setPendingDeleteId(null);
  };

  const handleSave = async () => {
    setStatusMessage(null);
    setFormError(null);
    const validation = validateEmergencyContactInput({ name, phone, relationship });
    setErrors(validation.errors);
    if (!validation.valid) {
      return;
    }

    setSaving(true);
    try {
      if (editingId !== null) {
        await updateEmergencyContact(editingId, validation.normalized);
        setStatusMessage('Contact updated and saved in local SQLite storage.');
      } else {
        await createEmergencyContact(validation.normalized);
        setStatusMessage('Contact added and saved in local SQLite storage.');
      }
      resetForm();
      await loadContacts();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (id: number) => {
    setDeletingId(id);
    setFormError(null);
    setStatusMessage(null);
    try {
      await deleteEmergencyContact(id);
      if (editingId === id) {
        resetForm();
      }
      setPendingDeleteId(null);
      setStatusMessage('Contact deleted from local SQLite storage.');
      await loadContacts();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : String(error));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.headerTitle}>
            {editingId !== null ? 'EDIT EMERGENCY CONTACT' : 'ADD EMERGENCY CONTACT'}
          </Text>
          <Text style={styles.headerSub}>
            Contacts are stored locally in SQLite on this device and remain available offline and after restarting the
            app. The app does not access your phone contact list.
          </Text>

          <View style={styles.formCard}>
            <Text style={styles.label}>Contact Name</Text>
            <TextInput
              style={[styles.input, errors.name && styles.inputError]}
              placeholder="e.g., Priya Sharma"
              placeholderTextColor="#9CA3AF"
              value={name}
              onChangeText={setName}
              maxLength={100}
              accessibilityLabel="Contact name"
            />
            {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={[styles.input, errors.phone && styles.inputError]}
              placeholder="e.g., +91 98765 43210"
              placeholderTextColor="#9CA3AF"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={30}
              accessibilityLabel="Phone number"
            />
            {errors.phone && <Text style={styles.errorText}>{errors.phone}</Text>}

            <Text style={styles.label}>Relationship (optional)</Text>
            <TextInput
              style={[styles.input, errors.relationship && styles.inputError]}
              placeholder="e.g., Neighbour, Family, Doctor"
              placeholderTextColor="#9CA3AF"
              value={relationship}
              onChangeText={setRelationship}
              maxLength={60}
              accessibilityLabel="Relationship"
            />
            {errors.relationship && <Text style={styles.errorText}>{errors.relationship}</Text>}

            {formError && (
              <View style={styles.formErrorBox} accessible accessibilityLiveRegion="polite">
                <Text style={styles.formErrorText}>{formError}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.buttonDisabled]}
              onPress={handleSave}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel={editingId !== null ? 'Save contact changes' : 'Add contact'}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Ionicons name={editingId !== null ? 'checkmark' : 'add'} size={20} color="#FFFFFF" />
              )}
              <Text style={styles.saveButtonText}>
                {saving ? 'Saving...' : editingId !== null ? 'Save Changes' : 'Add Contact'}
              </Text>
            </TouchableOpacity>

            {editingId !== null && (
              <TouchableOpacity
                style={styles.cancelEditButton}
                onPress={resetForm}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Cancel editing contact"
              >
                <Text style={styles.cancelEditText}>Cancel Edit</Text>
              </TouchableOpacity>
            )}
          </View>

          {statusMessage && (
            <View style={styles.statusBox} accessible accessibilityLiveRegion="polite">
              <Ionicons name="checkmark-circle-outline" size={18} color="#065F46" />
              <Text style={styles.statusText}>{statusMessage}</Text>
            </View>
          )}

          <Text style={styles.sectionHeader}>SAVED CONTACTS</Text>

          {loading && (
            <View style={styles.loadingRow}>
              <ActivityIndicator color="#B91C1C" />
              <Text style={styles.loadingText}>Loading contacts...</Text>
            </View>
          )}

          {loadError && (
            <View style={styles.errorBox}>
              <Text style={styles.errorBoxTitle}>Could not load contacts</Text>
              <Text style={styles.errorBoxText}>{loadError}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={loadContacts}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          )}

          {!loading && !loadError && contacts.length === 0 && (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No emergency contacts saved yet. Add a trusted contact above. Contacts are never sent anywhere
                automatically.
              </Text>
            </View>
          )}

          {!loading &&
            !loadError &&
            contacts.map((contact, index) => {
              const id = contact.id;
              const isPendingDelete = id !== undefined && pendingDeleteId === id;
              const isDeleting = id !== undefined && deletingId === id;
              return (
                <View key={id ?? index} style={styles.contactCard}>
                  <View style={styles.contactInfo}>
                    <Text style={styles.contactName}>{contact.name}</Text>
                    <Text style={styles.contactPhone}>{contact.phone}</Text>
                    <Text style={styles.contactRelation}>{contact.relationship}</Text>
                  </View>

                  {isPendingDelete ? (
                    <View style={styles.confirmDeleteBox}>
                      <Text style={styles.confirmDeleteText}>Delete this contact? This cannot be undone.</Text>
                      <View style={styles.confirmDeleteRow}>
                        <TouchableOpacity
                          style={styles.confirmCancelButton}
                          onPress={() => setPendingDeleteId(null)}
                          disabled={isDeleting}
                          accessibilityRole="button"
                          accessibilityLabel={`Cancel deleting ${contact.name}`}
                        >
                          <Text style={styles.confirmCancelText}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.confirmDeleteButton, isDeleting && styles.buttonDisabled]}
                          onPress={() => handleConfirmDelete(id!)}
                          disabled={isDeleting}
                          accessibilityRole="button"
                          accessibilityLabel={`Confirm delete ${contact.name}`}
                        >
                          {isDeleting ? (
                            <ActivityIndicator color="#FFFFFF" size="small" />
                          ) : (
                            <Text style={styles.confirmDeleteButtonText}>Delete</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.contactActions}>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => startEdit(contact)}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${contact.name}`}
                      >
                        <Ionicons name="create-outline" size={20} color="#1D4ED8" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionButton, styles.deleteActionButton]}
                        onPress={() => id !== undefined && setPendingDeleteId(id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${contact.name}`}
                      >
                        <Ionicons name="trash-outline" size={20} color="#B91C1C" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 48 },
  headerTitle: { fontSize: 16, fontWeight: '900', color: '#1F2937' },
  headerSub: { fontSize: 13, color: '#6B7280', lineHeight: 19, marginTop: 4, marginBottom: 14 },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 14,
  },
  label: { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 6, marginTop: 8 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 12,
    fontSize: 16,
    color: '#1F2937',
  },
  inputError: { borderColor: '#DC2626' },
  errorText: { fontSize: 12, color: '#B91C1C', marginTop: 4 },
  formErrorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
  },
  formErrorText: { fontSize: 13, color: '#991B1B' },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#B91C1C',
    borderRadius: 10,
    paddingVertical: 14,
    marginTop: 16,
  },
  saveButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginLeft: 6 },
  buttonDisabled: { opacity: 0.65 },
  cancelEditButton: { alignItems: 'center', paddingVertical: 12, marginTop: 2 },
  cancelEditText: { color: '#374151', fontSize: 14, fontWeight: '700' },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  statusText: { flex: 1, fontSize: 13, color: '#065F46', marginLeft: 8, lineHeight: 18 },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '900',
    color: '#374151',
    letterSpacing: 1,
    marginBottom: 10,
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  loadingText: { fontSize: 13, color: '#4B5563', marginLeft: 8 },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
  },
  errorBoxTitle: { fontSize: 14, fontWeight: '800', color: '#991B1B' },
  errorBoxText: { fontSize: 13, color: '#7F1D1D', marginTop: 4 },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#991B1B',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  retryButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emptyText: { fontSize: 13, color: '#4B5563', lineHeight: 19 },
  contactCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 10,
  },
  contactInfo: { flex: 1 },
  contactName: { fontSize: 16, fontWeight: '800', color: '#111827' },
  contactPhone: { fontSize: 14, color: '#374151', marginTop: 3 },
  contactRelation: { fontSize: 12, color: '#6B7280', marginTop: 3 },
  contactActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  deleteActionButton: { backgroundColor: '#FEE2E2' },
  confirmDeleteBox: {
    marginTop: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  confirmDeleteText: { fontSize: 13, color: '#991B1B', fontWeight: '700' },
  confirmDeleteRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  confirmCancelButton: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#E5E7EB' },
  confirmCancelText: { fontSize: 13, fontWeight: '700', color: '#374151' },
  confirmDeleteButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#B91C1C',
    minWidth: 72,
    alignItems: 'center',
  },
  confirmDeleteButtonText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
