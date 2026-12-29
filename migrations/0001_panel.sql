-- פאנל הניהול. כל הטבלאות מתחילות ב-panel_, כדי לא להתנגש בטבלאות שכבר יש לאתר.

-- כל מי שעורך את האתר. לכולם אותה הרשאה. את המשתמשים יוצר scripts/panel-user.mjs
CREATE TABLE panel_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_login TEXT
);

-- קישור חד-פעמי לסיסמה חדשה. נשמר רק הגיבוב של הקוד, לא הקוד עצמו
CREATE TABLE panel_password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  used_at TEXT
);
CREATE INDEX panel_password_resets_user ON panel_password_resets (user_id, created_at);

-- הגבלת קצב לפי כתובת: כניסות כושלות ופניות מהאתר
CREATE TABLE panel_attempts (
  kind TEXT NOT NULL, -- login | inquiry
  ip TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX panel_attempts_ip ON panel_attempts (kind, ip, at);

-- טקסט או תמונה של האתר לפי מפתח. הערך ההתחלתי כתוב ב-panel/site/fields.ts, ושורה כאן דורסת אותו
CREATE TABLE panel_content (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- סוגי תוכן: מאמרים, שירותים, מחירון. לכל סוג שדות משלו
CREATE TABLE panel_content_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  singular TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'doc',
  fields TEXT NOT NULL DEFAULT '[]', -- רשימת שדות, נשמרת כ-JSON
  has_pages INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- הפריטים של כל הסוגים
CREATE TABLE panel_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type_id INTEGER NOT NULL,
  slug TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '{}', -- הערכים של השדות, נשמרים כ-JSON
  published INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX panel_items_type ON panel_items (type_id, sort, id);
CREATE UNIQUE INDEX panel_items_slug ON panel_items (type_id, slug) WHERE slug != '';

-- עמודים שנבנים בפאנל מאזורים מוכנים
CREATE TABLE panel_pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  blocks TEXT NOT NULL DEFAULT '[]', -- רשימת אזורים, נשמרת כ-JSON
  published INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- כל שינוי הוא גרסה, עם צילום מלא של התוכן. שחזור כותב את הצילום חזרה
CREATE TABLE panel_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'panel', -- panel | live | claude | restore | start
  snapshot TEXT NOT NULL,
  changes TEXT NOT NULL DEFAULT '[]', -- מה היה ומה יש, נשמר כ-JSON
  merge_key TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  pin_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- הערות על מקום באתר, לצוות או לקלוד
CREATE TABLE panel_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  path TEXT NOT NULL DEFAULT '/',
  target TEXT NOT NULL DEFAULT '', -- מפתח העריכה של המקום, אם יש
  target_label TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- open | done
  reply TEXT NOT NULL DEFAULT '',
  user_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT
);
CREATE INDEX panel_notes_status ON panel_notes (status, id DESC);

-- ספריית התמונות: הכתובת והתיאור. גם תמונות שכבר היו ב-public
CREATE TABLE panel_media (
  url TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  alt TEXT NOT NULL DEFAULT '',
  width INTEGER NOT NULL DEFAULT 0,
  height INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- הקבצים עצמם, כשלא מחובר דלי R2. מוגשים מ-/media/<key>
CREATE TABLE panel_files (
  key TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  body TEXT NOT NULL -- base64
);

-- פניות מהטופס באתר
CREATE TABLE panel_inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '[]', -- שדות שיש רק בטופס הזה, נשמרים כ-JSON
  status TEXT NOT NULL DEFAULT 'new', -- new | done
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX panel_inquiries_status ON panel_inquiries (status, id DESC);

-- קישורי חיבור של קלוד (MCP). נשמר רק הגיבוב של הקוד
CREATE TABLE panel_mcp_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used TEXT
);

-- הגדרות: מפתח ה-API של קלוד (מוצפן) והמודל. רק אם בוחרים לחבר מפתח
CREATE TABLE panel_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
