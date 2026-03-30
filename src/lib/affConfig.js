// src/lib/affConfig.js

/**
 * Affiliate/Partner configuration file
 * You can extend this later with real values
 */

// Master switch to enable/disable affiliate features
export const AFF_ENABLED = false;

// Optional: Default referral code if none is supplied
export const DEFAULT_REF_CODE = "SMARTTUTOR2025";

// Optional: Commission rates (in %)
export const COMMISSION_RATES = {
  student: 10,
  parent: 15,
  school: 20,
};
