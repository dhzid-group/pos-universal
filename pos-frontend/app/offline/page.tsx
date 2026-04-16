'use client';

import { WifiOff, RefreshCw, Store } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 text-center">
        <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
          <WifiOff className="w-10 h-10 text-blue-600 dark:text-blue-400" />
        </div>
        
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          You're Offline
        </h1>
        <p className="text-gray-500 dark:text-gray-400 mb-6">
          No internet connection. Some features may not be available until you're back online.
        </p>

        <div className="bg-gray-50 dark:bg-gray-700 rounded-xl p-4 mb-6">
          <h3 className="font-medium text-gray-900 dark:text-white mb-2">Available Offline</h3>
          <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1">
            <li>✅ View cached pages</li>
            <li>✅ View previously loaded data</li>
            <li className="text-gray-400">❌ New transactions (will sync when online)</li>
            <li className="text-gray-400">❌ Attendance check-in (will sync when online)</li>
          </ul>
        </div>

        <button
          onClick={() => window.location.reload()}
          className="flex items-center gap-2 mx-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>

        <div className="flex items-center justify-center gap-2 mt-6 text-sm text-gray-400">
          <Store className="w-4 h-4" />
          <span>Universal POS</span>
        </div>
      </div>
    </div>
  );
}