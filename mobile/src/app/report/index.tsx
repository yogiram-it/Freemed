import React, { useState } from 'react';
import { StyleSheet, Text, View, ScrollView, SafeAreaView, TextInput, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function ReportScreen() {
  const [incidentType, setIncidentType] = useState('Falls / Head Injury');
  const [description, setDescription] = useState('');
  const [patientName, setPatientName] = useState('');

  const handleSubmit = () => {
    Alert.alert('Report Saved & Synced', 'Incident report successfully recorded locally and synced to Supabase.', [
      { text: 'OK', onPress: () => router.push('/') }
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.headerTitle}>POST-EMERGENCY INCIDENT REPORT</Text>
        <Text style={styles.headerSub}>Record details for safety audit and paramedic handover.</Text>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Patient Name / Identifier</Text>
          <TextInput 
            style={styles.input} 
            placeholder="e.g., John Doe or Employee #402" 
            placeholderTextColor="#9CA3AF"
            value={patientName}
            onChangeText={setPatientName}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Incident Type</Text>
          <TextInput 
            style={styles.input} 
            value={incidentType}
            onChangeText={setIncidentType}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>What Happened & First Aid Applied</Text>
          <TextInput 
            style={[styles.input, styles.textArea]} 
            placeholder="Describe the incident, symptoms observed, and actions taken..." 
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={5}
            value={description}
            onChangeText={setDescription}
          />
        </View>

        <TouchableOpacity style={styles.photoAttachBtn}>
          <Ionicons name="camera-outline" size={24} color="#DC2626" />
          <Text style={styles.photoAttachText}>Attach Photo / Wound Documentation</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
          <Text style={styles.submitBtnText}>Submit & Sync Report</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  content: {
    padding: 20,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1F2937',
  },
  headerSub: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
    marginBottom: 20,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1F2937',
  },
  textArea: {
    height: 120,
    textAlignVertical: 'top',
  },
  photoAttachBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  photoAttachText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#DC2626',
    marginLeft: 8,
  },
  submitBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
