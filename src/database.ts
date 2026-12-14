import { auth } from './firebase';

export type DatabaseRecords = Record<string, unknown[]>;

export interface DatabaseImportRecord {
  collection: string;
  id: string;
  data: Record<string, unknown>;
}

export interface DatabaseImportResult {
  created: number;
  skipped: number;
}

export interface SystemAuditEntry {
  id: string;
  timestamp: string;
  user: string;
  role: string;
  module: string;
  resourceId: string;
  action: string;
  status: 'Success' | 'Failed' | string;
}

export type ProfileActivityEntry = SystemAuditEntry;

export class AccountAccessError extends Error {
  constructor(readonly code: 'ACCOUNT_DISABLED' | 'ACCOUNT_NOT_PROVISIONED', message: string) {
    super(message);
    this.name = 'AccountAccessError';
  }
}

async function requestDatabase<T>(path: string, init?: RequestInit): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in before accessing application data.');
  }

  const token = await user.getIdToken();
  const response = await fetch(path, {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const responseText = await response.text();
  let responseData: unknown;
  if (responseText) {
    try {
      responseData = JSON.parse(responseText);
    } catch {
      const isHtml = responseText.trimStart().startsWith('<!doctype') || responseText.trimStart().startsWith('<html');
      if (isHtml) {
        throw new Error(`The server returned the application page instead of JSON for ${path}. The API route may need a server restart or deployment.`);
      }
      throw new Error(`The server returned an invalid JSON response for ${path}.`);
    }
  }

  if (!response.ok) {
    const errorCode = responseData && typeof responseData === 'object' && 'code' in responseData
      ? String(responseData.code)
      : '';
    if (errorCode === 'ACCOUNT_DISABLED' || errorCode === 'ACCOUNT_NOT_PROVISIONED') {
      throw new AccountAccessError(errorCode, errorCode === 'ACCOUNT_DISABLED'
        ? 'This SmartBroker account is suspended. Contact your administrator.'
        : 'This account has not been invited to SmartBroker. Contact your administrator.');
    }
    const message =
      responseData && typeof responseData === 'object' && 'error' in responseData
        ? String(responseData.error)
        : response.statusText;
    throw new Error(message || `Database request failed (${response.status}).`);
  }

  return responseData as T;
}

export function getDatabaseRecords(): Promise<DatabaseRecords> {
  return requestDatabase<DatabaseRecords>('/api/records');
}

export function getSystemAuditTrail(): Promise<SystemAuditEntry[]> {
  return requestDatabase<SystemAuditEntry[]>('/api/audit').catch(async (auditError: unknown) => {
    try {
      const records = await getDatabaseRecords();
      const legacyEntries = records.role_audit_logs;
      if (Array.isArray(legacyEntries)) {
        return legacyEntries.filter((entry) => {
          if (!entry || typeof entry !== 'object') return false;
          if (!('action' in entry) || typeof entry.action !== 'string') return false;
          const module = 'module' in entry && typeof entry.module === 'string' ? entry.module : '';
          return module !== 'Team'
            && 'user' in entry && typeof entry.user === 'string'
            && 'timestamp' in entry && typeof entry.timestamp === 'string'
            && 'resourceId' in entry && typeof entry.resourceId === 'string'
            && !/role assignment|user roles assigned|role members assigned/i.test(entry.action);
        }) as SystemAuditEntry[];
      }
      // An older server may support /api/records but have no audit collection yet.
      // Treat that as an empty history instead of surfacing the SPA HTML response.
      return [];
    } catch {
      // Keep a clear JSON/API error for genuine failures while avoiding HTML parser details.
      if (auditError instanceof Error && /application page instead of JSON/i.test(auditError.message)) {
        return [];
      }
      throw new Error('Could not load the audit trail. Please retry or contact your administrator.');
    }
  });
}

export function getOwnProfileActivity(): Promise<ProfileActivityEntry[]> {
  return requestDatabase<ProfileActivityEntry[]>('/api/profile/activity');
}

export function updateOwnProfile(name: string): Promise<{ success: boolean; name: string }> {
  return requestDatabase<{ success: boolean; name: string }>('/api/profile', {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
}

export function saveToDb(collectionName: string, id: string, data: unknown): Promise<void> {
  return requestDatabase<void>(
    `/api/records/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(data),
    },
  );
}

export function deleteFromDb(collectionName: string, id: string): Promise<void> {
  return requestDatabase<void>(
    `/api/records/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}

export function importRecordsToDb(records: DatabaseImportRecord[]): Promise<DatabaseImportResult> {
  return requestDatabase<DatabaseImportResult>('/api/records/import', {
    method: 'POST',
    body: JSON.stringify({ records }),
  });
}
