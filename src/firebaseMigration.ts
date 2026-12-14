import {
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { firestoreDb } from './firebase';
import { importRecordsToDb } from './database';
import { DATABASE_COLLECTIONS, DATABASE_IMPORT_BATCH_SIZE } from './recordCollections';

export interface FirebaseCopyProgress {
  collection: string;
  collectionRead: number;
  totalRead: number;
  created: number;
  skipped: number;
}

export interface FirebaseCopyResult {
  totalRead: number;
  created: number;
  skipped: number;
}

function toJsonValue(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(toJsonValue);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, toJsonValue(item)]),
    );
  }
  return value;
}

export async function copyFirebaseRecordsToPostgres(
  onProgress?: (progress: FirebaseCopyProgress) => void,
): Promise<FirebaseCopyResult> {
  const result: FirebaseCopyResult = { totalRead: 0, created: 0, skipped: 0 };

  for (const collectionName of DATABASE_COLLECTIONS) {
    let cursor: QueryDocumentSnapshot<DocumentData> | undefined;
    let collectionRead = 0;

    while (true) {
      const source = collection(firestoreDb, collectionName);
      const pageQuery = cursor
        ? query(
            source,
            orderBy(documentId()),
            startAfter(cursor),
            limit(DATABASE_IMPORT_BATCH_SIZE),
          )
        : query(source, orderBy(documentId()), limit(DATABASE_IMPORT_BATCH_SIZE));
      const page = await getDocs(pageQuery);
      if (page.empty) break;

      const records = page.docs.map((document) => {
        const data = toJsonValue(document.data()) as Record<string, unknown>;
        return {
          collection: collectionName,
          id: document.id,
          data: { ...data, id: data.id ?? document.id },
        };
      });
      const imported = await importRecordsToDb(records);

      collectionRead += records.length;
      result.totalRead += records.length;
      result.created += imported.created;
      result.skipped += imported.skipped;
      onProgress?.({
        collection: collectionName,
        collectionRead,
        totalRead: result.totalRead,
        created: result.created,
        skipped: result.skipped,
      });

      cursor = page.docs[page.docs.length - 1];
      if (page.docs.length < DATABASE_IMPORT_BATCH_SIZE) break;
    }
  }

  return result;
}
