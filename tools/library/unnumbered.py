"""Courses whose greens the map has and whose hole numbers it doesn't -> jobs the player finishes. unnumbered.py LIBRARY JOBS, in an area's folder after jobs.py
Takes them off LIBRARY's waiting list: 9 to 11 greens make nine holes and 18 to 24 make eighteen, since the odd ones are for practice. More is a place with 27 or 36, where one set of numbers wouldn't last.
A nine on more ground than nine holes take, or with hole lines that end where no green is drawn, is an eighteen the map has half of, so it stays out. So does one that's already in under the same name.
A line that ends at a green comes along with it, and so does a number, where every number on the map there is used once."""
import sys,os,re,json,pickle,collections,numpy as np,shapely
from shapely.strtree import STRtree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import jobs as J
C,G,T,gr=J.C,J.G,J.T,J.gr; H=pickle.load(open('H.pkl','rb')); L=[shapely.LineString(h[2]) for h in H]; LT=STRtree([l.interpolate(.5,normalized=True) for l in L]); GT=STRtree([g['g'] for g in gr])
lib,out=sys.argv[1].rstrip('/')+'/',sys.argv[2]; os.makedirs(out,exist_ok=True); wait=json.load(open(lib+'waiting.json'))['courses']; cat=json.load(open(lib+'catalog.json'))['courses']; have={r[0] for r in cat}; reg=J.reg; taken=set(reg.values())
at=collections.defaultdict(list); [at[round(c['g'].centroid.y,3),round(c['g'].centroid.x,3)].append(j) for j,c in enumerate(C)]
live=collections.defaultdict(set); [live[k.split('|')[0]].add(i) for k,i in reg.items() if i in have]
def num(t,k):
    m=re.fullmatch(r'\W*(\d{1,2})\W*',t.get(k,'') or ''); return int(m[1]) if m else None
def yd(l): c=np.array(l.coords); return float(np.hypot(*(np.diff(c,axis=0)*[111320*np.cos(np.radians(c[0,1])),110950]).T).sum()/.9144)
def m2(g): la=np.radians(g.centroid.y); return g.area*111320*np.cos(la)*110950
WORDS=set('the golf course club country and at of links municipal resort'.split()); words=lambda s:frozenset(re.findall(r'\w+',s.lower()))-WORDS; near=collections.defaultdict(list); [near[round(r[3],1),round(r[4],1)].append(r) for r in cat]
def twin(c):
    p=c['g'].centroid; L=[r for a in(-.1,0,.1) for b in(-.1,0,.1) for r in near.get((round(p.y+a,1),round(p.x+b,1)),())]; w=words(c['name']); return any(abs(r[3]-p.y)<.025 and abs(r[4]-p.x)<.03 and (words(r[1])==w or shapely.contains_xy(c['g'],r[4],r[3])) for r in L)
WIDE={3:(40,330),4:(150,620),5:(325,820)}; YD=.9144; why=collections.Counter(); names={}; seen=set(); off={}
for w in wait:
    js=[j for dy in(-.001,0,.001) for dx in(-.001,0,.001) for j in at.get((round(w[2]+dy,3),round(w[3]+dx,3)),()) if j not in seen and C[j]['name'] and C[j]['name'].split(';')[0].strip().lower()[:5] in w[0].lower()]
    if w[4] not in('holes','numbers') or not js: continue
    j=js[0]; c=C[j]; seen.add(j)
    if J.gone(c) or J.mine(c) or not c.get('st') or live[c['rid']] or re.fullmatch(r'\W*\d+ holes\W*',c['name'],re.I): why['not a course to number']+=1; continue
    if twin(c): why['already in']+=1; continue
    P=c['g']; box=lambda g:shapely.intersects(P,g.centroid)
    gi=[i for i in GT.query(P,predicate='intersects') if box(gr[i]['g']) and 60<m2(gr[i]['g'])<3900]; keep=[]
    for i in sorted(gi,key=lambda i:-gr[i]['g'].area):   # one green drawn twice
        if not any(gr[k]['g'].intersection(gr[i]['g']).area>.4*gr[i]['g'].area for k in keep): keep.append(i)
    n=len(keep); size=9 if 9<=n<=11 else 18 if 18<=n<=24 else 0
    if not size: why['fewer greens than holes' if n<18 else 'more than 24 greens']+=1; continue
    ha=m2(P)/1e4
    if ha>(36 if size==9 else 100): why['more ground than that many holes take']+=1; continue
    cen=P.centroid; mx,my=111320*np.cos(np.radians(cen.y)),110950; dist=lambda a,b:float(np.hypot((a[0]-b[0])*mx,(a[1]-b[1])*my)); best={}; bare=0
    for q in LT.query(P,predicate='intersects'):
        l=L[q]; bare+=not any(gr[i]['g'].distance(shapely.Point(z))<4e-4 for i in keep for z in(l.coords[0],l.coords[-1])) and yd(l)>45
        for e in(l,l.reverse()):
            z=shapely.Point(e.coords[-1]); k=[i for i in keep if gr[i]['g'].distance(z)<1.5e-4]
            if k:
                i=min(k,key=lambda i:gr[i]['g'].distance(z)); y=sum(dist(a,b) for a,b in zip(e.coords,e.coords[1:]))/YD
                if 45<=y<=720 and dist(e.coords[0],e.coords[-1])>35 and (i not in best or y>best[i][1]): best[i]=(q,y,e)
                break
    if bare>1: why['holes whose green nobody drew']+=1; continue
    nums=[num(H[b[0]][1],'ref') for b in best.values()]; ok=len(set(nums)-{None})==len([x for x in nums if x]) and all(x is None or 1<=x<=size for x in nums) and not any((H[b[0]][1].get('golf:course:name') or H[b[0]][1].get('course') or '') for b in best.values())
    holes=[]
    for k,i in enumerate(sorted(keep,key=lambda i:(-gr[i]['g'].centroid.y,gr[i]['g'].centroid.x)),1):
        g=gr[i]['g']; b=best.get(i); d=dict(n=k,par=None,green=g,drawn=bool(b),si=None)
        if b:
            t=H[b[0]][1]; p=num(t,'par'); d.update(line=np.array(b[2].coords),way=H[b[0]][0],par=p if p in WIDE and WIDE[p][0]<=b[1]<=WIDE[p][1] else None,num=num(t,'ref') if ok else None)
        else: v=g.centroid; a=np.arctan2((cen.y-v.y)*my,(cen.x-v.x)*mx); d['line']=np.array([(v.x+60*np.cos(a)/mx,v.y+60*np.sin(a)/my),(v.x,v.y)])
        holes.append(d)
    base=[G[i]['g'] for i in T.query(P,predicate='intersects') if G[i]['cls'] in('tee','fairway') and box(G[i]['g'])]; key=f"{c['rid']}|"; name=J.title(J.full(c),''); st=c['st']; city=c.get('locality') or c.get('county') or ''
    if key not in reg:
        for i in [J.slug(name)+'-'+st.lower(),J.slug(name+' '+city)+'-'+st.lower(),J.slug(name)+'-'+c['rid']]:
            if i not in taken: break
        reg[key]=i; taken.add(i)
    f=J.around(shapely.box(*shapely.union_all([shapely.LineString(h['line']) for h in holes]+[h['green'] for h in holes]+base).bounds).buffer(.0022))
    job=dict(id=reg[key],name=name,city=', '.join(x for x in(city,st) if x),st=st,access=J.access(c),holes=holes,others=[],feats=f,open=size,base=base+[h['green'] for h in holes]); pickle.dump(job,open(f'{out}/{job["id"]}.pkl','wb'),4)
    names[job['id']]=name; off[job['id']]=w; why[f'{size} holes, '+('every green has a line' if len(best)==n else 'most have a line' if len(best)>=size*.7 else 'few or no lines')]+=1; why['numbers already there']+=sum(1 for h in holes if h.get('num'))
json.dump(reg,open(J.IDS,'w'),indent=0,sort_keys=True); json.dump(names,open('open-names.json','w'),ensure_ascii=False); json.dump(off,open('open-off.json','w'),ensure_ascii=False); print(len(names),'to number',dict(why))
