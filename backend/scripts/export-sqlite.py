"""Emit a consistent JSON snapshot for the one-time Neon import."""
import json
import sqlite3
import sys
from pathlib import Path

source = Path(sys.argv[1]).resolve()
sys.stdout.reconfigure(encoding='utf-8')
if not source.is_file():
    raise SystemExit(f'Database not found: {source}')
with sqlite3.connect(source) as database:
    database.row_factory = sqlite3.Row
    violations = database.execute('PRAGMA foreign_key_check').fetchall()
    if violations:
        raise SystemExit(f'Source has {len(violations)} foreign key violations')
    names = [row['name'] for row in database.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    )]
    data = {name: [dict(row) for row in database.execute(f'SELECT * FROM "{name}"')] for name in names}
print(json.dumps(data, ensure_ascii=False))
