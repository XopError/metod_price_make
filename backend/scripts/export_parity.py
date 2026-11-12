"""Export shared Python/TypeScript regression examples."""
import json
import random
import sys
from pathlib import Path
from backend.modules.analytics.calculation import analyze

fixture = json.loads((Path(__file__).parents[1] / 'storage' / 'fixture.json').read_text(encoding='utf-8'))
scope = dict(productKey='service-package-a', termMonths=12, currency='RUB')
samples = [fixture['deals'], [], [dict(d, priceMinor=101) for d in fixture['deals']]]
rng = random.Random(42)
for size in [1, 2, 6, 10, 20, 128, 500]:
    samples.append([dict(fixture['deals'][0], id=f'72000000-0000-4000-8000-{i+1:012}',
        clientId=fixture['clients'][i % 4]['id'], priceMinor=rng.choice([100,101,102,400,401,10**12]),
        outcome=rng.choice(['purchase','refusal'])) for i in range(size)])
samples.append([dict(fixture['deals'][0], id=f'72000000-0000-4000-8000-{i+1:012}',
    outcome='purchase' if i == 0 else 'refusal') for i in range(128)])
cases = [dict(deals=rows, scope=scope, expected=analyze(rows, scope, 1,
    '73000000-0000-4000-8000-000000000001', '2026-10-17T00:00:00Z')) for rows in samples]
destination = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parents[2]/'frontend'/'tests'/'parity-cases.json'
destination.write_text(json.dumps(cases, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
print(f'Exported {len(cases)} parity cases')
