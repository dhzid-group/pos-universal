// Universal POS Service Worker - PWA Offline Support
const CACHE_NAME = 'pos-universal-v1';
const OFFLINE_URL = '/offline';

// Assets to cache on install
const ASSETS_TO_CACHE = [
  '/',
  '/login',
  '/offline',
  '/manifest.json',
  '/globals.css',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
];

// Install - cache assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

// Activate - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch - network first, fallback to cache
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') return;
  
  // Skip API requests (don't cache API responses for security)
  if (event.request.url.includes('/api/')) {
    event.respondWith(
      fetch(event.request).catch(() => {
        return new Response(JSON.stringify({ 
          success: false, 
          message: 'No internet connection. Data will sync when online.' 
        }), {
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // Network first strategy for HTML pages
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Clone and cache the response
        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return response;
      })
      .catch(() => {
        // Fallback to cache or offline page
        return caches.match(event.request)
          .then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;
            return caches.match(OFFLINE_URL);
          });
      })
  );
});

// Background sync
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-transactions') {
    event.waitUntil(syncTransactions());
  }
  if (event.tag === 'sync-attendance') {
    event.waitUntil(syncAttendance());
  }
});

// Sync offline transactions
async function syncTransactions() {
  try {
    const pendingTransactions = JSON.parse(localStorage.getItem('pending_transactions') || '[]');
    
    for (const tx of pendingTransactions) {
      // Try to send each pending transaction
      try {
        const response = await fetch('/api/transactions', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify(tx)
        });
        
        if (response.ok) {
          // Remove successful transaction from pending
          pendingTransactions.splice(pendingTransactions.indexOf(tx), 1);
        }
      } catch (err) {
        console.log('Failed to sync transaction, will retry later:', err);
      }
    }
    
    // Update localStorage
    localStorage.setItem('pending_transactions', JSON.stringify(pendingTransactions));
  } catch (err) {
    console.error('Error syncing transactions:', err);
  }
}

// Sync offline attendance
async function syncAttendance() {
  try {
    const pendingAttendance = JSON.parse(localStorage.getItem('pending_attendance') || '[]');
    
    for (const att of pendingAttendance) {
      try {
        const response = await fetch('/api/attendance/checkin', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify(att)
        });
        
        if (response.ok) {
          pendingAttendance.splice(pendingAttendance.indexOf(att), 1);
        }
      } catch (err) {
        console.log('Failed to sync attendance, will retry later:', err);
      }
    }
    
    localStorage.setItem('pending_attendance', JSON.stringify(pendingAttendance));
  } catch (err) {
    console.error('Error syncing attendance:', err);
  }
}

// Push notification handler
self.addEventListener('push', (event) => {
  const data = event.data?.json() || {};
  
  self.registration.showNotification(data.title || 'Universal POS', {
    body: data.message || 'New notification',
    icon: '/icon-192.png',
    badge: '/icon-72.png',
    data: data.url || '/dashboard',
    tag: data.tag || 'pos-notification',
  });
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.openWindow(event.notification.data || '/dashboard')
  );
});