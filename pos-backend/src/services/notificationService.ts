/**
 * Open Source Notification Service
 * Uses WebSocket + Web Push API (no external services required)
 */

import { io } from '../index';

// Send WebSocket notification to connected client
export const sendWebSocketNotification = async (userId: number, data: any) => {
  try {
    // Send to specific user via socket
    io.to(`user-${userId}`).emit('notification', data);
    console.log(`Sent WebSocket notification to user ${userId}`);
    return true;
  } catch (error) {
    console.error('Error sending WebSocket notification:', error);
    return null;
  }
};

// Send notification to company room
export const sendCompanyNotification = async (companyId: number, data: any) => {
  try {
    io.to(`company-${companyId}`).emit('notification', data);
    console.log(`Sent WebSocket notification to company ${companyId}`);
    return true;
  } catch (error) {
    console.error('Error sending company notification:', error);
    return null;
  }
};

/**
 * Generate VAPID keys for Web Push API
 * Run this once to generate keys, then store them in .env
 * Usage: node -e "require('./dist/services/notificationService').generateVAPIDKeys()"
 */
export const generateVAPIDKeys = () => {
  console.log('To generate VAPID keys, run:');
  console.log('npx web-push generate-vapid-keys');
  console.log('Then add to .env:');
  console.log('WEB_PUSH_PUBLIC_KEY=your-public-key');
  console.log('WEB_PUSH_PRIVATE_KEY=your-private-key');
};
