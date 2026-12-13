"""Summarize a JSON run from npm run --silent benchmark."""
import json, statistics, sys
for name in sys.argv[1:]:
    data=json.load(open(name))
    print(name,data['build'])
    for team in sorted({r['team'] for r in data['combat']}):
        rows=[r for r in data['combat'] if r['team']==team]
        print(team,sum(r['win']=='Victory' for r in rows),len(rows),end=' | ')
    print()
    for style in sorted({r['style'] for r in data['worlds']}):
        rows=[r for r in data['worlds'] if r['style']==style]
        twenty=[q for r in rows for q in r['turns'] if q['t']==20]
        def stats(values):
            return (min(values),statistics.median(values),max(values)) if values else '-'
        print(style,'alive T50',sum(not r['lost'] for r in rows),'lost',stats([r['lost'] for r in rows if r['lost']]),'contest T20',sum(0<r.get('firstContest',0)<=20 for r in rows),'secured',sum(r.get('secured',0) for r in rows),'built all',sum(q['buildings']==7 for q in twenty))
        towns=[r['firstTown'] for r in rows if r.get('firstTown')]
        if towns: print('First township',stats(towns),'by T20',sum(t<=20 for t in towns),'of',len(rows))
        print('T20', {k:stats([q[k] for q in twenty]) for k in ('buildings','mats','gold','food','tech','revealed')})
