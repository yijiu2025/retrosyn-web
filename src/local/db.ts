import type {
  AnalysisRecord,
  BackupSnapshot,
  Experiment,
  Note,
  Project,
  Reagent,
  RouteRecord,
  Step
} from './types';

const DB_NAME = 'retrosyn-local';
const DB_VERSION = 2;

const STORES = {
  projects: 'projects',
  routes: 'routes',
  steps: 'steps',
  experiments: 'experiments',
  notes: 'notes',
  analyses: 'analyses',
  reagents: 'reagents'
} as const;

type StoreName = (typeof STORES)[keyof typeof STORES];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const name of Object.values(STORES)) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath: 'id' });
          }
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('打开本地数据库失败'));
    });
  }
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('本地数据库操作失败'));
  });
}

async function listAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDb();
  const tx = db.transaction(store, 'readonly');
  return requestToPromise(tx.objectStore(store).getAll() as IDBRequest<T[]>);
}

function clonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function putItem<T>(store: StoreName, value: T): Promise<T> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  await requestToPromise(tx.objectStore(store).put(clonePlain(value) as unknown));
  return value;
}

async function deleteItem(store: StoreName, id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  await requestToPromise(tx.objectStore(store).delete(id));
}

async function clearStore(store: StoreName): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  await requestToPromise(tx.objectStore(store).clear());
}

async function bulkPut<T>(store: StoreName, items: T[]): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  for (const item of items) os.put(clonePlain(item) as unknown);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('批量写入失败'));
    tx.onabort = () => reject(tx.error || new Error('批量写入中止'));
  });
}

function newId(prefix: string): string {
  const uuid =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${uuid.replace(/-/g, '').slice(0, 20)}`;
}

async function exportSnapshot(): Promise<BackupSnapshot> {
  const [projects, routes, steps, experiments, notes, analyses, reagents] = await Promise.all([
    listAll<Project>(STORES.projects),
    listAll<RouteRecord>(STORES.routes),
    listAll<Step>(STORES.steps),
    listAll<Experiment>(STORES.experiments),
    listAll<Note>(STORES.notes),
    listAll<AnalysisRecord>(STORES.analyses),
    listAll<Reagent>(STORES.reagents)
  ]);
  return {
    formatVersion: '1',
    exportedAt: new Date().toISOString(),
    projects,
    routes,
    steps,
    experiments,
    notes,
    analyses,
    reagents
  };
}

async function importSnapshot(snapshot: BackupSnapshot): Promise<void> {
  if (!snapshot || typeof snapshot !== 'object') throw new Error('备份文件格式无效');
  const stores: Array<[StoreName, unknown[]]> = [
    [STORES.projects, snapshot.projects || []],
    [STORES.routes, snapshot.routes || []],
    [STORES.steps, snapshot.steps || []],
    [STORES.experiments, snapshot.experiments || []],
    [STORES.notes, snapshot.notes || []],
    [STORES.analyses, snapshot.analyses || []],
    [STORES.reagents, snapshot.reagents || []]
  ];
  for (const [name, items] of stores) {
    await clearStore(name);
    if (items.length > 0) await bulkPut(name, items);
  }
}

export {
  STORES,
  listAll,
  putItem,
  deleteItem,
  clearStore,
  newId,
  exportSnapshot,
  importSnapshot
};
