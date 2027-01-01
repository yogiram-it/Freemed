import * as SQLite from 'expo-sqlite';
import { Protocol, Kit, KitItem, IncidentReport, SyncQueueItem, EmergencyContact, UserMedicalInfo } from '../types';
import { EmergencyContactInput, validateEmergencyContactInput } from './contacts';

let db: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (db) return db;
  db = await SQLite.openDatabaseAsync('emergency_first_aid.db');
  await initializeDatabase(db);
  return db;
}

export async function initializeDatabase(database: SQLite.SQLiteDatabase) {
  await database.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const versionResult = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = versionResult ? versionResult.user_version : 0;

  if (currentVersion < 1) {
    await database.withTransactionAsync(async () => {
      // 1. Protocols table (with medical safety review fields)
      await database.execAsync(`
        CREATE TABLE IF NOT EXISTS protocols (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          category TEXT NOT NULL,
          stepsJson TEXT NOT NULL,
          source TEXT NOT NULL,
          version TEXT NOT NULL,
          reviewDate TEXT NOT NULL,
          approvalStatus TEXT NOT NULL DEFAULT 'APPROVED',
          createdAt TEXT NOT NULL
        );
      `);

      // 2. Kits table
      await database.execAsync(`
        CREATE TABLE IF NOT EXISTS kits (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          kitIdentifier TEXT NOT NULL,
          locationName TEXT NOT NULL,
          lastInspectedAt TEXT NOT NULL,
          status TEXT NOT NULL,
          createdAt TEXT NOT NULL
        );
      `);

      // 3. Kit items table
      await database.execAsync(`
        CREATE TABLE IF NOT EXISTS kit_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          kitId INTEGER NOT NULL,
          itemName TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          expiryDate TEXT NOT NULL,
          status TEXT NOT NULL,
          createdAt TEXT NOT NULL,
          FOREIGN KEY (kitId) REFERENCES kits (id) ON DELETE CASCADE
        );
      `);

      // 4. Incident reports table
      await database.execAsync(`
        CREATE TABLE IF NOT EXISTS incident_reports (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          patientIdentifier TEXT NOT NULL,
          incidentType TEXT NOT NULL,
          description TEXT NOT NULL,
          photoUri TEXT,
          synced INTEGER NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL
        );
      `);

      // 5. Sync queue table for offline synchronization
      await database.execAsync(`
        CREATE TABLE IF NOT EXISTS sync_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          operation TEXT NOT NULL,
          payloadJson TEXT NOT NULL,
          retries INTEGER NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL
        );
      `);

      // 6. Emergency contacts table
      await database.execAsync(`
        CREATE TABLE IF NOT EXISTS emergency_contacts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          phone TEXT NOT NULL,
          relationship TEXT NOT NULL,
          createdAt TEXT NOT NULL
        );
      `);

      // 7. User medical information table
      await database.execAsync(`
        CREATE TABLE IF NOT EXISTS user_medical_info (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          bloodType TEXT NOT NULL,
          allergies TEXT NOT NULL,
          conditions TEXT NOT NULL,
          medications TEXT NOT NULL,
          createdAt TEXT NOT NULL
        );
      `);

      await database.execAsync('PRAGMA user_version = 1;');
    });
  }
}

// Repositories

// Incident Reports Repository
export async function saveIncidentReport(report: Omit<IncidentReport, 'id' | 'synced'>): Promise<number> {
  const database = await getDatabase();
  const createdAt = new Date().toISOString();
  
  const result = await database.runAsync(
    `INSERT INTO incident_reports (patientIdentifier, incidentType, description, photoUri, synced, createdAt) VALUES (?, ?, ?, ?, 0, ?)`,
    report.patientIdentifier,
    report.incidentType,
    report.description,
    report.photoUri || null,
    createdAt
  );

  // Also queue for Supabase sync
  await database.runAsync(
    `INSERT INTO sync_queue (operation, payloadJson, retries, createdAt) VALUES (?, ?, 0, ?)`,
    'INSERT_INCIDENT',
    JSON.stringify({ ...report, createdAt }),
    createdAt
  );

  return result.lastInsertRowId;
}

export async function getIncidentReports(): Promise<IncidentReport[]> {
  const database = await getDatabase();
  return await database.getAllAsync<IncidentReport>('SELECT * FROM incident_reports ORDER BY createdAt DESC');
}

// Kits Repository
export async function getKits(): Promise<Kit[]> {
  const database = await getDatabase();
  return await database.getAllAsync<Kit>('SELECT * FROM kits');
}

export async function getKitItems(kitId: number): Promise<KitItem[]> {
  const database = await getDatabase();
  return await database.getAllAsync<KitItem>('SELECT * FROM kit_items WHERE kitId = ?', kitId);
}

export async function updateKitItemQuantity(itemId: number, quantity: number, status: 'Good' | 'Low' | 'Expired'): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    'UPDATE kit_items SET quantity = ?, status = ? WHERE id = ?',
    quantity,
    status,
    itemId
  );
}

// Protocols Repository (Medical Safety Gated)
export async function getApprovedProtocols(): Promise<Protocol[]> {
  const database = await getDatabase();
  return await database.getAllAsync<Protocol>("SELECT * FROM protocols WHERE approvalStatus = 'APPROVED'");
}

// Emergency Contacts Repository

function validateContactOrThrow(input: EmergencyContactInput): EmergencyContactInput {
  const validation = validateEmergencyContactInput(input);
  if (!validation.valid) {
    const errors = Object.values(validation.errors).filter(Boolean).join(' ');
    throw new Error(errors || 'Invalid emergency contact.');
  }
  return validation.normalized;
}

export async function getEmergencyContacts(database?: SQLite.SQLiteDatabase): Promise<EmergencyContact[]> {
  const db = database ?? (await getDatabase());
  return await db.getAllAsync<EmergencyContact>(
    'SELECT * FROM emergency_contacts ORDER BY name COLLATE NOCASE ASC, id ASC'
  );
}

export async function createEmergencyContact(
  input: EmergencyContactInput,
  database?: SQLite.SQLiteDatabase
): Promise<number> {
  const normalized = validateContactOrThrow(input);
  const db = database ?? (await getDatabase());
  const createdAt = new Date().toISOString();
  const result = await db.runAsync(
    'INSERT INTO emergency_contacts (name, phone, relationship, createdAt) VALUES (?, ?, ?, ?)',
    normalized.name,
    normalized.phone,
    normalized.relationship,
    createdAt
  );
  return result.lastInsertRowId;
}

export async function updateEmergencyContact(
  id: number,
  input: EmergencyContactInput,
  database?: SQLite.SQLiteDatabase
): Promise<void> {
  const normalized = validateContactOrThrow(input);
  const db = database ?? (await getDatabase());
  const result = await db.runAsync(
    'UPDATE emergency_contacts SET name = ?, phone = ?, relationship = ? WHERE id = ?',
    normalized.name,
    normalized.phone,
    normalized.relationship,
    id
  );
  if (result.changes === 0) {
    throw new Error('Emergency contact was not found.');
  }
}

export async function deleteEmergencyContact(id: number, database?: SQLite.SQLiteDatabase): Promise<void> {
  const db = database ?? (await getDatabase());
  await db.runAsync('DELETE FROM emergency_contacts WHERE id = ?', id);
}
