"""One row for every golf course in the world: what the map holds, and what has to happen before it can be built.
catalog.py   reads golf.parquet holes.pkl areas.parquet towns.parquet, writes courses.pkl (shapes per course) and catalog.csv"""
import pickle,re,csv,math,collections,sys,numpy as np,pyarrow.parquet as pq,pyarrow.compute as pc,shapely
from shapely.strtree import STRtree
from shapely.geometry import LineString,Point
YD=.9144
t=pq.read_table('golf.parquet'); g=shapely.make_valid(shapely.from_wkb(np.array(t['geometry'].to_pylist(),object))); cls=np.array(t['class'].to_pylist(),object)
names=pc.struct_field(t['names'],'primary').to_pylist(); tags=[dict(s or []) for s in t['source_tags'].to_pylist()]; rid=[(s or '').split('@')[0] for s in pc.struct_field(pc.list_element(t['sources'],0),'record_id').to_pylist()]; t=None
area=np.isin(shapely.get_type_id(g),(3,6)); isc=cls=='golf_course'
print(len(g),'shapes',collections.Counter(cls).most_common(30),flush=True)
ci=np.flatnonzero(isc&area); pts=np.flatnonzero(isc&~area)
# ---- holes
H=pickle.load(open('holes.pkl','rb')); L=[]; bad=0
for i,tg,p,d in H:
    p=[q for q in p if q]
    if len(p)<2 or p[0]==p[-1]: bad+=1; continue
    L.append((i,tg,LineString(p),d))
print(len(L),'hole lines, unusable',bad,flush=True)
sz=shapely.area(g); B=shapely.buffer(g[ci],2.5e-4); T=STRtree(B)
def owner(geoms):
    """smallest course outline that holds each shape"""
    q,b=T.query(geoms,predicate='within'); o=np.full(len(geoms),-1); 
    for k in np.argsort(-sz[ci[b]]): o[q[k]]=b[k]
    return o
gi=np.flatnonzero(~isc); oi=owner(shapely.point_on_surface(g[gi])); oh=owner(np.array([l[2].interpolate(.5,normalized=True) for l in L]))
I=collections.defaultdict(list); HL=collections.defaultdict(list)
for k,o in zip(gi,oi):
    if o>=0: I[o].append(k)
for k,o in enumerate(oh):
    if o>=0: HL[o].append(k)
print('shapes outside any course',int((oi<0).sum()),'hole lines outside',int((oh<0).sum()),flush=True)
# ---- where
a=pq.read_table('areas.parquet').to_pylist(); AG=shapely.simplify(shapely.from_wkb([r['geometry'] for r in a]),.002); AT=STRtree(AG); cen=shapely.centroid(g[np.r_[ci,pts]]); place=[[None,None,None] for _ in cen]
for q,b in zip(*AT.query(cen,predicate='intersects')):
    r=a[b]
    if r['subtype']=='region': place[q][1]=r['region']; place[q][0]=place[q][0] or r['country']
    else: place[q][0]=r['country']
q,b=AT.query_nearest(cen,max_distance=.2)
for q,b in zip(q,b):
    if not place[q][0]: place[q][0]=a[b]['country']; place[q][1]=place[q][1] or a[b]['region']
tw=pq.read_table('towns.parquet').to_pylist(); q,b=STRtree(shapely.from_wkb([r['geometry'] for r in tw])).query_nearest(cen)
for q,b in zip(q,b): place[q][2]=(tw[b]['names'] or {}).get('primary')
num=lambda s:int(m[1]) if (m:=re.fullmatch(r'\s*(\d{1,2})\s*',str(s or ''))) else None
def rounds(ks,loc):
    """hole lines -> complete 9s and 18s. Returns (rounds, how, trouble)"""
    X=[]
    for k in ks:
        i,tg,l,d=L[k]; X.append(dict(k=k,id=i,n=num(tg.get('ref')),par=num(tg.get('par')),si=num(tg.get('handicap')),tag=(tg.get('golf:course:name') or tg.get('golf:course') or tg.get('course:name') or tg.get('course') or '').strip(),name=tg.get('name') or '',l=loc(l)))
    # the same hole drawn twice
    Y=[]
    for x in X:
        if any(x['n']==y['n'] and x['l'].hausdorff_distance(y['l'])<20 for y in Y): continue
        Y.append(x)
    X=Y; un=[x for x in X if x['n'] is None]; X=[x for x in X if x['n']]
    def full(S):
        n=sorted(x['n'] for x in S); return len(n) in(9,18) and n==list(range(1,len(n)+1))
    S=sorted(X,key=lambda x:x['n'])
    if not X: return [],'no numbers',[]
    if full(X): return [S],'one round' if not un else 'one round, extra lines',[]
    by=collections.defaultdict(list)
    for x in X: by[x['tag']].append(x)
    if len(by)>1:
        R=[sorted(v,key=lambda x:x['n']) for v in by.values() if full(v)]
        if R: return R,'by course name'+('' if len(R)==len(by) else ', some parts incomplete'),[]
    n=[x['n'] for x in S]
    if n==list(range(1,len(n)+1)) and len(n) in(27,36,45,54): return [[{**x,'n0':x['n'],'n':x['n']-s} for x in S if s<x['n']<=s+(9 if len(n)%18 else 18)] for s in range(0,len(n),9 if len(n)%18 else 18)],'numbered 1 to %d'%len(n),[]
    c=collections.Counter(n); return [],'numbers repeat' if max(c.values())>1 else 'numbers missing',[k for k in range(1,(18 if max(n)>9 else 9)+1) if k not in c]
rows=[]; keep=[]
for o,k in enumerate(ci):
    geo=g[k]; c=geo.centroid; mx,my=111320*math.cos(math.radians(c.y)),110900.; loc=lambda s,c=c,mx=mx,my=my:shapely.transform(s,lambda p:np.c_[(p[:,0]-c.x)*mx,(p[:,1]-c.y)*my])
    it=collections.Counter(cls[i] for i in I[o]); gr=[i for i in I[o] if cls[i]=='green' and area[i]]; hl=HL[o]
    if not gr and not hl: status='outline only'
    R,how,trouble=rounds(hl,loc) if hl else ([],'no lines',[])
    GG=[loc(g[i]) for i in gr]; GT=STRtree(GG) if GG else None; rr=[]
    for r in R:
        used=[]; mg=0; mt=0
        for x in r:
            e=Point(x['l'].coords[-1]); j=int(GT.nearest(e)) if GT else None; d=GG[j].distance(e) if GT else 999
            x['yd']=x['l'].length/YD; x['gap']=d
            if d>8: mg+=1
            else: used.append(j)
        P=[x['par'] for x in r]; Q=[x['si'] for x in r]
        rr.append(dict(ids=[x['id'] for x in r],n=len(r),tag=r[0]['tag'],offset=r[0].get('n0',r[0]['n'])-r[0]['n'],par=P,si=Q,yd=[round(x['yd']) for x in r],gap=[round(x['gap'],1) for x in r],nogreen=mg,shared=len(used)-len(set(used)),
          pars=all(p in(3,4,5,6) for p in P),sis=sorted(q or 0 for q in Q)==list(range(1,len(r)+1)) or (len(r)==9 and None not in Q and len(set(Q))==9 and max(Q)<=18),
          dist=sum(any(re.match(r'dist|length|yard|distance',a) for a in L[x['k']][1]) for x in r)))
    hs=sum(r['n'] for r in rr); acres=shapely.area(loc(geo))/4047; cc,reg,town=place[o]
    if rr and any(not r['nogreen'] for r in rr): status='numbered, every green drawn'
    elif rr: status='numbered, greens missing'
    elif len(gr)>=9: status='greens drawn, holes not numbered'
    elif gr or hl: status='partly drawn'
    else: status='outline only'
    row=dict(id=rid[k] or f'x{k}',name=names[k],country=cc,region=reg,town=town,lat=round(c.y,5),lon=round(c.x,5),acres=round(acres,1),status=status,how=how,lines=len(hl),missing=' '.join(map(str,trouble)),rounds=len(rr),round_holes=hs,greens=len(gr),tees=it['tee'],fairways=it['fairway'],bunkers=it['bunker'],par_tags=sum(r['pars'] for r in rr),index_tags=sum(r['sis'] for r in rr),yardage_tags=sum(r['dist']==r['n'] for r in rr),tag_holes=tags[k].get('golf:course') or tags[k].get('holes') or '',tag_par=tags[k].get('golf:par') or tags[k].get('par') or '',website=tags[k].get('website') or tags[k].get('contact:website') or '',access=tags[k].get('access') or '',kind=tags[k].get('golf') or '')
    rows.append(row)
    if gr or hl: 
        core=[g[i] for i in gr]+[L[h][2] for h in hl]; keep.append(dict(row,g=geo,core=shapely.box(*shapely.total_bounds(np.array(core,object))),items=[dict(cls=cls[i],g=g[i],tags=tags[i],id=rid[i]) for i in I[o]],hl=[L[h][:3]+(L[h][3],) for h in hl],R=rr))
for z,k in enumerate(pts): cc,reg,town=place[len(ci)+z]; c=g[k].centroid; rows.append(dict(id=rid[k] or f'x{k}',name=names[k],country=cc,region=reg,town=town,lat=round(c.y,5),lon=round(c.x,5),status='point only'))
F=list(rows[0]); w=csv.DictWriter(open('catalog.csv','w'),F); w.writeheader(); w.writerows(rows); pickle.dump(keep,open('courses.pkl','wb')); print(len(rows),'courses',len(keep),'with something drawn'); print(collections.Counter(r['status'] for r in rows)); print(collections.Counter(re.sub(r'\d+','N',r.get('how','')) for r in rows))
