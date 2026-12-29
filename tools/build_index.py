#!/usr/bin/env python3
"""List every course in public/courses in its index.json. Run stamp.ts after it, which adds versions and sizes.

A course that wasn't in the list before gets the time as `added`, and the app shows it under "Recently added" for 60 days.
One that was keeps what it had, so rebuilding a course doesn't make it new again."""
import json,glob,os,time
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','courses',''); out=[]; now=time.strftime('%Y-%m-%dT%H:%MZ',time.gmtime())
old={c['id']:c.get('added') for c in json.load(open(R+'index.json'))} if os.path.exists(R+'index.json') else None
def flown(f): return '' if not f['start'] else f['end'][:4] if f['start'][:4]==f['end'][:4] else f['start'][:4]+' to '+f['end'][:4]
def lacks(p):
    """what the player goes without, in the codes of docs/COURSE_FORMAT.md, "With less"."""
    g=sum(bool(h['green'].get('about')) for h in p['holes']); s=sum('grid' not in h['green'] and not h['green'].get('about') for h in p['holes']); return ' '.join(x for x in(p['elevation'].get('rough') and 'h',g and f'g{g}',not p['elevation'].get('rough') and s and f's{s}') if x)
for f in glob.glob(R+'*.json'):
    if f.endswith('index.json'): continue
    p=json.load(open(f)); h=p['holes']; o=p['origin']; e=dict(id=p['id'],name=p['name'],city=p['city'])
    if p.get('access'): e['access']=p['access']
    e.update(par=sum(x['par'] for x in h),yards=sum(x['yards'][p['card']['tees'][0]] for x in h),lat=o['lat'],lon=o['lon'],flight=flown(p['flight']),pars=[x['par'] for x in h],scene=p['scene']); added=now if old is not None and p['id'] not in old else (old or {}).get(p['id'])
    if added: e['added']=added
    if lacks(p): e['lacks']=lacks(p)
    out.append(e)
out.sort(key=lambda e:e['name'].lower()); json.dump(out,open(R+'index.json','w'),ensure_ascii=False); print(len(out),'courses')
