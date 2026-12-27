"""One hole missing from the map's numbering: find it from the hole before, the hole after, and the green nobody uses.
mend.missing(course, n) -> (green index, tee index, how clear) or None.   mend.py --test  hides a known hole on finished courses and counts how often it is found."""
import sys,math,pickle,random,numpy as np,shapely
from shapely.geometry import Point,LineString
YD=.9144
def local(c):
    o=c['g'].centroid; mx,my=111320*math.cos(math.radians(o.y)),110900.; m=lambda g:shapely.transform(g,lambda p:np.c_[(p[:,0]-o.x)*mx,(p[:,1]-o.y)*my])
    pick=lambda k:[(i['id'],m(i['g'])) for i in c['items'] if i['cls']==k and 'Polygon' in i['g'].geom_type]
    return pick('green'),pick('tee'),pick('fairway'),m
def missing(greens,tees,fair,holes,n,N,margin=120):
    """holes: {number: (start xy, end xy, green index, line)} without n"""
    used={h[2] for h in holes.values()}; free=[i for i in range(len(greens)) if i not in used]; prev=holes.get(n-1) or (holes.get(N) if n==1 else None); nxt=holes.get(n+1) or (holes.get(1) if n==N else None)
    if not free or not prev or not nxt: return None
    # tee boxes no other hole starts from
    L=[h[3] for h in holes.values()]; T=[]
    for i,(_,t) in enumerate(tees):
        c=t.centroid; d=min(min(l.distance(c) if l.project(c)<.5*l.length else 1e3,Point(l.coords[0]).distance(c)*.8) for l in L)
        if d>25: T.append((i,np.array(c.coords[0])))
    if not T: return None
    R=[]; P=np.array(prev[1]); X=np.array(nxt[0])
    for g in free:
        c=np.array(greens[g][1].centroid.coords[0]); w2=np.hypot(*(c-X))/YD
        for i,t in T:
            y=np.hypot(*(c-t))/YD
            if not 60<=y<=640: continue
            w1=np.hypot(*(t-P))/YD; l=LineString([t,c]); on=sum(f.intersection(l.buffer(15)).area for _,f in fair)/(30*l.length) if y>250 else 1
            cross=sum(l.crosses(q) for q in L); R.append((w1+w2+(150*max(0,.3-on)/.3)+120*cross,g,i,round(y)))
    if not R: return None
    R.sort(); b=R[0]; alt=min((r[0] for r in R if r[1]!=b[1]),default=9999); return (b[1],b[2],b[3],round(b[0]),round(alt-b[0]))
def holes_of(c,r,greens,m):
    G=shapely.STRtree([g for _,g in greens]); line={h[0]:m(h[2]) for h in c['hl']}; o={}
    for k,i in enumerate(r['ids'],1): l=line[i]; e=l.coords[-1]; o[k]=(l.coords[0],e,int(G.nearest(Point(e))),l)
    return o
if __name__=='__main__':
    C=[c for c in pickle.load(open('courses.pkl','rb')) if len(c['R'])==1 and not c['R'][0]['nogreen'] and c['tees']>=c['R'][0]['n']]; random.seed(4); random.shuffle(C); S=[]
    for c in C[:1500]:
        g,t,f,m=local(c); r=c['R'][0]; H=holes_of(c,r,g,m); n=random.randint(1,r['n']); true=H.pop(n); q=missing(g,t,f,H,n,r['n']); S.append(None if not q else (q[0]==true[2],q[4],q[3],abs(q[2]-LineString([true[0],true[1]]).length/YD)))
    A=[s for s in S if s]; print(len(S),'courses, one hole hidden on each; answered',len(A),'right green',sum(s[0] for s in A))
    for mg in(0,100,150,200,300,500):
        for mx in(250,400,9999): B=[s for s in A if s[1]>=mg and s[2]<=mx]; print('margin',mg,'cost up to',mx,'kept',len(B),'right',round(sum(s[0] for s in B)/max(1,len(B)),4),'length off by median',round(float(np.median([s[3] for s in B if s[0]])),1))
