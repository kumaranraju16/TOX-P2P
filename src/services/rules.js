// TOX_v2_SMART_LIMIT_GOVERNANCE

const BASE_LIMIT_MB = 2048; // 2GB
const GRACE_BUFFER_MB = 104; // ~100MB
const COOLDOWN_HOURS = 24;

/**
 * NEW_SYSTEM_LOGIC (TOX v2)
 * @param {Object} userData - Live Firestore user record
 * @param {number} fileSizeMB - Requested file size in MB
 * @returns {Object} { allowed, reason, showUpgrade, triggerCooldown, usageInfo }
 */
export const canCreateTorrent = (userData, fileSizeMB = 0) => {
  const now = Date.now();
  const plan = userData?.plan || "free";
  const dailyUsage = userData?.dailyUsageMB || 0;
  const cooldownEnd = userData?.cooldownEnd || 0;

  // 1. PREMIUM_BYPASS: No limits, no cooldowns
  if (plan === "premium" || plan === "legendary") {
    return { 
      allowed: true, 
      status: "PREMIUM",
      usageInfo: { used: dailyUsage, limit: "UNLIMITED" } 
    };
  }

  // 2. HARD_COOLDOWN_CHECK
  if (cooldownEnd && now < cooldownEnd) {
    return {
      allowed: false,
      reason: "COOLDOWN_ACTIVE",
      showUpgrade: true,
      remainingTime: cooldownEnd - now,
      status: "LOCKED",
      usageInfo: { used: dailyUsage, limit: BASE_LIMIT_MB }
    };
  }

  const projectedTotal = dailyUsage + fileSizeMB;

  // 3. NORMAL_OPERATION (User was below, and stays below)
  if (dailyUsage < BASE_LIMIT_MB && projectedTotal <= BASE_LIMIT_MB) {
    return { 
      allowed: true, 
      status: "NORMAL",
      triggerCooldown: projectedTotal === BASE_LIMIT_MB,
      usageInfo: { used: dailyUsage, limit: BASE_LIMIT_MB }
    };
  }

  // 4. GRACE_ZONE (CONVERSION_MOMENT - User was below, but this file tips them over)
  if (dailyUsage < BASE_LIMIT_MB && projectedTotal <= BASE_LIMIT_MB + GRACE_BUFFER_MB) {
    return { 
      allowed: true, 
      triggerCooldown: true,
      showUpgrade: true,
      status: "GRACE",
      reason: "FINAL_UPLOAD_GRACE",
      usageInfo: { used: dailyUsage, limit: BASE_LIMIT_MB }
    };
  }

  // 5. HARD_BLOCK (Either they were already over, or this file is way too big)
  return {
    allowed: false,
    reason: projectedTotal > BASE_LIMIT_MB + GRACE_BUFFER_MB ? "FILE_TOO_LARGE" : "LIMIT_EXCEEDED",
    showUpgrade: true,
    status: "BLOCKED",
    triggerCooldown: true, 
    usageInfo: { used: dailyUsage, limit: BASE_LIMIT_MB }
  };
};

/**
 * Calculates the next reset/cooldown timestamp
 */
export const getNextCooldownEnd = () => {
  return Date.now() + (COOLDOWN_HOURS * 60 * 60 * 1000);
};

/**
 * Validates if the user can download a file
 */
export const canDownload = (userData, torrentId) => {
  // TOX v2 focuses limits on uploads, downloads remain largely unrestricted
  // unless user is explicitly banned or offline.
  return { allowed: true };
};
