"""Put back what the map left out, where geometry leaves no doubt. Run it in an area folder between area.py and group.py; it rewrites H.pkl.
Case 1: every number but one is there. mend.missing() finds the tee and green of the odd one out. Kept only at margin >= 100 yd and cost <= 250 yd: right on 990 of 992 hidden holes.
Lines it makes have a negative id, so the pack can say which hole was placed this way."""
import pickle,re,collections,math,numpy as np,shapely
from shapely.geometry import LineString,Point
import mend
C=pickle.load(open('C.pkl','rb')); G=pickle.load(open('G.pkl','rb')); H=pickle.load(open('H.pkl','rb')); H=[h for h in H if h[0]>0 or h[0]<=-1000000]   # lines from fixes.py stay
L=[LineString(h[2]) for h in H]; GT=shapely.STRtree([shapely.point_on_surface(g['g']) for g in G]); CT=shapely.STRtree([c['g'] for c in C])
own={}
for i,j in zip(*CT.query(shapely.points([l.interpolate(.5,normalized=True).coords[0] for l in L]),predicate='within')):
    if i not in own or C[j]['g'].area<C[own[i]]['g'].area: own[i]=j
num=lambda t:int(m[1]) if (m:=re.fullmatch(r'\s*(\d{1,2})\s*',t.get('ref',''))) else None
by=collections.defaultdict(list); [by[j].append(i) for i,j in own.items()]
near=[i for i in range(len(H)) if i not in own and num(H[i][1])]; M=shapely.points([l.interpolate(.5,normalized=True).coords[0] for l in L]); k,j=CT.query_nearest(M[near],max_distance=9e-4) if near else ([],np.array([]))
for i,j in sorted(zip([near[q] for q in k],j.tolist()),key=lambda x:C[x[1]]['g'].distance(M[x[0]])):   # the same rule as group.py: a line just outside the outline
    if i not in own and by.get(j) and num(H[i][1]) not in {num(H[q][1]) for q in by[j]}: own[i]=j; by[j].append(i)
new=[]; why=collections.Counter()
for j,ix in by.items():
    R=[num(H[i][1]) for i in ix]; none=[i for i,r in zip(ix,R) if r is None]; have={r:i for r,i in zip(R,ix) if r}
    if len(have)!=len(ix)-len(none) or len(have) not in(8,17): continue
    N=len(have)+1; miss=[n for n in range(1,N+1) if n not in have]
    if len(miss)!=1 or max(have)>N: continue
    n=miss[0]
    if len(none)==1: H[none[0]][1]['ref']=str(n); H[none[0]][1]['mended']='number'; why['one line had no number']+=1; continue
    if none: continue
    c=C[j]; it=[G[k] for k in GT.query(c['g'],predicate='intersects')]; c2=dict(g=c['g'],items=[dict(cls=g['cls'],g=g['g'],id=g['rid']) for g in it]); g,t,f,m=mend.local(c2)
    if not g: continue
    T=shapely.STRtree([q for _,q in g]); ho={}; bad=0
    for r,i in have.items():
        l=m(L[i]); e=Point(l.coords[-1]); k=int(T.nearest(e)); bad+=g[k][1].distance(e)>8; ho[r]=(l.coords[0],l.coords[-1],k,l)
    if bad: why['another green is missing too']+=1; continue
    q=mend.missing(g,t,f,ho,n,N)
    if not q or q[4]<100 or q[3]>250: why['not clear enough']+=1; continue
    a=np.array(t[q[1]][1].centroid.coords[0]); z=np.array(g[q[0]][1].centroid.coords[0]); pts=[a,z]
    if q[2]>250:   # bend it along its fairway
        u=(z-a)/np.hypot(*(z-a)); v=np.array([-u[1],u[0]]); F=max((x for _,x in f),key=lambda x:x.intersection(LineString([a,z]).buffer(25)).area,default=None); mid=[]
        for s in np.arange(.1,.95,.05):
            p=a+(z-a)*s; x=LineString([p-v*80,p+v*80]).intersection(F) if F is not None else None
            if x is not None and not x.is_empty and x.length>8: mid.append((x.centroid.x,x.centroid.y))
        if len(mid)>2: pts=[a,*[np.array(p) for p in LineString(mid).simplify(8).coords],z]
    o=c['g'].centroid; mx,my=111320*math.cos(math.radians(o.y)),110900.; new.append((-(len(new)+1),dict(golf='hole',ref=str(n),mended='placed'),np.array([(p[0]/mx+o.x,p[1]/my+o.y) for p in pts]))); why['placed']+=1; print(c['name'],'| hole',n,'|',q[2],'yd, cost',q[3],'margin',q[4])
pickle.dump(H+new,open('H.pkl','wb')); print(dict(why))
