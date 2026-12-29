-- כניסות לאתר, רק סיכומים: כמה נכנסו בכל יום, לאילו עמודים ומאיפה. בלי עוגיות ובלי לשמור מי נכנס
CREATE TABLE panel_visit_days (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0, views INTEGER NOT NULL DEFAULT 0);
CREATE TABLE panel_visit_paths (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path));
CREATE TABLE panel_visit_sources (day TEXT NOT NULL, source TEXT NOT NULL, visitors INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source));
-- רק כדי לא לספור את אותו גולש פעמיים באותו יום: גיבוב שמתחלף כל יום, ונמחק אחרי יומיים
CREATE TABLE panel_visit_seen (day TEXT NOT NULL, hash TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (day, hash));
