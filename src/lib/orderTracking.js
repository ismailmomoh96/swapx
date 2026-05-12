/**
 * Order Tracking System
 * Real-time order status tracking and history
 */

import { base44 } from '@/api/base44Client';

// Polling interval for order status (8 seconds)
const POLL_INTERVAL = 8000;

/**
 * Subscribe to order updates
 */
export function subscribeToOrder(orderId, onUpdate, onError = null) {
  let pollRef = null;

  const fetchStatus = async () => {
    try {
      const res = await base44.functions.invoke('transfi', {
        action: 'getOrderStatus',
        orderId,
      });

      const data = res.data;
      if (data?.status) {
        onUpdate(data);
      }

      // Stop polling if order is complete or expired
      if (data?.status === 'DONE' || data?.status === 'EXPIRED') {
        if (pollRef) clearInterval(pollRef);
      }
    } catch (e) {
      console.error('[orderTracking] Failed to fetch status:', e);
      if (onError) onError(e);
    }
  };

  // Fetch immediately
  fetchStatus();

  // Then poll periodically
  pollRef = setInterval(fetchStatus, POLL_INTERVAL);

  // Return unsubscribe function
  return () => {
    if (pollRef) clearInterval(pollRef);
  };
}

/**
 * Get user's order history
 */
export async function getUserOrderHistory(limit = 50) {
  try {
    const res = await base44.functions.invoke('transfi', {
      action: 'listMyOrders',
      limit,
    });
    return res.data?.orders || [];
  } catch (e) {
    console.error('[orderTracking] Failed to fetch order history:', e);
    throw e;
  }
}

/**
 * Get single order details
 */
export async function getOrderDetails(orderId) {
  try {
    const res = await base44.functions.invoke('transfi', {
      action: 'getOrderStatus',
      orderId,
    });
    return res.data;
  } catch (e) {
    console.error('[orderTracking] Failed to fetch order details:', e);
    throw e;
  }
}

/**
 * Retry failed order
 */
export async function retryOrder(orderId) {
  try {
    const order = await getOrderDetails(orderId);
    if (!order?.payment_url) {
      throw new Error('Payment URL not available for retry');
    }
    return order;
  } catch (e) {
    console.error('[orderTracking] Failed to retry order:', e);
    throw e;
  }
}

/**
 * Status constants
 */
export const ORDER_STATUSES = {
  PENDING: 'PENDING',
  EXCHANGE: 'EXCHANGE',
  DONE: 'DONE',
  EXPIRED: 'EXPIRED',
};

/**
 * Status labels and colors
 */
export const STATUS_CONFIG = {
  PENDING: {
    label: 'Awaiting Payment',
    color: 'text-yellow-400',
    bg: 'bg-yellow-400/10',
    icon: 'Clock',
    description: 'Waiting for your payment to be received',
  },
  EXCHANGE: {
    label: 'Processing',
    color: 'text-blue-400',
    bg: 'bg-blue-400/10',
    icon: 'Loader2',
    description: 'Your payment is being processed',
  },
  DONE: {
    label: 'Completed',
    color: 'text-green-400',
    bg: 'bg-green-400/10',
    icon: 'CheckCircle2',
    description: 'Your crypto has been sent to your wallet',
  },
  EXPIRED: {
    label: 'Failed / Expired',
    color: 'text-red-400',
    bg: 'bg-red-400/10',
    icon: 'AlertCircle',
    description: 'This transaction failed or expired',
  },
};