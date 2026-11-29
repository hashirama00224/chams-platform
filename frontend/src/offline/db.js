import Dexie from 'dexie';

// Base de données locale (IndexedDB) pour le mode hors ligne
export const db = new Dexie('chams_offline');

db.version(1).stores({
  clients: 'id, tenantId, nom, type',
  produits: 'id, tenantId, nom, categorie',
  commandes: 'id, tenantId, clientId, statut, date',
  syncQueue: '++id, operationId, type, entite, statut, createdAt',
  syncMeta: 'key',
});

// Helpers
export async function getLastSync() {
  const meta = await db.syncMeta.get('lastSync');
  return meta?.value || null;
}

export async function setLastSync(timestamp) {
  await db.syncMeta.put({ key: 'lastSync', value: timestamp });
}

export async function addToSyncQueue(operation) {
  return db.syncQueue.add({
    operationId: crypto.randomUUID(),
    type: operation.type, // CREATE, UPDATE, DELETE
    entite: operation.entite, // client, produit, commande, ...
    payload: operation.payload,
    statut: 'EN_ATTENTE',
    createdAt: new Date().toISOString(),
  });
}

export async function getPendingOperations() {
  return db.syncQueue.where('statut').equals('EN_ATTENTE').toArray();
}

export async function markOperationApplied(id) {
  await db.syncQueue.update(id, { statut: 'APPLIQUEE', appliedAt: new Date().toISOString() });
}

export async function markOperationFailed(id) {
  await db.syncQueue.update(id, { statut: 'ECHOUEE' });
}

export default db;
