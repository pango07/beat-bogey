"""One course from the map alone. build(job, Tiles) -> (pack, scene, trees, report).
job: id name city st access holes=[{n par si line(lon,lat) way green(shapely) tees?(shapely)}] feats={class:[shapely lon/lat]} card? credit? drawn? (traced.py) See README.md for where it comes from and what it checks."""
import math,base64,datetime,numpy as np,shapely
from shapely.geometry import shape,LineString,Point,Polygon,box as sbox
from shapely.ops import unary_union,substring
from shapely.prepared import prep
from shapely import contains_xy
from scipy.ndimage import map_coordinates,maximum_filter,gaussian_filter
from ground import Ground,NoGround,wide,canopy
YD=.9144; STEP,MARGIN,REACH=3.,85,1300
polys=lambda g:[p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>0]
lins=lambda g:[p for p in getattr(g,'geoms',[g]) if p.geom_type=='LineString']
r1=lambda c:[round(float(c[0]),1)+0.,round(float(c[1]),1)+0.]
ring=lambda p,tol=.15:[r1(c) for c in p.simplify(tol).exterior.coords[:-1]]
class Bad(Exception): pass
def pack_grid(z,x0,y0,step,unit):
    """Whole numbers of `unit` above base, each stored as its difference from what its three neighbours predict."""
    base=float(np.floor(z.min())); q=np.round((z-base)/unit).astype(int); p=np.pad(q,((1,0),(1,0))); d=(p[1:,1:]-p[1:,:-1]-p[:-1,1:]+p[:-1,:-1]).ravel(); small=(d>=-127)&(d<=127)
    if small.all(): b=(d&255).astype('u1').tobytes()
    else: b=b''.join(bytes([v&255]) if -127<=v<=127 else b'\x80'+int(v).to_bytes(2,'little',signed=True) for v in d.tolist())
    return dict(x0=float(x0),y0=float(y0),nx=z.shape[1],ny=z.shape[0],step=step,base=base,unit=unit,enc='d',z=base64.b64encode(b).decode())
def build(job,T):
    H=job['holes']; N=len(H); F=job['feats']; rep=[]
    every=unary_union([LineString(h['line']) for h in H]+[h['green'] for h in H]); bb=every.bounds; lat0,lon0=round((bb[1]+bb[3])/2,6),round((bb[0]+bb[2])/2,6)
    e2=0.00669437999014; ph=math.radians(lat0); W=math.sqrt(1-e2*math.sin(ph)**2); mx=math.pi/180*6378137/W*math.cos(ph); my=math.pi/180*6378137*(1-e2)/W**3
    loc=lambda g:shapely.transform(g,lambda c:np.c_[(c[:,0]-lon0)*mx,(c[:,1]-lat0)*my]); ll=lambda x,y:(np.asarray(x)/mx+lon0,np.asarray(y)/my+lat0)
    L=loc(every).bounds; pad=MARGIN+25; a,b=ll([L[0]-pad,L[2]+pad],[L[1]-pad,L[3]+pad])
    if (L[2]-L[0])*(L[3]-L[1])>30e6: raise Bad('spread too wide for one course')
    G=Ground(T,(a[0],b[0],a[1],b[1])); at=lambda x,y:G.at(*ll(x,y))
    F={k:[loc(g) for g in v] for k,v in F.items()}; tees=[p for g in F.get('tee',()) for p in polys(g)]
    lines={h['n']:LineString(shapely.get_coordinates(loc(LineString(h['line'])))) for h in H}
    # each tee goes to the hole whose line starts by it
    own={}; others=[LineString(shapely.get_coordinates(loc(o))) for o in job.get('others',())]
    for i,t in enumerate(tees):
        c=t.centroid; d={}
        for k,l in [*lines.items(),*((('o',j),o) for j,o in enumerate(others))]: s=l.project(c)/l.length; d[k]=min(l.distance(c)+(0 if s<.5 else 1e3),l.interpolate(0).distance(c)*.8)
        k=min(d,key=d.get)
        if d[k]<60 and not isinstance(k,tuple): own.setdefault(k,[]).append(t)
    holes=[]; used=set()
    for h in H:
        n=h['n']; l=lines[n]; g=loc(h['green']); P=polys(g); gp=Polygon(unary_union([p.buffer(.01) for p in P]).convex_hull.exterior) if len(P)>1 else Polygon(P[0].exterior); gp=gp.buffer(0)
        if gp.geom_type!='Polygon': gp=max(polys(gp),key=lambda p:p.area)
        if not 55<gp.area<4000: raise Bad(f'green {n} is {gp.area:.0f} square metres')
        c=gp.centroid if gp.contains(gp.centroid) else gp.representative_point(); co=list(l.coords); co[-1]=(c.x,c.y); l=LineString(co); end=Point(co[-1])
        mine=sorted([loc(t) for t in h['tees']] if 'tees' in h else own.get(n,()),key=lambda t:-(l.project(end)-l.project(t.centroid)+(Point(co[0]).distance(t.centroid) if l.project(t.centroid)==0 else 0)))
        # the map's line often starts at a middle tee: begin at the back one when it's drawn straight behind. A hand-drawn one starts where it should.
        p0=np.array(co[0]); u=np.array(co[1])-p0; u=u/(np.hypot(*u) or 1); back=[(float(np.hypot(*v)),t.centroid) for t in mine for v in [np.array(t.centroid.coords[0])-p0] if -100<v@u<-3 and abs(v@[-u[1],u[0]])<35 and 'tees' not in h]
        if back: q=max(back,key=lambda b:b[0])[1]; co=[(q.x,q.y)]+co[(1 if len(co)>2 and max(back,key=lambda b:b[0])[0]<25 else 0):]; l=LineString(co)
        x0,y0,x1,y1=gp.buffer(4).bounds; x0,y0=math.floor(x0),math.floor(y0); nx,ny=math.ceil(x1)-x0+1,math.ceil(y1)-y0+1; X,Y=np.meshgrid(x0+np.arange(nx),y0+np.arange(ny)); z=at(X,Y)
        if np.isnan(z).any(): raise NoGround(f'green {n} is outside the survey')
        ins=contains_xy(gp,X,Y); A=np.c_[np.ones(ins.sum()),X[ins]-c.x,Y[ins]-c.y]; f=np.linalg.lstsq(A,z[ins],rcond=None)[0]; tilt=100*float(np.hypot(*f[1:])); rel=float(np.ptp(z[ins])); res=float(np.std(z[ins]-A@f))
        rep.append(dict(n=n,par=h['par'],yards=round(l.length/YD),area=round(gp.area),tilt=round(tilt,1),relief=round(rel,2),rough=round(res,2),tees=len(mine),rise=round(float(at(c.x,c.y)-at(co[0][0],co[0][1])),1)))
        used.add(id(h['green']))
        holes.append(dict(n=n,par=h['par'],**({'si':h['si']} if h.get('si') else {}),yards={'Map':round(l.length/YD)},line=[r1(p) for p in l.coords],lineSource=job.get('drawn','OpenStreetMap'),tees=[dict(poly=ring(t),c=r1(t.centroid.coords[0]),colors=[]) for t in mine],
          green=dict(poly=ring(gp,.05),center=r1((c.x,c.y)),grid=pack_grid(z,x0,y0,1,.01))))
    near=unary_union([LineString(h['line']).buffer(170) for h in holes]); keep=lambda g:near.intersects(g)
    HG=[Polygon(h['green']['poly']).buffer(.5) for h in holes]
    feats=dict(fairways=[ring(p,.4) for g in F.get('fairway',()) if keep(g) for p in polys(g)],bunkers=[ring(p,.2) for g in F.get('bunker',()) if keep(g) for p in polys(g) if p.area>4],
      greens=[ring(p,.3) for g in F.get('green',()) if keep(g) for p in polys(g) if not any(q.intersection(p).area>.5*p.area for q in HG)],range=[ring(p,.5) for g in F.get('driving_range',()) if keep(g) for p in polys(g)],
      scrub=[ring(p,1) for g in F.get('wood',()) if keep(g) for q in [g.intersection(near)] for p in polys(q) if p.area>50],paths=[[r1(c) for c in s.simplify(.7).coords] for g in F.get('path',()) if keep(g) for s in lins(g.intersection(near)) if s.length>5],trees=[])
    water=[];seen=[]
    for g in sorted(F.get('water',()),key=lambda g:-g.area):
        if not keep(g): continue
        for p in polys(g.intersection(near.buffer(60)) if g.area>4e5 else g):
            if p.area<15 or any(p.intersection(q).area>.8*p.area for q in seen): continue
            seen.append(p); water.append(dict(poly=ring(p,.5),name=None))
    feats['water']=water; feats['streams']=[[r1(c) for c in s.simplify(.7).coords] for g in F.get('stream',()) if keep(g) for s in lins(g.intersection(near)) if s.length>5]
    # ---- heights: fine near the holes, and eased to a 40 m weave further out where nobody plays, which packs to almost nothing
    A=np.array([p for h in holes for p in h['line']+h['green']['poly']]); lo,hi=np.floor(A.min(0)-MARGIN-3),np.ceil(A.max(0)+MARGIN+3); close=prep(unary_union([LineString(h['line']).buffer(MARGIN+40) for h in holes]))
    def grid(lo,hi,st,z1):
        x=np.arange(lo[0],hi[0]+st,st); y=np.arange(lo[1],hi[1]+st,st); X,Y=np.meshgrid(x,y); z=map_coordinates(z1,G.ix(*ll(X,Y)),order=1,mode='nearest'); m=contains_xy(close.context,X,Y); k=int(40/st)
        cx=np.arange(0,X.shape[1]+k,k); cy=np.arange(0,X.shape[0]+k,k); C=map_coordinates(gaussian_filter(z,k/4),np.meshgrid(cy,cx,indexing='ij'),order=1,mode='nearest'); far=map_coordinates(C,[np.arange(X.shape[0])[:,None]/k*np.ones(X.shape),np.arange(X.shape[1])[None]/k*np.ones(X.shape)],order=1); return X,Y,np.where(m,z,far)
    zz=np.where(np.isnan(G.z),np.nanmedian(G.z),G.z)
    _,_,e5=grid(lo,hi,10.,gaussian_filter(zz,3)); X,Y,Z=grid(lo,hi,STEP,gaussian_filter(zz,1))
    dry=unary_union([q.buffer(4) for q in HG]+[Polygon(t['poly']).buffer(2) for h in holes for t in h['tees']]); atz=lambda x,y:map_coordinates(zz,G.ix(*ll(x,y)),order=1,mode='nearest')
    for w in water:   # ponds are level: laser light doesn't come back from water
        g=Polygon(w['poly']).buffer(0)
        if g.is_empty: continue
        m=contains_xy(g.buffer(.1).difference(dry),X,Y)
        if not m.any(): continue
        e=np.array([g.exterior.interpolate(s).coords[0] for p in polys(g) for g in [p] for s in np.arange(0,p.length,6)]); ed=atz(e[:,0],e[:,1]); v=Z[m]; Z[m]=float(np.median(v)) if v.std()<.4 else float(min(np.percentile(ed,15),np.median(v)))
    a,b=lo-REACH,hi+REACH; x2,y2=np.meshgrid(np.arange(a[0],b[0]+40,40),np.arange(a[1],b[1]+40,40)); lon,lat=ll(x2,y2); K,tr=wide((lon.min()-.001,lat.min()-.001,lon.max()+.001,lat.max()+.001)); R=map_coordinates(gaussian_filter(K,1),[(lat-tr.f)/tr.e-.5,(lon-tr.c)/tr.a-.5],order=1,mode='nearest')
    m=(x2>lo[0])&(x2<hi[0])&(y2>lo[1])&(y2<hi[1]); off=float(np.median(atz(x2[m],y2[m])-R[m]))
    # ---- trees: tops in the canopy height map
    gl=[Polygon(h['line'][:0] or h['green']['poly']) for h in holes]; ls=[LineString(h['line']) for h in holes]; trees=[]; cn=canopy((*[v[0] for v in ll([lo[0]],[lo[1]])],*[v[0] for v in ll([hi[0]],[hi[1]])]))
    if cn:
        c,left,top,p=cn; k=p*math.cos(ph); sm=gaussian_filter(c,.6/k); peak=(sm==maximum_filter(sm,size=max(3,int(round(5/k))|1)))&(c>3.5); j,i=np.where(peak); hh=c[j,i]
        lon=(left+(i+.5)*p)/6378137*180/math.pi; lat=np.degrees(2*np.arctan(np.exp((top-(j+.5)*p)/6378137))-math.pi/2); tx,ty=(lon-lon0)*mx,(lat-lat0)*my
        clear=unary_union([*[g.buffer(3) for g in gl],*[Polygon(g).buffer(3) for g in feats['greens']],*[Polygon(w['poly']).buffer(-2) for w in water],*[Polygon(q).buffer(.5) for q in feats['bunkers']],*[Polygon(q).buffer(.1) for q in feats['fairways']],*[Polygon(t['poly']).buffer(1) for h in holes for t in h['tees']],*[substring(l,0,60).buffer(7) for l in ls]]); ok=contains_xy(unary_union([l.buffer(130) for l in ls]),tx,ty)&~contains_xy(clear,tx,ty); cell={}
        for t in np.argsort(-hh):
            if not ok[t]: continue
            x,y,q=tx[t],ty[t],float(hh[t]); r=max(1.6,min(5.5,q*.3)); cc=(int(x//8),int(y//8))
            if any((x-u[0])**2+(y-u[1])**2<((r+u[3])*.62)**2 for i in(-1,0,1) for j in(-1,0,1) for u in cell.get((cc[0]+i,cc[1]+j),())): continue
            u=(round(float(x),1),round(float(y),1),round(q,1),round(r,1)); trees.append(u); cell.setdefault(cc,[]).append(u)
    slabs=[]; FW=[Polygon(p).buffer(0) for p in feats['fairways']]
    for h in holes:
        line=LineString(h['line']); pts=np.array(h['line']+h['green']['poly']); x0,y0=pts.min(0)-MARGIN+4; x1,y1=pts.max(0)+MARGIN-4; B=sbox(x0,y0,x1,y1); mine=[p for p in FW if p.distance(line)<1 and p.intersection(line).length>25]
        s=unary_union([line.buffer(60),Polygon(h['green']['poly']).buffer(52),*[Polygon(t['poly']).buffer(16) for t in h['tees']],*[p.intersection(line.buffer(75)).buffer(14) for p in mine]]).intersection(B).buffer(-22).buffer(44).buffer(-22).simplify(.6)
        s=max(polys(Polygon(max(polys(s),key=lambda p:p.area).exterior).intersection(B)),key=lambda p:p.area); slabs.append([r1(c) for c in list(s.exterior.coords)[:-1]])
    cx=np.array([h['green']['center'] for h in holes]); who=sorted(set(G.who(*ll(cx[:,0],cx[:,1])).tolist())-{-1}); D=[T.when[G.used[w]] for w in who]
    flight=dict(start=min(d[0] for d in D).replace('/','-'),end=max(d[1] for d in D).replace('/','-'),source='USGS 1 m bare-earth grid',project=', '.join(G.used[w] for w in who),density='1 m grid')
    pack=dict(format='golfpack/1',id=job['id'],name=job['name'],city=job['city'],scene=job['id'],**({'access':job['access']} if job.get('access') else {}),built=datetime.date.today().isoformat(),origin=dict(lat=lat0,lon=lon0,mPerDegLat=round(my,4),mPerDegLon=round(mx,4)),
      attribution=['Course shapes, pars and hole numbers © OpenStreetMap contributors (ODbL)','Elevation: U.S. Geological Survey 3DEP','Trees: Meta and World Resources Institute canopy height map (CC BY 4.0)'],flight=flight,treeSurvey='canopy',card=dict(tees=['Map'],sources=['OpenStreetMap'],from_='map',notes=[f"The map has no par for hole {', '.join(str(h['n']) for h in H if h.get('guess'))}, so it was worked out from the length."] if any(h.get('guess') for h in H) else []),holes=holes,features=feats,elevation=pack_grid(e5,lo[0],lo[1],10,.1))
    pack['card']['from']=pack['card'].pop('from_')
    if job.get('card'): pack['card']=job['card']
    pack['attribution'][:1]=job.get('credit',pack['attribution'][:1])
    scene=dict(format='golfscene/1',flight=dict(ground=flight),ground=pack_grid(Z,lo[0],lo[1],STEP,.05),around=pack_grid(R+off,a[0],a[1],40,.1),edge=4,slabs={job['id']:slabs})
    return pack,scene,dict(format='golftrees/1',survey='canopy',trees=trees),dict(holes=rep,flight=[flight['start'],flight['end']],miss=round(G.miss,3),wide=round(off,2),trees=len(trees),projects=G.used)
