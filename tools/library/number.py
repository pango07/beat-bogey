"""Greens are drawn but nobody numbered them: fit the scorecard to the ground. Every tee-to-green walk is measured along the fairways, then the holes are fitted in order.
Same method as tools/area/solve2.py, with the course and the card passed in.
number.py --test N   hides the numbers on N finished courses whose map also holds the card's own yardages, and counts how often the order comes back."""
import sys,math,shapely,numpy as np
from shapely.geometry import LineString,Point
from shapely import contains_xy
from shapely.ops import unary_union
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from mend import local,holes_of
YD=.9144; ST=5
def paths(course,ban=()):
    Gr,Te,Fw,m=local(course); Gr=[g for g in Gr if g[0] not in ban]; items=course['items']
    wat=[m(i['g']) for i in items if i['cls'] in('water_hazard','lateral_water_hazard')]; bun=[m(i['g']) for i in items if i['cls']=='bunker']
    A=np.array([p for _,g in Gr+Te+Fw for p in [(g.bounds[0],g.bounds[1]),(g.bounds[2],g.bounds[3])]]); x0,y0=A.min(0)-60; x1,y1=A.max(0)+60
    X,Y=np.meshgrid(np.arange(x0,x1,ST),np.arange(y0,y1,ST)); H,W=X.shape; c=np.full(X.shape,2.2)
    for _,f in Fw: c[contains_xy(f.buffer(2),X,Y)]=1
    for _,f in Te: c[contains_xy(f.buffer(3),X,Y)]=1.6
    for w in wat: 
        if w.geom_type!='LineString': c[contains_xy(w,X,Y)]=2.6
    for b in bun: c[contains_xy(b,X,Y)]=3
    gm=np.zeros(X.shape,int)-1
    for i,(_,g) in enumerate(Gr): gm[contains_xy(g.buffer(6),X,Y)]=i
    idx=np.arange(H*W).reshape(H,W); R=[];S_=[];V=[]
    for dy,dx in [(0,1),(1,0),(1,1),(1,-1),(1,2),(2,1),(1,-2),(2,-1)]:
        a=idx[:H-dy,max(0,-dx):W-max(0,dx)]; b=idx[dy:,max(0,dx):W-max(0,-dx)]; R.append(a.ravel()); S_.append(b.ravel()); V.append((math.hypot(dx,dy)*ST)*(c.ravel()[a.ravel()]+c.ravel()[b.ravel()])/2)
    R,S_,V=map(np.concatenate,(R,S_,V)); near=lambda p:idx[int(round((p.y-y0)/ST)),int(round((p.x-x0)/ST))]
    out={}
    for gi,(gid,g) in enumerate(Gr):
        pen=np.where((gm>=0)&(gm!=gi),6,0).ravel(); M=csr_matrix((V+ (pen[R]+pen[S_])*ST/2,(R,S_)),shape=(H*W,)*2); d,pr=dijkstra(M,directed=False,indices=near(g.centroid),return_predecessors=True)
        for ti,(tid,t) in enumerate(Te):
            q=near(t.centroid); 
            if Point(t.centroid).distance(g.centroid)>620*YD: continue
            p=[]; k=q
            while k>=0 and k!=near(g.centroid): p.append(k); k=pr[k]
            P=[(t.centroid.x,t.centroid.y)]+[(X.ravel()[k],Y.ravel()[k]) for k in p[1:]]+[(g.centroid.x,g.centroid.y)]
            l=LineString(P).simplify(13); on=np.mean([c.ravel()[k]==1 for k in p]) if p else 0
            out[gi,ti]=(l.length/YD,on,l)
    return Gr,Te,Fw,out
def solve(course,card,ban=(),W=3000,P=None):
    Gr,Te,Fw,out=P or paths(course,ban); tees=[v for k,v in card.items() if k not in('Par','Handicap')]; N=len(card['Par']); tx=np.array([t.centroid.coords[0] for _,t in Te]); gx=np.array([g.centroid.coords[0] for _,g in Gr]); opt=[]
    for n in range(N):
        ys=sorted({v[n] for v in tees},reverse=True); par=card['Par'][n]; o=[]
        for g in range(len(Gr)):
            if Gr[g][0] in ban: continue
            best=None
            for t in range(len(Te)):
                if (g,t) not in out: continue
                L,on,l=out[g,t]; straight=np.hypot(*(tx[t]-gx[g]))/YD
                if par==3: L=straight
                if L<.6*ys[-1] or L>ys[0]*1.07+12 or (par>3 and L>straight*1.35): continue
                k=min(range(len(ys)),key=lambda k:abs(ys[k]-L)); e=abs(ys[k]-L); tol=6 if par==3 else 10
                base=max(0,e-tol)/(8 if par==3 else 14)
                if base>2.5: continue
                u=np.array(l.interpolate(60).coords[0])-tx[t]; u/=np.hypot(*u); rel=tx-tx[t]; al=rel@u; ac=np.abs(rel@np.array([-u[1],u[0]])); nb=np.flatnonzero((ac<30)&(al>-40)&(al<(ys[0]-ys[-1])*YD+50))
                lens=[(L-al[j]/YD) for j in nb]; hit=sum(min(abs(y-x) for x in lens)<=(8 if par==3 else 12) for y in ys); extra=sum(min(abs(y-x) for y in ys)>16 for x in lens)
                cst=base+1.8*(1-hit/len(ys))+.35*extra+(0 if par==3 else 2.5*max(0,.5-on)/.5)
                if par==3 and on>.45: cst+=.8
                if best is None or cst<best[0]: best=(cst,t,round(L),k,hit,len(ys),tuple(nb),l)
            if best: o.append((g,)+best)
        opt.append(sorted(o,key=lambda x:x[1])[:16])
    fk={}
    def fw(l,g,t):
        if (g,t) not in fk: fk[g,t]=frozenset(i for i,(_,f) in enumerate(Fw) if f.intersection(l).length>60)
        return fk[g,t]
    beam=[(0,(),frozenset(),frozenset())]
    for n in range(N):
        nb=[]
        for c,p,uf,ut in beam:
            used={x[0] for x in p}
            for x in opt[n]:
                if x[0] in used: continue
                g,cst,t,L,k,hit,ny,tn,l=x; w=0 if not p else min(np.hypot(*(gx[p[-1][0]]-tx[j])) for j in tn); f=fw(l,g,t) if card['Par'][n]>3 else frozenset()
                nb.append((c+cst+min(5,max(0,w-50)/45)+1.5*len(f&uf)+.7*len(set(tn)&ut),p+(x,),uf|f,ut|set(tn)))
        nb.sort(key=lambda z:z[0]); beam=nb[:W]
        if not beam: return None,n+1
    def home(p):  # the clubhouse: 18 finishes near where 1 starts, and so does 9 on most courses
        a=np.mean(tx[list(p[0][7])],0); q=max(0,np.hypot(*(gx[p[-1][0]]-a))-260)/70
        if N==18: q+=min(2,max(0,np.hypot(*(gx[p[8][0]]-a))-320)/150)
        return min(6,q)
    beam=sorted([(c+home(p),p,uf,ut) for c,p,uf,ut in beam],key=lambda z:z[0])
    b=beam[0]; key=lambda p:[x[0] for x in p]; alt=next(((c,[n+1 for n,(a,z) in enumerate(zip(key(p),key(b[1]))) if a!=z]) for c,p,*_ in beam[1:] if key(p)!=key(b[1])),None)
    # how sure is each hole: cheapest full answer that puts another green there
    sure=[next((round(c-b[0],1) for c,p,*_ in beam if p[n][0]!=b[1][n][0]),'>'+str(round(beam[-1][0]-b[0],1))) for n in range(N)]
    return b,alt,sure,Gr,Te,len(Te)-len(b[3])
def one(a):
    import re,time
    c,card=a; t=time.time(); r=c['R'][0]
    try: P=paths(c); z=solve(c,card,P=P)
    except Exception as e: return c['country'],c['name'],None,str(e)[:60],0,0,0
    if z[0] is None: return c['country'],c['name'],None,'stuck',0,0,round(time.time()-t)
    b,alt,sure,G,Te,left=z; m=local(c)[3]; H=holes_of(c,r,G,m); got=[x[0] for x in b[1]]; true=[H[n][2] for n in range(1,r['n']+1)]
    return c['country'],c['name'],sum(x==y for x,y in zip(got,true)),r['n'],round(b[0]/r['n'],2),round(alt[0]-b[0],2) if alt else 99,round(time.time()-t)
if __name__=='__main__':
    import pickle,re,random
    from multiprocessing import Pool
    J=[]
    for c in pickle.load(open('courses.pkl','rb')):
        if len(c['R'])!=1: continue
        r=c['R'][0]
        if not r['pars'] or r['nogreen'] or r['dist']<r['n'] or c['tees']<r['n']: continue
        T={h[0]:h[1] for h in c['hl']}; ks=set.intersection(*[{k for k,v in T[i].items() if re.match('dist:',k) and re.fullmatch(r'\d{2,3}',v)} for i in r['ids']])
        if len(ks)<2: continue
        Y={k:[int(T[i][k]) for i in r['ids']] for k in ks}; q=np.median(np.max(list(Y.values()),0)/np.array(r['yd'])); f=1.0936 if c['country'] not in('US','GB','CA') and q<1.02 else 1   # most of the world writes metres
        J.append((c,{**{k:[round(v*f) for v in y] for k,y in Y.items()},'Par':r['par'],'Handicap':[0]*r['n']}))
    J=[j for j in J if j[0]['country']==sys.argv[3]] if len(sys.argv)>3 else J; random.seed(2); random.shuffle(J); print(len(J),'courses carry their own card'); J=J[:int(sys.argv[2])]
    with Pool(4) as p:
        for x in p.imap_unordered(one,J): print(x,flush=True)
