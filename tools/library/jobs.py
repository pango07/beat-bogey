# course entries that passed -> jobs for build.py, one pickle each. jobs.py OWN.json [CATALOG.json]: courses already in that catalog are left out
import pickle,shapely,re,json,os,sys,unicodedata,numpy as np
from collections import Counter,defaultdict
from shapely.strtree import STRtree
C=pickle.load(open('C.pkl','rb')); O=pickle.load(open('OUT.pkl','rb')); G=pickle.load(open('G.pkl','rb')); T=STRtree([g['g'] for g in G]); gr=[g for g in G if g['cls']=='green']
def load(n):
    if not os.path.exists(n+'.pkl'): return []
    X=[x for x in pickle.load(open(n+'.pkl','rb')) if x[1] not in('unclassified','residential')]; return list(zip(shapely.from_wkb([x[0] for x in X]),[x[1] for x in X]))
OC=pickle.load(open('ocean.pkl','rb')); TO=STRtree(OC); again=[]
WA,LA,SE=[load(n) for n in('water','land','segment')]; TW,TL,TS=[STRtree([a for a,_ in x]) if x else None for x in(WA,LA,SE)]
slug=lambda s:re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower().replace("'",'')).strip('-')
def title(n,sub):
    n=re.sub(r'\s+',' ',n).strip(); sub=re.sub(r'\s+',' ',sub).strip(); return n if not sub or sub.lower() in n.lower() else sub if n.lower() in sub.lower() else f'{n}, {sub}'
MAIN=__name__=='__main__'; own=json.load(open(sys.argv[1] if MAIN else os.path.dirname(os.path.abspath(__file__))+'/../../public/courses/index.json'))   # the courses that come with the code, left alone
mine=lambda c:any(abs(c['g'].centroid.y-q['lat'])<.007 and abs(c['g'].centroid.x-q['lon'])<.008 for q in own)
NOT=re.compile(r'(?i)\bdis[ck]\b|frisbee|foot ?golf|\(closed\)|\bclosed\b|abandoned')   # not golf, or not there any more
gone=lambda c:NOT.search(c['name'] or '') or 'disc' in (c['tags'].get('sport') or '') or c['tags'].get('opening_hours')=='closed' or {'disused','abandoned','disused:leisure','abandoned:leisure','was:leisure','razed:leisure'}&set(c['tags'])
ok=[o for o in O if o['holes'] and C[o['c']].get('st') and not mine(C[o['c']]) and not gone(C[o['c']])]; ids=Counter(); os.makedirs('jobs',exist_ok=True) if MAIN else None; idx=[]; CT=STRtree([c['g'] for c in C]); NAMES={}
def full(c):
    """'Championship Course' says nothing by itself: put the club's name in front when a bigger named outline holds this one"""
    n=c['name'].split(';')[0].strip(); up=[C[i] for i in CT.query(c['g'].representative_point(),predicate='within')]; up=[u for u in up if u is not c and u['name'] and u['g'].area>c['g'].area*1.15 and u['name'].split(';')[0].strip().lower() not in n.lower()]
    if not up: return n
    p=min(up,key=lambda u:u['g'].area)['name'].split(';')[0].strip(); return n if n.split()[0].lower()==p.split()[0].lower() and len(n)>len(p)-6 else p if n.lower() in p.lower() else f'{p}, {n}'
IDS=os.path.dirname(os.path.abspath(__file__))+'/ids.json'; reg=json.load(open(IDS)) if os.path.exists(IDS) else {}   # ids never change once given: scores hang on them
taken=set(reg.values()); have={r[0] for r in json.load(open(sys.argv[2]))['courses']} if MAIN and len(sys.argv)>2 else set()
def around(box):
    """what's on the map in a box, by kind, and any sea"""
    f=defaultdict(list); sea=[OC[i].intersection(box) for i in TO.query(box,predicate='intersects')]; f['water']+=sea
    for i in T.query(box,predicate='intersects'):
        g=G[i]; k={'water_hazard':'water','lateral_water_hazard':'water'}.get(g['cls'],g['cls'])
        if k!='rough': f[k].append(g['g'])
    if TW:
        for i in TW.query(box,predicate='intersects'): g,k=WA[i]; f['stream' if 'Line' in g.geom_type else 'water'].append(g if 'Line' in g.geom_type else g.intersection(box.buffer(.003)))
    if TL: f['wood']=[LA[i][0].intersection(box) for i in TL.query(box,predicate='intersects') if 'Polygon' in LA[i][0].geom_type]
    if TS: f['path']=[SE[i][0] for i in TS.query(box,predicate='intersects')]
    f['water']=[g for g in f['water'] if 'Polygon' in g.geom_type and not g.is_empty]; return dict(f)
def access(c): a=(c['tags'].get('access') or '').lower(); return 'Private' if a in('private','members','members_only','customers;members') else 'Military' if a=='military' else ''
byc=defaultdict(list); [byc[o['c']].append(o) for o in O]
for o in ok if MAIN else []:
    c=C[o['c']]
    if not c['name'] and not o['sub']: continue
    st=c.get('st') or ''; city=c.get('locality') or c.get('county') or ''; name=title(full(c) if c['name'] else o['sub'],o['sub'] if c['name'] else ''); key=f"{c['rid']}|{o['sub']}"
    if key not in reg:
        for i in [slug(name)+'-'+st.lower(),slug(name+' '+city)+'-'+st.lower(),slug(name)+'-'+c['rid']]:
            if i not in taken: break
        reg[key]=i; taken.add(i)
    if reg[key] in have: continue
    NAMES[reg[key]]=name; idx.append((reg[key],name,', '.join(x for x in(city,st) if x),c['g'].centroid.y,c['g'].centroid.x))
    box=shapely.box(*shapely.union_all([shapely.LineString(h['line']) for h in o['holes']]).bounds).buffer(.0022); sea=len(TO.query(box,predicate='intersects'))
    if os.path.exists(f'jobs/{reg[key]}.pkl') and not sea: continue
    if sea: again.append(reg[key])
    J=dict(id=reg[key],name=name,city=', '.join(x for x in(city,st) if x),st=st,access=access(c),holes=[{**h,'green':None if h['green'] is None else gr[h['green']]['g']} for h in o['holes']],others=[shapely.LineString(h['line']) for q in byc[o['c']] if q is not o and q['holes'] for h in q['holes']],feats=around(box))
    pickle.dump(J,open(f'jobs/{J["id"]}.pkl','wb'),4)
if MAIN: json.dump(reg,open(IDS,'w'),indent=0,sort_keys=True); json.dump(idx,open('jobs.json','w')); json.dump(again,open('again.json','w')); json.dump(NAMES,open('names.json','w'),ensure_ascii=False); print('unnamed',sum(1 for o in ok if not C[o['c']]['name'] and not o['sub'])); print(len(idx),'jobs of',len(ok))
