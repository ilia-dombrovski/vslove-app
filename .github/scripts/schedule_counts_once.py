"""One-time read-only counts matching noPlan(), tracks() and schedRows()."""
from collections import Counter
from datetime import datetime
import json
import os
from pathlib import Path
from zoneinfo import ZoneInfo


def enabled(state, today):
    main = state.get('schedDef') or {}
    primary = main.get('id') or 'spb'
    mine = state.get('myScheds') or {}
    plans = state.get('plans') or {}
    if (state.get('tracks') or {}).get('spb') is False:
        return []

    def has_read(row):
        return any((row.get(k) or {}).get('read') for k in ('nt', 'ot'))

    if primary == 'spb' and not (state.get('planChosen') or mine or has_read(state)
        or any(has_read(v) for v in plans.values()) or state.get('frzDays')
        or state.get('hist') or state.get('finished') or (state.get('conf') or {}).get('log')
        or state.get('comp')):
        return []
    finished = {f.get('id') for f in state.get('finished') or []
                if f.get('gone') or f.get('end') and f['end'] < today}
    result = [None if primary == 'spb' else main.get('ms')]
    for key, on in (state.get('extra') or {}).items():
        if not on or key == primary:
            continue
        if key == 'spb':
            result.append(None)
        elif key not in finished:
            stored = (plans.get(key) or {}).get('def')
            d = (mine.get(key) or stored) if key.startswith('fire-') else (stored or mine.get(key))
            if d:
                result.append(d.get('ms'))
    return result


def summarize(states):
    today = datetime.now(ZoneInfo('Europe/Moscow')).date().isoformat()
    catalog = json.JSONDecoder().raw_decode(Path('data.js').read_text().split('var MSB=',1)[1])[0]
    life = {str(k) for k,v in catalog['toc'].items() if v.get('k') == 'ls'}
    assert life
    counts, types, totals = Counter(), Counter(), Counter()
    for state in states:
        totals['accounts'] += 1
        try:
            plans = enabled(state,today)
        except (AttributeError,TypeError,KeyError,ValueError):
            totals['unknown'] += 1
            continue
        counts[len(plans)] += 1
        if not plans:
            continue
        books = [str(x) for x in plans if x]
        bible = len(plans)-len(books)
        types['both' if bible and books else 'ministry' if books else 'bible'] += 1
        totals['bible_plans'] += bible
        totals['ministry_plans'] += len(books)
        totals['life_study_plans'] += sum(k in life for k in books)
        totals['accounts_life_study'] += int(any(k in life for k in books))
        totals['accounts_other_ministry'] += int(any(k not in life for k in books))
    assert sum(counts.values()) + totals['unknown'] == totals['accounts']
    assert sum(types.values()) == sum(counts.values())-counts[0]
    assert sum(n*v for n,v in counts.items()) == totals['bible_plans']+totals['ministry_plans']
    return dict(as_of=today, counts=dict(sorted(counts.items())), categories=dict(types), totals=dict(totals))


def report():
    import firebase_admin
    from firebase_admin import credentials, firestore
    credential = credentials.Certificate(json.loads(os.environ.pop('FIREBASE_SERVICE_ACCOUNT')))
    if credential.project_id != 'fire-app-a69cc':
        raise ValueError()
    firebase_admin.initialize_app(credential)
    fields = ['planChosen','schedDef.id','schedDef.ms','tracks.spb','myScheds','extra',
              'plans','finished','nt.read','ot.read','hist','frzDays','conf.log','comp']
    docs = firestore.client().collection('users').select(fields).stream()
    return summarize(snap.to_dict() or {} for snap in docs)


if __name__ == '__main__':
    try:
        print('SCHEDULE_COUNTS', json.dumps(report()))
    except Exception as exc:
        # Never log record contents, identifiers, access tokens or HTTP bodies.
        raise SystemExit('Report failed: '+type(exc).__name__) from None
