import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import {
  getDatabase,
  initializeDatabase,
  saveIncidentReport,
  getIncidentReports,
  getKits,
  getKitItems,
  updateKitItemQuantity,
  getApprovedProtocols,
  getEmergencyContacts,
  createEmergencyContact,
  updateEmergencyContact,
  deleteEmergencyContact,
} from './db';

export interface DbTestResult {
  name: string;
  status: 'PASS' | 'FAIL';
  error?: string;
}

export interface DbTestReport {
  results: DbTestResult[];
  passed: number;
  failed: number;
  completedAt: string;
}

const PREFIX = 'ZZDBTEST';
const TEST_KIT_IDENTIFIER = `${PREFIX}-KIT-01`;
const TEST_PROTOCOL_APPROVED = `${PREFIX}-PROTOCOL-APPROVED`;
const TEST_PROTOCOL_PENDING = `${PREFIX}-PROTOCOL-PENDING`;
const TEST_PATIENT = `${PREFIX}-PATIENT-01`;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function cleanupAppTestRows(database: SQLite.SQLiteDatabase) {
  await database.runAsync(
    'DELETE FROM kit_items WHERE kitId IN (SELECT id FROM kits WHERE kitIdentifier = ?)',
    TEST_KIT_IDENTIFIER
  );
  await database.runAsync('DELETE FROM kits WHERE kitIdentifier = ?', TEST_KIT_IDENTIFIER);
  await database.runAsync('DELETE FROM incident_reports WHERE patientIdentifier = ?', TEST_PATIENT);
  await database.runAsync('DELETE FROM sync_queue WHERE payloadJson LIKE ?', `%${PREFIX}%`);
  await database.runAsync('DELETE FROM protocols WHERE id IN (?, ?)', TEST_PROTOCOL_APPROVED, TEST_PROTOCOL_PENDING);
  await database.runAsync('DELETE FROM emergency_contacts WHERE name LIKE ?', `${PREFIX}%`);
  await database.runAsync('DELETE FROM user_medical_info WHERE bloodType = ?', `${PREFIX}-BLOOD`);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Development-only SQLite verification suite.
 * Uses the real Expo SQLite runtime (native on device, WASM on web).
 */
export async function runDatabaseVerificationTests(): Promise<DbTestReport> {
  const results: DbTestResult[] = [];

  const run = async (name: string, test: () => Promise<void>) => {
    try {
      await test();
      results.push({ name, status: 'PASS' });
    } catch (error) {
      results.push({ name, status: 'FAIL', error: errorMessage(error) });
    }
  };

  const db = await getDatabase();
  await cleanupAppTestRows(db);

  await run('Database initialization, foreign keys, and WAL mode (native) / supported journal mode (web)', async () => {
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    assert(version && version.user_version >= 1, `Invalid user_version: ${version?.user_version}`);

    const journal = await db.getFirstAsync<{ journal_mode: string }>('PRAGMA journal_mode');
    const journalMode = journal?.journal_mode.toLowerCase();
    if (Platform.OS === 'web') {
      // expo-sqlite's browser WASM VFS does not support WAL; it reports "delete".
      assert(
        journalMode === 'wal' || journalMode === 'delete' || journalMode === 'truncate' || journalMode === 'memory',
        `Unexpected web journal mode: ${journal?.journal_mode}`
      );
    } else {
      assert(journalMode === 'wal', `Expected WAL journal mode, received: ${journal?.journal_mode}`);
    }

    const fk = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
    assert(fk && fk.foreign_keys === 1, `Foreign keys not enabled: ${fk?.foreign_keys}`);
  });

  await run('All seven required tables exist', async () => {
    const expectedTables = [
      'protocols',
      'kits',
      'kit_items',
      'incident_reports',
      'sync_queue',
      'emergency_contacts',
      'user_medical_info',
    ];
    const rows = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    );
    const names = rows.map((row) => row.name);
    for (const table of expectedTables) {
      assert(names.includes(table), `Missing table: ${table}`);
    }
  });

  await run('Migration: fresh database reaches user_version 1 and re-init is idempotent', async () => {
    const tempName = `zz_db_test_migration_${Date.now()}.db`;
    let tempDb: SQLite.SQLiteDatabase | null = null;
    try {
      tempDb = await SQLite.openDatabaseAsync(tempName);
      await initializeDatabase(tempDb);

      const version = await tempDb.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      assert(version?.user_version === 1, `Expected migration version 1, got ${version?.user_version}`);

      const tables = await tempDb.getAllAsync<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
      );
      assert(tables.length === 7, `Expected 7 tables, got ${tables.length}`);

      // Running initialization a second time must be safe and must not re-run DDL.
      await initializeDatabase(tempDb);
      const versionAfter = await tempDb.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      assert(versionAfter?.user_version === 1, 'Migration version changed after second initialization');
    } finally {
      if (tempDb) {
        await tempDb.closeAsync();
      }
      await SQLite.deleteDatabaseAsync(tempName).catch(() => {});
    }
  });

  await run('Persistence: data survives closing and reopening the database', async () => {
    const tempName = `zz_db_test_persistence_${Date.now()}.db`;
    try {
      const first = await SQLite.openDatabaseAsync(tempName);
      await initializeDatabase(first);
      await first.runAsync(
        'INSERT INTO emergency_contacts (name, phone, relationship, createdAt) VALUES (?, ?, ?, ?)',
        `${PREFIX}-PERSIST`,
        '0000000000',
        'Test',
        new Date().toISOString()
      );
      await first.closeAsync();

      const second = await SQLite.openDatabaseAsync(tempName);
      const row = await second.getFirstAsync<{ name: string }>(
        'SELECT name FROM emergency_contacts WHERE name = ?',
        `${PREFIX}-PERSIST`
      );
      await second.closeAsync();
      assert(row?.name === `${PREFIX}-PERSIST`, 'Persisted row was not found after reopening');
    } finally {
      await SQLite.deleteDatabaseAsync(tempName).catch(() => {});
    }
  });

  await run('Foreign key rejection: invalid kit_id is refused', async () => {
    let rejected = false;
    try {
      await db.runAsync(
        `INSERT INTO kit_items (kitId, itemName, quantity, expiryDate, status, createdAt)
         VALUES (?, ?, ?, ?, ?, ?)`,
        987654321,
        `${PREFIX}-ORPHAN`,
        1,
        '2028-01-01',
        'Good',
        new Date().toISOString()
      );
    } catch {
      rejected = true;
    } finally {
      await db.runAsync('DELETE FROM kit_items WHERE itemName = ?', `${PREFIX}-ORPHAN`);
    }
    assert(rejected, 'Invalid foreign key insert unexpectedly succeeded');
  });

  await run('kits repository: INSERT, SELECT, UPDATE, DELETE', async () => {
    const now = new Date().toISOString();
    const inserted = await db.runAsync(
      `INSERT INTO kits (kitIdentifier, locationName, lastInspectedAt, status, createdAt)
       VALUES (?, ?, ?, ?, ?)`,
      TEST_KIT_IDENTIFIER,
      'Test Location',
      now,
      'Active',
      now
    );
    const kitId = inserted.lastInsertRowId;
    try {
      let kits = await getKits();
      const kit = kits.find((row) => row.id === kitId);
      assert(kit?.kitIdentifier === TEST_KIT_IDENTIFIER, 'Inserted kit was not returned by getKits');

      await db.runAsync('UPDATE kits SET status = ? WHERE id = ?', 'Needs Attention', kitId);
      kits = await getKits();
      assert(kits.find((row) => row.id === kitId)?.status === 'Needs Attention', 'Kit update failed');

      await db.runAsync('DELETE FROM kits WHERE id = ?', kitId);
      kits = await getKits();
      assert(!kits.some((row) => row.id === kitId), 'Kit delete failed');
    } finally {
      await cleanupAppTestRows(db);
    }
  });

  await run('kit_items repository: INSERT, SELECT, UPDATE, DELETE', async () => {
    const now = new Date().toISOString();
    const kit = await db.runAsync(
      `INSERT INTO kits (kitIdentifier, locationName, lastInspectedAt, status, createdAt)
       VALUES (?, ?, ?, ?, ?)`,
      TEST_KIT_IDENTIFIER,
      'Test Location',
      now,
      'Active',
      now
    );
    const kitId = kit.lastInsertRowId;
    try {
      const item = await db.runAsync(
        `INSERT INTO kit_items (kitId, itemName, quantity, expiryDate, status, createdAt)
         VALUES (?, ?, ?, ?, ?, ?)`,
        kitId,
        'Test Gauze',
        10,
        '2028-12-31',
        'Good',
        now
      );
      const itemId = item.lastInsertRowId;

      let items = await getKitItems(kitId);
      assert(items.length === 1 && items[0].quantity === 10, 'Inserted kit item not returned');

      await updateKitItemQuantity(itemId, 2, 'Low');
      items = await getKitItems(kitId);
      assert(items[0].quantity === 2 && items[0].status === 'Low', 'Kit item update failed');

      await db.runAsync('DELETE FROM kit_items WHERE id = ?', itemId);
      items = await getKitItems(kitId);
      assert(items.length === 0, 'Kit item delete failed');
    } finally {
      await cleanupAppTestRows(db);
    }
  });

  await run('incident_reports + sync_queue: save, read, update, delete', async () => {
    try {
      const reportId = await saveIncidentReport({
        patientIdentifier: TEST_PATIENT,
        incidentType: 'Test Incident',
        description: 'Non-real test record for verification.',
      });

      let reports = await getIncidentReports();
      const report = reports.find((row) => row.id === reportId);
      assert(report?.patientIdentifier === TEST_PATIENT, 'Incident report was not saved');
      assert(report?.synced === 0, 'New incident report should be unsynced');

      const queued = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM sync_queue WHERE operation = ? AND payloadJson LIKE ?',
        'INSERT_INCIDENT',
        `%${TEST_PATIENT}%`
      );
      assert((queued?.count ?? 0) >= 1, 'Incident report was not queued for sync');

      await db.runAsync(
        'UPDATE incident_reports SET description = ?, synced = 1 WHERE id = ?',
        'Updated test record',
        reportId
      );
      reports = await getIncidentReports();
      assert(reports.find((row) => row.id === reportId)?.description === 'Updated test record', 'Incident update failed');

      await db.runAsync('DELETE FROM incident_reports WHERE id = ?', reportId);
      reports = await getIncidentReports();
      assert(!reports.some((row) => row.id === reportId), 'Incident delete failed');
    } finally {
      await cleanupAppTestRows(db);
    }
  });

  await run('protocols repository: approval gating with INSERT, SELECT, UPDATE, DELETE', async () => {
    const now = new Date().toISOString();
    try {
      for (const [id, status] of [
        [TEST_PROTOCOL_APPROVED, 'APPROVED'],
        [TEST_PROTOCOL_PENDING, 'PENDING'],
      ] as const) {
        await db.runAsync(
          `INSERT INTO protocols (id, title, category, stepsJson, source, version, reviewDate, approvalStatus, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id,
          'Test Protocol',
          'test',
          '[]',
          'Test source',
          '1.0.0',
          '2026-01-01',
          status,
          now
        );
      }

      let approved = await getApprovedProtocols();
      assert(approved.some((p) => p.id === TEST_PROTOCOL_APPROVED), 'Approved protocol not returned');
      assert(!approved.some((p) => p.id === TEST_PROTOCOL_PENDING), 'Pending protocol leaked into approved list');

      await db.runAsync('UPDATE protocols SET approvalStatus = ? WHERE id = ?', 'DEPRECATED', TEST_PROTOCOL_APPROVED);
      approved = await getApprovedProtocols();
      assert(!approved.some((p) => p.id === TEST_PROTOCOL_APPROVED), 'Deprecated protocol still returned as approved');

      await db.runAsync('DELETE FROM protocols WHERE id IN (?, ?)', TEST_PROTOCOL_APPROVED, TEST_PROTOCOL_PENDING);
      const remaining = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM protocols WHERE id IN (?, ?)',
        TEST_PROTOCOL_APPROVED,
        TEST_PROTOCOL_PENDING
      );
      assert(remaining?.count === 0, 'Protocol delete failed');
    } finally {
      await db.runAsync('DELETE FROM protocols WHERE id IN (?, ?)', TEST_PROTOCOL_APPROVED, TEST_PROTOCOL_PENDING);
    }
  });

  await run('sync_queue table: INSERT, SELECT, UPDATE, DELETE', async () => {
    const now = new Date().toISOString();
    const inserted = await db.runAsync(
      'INSERT INTO sync_queue (operation, payloadJson, retries, createdAt) VALUES (?, ?, ?, ?)',
      `${PREFIX}_OP`,
      '{}',
      0,
      now
    );
    const id = inserted.lastInsertRowId;
    try {
      const row = await db.getFirstAsync<{ operation: string; retries: number }>(
        'SELECT operation, retries FROM sync_queue WHERE id = ?',
        id
      );
      assert(row?.operation === `${PREFIX}_OP` && row.retries === 0, 'Sync queue select failed');

      await db.runAsync('UPDATE sync_queue SET retries = ? WHERE id = ?', 2, id);
      const updated = await db.getFirstAsync<{ retries: number }>('SELECT retries FROM sync_queue WHERE id = ?', id);
      assert(updated?.retries === 2, 'Sync queue update failed');

      await db.runAsync('DELETE FROM sync_queue WHERE id = ?', id);
      const deleted = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM sync_queue WHERE id = ?', id);
      assert(deleted?.count === 0, 'Sync queue delete failed');
    } finally {
      await db.runAsync('DELETE FROM sync_queue WHERE id = ?', id);
    }
  });

  await run('emergency_contacts table: INSERT, SELECT, UPDATE, DELETE', async () => {
    const now = new Date().toISOString();
    const inserted = await db.runAsync(
      'INSERT INTO emergency_contacts (name, phone, relationship, createdAt) VALUES (?, ?, ?, ?)',
      `${PREFIX}-CONTACT`,
      '0000000000',
      'Test',
      now
    );
    const id = inserted.lastInsertRowId;
    try {
      const row = await db.getFirstAsync<{ name: string }>('SELECT name FROM emergency_contacts WHERE id = ?', id);
      assert(row?.name === `${PREFIX}-CONTACT`, 'Emergency contact select failed');

      await db.runAsync('UPDATE emergency_contacts SET relationship = ? WHERE id = ?', 'Updated', id);
      const updated = await db.getFirstAsync<{ relationship: string }>(
        'SELECT relationship FROM emergency_contacts WHERE id = ?',
        id
      );
      assert(updated?.relationship === 'Updated', 'Emergency contact update failed');

      await db.runAsync('DELETE FROM emergency_contacts WHERE id = ?', id);
      const deleted = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM emergency_contacts WHERE id = ?',
        id
      );
      assert(deleted?.count === 0, 'Emergency contact delete failed');
    } finally {
      await db.runAsync('DELETE FROM emergency_contacts WHERE id = ?', id);
    }
  });

  await run('emergency_contacts repository: INSERT, SELECT, UPDATE, DELETE', async () => {
    let contactId: number | null = null;
    try {
      contactId = await createEmergencyContact({
        name: `${PREFIX}-REPO`,
        phone: '+91 98765 43210',
        relationship: 'Neighbour',
      });

      let contacts = await getEmergencyContacts();
      const saved = contacts.find((row) => row.id === contactId);
      assert(saved, 'Created contact was not returned by getEmergencyContacts');
      assert(saved.name === `${PREFIX}-REPO`, `Unexpected contact name: ${saved.name}`);
      assert(saved.phone === '+91 98765 43210', `Unexpected contact phone: ${saved.phone}`);
      assert(saved.relationship === 'Neighbour', `Unexpected relationship: ${saved.relationship}`);

      await updateEmergencyContact(contactId, {
        name: `${PREFIX}-REPO-UPDATED`,
        phone: '9876543211',
        relationship: 'Doctor',
      });
      contacts = await getEmergencyContacts();
      const updated = contacts.find((row) => row.id === contactId);
      assert(updated?.name === `${PREFIX}-REPO-UPDATED`, 'Contact name update failed');
      assert(updated?.phone === '9876543211', 'Contact phone update failed');
      assert(updated?.relationship === 'Doctor', 'Contact relationship update failed');

      await deleteEmergencyContact(contactId);
      contacts = await getEmergencyContacts();
      assert(!contacts.some((row) => row.id === contactId), 'Contact delete failed');
      contactId = null;
    } finally {
      if (contactId !== null) {
        await db.runAsync('DELETE FROM emergency_contacts WHERE id = ?', contactId);
      }
      await cleanupAppTestRows(db);
    }
  });

  await run('emergency_contacts repository: invalid input is rejected and not persisted', async () => {
    const invalidInputs = [
      { name: '', phone: '9876543210', relationship: 'Test' },
      { name: `${PREFIX}-INVALID-PHONE`, phone: 'abc123', relationship: 'Test' },
      { name: `${PREFIX}-INVALID-SHORT`, phone: '123', relationship: 'Test' },
    ];

    for (const input of invalidInputs) {
      let rejected = false;
      try {
        await createEmergencyContact(input);
      } catch {
        rejected = true;
      }
      assert(rejected, `Invalid contact was accepted: ${JSON.stringify(input)}`);
    }

    const count = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM emergency_contacts WHERE name LIKE ?',
      `${PREFIX}-INVALID%`
    );
    assert((count?.count ?? 0) === 0, 'Invalid contact rows were persisted');
    await cleanupAppTestRows(db);
  });

  await run('emergency_contacts repository: contacts persist after database close and reopen', async () => {
    const tempName = `zz_db_test_contacts_${Date.now()}.db`;
    let first: SQLite.SQLiteDatabase | null = null;
    let second: SQLite.SQLiteDatabase | null = null;
    try {
      first = await SQLite.openDatabaseAsync(tempName);
      await initializeDatabase(first);
      const contactId = await createEmergencyContact(
        {
          name: `${PREFIX}-PERSIST-REPO`,
          phone: '+91 90000 00001',
          relationship: 'Family',
        },
        first
      );
      await first.closeAsync();
      first = null;

      second = await SQLite.openDatabaseAsync(tempName);
      const contacts = await getEmergencyContacts(second);
      const row = contacts.find((contact) => contact.id === contactId);
      assert(row, 'Persisted contact was not found after reopening the database');
      assert(row.name === `${PREFIX}-PERSIST-REPO`, 'Persisted contact name changed after reopen');
      assert(row.phone === '+91 90000 00001', 'Persisted contact phone changed after reopen');
      assert(row.relationship === 'Family', 'Persisted contact relationship changed after reopen');
      await second.closeAsync();
      second = null;
    } finally {
      if (first) {
        await first.closeAsync().catch(() => {});
      }
      if (second) {
        await second.closeAsync().catch(() => {});
      }
      await SQLite.deleteDatabaseAsync(tempName).catch(() => {});
    }
  });

  await run('user_medical_info table: INSERT, SELECT, UPDATE, DELETE', async () => {
    const now = new Date().toISOString();
    const inserted = await db.runAsync(
      `INSERT INTO user_medical_info (bloodType, allergies, conditions, medications, createdAt)
       VALUES (?, ?, ?, ?, ?)`,
      `${PREFIX}-BLOOD`,
      'Test only',
      'Test only',
      'Test only',
      now
    );
    const id = inserted.lastInsertRowId;
    try {
      const row = await db.getFirstAsync<{ allergies: string }>(
        'SELECT allergies FROM user_medical_info WHERE id = ?',
        id
      );
      assert(row?.allergies === 'Test only', 'Medical info select failed');

      await db.runAsync('UPDATE user_medical_info SET medications = ? WHERE id = ?', 'Updated test only', id);
      const updated = await db.getFirstAsync<{ medications: string }>(
        'SELECT medications FROM user_medical_info WHERE id = ?',
        id
      );
      assert(updated?.medications === 'Updated test only', 'Medical info update failed');

      await db.runAsync('DELETE FROM user_medical_info WHERE id = ?', id);
      const deleted = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM user_medical_info WHERE id = ?',
        id
      );
      assert(deleted?.count === 0, 'Medical info delete failed');
    } finally {
      await db.runAsync('DELETE FROM user_medical_info WHERE id = ?', id);
    }
  });

  await cleanupAppTestRows(db);

  const passed = results.filter((result) => result.status === 'PASS').length;
  const failed = results.filter((result) => result.status === 'FAIL').length;
  return {
    results,
    passed,
    failed,
    completedAt: new Date().toISOString(),
  };
}
