"use strict";
/**
 * Open Source Notification Service
 * Uses WebSocket + Web Push API (no external services required)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateVAPIDKeys = exports.sendCompanyNotification = exports.sendWebSocketNotification = void 0;
const index_1 = require("../index");
// Send WebSocket notification to connected client
const sendWebSocketNotification = async (userId, data) => {
    try {
        // Send to specific user via socket
        index_1.io.to(`user-${userId}`).emit('notification', data);
        console.log(`Sent WebSocket notification to user ${userId}`);
        return true;
    }
    catch (error) {
        console.error('Error sending WebSocket notification:', error);
        return null;
    }
};
exports.sendWebSocketNotification = sendWebSocketNotification;
// Send notification to company room
const sendCompanyNotification = async (companyId, data) => {
    try {
        index_1.io.to(`company-${companyId}`).emit('notification', data);
        console.log(`Sent WebSocket notification to company ${companyId}`);
        return true;
    }
    catch (error) {
        console.error('Error sending company notification:', error);
        return null;
    }
};
exports.sendCompanyNotification = sendCompanyNotification;
/**
 * Generate VAPID keys for Web Push API
 * Run this once to generate keys, then store them in .env
 * Usage: node -e "require('./dist/services/notificationService').generateVAPIDKeys()"
 */
const generateVAPIDKeys = () => {
    console.log('To generate VAPID keys, run:');
    console.log('npx web-push generate-vapid-keys');
    console.log('Then add to .env:');
    console.log('WEB_PUSH_PUBLIC_KEY=your-public-key');
    console.log('WEB_PUSH_PRIVATE_KEY=your-private-key');
};
exports.generateVAPIDKeys = generateVAPIDKeys;
