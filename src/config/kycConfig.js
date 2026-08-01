// Dojah widget configuration for SwapX verification.
//
// Personal verification uses the widget_id stored in the DOJAH_WIDGET_ID
// secret (returned by the `dojah` config action). Business verification
// (KYB / Digital Biz) uses the dedicated widget_id below.
export const DOJAH_BUSINESS_WIDGET_ID = '6a6e0879243c1b0e76810f20';

export const VERIFICATION_TYPES = {
  PERSONAL: 'personal',
  BUSINESS: 'business',
};