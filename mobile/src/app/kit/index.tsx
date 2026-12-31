import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, SafeAreaView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as SQLite from 'expo-sqlite';

interface KitItem {
  id: number;
  name: string;
  quantity: number;
  status: 'Good' | 'Low' | 'Expired';
  expiryDate: string;
}

export default function KitScreen() {
  const [items, setItems] = useState<KitItem[]>([
    { id: 1, name: 'Sterile Gauze Pads (4x4)', quantity: 20, status: 'Good', expiryDate: '2028-05' },
    { id: 2, name: 'Elastic Bandage (Wraps)', quantity: 4, status: 'Good', expiryDate: '2027-11' },
    { id: 3, name: 'Antiseptic Wipes', quantity: 8, status: 'Low', expiryDate: '2026-08' },
    { id: 4, name: 'Burn Gel Packets', quantity: 0, status: 'Expired', expiryDate: '2025-01' },
    { id: 5, name: 'CPR Face Shield / Mask', quantity: 2, status: 'Good', expiryDate: '2029-01' },
    { id: 6, name: 'Tourniquet (CAT)', quantity: 1, status: 'Good', expiryDate: '2030-03' },
  ]);

  const handleRestock = (id: number) => {
    setItems(items.map(item => item.id === id ? { ...item, quantity: item.quantity + 10, status: 'Good' } : item));
    Alert.alert('Restocked', 'Item inventory has been updated and restocked.');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kitName}>Kit #A-104 (HQ Remote Field Kit)</Text>
          <Text style={styles.kitMeta}>Last inspected: Today • Status: Active</Text>
        </View>
        <TouchableOpacity style={styles.qrButton} onPress={() => Alert.alert('QR Scanner', 'Point camera at physical kit QR code to sync inventory.')}>
          <Ionicons name="qr-code-outline" size={24} color="#DC2626" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionHeader}>INVENTORY & EXPIRY STATUS</Text>
        
        {items.map(item => (
          <View key={item.id} style={styles.itemCard}>
            <View style={styles.itemInfo}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.itemDetails}>Qty: {item.quantity} • Expires: {item.expiryDate}</Text>
            </View>
            
            <View style={styles.rightSide}>
              <View style={[
                styles.statusBadge, 
                item.status === 'Good' && styles.statusGood,
                item.status === 'Low' && styles.statusLow,
                item.status === 'Expired' && styles.statusExpired,
              ]}>
                <Text style={[
                  styles.statusText,
                  item.status === 'Good' && styles.textGood,
                  item.status === 'Low' && styles.textLow,
                  item.status === 'Expired' && styles.textExpired,
                ]}>{item.status}</Text>
              </View>

              <TouchableOpacity style={styles.restockBtn} onPress={() => handleRestock(item.id)}>
                <Text style={styles.restockText}>Restock</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  header: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kitName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1F2937',
  },
  kitMeta: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  qrButton: {
    backgroundColor: '#FEE2E2',
    padding: 10,
    borderRadius: 10,
  },
  content: {
    padding: 16,
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4B5563',
    letterSpacing: 1,
    marginBottom: 12,
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
  },
  itemDetails: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  rightSide: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  statusGood: { backgroundColor: '#ECFDF5' },
  statusLow: { backgroundColor: '#FEF3C7' },
  statusExpired: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 11, fontWeight: '700' },
  textGood: { color: '#065F46' },
  textLow: { color: '#92400E' },
  textExpired: { color: '#991B1B' },
  restockBtn: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  restockText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
});
