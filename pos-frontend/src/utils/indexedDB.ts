'use client';

/**
 * IndexedDB Utility for Offline Data Storage
 * Provides offline support for transactions, attendance, and other critical data
 */

const DB_NAME = 'pos-universal-db';
const DB_VERSION = 1;

// Store names
const STORES = {
  PENDING_TRANSACTIONS: 'pending_transactions',
  PENDING_ATTENDANCE: 'pending_attendance',
  CACHED_PRODUCTS: 'cached_products',
  CACHED_MEMBERS: 'cached_members',
  OFFLINE_QUEUE: 'offline_queue'
};

// Open database connection
export const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Pending transactions store
      if (!db.objectStoreNames.contains(STORES.PENDING_TRANSACTIONS)) {
        db.createObjectStore(STORES.PENDING_TRANSACTIONS, { keyPath: 'id', autoIncrement: true });
      }

      // Pending attendance store
      if (!db.objectStoreNames.contains(STORES.PENDING_ATTENDANCE)) {
        db.createObjectStore(STORES.PENDING_ATTENDANCE, { keyPath: 'id', autoIncrement: true });
      }

      // Cached products store
      if (!db.objectStoreNames.contains(STORES.CACHED_PRODUCTS)) {
        const store = db.createObjectStore(STORES.CACHED_PRODUCTS, { keyPath: 'id' });
        store.createIndex('company_id', 'company_id', { unique: false });
      }

      // Cached members store
      if (!db.objectStoreNames.contains(STORES.CACHED_MEMBERS)) {
        const store = db.createObjectStore(STORES.CACHED_MEMBERS, { keyPath: 'id' });
        store.createIndex('company_id', 'company_id', { unique: false });
      }

      // Offline queue store
      if (!db.objectStoreNames.contains(STORES.OFFLINE_QUEUE)) {
        const store = db.createObjectStore(STORES.OFFLINE_QUEUE, { keyPath: 'id', autoIncrement: true });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('created_at', 'created_at', { unique: false });
      }
    };
  });
};

// Generic add function
export const addToStore = async <T>(storeName: string, data: T): Promise<IDBValidKey> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.add({ ...data, created_at: new Date().toISOString() });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

// Generic get all function
export const getAllFromStore = async <T>(storeName: string): Promise<T[]> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

// Generic delete function
export const deleteFromStore = async (storeName: string, id: IDBValidKey): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

// Clear all data from a store
export const clearStore = async (storeName: string): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.clear();
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

// Queue a pending transaction for offline sync
export const queueTransaction = async (data: any): Promise<void> => {
  await addToStore(STORES.PENDING_TRANSACTIONS, data);
};

// Get all pending transactions
export const getPendingTransactions = async (): Promise<any[]> => {
  return getAllFromStore(STORES.PENDING_TRANSACTIONS);
};

// Remove synced transaction
export const removePendingTransaction = async (id: number): Promise<void> => {
  await deleteFromStore(STORES.PENDING_TRANSACTIONS, id);
};

// Queue pending attendance for offline sync
export const queueAttendance = async (data: any): Promise<void> => {
  await addToStore(STORES.PENDING_ATTENDANCE, data);
};

// Get all pending attendance
export const getPendingAttendance = async (): Promise<any[]> => {
  return getAllFromStore(STORES.PENDING_ATTENDANCE);
};

// Remove synced attendance
export const removePendingAttendance = async (id: number): Promise<void> => {
  await deleteFromStore(STORES.PENDING_ATTENDANCE, id);
};

// Add to offline queue (generic)
export const addToOfflineQueue = async (data: {
  type: string;
  payload: any;
  endpoint: string;
  method: string;
}): Promise<void> => {
  await addToStore(STORES.OFFLINE_QUEUE, {
    ...data,
    status: 'pending',
    created_at: new Date().toISOString(),
    retry_count: 0
  });
};

// Get pending queue items
export const getPendingQueue = async (): Promise<any[]> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORES.OFFLINE_QUEUE, 'readonly');
    const store = transaction.objectStore(STORES.OFFLINE_QUEUE);
    const index = store.index('status');
    const request = index.getAll('pending');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

// Mark queue item as synced
export const markQueueItemSynced = async (id: number): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORES.OFFLINE_QUEUE, 'readwrite');
    const store = transaction.objectStore(STORES.OFFLINE_QUEUE);
    const request = store.get(id);
    request.onsuccess = () => {
      const item = request.result;
      if (item) {
        item.status = 'synced';
        item.synced_at = new Date().toISOString();
        store.put(item);
      }
      resolve();
    };
    request.onerror = () => reject(request.error);
  });
};

// Mark queue item as failed
export const markQueueItemFailed = async (id: number): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORES.OFFLINE_QUEUE, 'readwrite');
    const store = transaction.objectStore(STORES.OFFLINE_QUEUE);
    const request = store.get(id);
    request.onsuccess = () => {
      const item = request.result;
      if (item) {
        item.retry_count = (item.retry_count || 0) + 1;
        if (item.retry_count >= 5) {
          item.status = 'failed';
        }
        store.put(item);
      }
      resolve();
    };
    request.onerror = () => reject(request.error);
  });
};

// Cache products for offline access
export const cacheProducts = async (products: any[]): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORES.CACHED_PRODUCTS, 'readwrite');
    const store = transaction.objectStore(STORES.CACHED_PRODUCTS);
    
    // Clear existing cache
    store.clear();
    
    products.forEach(product => {
      store.put(product);
    });
    
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
};

// Get cached products
export const getCachedProducts = async (): Promise<any[]> => {
  return getAllFromStore(STORES.CACHED_PRODUCTS);
};

// Check if online and sync pending items
export const syncOfflineData = async (token: string, apiUrl: string): Promise<{
  synced_transactions: number;
  synced_attendance: number;
  synced_queue: number;
}> => {
  const results = {
    synced_transactions: 0,
    synced_attendance: 0,
    synced_queue: 0
  };

  // Sync pending transactions
  const pendingTxs = await getPendingTransactions();
  for (const tx of pendingTxs) {
    try {
      const response = await fetch(`${apiUrl}/api/transactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(tx.data)
      });

      if (response.ok) {
        await removePendingTransaction(tx.id);
        results.synced_transactions++;
      }
    } catch (error) {
      console.error('Failed to sync transaction:', error);
    }
  }

  // Sync pending attendance
  const pendingAttendance = await getPendingAttendance();
  for (const att of pendingAttendance) {
    try {
      const response = await fetch(`${apiUrl}/api/attendance/checkin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(att.data)
      });

      if (response.ok) {
        await removePendingAttendance(att.id);
        results.synced_attendance++;
      }
    } catch (error) {
      console.error('Failed to sync attendance:', error);
    }
  }

  // Sync offline queue
  const pendingQueue = await getPendingQueue();
  for (const item of pendingQueue) {
    try {
      const response = await fetch(`${apiUrl}${item.endpoint}`, {
        method: item.method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(item.payload)
      });

      if (response.ok) {
        await markQueueItemSynced(item.id);
        results.synced_queue++;
      } else {
        await markQueueItemFailed(item.id);
      }
    } catch (error) {
      await markQueueItemFailed(item.id);
      console.error('Failed to sync queue item:', error);
    }
  }

  return results;
};