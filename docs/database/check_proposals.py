"""Static-only migration checks. Never imports a driver or connects to any database."""
from pathlib import Path
import re
root=Path(__file__).parent/'migrations'
known=set()
groups=sorted(root.glob('*.up.sql'))
assert len(groups)==4
for up in groups:
    text=up.read_text()
    sql='\n'.join(l for l in text.splitlines() if not l.startswith('--'))
    statements=[x.strip() for x in sql.split(';') if x.strip()]
    names=[]
    for statement in statements:
        name=re.match(r'CREATE TABLE ([a-z_]+) \(', statement)
        assert name, f'Unexpected DDL: {statement[:80]}'
        name=name.group(1)
        assert name not in known
        assert 'ENGINE=InnoDB' in statement and 'PRIMARY KEY' in statement
        for parent in re.findall(r'REFERENCES ([a-z_]+)\(', statement):
            assert parent in known|{name}, f'{name} references {parent} before creation'
        assert not re.search(r'\b(?:USE|GRANT|CREATE DATABASE|DROP|ALTER|TRUNCATE)\b',statement,re.I)
        known.add(name)
        names.append(name)
    down=up.with_name(up.name.replace('.up.sql','.down.sql')).read_text()
    down='\n'.join(l for l in down.splitlines() if not l.startswith('--'))
    assert [x.strip() for x in down.split(';') if x.strip()]==['DROP TABLE '+n for n in names[::-1]]
    print(up.name, len(names),'tables, FK dependency and reverse order PASS')
assert len(known)==50
assert "mode ENUM('demo')" in (root/'004_orders_finance.up.sql').read_text()
print('PASS 4 migration pairs / 50 tables (static only)')
