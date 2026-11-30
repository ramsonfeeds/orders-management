"""Create a consistent SQLite snapshot, including any pending WAL pages."""
import sqlite3
import sys
from pathlib import Path

source = Path(sys.argv[1] if len(sys.argv) > 1 else 'database/orders.db').resolve()
target = Path(sys.argv[2] if len(sys.argv) > 2 else 'database/orders-backup.db').resolve()
if not source.is_file():
    raise SystemExit(f'Database not found: {source}')
if source == target:
    raise SystemExit('Backup target must differ from source')
target.parent.mkdir(parents=True, exist_ok=True)
with sqlite3.connect(source) as current, sqlite3.connect(target) as backup:
    current.backup(backup)
    result = backup.execute('PRAGMA integrity_check').fetchone()[0]
    if result != 'ok':
        raise SystemExit(f'Backup integrity check failed: {result}')
print(f'Backup verified: {target}')
