import api from '../services/api';

export const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

export const openRazorpayCheckout = async ({ order, user, onSuccess, onFailure }) => {
  const loaded = await loadRazorpayScript();
  if (!loaded) {
    await api.post('/payments/fail', {
      orderId: order._id,
      reason: 'Unable to load Razorpay checkout SDK'
    });
    onFailure?.('Payment gateway SDK failed to load. Order cancelled.');
    return;
  }

  const { data: rzpData } = await api.post('/payments/create-razorpay-order', {
    orderId: order._id
  });

  const options = {
    key: rzpData.keyId,
    amount: rzpData.amount,
    currency: rzpData.currency,
    name: 'ShopEZ',
    description: `Payment for Order ${order.orderNumber}`,
    order_id: rzpData.razorpayOrderId,
    prefill: {
      name: user?.name || '',
      email: user?.email || '',
      contact: user?.phone || ''
    },
    handler: async (response) => {
      try {
        await api.post('/payments/verify', {
          orderId: order._id,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature
        });
        onSuccess?.();
      } catch (verifyErr) {
        onFailure?.(verifyErr.response?.data?.message || 'Payment verification failed.');
      }
    },
    modal: {
      ondismiss: async () => {
        await api.post('/payments/fail', {
          orderId: order._id,
          reason: 'Razorpay modal closed before completion'
        });
        onFailure?.('Payment cancelled. Reserved stock has been released.');
      }
    },
    theme: { color: '#6d28d9' }
  };

  const rzp = new window.Razorpay(options);
  rzp.on('payment.failed', async (resp) => {
    await api.post('/payments/fail', {
      orderId: order._id,
      reason: resp?.error?.description || 'Razorpay payment failed'
    });
    onFailure?.(resp?.error?.description || 'Payment failed. Please try again.');
  });
  rzp.open();
};
