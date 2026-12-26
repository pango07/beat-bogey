#!/usr/bin/env python3
"""List every course in public/courses in its index.json. Run stamp.mjs after it, which adds versions and sizes."""
import json,glob,os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','courses',''); out=[]
for f in glob.glob(R+'*.json'):
    if f.endswith('index.json'): continue
    p=json.load(open(f)); h=p['holes']; o=p['origin']; e=dict(id=p['id'],name=p['name'],city=p['city'])
    if p.get('access'): e['access']=p['access']
    e.update(par=sum(x['par'] for x in h),yards=sum(x['yards'][p['card']['tees'][0]] for x in h),lat=o['lat'],lon=o['lon'],flight=p['flight']['end'][:4] if p['flight']['start'][:4]==p['flight']['end'][:4] else p['flight']['start'][:4]+' to '+p['flight']['end'][:4],pars=[x['par'] for x in h],scene=p['scene']); out.append(e)
out.sort(key=lambda e:e['name'].lower()); json.dump(out,open(R+'index.json','w'),ensure_ascii=False); print(len(out),'courses')
