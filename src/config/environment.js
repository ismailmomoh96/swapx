/**
 * Environment Configuration
 * Switches between sandbox and production modes
 */

const ENVIRONMENTS = {
  sandbox: {
    name: 'Sandbox',
    transfiApiUrl: 'https://sandbox-api.transfi.com/v3',
    transfiWidgetUrl: 'https://sandbox-buy.transfi.com',
    changenowApiUrl: 'https://api.changenow.io',
    isDevelopment: true,
  },
  production: {
    name: 'Production',
    transfiApiUrl: 'https://api.transfi.com/v3',
    transfiWidgetUrl: 'https://buy.transfi.com',
    changenowApiUrl: 'https://api.changenow.io',
    isDevelopment: false,
  },
};

// Current environment (can be overridden via localStorage)
export function getCurrentEnvironment() {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('swapx_environment');
      if (stored && ENVIRONMENTS[stored]) return stored;
    } catch (e) {
      console.warn('[environment] localStorage access failed:', e);
    }
  }
  
  // Default to sandbox
  return 'sandbox';
}

/**
 * Get environment config
 */
export function getEnvironmentConfig(env = null) {
  const current = env || getCurrentEnvironment();
  return ENVIRONMENTS[current] || ENVIRONMENTS.sandbox;
}

/**
 * Switch environment
 */
export function switchEnvironment(env) {
  if (!ENVIRONMENTS[env]) {
    throw new Error(`Unknown environment: ${env}`);
  }
  
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem('swapx_environment', env);
    }
  } catch (e) {
    console.warn('[environment] Failed to store environment:', e);
  }
  
  // Force reload to apply new environment
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

/**
 * Get all environments
 */
export function getAvailableEnvironments() {
  return Object.entries(ENVIRONMENTS).map(([key, config]) => ({
    key,
    ...config,
  }));
}

/**
 * Check if in development
 */
export function isDevelopment() {
  return getEnvironmentConfig().isDevelopment;
}