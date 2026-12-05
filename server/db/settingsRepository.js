export const DEFAULT_APP_NAME = 'Cyber Quiz';
export const MAX_APP_NAME_LENGTH = 60;
const APP_DISPLAY_NAME_KEY = 'app_display_name';

let cachedAppName = null;

export function normalizeAppName(raw) {
  if (typeof raw !== 'string') {
    return {
      valid: false,
      code: 'INVALID_APP_NAME',
      message: 'Nazwa aplikacji musi być tekstem.',
    };
  }

  // Usuń znaki sterujące i znormalizuj białe znaki do pojedynczych spacji
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return {
      valid: false,
      code: 'APP_NAME_EMPTY',
      message: 'Nazwa aplikacji nie może być pusta.',
    };
  }

  if (cleaned.length > MAX_APP_NAME_LENGTH) {
    return {
      valid: false,
      code: 'APP_NAME_TOO_LONG',
      message: `Nazwa aplikacji może mieć maksymalnie ${MAX_APP_NAME_LENGTH} znaków.`,
    };
  }

  return { valid: true, appName: cleaned };
}

export function getCachedAppDisplayName() {
  return cachedAppName || DEFAULT_APP_NAME;
}

export async function getAppDisplayName(pool, { forceRefresh = false } = {}) {
  if (!forceRefresh && cachedAppName !== null) {
    return cachedAppName;
  }

  const { rows } = await pool.query(
    `SELECT value FROM app_settings WHERE key = $1`,
    [APP_DISPLAY_NAME_KEY]
  );

  const raw = rows[0]?.value;
  const check = typeof raw === 'string' ? normalizeAppName(raw) : null;
  cachedAppName = check?.valid ? check.appName : DEFAULT_APP_NAME;
  return cachedAppName;
}

export async function getAppDisplayNameDetails(pool) {
  const { rows } = await pool.query(
    `SELECT value, updated_at FROM app_settings WHERE key = $1`,
    [APP_DISPLAY_NAME_KEY]
  );

  const row = rows[0];
  const check = row && typeof row.value === 'string' ? normalizeAppName(row.value) : null;
  const appName = check?.valid ? check.appName : DEFAULT_APP_NAME;
  cachedAppName = appName;

  return {
    appName,
    defaultAppName: DEFAULT_APP_NAME,
    updatedAt: row?.updated_at || null,
  };
}

export async function setAppDisplayName(pool, appName, updatedBy = null) {
  const check = normalizeAppName(appName);
  if (!check.valid) {
    throw new Error(check.message);
  }

  const { rows } = await pool.query(
    `INSERT INTO app_settings (key, value, updated_by, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
     RETURNING value, updated_at`,
    [APP_DISPLAY_NAME_KEY, check.appName, updatedBy]
  );

  cachedAppName = rows[0].value;
  return {
    appName: rows[0].value,
    defaultAppName: DEFAULT_APP_NAME,
    updatedAt: rows[0].updated_at,
  };
}
