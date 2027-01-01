export interface Protocol {
  id: string;
  title: string;
  category: string;
  stepsJson: string; // JSON array of strings
  source: string;
  version: string;
  reviewDate: string;
  approvalStatus: 'APPROVED' | 'PENDING' | 'DEPRECATED';
  createdAt: string;
}

export interface Kit {
  id: number;
  kitIdentifier: string;
  locationName: string;
  lastInspectedAt: string;
  status: 'Active' | 'Needs Attention';
  createdAt: string;
}

export interface KitItem {
  id: number;
  kitId: number;
  itemName: string;
  quantity: number;
  expiryDate: string;
  status: 'Good' | 'Low' | 'Expired';
  createdAt: string;
}

export interface IncidentReport {
  id?: number;
  patientIdentifier: string;
  incidentType: string;
  description: string;
  photoUri?: string;
  synced: number; // 0 or 1
  createdAt?: string;
}

export interface SyncQueueItem {
  id?: number;
  operation: string;
  payloadJson: string;
  retries: number;
  createdAt: string;
}

export interface EmergencyContact {
  id?: number;
  name: string;
  phone: string;
  relationship: string;
  createdAt: string;
}

export interface UserMedicalInfo {
  id?: number;
  bloodType: string;
  allergies: string;
  conditions: string;
  medications: string;
  createdAt: string;
}
