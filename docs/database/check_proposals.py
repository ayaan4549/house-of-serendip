"""Static review only; no DB library, connections, SQL execution or engine claims."""
from pathlib import Path
import re
root=Path(__file__).parent/'migrations'
known={}
groups=sorted(root.glob('*.up.sql'))
assert len(groups)==4
def clauses(body):
    parts=[]; start=0; depth=0; quoted=False
    for i,char in enumerate(body):
        if char=="'": quoted=not quoted
        elif not quoted:
            if char=='(': depth+=1
            elif char==')': depth-=1
            elif char==',' and depth==0: parts.append(body[start:i].strip()); start=i+1
        assert depth>=0
    assert depth==0 and not quoted
    return parts+[body[start:].strip()]
def cols(s): return tuple(c.strip() for c in s.split(','))
references=0
for up in groups:
    text=up.read_text()
    sql='\n'.join(l for l in text.splitlines() if not l.startswith('--'))
    statements=[x.strip() for x in sql.split(';') if x.strip()]
    names=[]
    for statement in statements:
        match=re.fullmatch(r'CREATE TABLE ([a-z_]+) \((.*)\) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',statement,re.S)
        assert match, f'Unexpected DDL: {statement[:80]}'
        name,body=match.groups()
        assert name not in known
        assert not re.search(r'\b(?:USE|GRANT|CREATE DATABASE|DROP|ALTER|TRUNCATE)\b',statement,re.I)
        fields={}; keys=set(); fks=[]; primary=False
        for clause in clauses(body):
            fk=re.fullmatch(r'FOREIGN KEY\(([^)]+)\) REFERENCES ([a-z_]+)\(([^)]+)\)',clause)
            key=re.fullmatch(r'(PRIMARY KEY|UNIQUE)\(([^)]+)\)',clause)
            if fk: fks.append((cols(fk[1]),fk[2],cols(fk[3])))
            elif key: keys.add(cols(key[2])); primary|=key[1]=='PRIMARY KEY'
            elif clause.startswith(('CHECK(','INDEX(')): continue
            else:
                cm=re.match(r'([a-z_0-9]+)\s+([A-Z]+(?:\([^)]*\))?(?: UNSIGNED)?)',clause)
                assert cm, (name,clause)
                col,typ=cm.groups()
                assert col not in fields
                fields[col]=typ
                if 'PRIMARY KEY' in clause: primary=True; keys.add((col,))
                if re.search(r'\bUNIQUE\b',clause): keys.add((col,))
        assert primary and all(set(key)<=set(fields) for key in keys),name
        known[name]=(fields,keys)
        for local,parent,remote in fks:
            assert parent in known,(name,parent,'forward/unknown parent')
            pf,pk=known[parent]
            assert remote in pk,(name,parent,remote,'not an exact unique referenced key')
            assert len(local)==len(remote) and all(fields[l]==pf[r] for l,r in zip(local,remote)),(name,parent,local,remote,'incompatible or absent columns')
            references+=1
        names.append(name)
    down=up.with_name(up.name.replace('.up.sql','.down.sql')).read_text()
    down='\n'.join(l for l in down.splitlines() if not l.startswith('--'))
    assert [x.strip() for x in down.split(';') if x.strip()]==['DROP TABLE '+n for n in names[::-1]]
    print(up.name,len(names),'tables, FK columns/unique targets/dependency and reverse order PASS')
assert len(known)==88
assert "mode ENUM('demo')" in (root/'004_orders_finance.up.sql').read_text()
assert 'commission_versions' not in known
print(f'PASS 4 migration pairs / {len(known)} tables / {references} FK definitions (static only)')
