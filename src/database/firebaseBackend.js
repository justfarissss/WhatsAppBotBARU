import { readFile } from 'node:fs/promises';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const BATCH_SIZE = 400;

export class FirebaseBackend {
  constructor(db, collectionName) {
    this.db = db;
    this.col = db.collection(collectionName);
    this.name = `Firebase Firestore (${collectionName})`;
  }

  static async create({ serviceAccountPath, serviceAccountJson, collection }) {
    const credentials = await readServiceAccount({ serviceAccountPath, serviceAccountJson });
    const app = getApps().length ? getApp() : initializeApp({ credential: cert(credentials) });
    return new FirebaseBackend(getFirestore(app), collection);
  }

  async loadAll() {
    const snapshot = await this.col.get();
    return snapshot.docs.map((doc) => doc.data());
  }

  async saveMany(records) {
    for (let index = 0; index < records.length; index += BATCH_SIZE) {
      const batch = this.db.batch();
      for (const record of records.slice(index, index + BATCH_SIZE)) {
        batch.set(this.col.doc(String(record.id)), JSON.parse(JSON.stringify(record)));
      }
      await batch.commit();
    }
  }
}

async function readServiceAccount({ serviceAccountPath, serviceAccountJson }) {
  if (serviceAccountJson) return JSON.parse(serviceAccountJson);
  if (serviceAccountPath) return JSON.parse(await readFile(serviceAccountPath, 'utf8'));
  throw new Error('Firebase belum dikonfigurasi. Isi FIREBASE_SERVICE_ACCOUNT_PATH atau FIREBASE_SERVICE_ACCOUNT_JSON di .env');
}
