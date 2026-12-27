"""Bare earth outside the US, with the same face as ground.Ground so build.py needs no changes. One class per country's survey.
NZ  LINZ 1 m, CC BY 4.0.  CA  NRCan HRDEM mosaic 1 m, Open Government Licence.  The land around: Copernicus GLO-30.
To add a country: return the files that cover a box, their projection, a credit line and flight dates. Prove it with prove_ground.py before a big run."""
import os,json,re,math,functools,requests,numpy as np,ground
from ground import NoGround,rasterio,from_bounds,Transformer
S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(max_retries=4))
@functools.lru_cache(None)
def get(u): r=S.get(u,timeout=60); r.raise_for_status(); return r.json()
class NZ:
    crs=2193; credit='Elevation: Land Information New Zealand (CC BY 4.0)'; source='LINZ 1 m bare-earth grid'; B='https://nz-elevation.s3-ap-southeast-2.amazonaws.com/new-zealand/new-zealand/dem_1m/2193/'
    def files(s,x0,y0,x1,y1):   # NZ Topo50 sheets, 24 by 36 km: two letters down, two figures across
        o=[]
        for r in range(int((6234000-y1)//36000),int((6234000-y0)//36000)+1):
            for c in range(int((x0-1492000)//24000),int((x1-1492000)//24000)+1):
                L=['AS','AT','AU','AV','AW','AX','AY','AZ','BA','BB','BC','BD','BE','BF','BG','BH','BJ','BK','BL','BM','BN','BP','BQ','BR','BS','BT','BU','BV','BW','BX','BY','BZ','CA','CB','CC','CD','CE','CF','CG','CH','CJ','CK']
                if 0<=r<len(L): o.append((f'{L[r]}{21+c:02d}','/vsicurl/'+s.B+f'{L[r]}{21+c:02d}.tiff'))
        return o
    def dates(s,k):
        p=get(s.B+k+'.json')['properties']; return (p.get('start_datetime') or p['datetime'])[:10],(p.get('end_datetime') or p['datetime'])[:10]
class CA:
    crs=3979; credit='Elevation: Natural Resources Canada HRDEM (Open Government Licence, Canada)'; source='NRCan HRDEM 1 m bare-earth grid'; B='https://canelevation-dem.s3.ca-central-1.amazonaws.com/'
    def files(s,x0,y0,x1,y1):
        o=[]
        for f in get(s.B+'mosaic_tile_index.geojson')['features']:
            c=np.array(f['geometry']['coordinates'][0]); a,b,d,e=*c.min(0),*c.max(0)
            if a<x1 and d>x0 and b<y1 and e>y0: k=f['properties']['id']; o.append((k,f'/vsicurl/{s.B}hrdem-mosaic-1m/{k}-mosaic-1m-dtm.tif'))
        return o
    def dates(s,k): return None
class Tiles: 
    def __init__(s,*a): s.when={}
class Ground:
    src=None
    def __init__(s,T,box,must=None):
        P=CLASS(); s.U=Transformer.from_crs(4326,P.crs,always_xy=True); xs=np.linspace(box[0],box[2],9); ys=np.linspace(box[1],box[3],9)
        E,N=s.U.transform(np.r_[xs,xs,np.full(9,box[0]),np.full(9,box[2])],np.r_[np.full(9,box[1]),np.full(9,box[3]),ys,ys]); x0,x1,y0,y1=int(np.floor(E.min()))-2,int(np.ceil(E.max()))+2,int(np.floor(N.min()))-2,int(np.ceil(N.max()))+2
        s.z=np.full((y1-y0,x1-x0),np.nan,'f4'); s.src=np.full(s.z.shape,-1,'i2'); s.used=[]; s.x0,s.y1,s.zone=x0,y1,P.crs
        for k,u in P.files(x0,y0,x1,y1):
            try: r=rasterio.open(u)
            except rasterio.errors.RasterioIOError: continue
            with r:
                assert abs(r.res[0]-1)<1e-6 and r.crs.to_epsg()==P.crs,(u,r.res,r.crs)
                B=r.bounds; X0,Y0,X1,Y1=max(x0,math.ceil(B.left)),max(y0,math.ceil(B.bottom)),min(x1,math.floor(B.right)),min(y1,math.floor(B.top))
                if X1<=X0 or Y1<=Y0: continue
                z=r.read(1,window=from_bounds(X0,Y0,X1,Y1,r.transform).round_offsets().round_lengths()); z=np.where((z<-400)|(z>7000)|(z==(r.nodata if r.nodata is not None else -9999)),np.nan,z)
            t=s.z[y1-Y1:y1-Y0,X0-x0:X1-x0]; q=s.src[y1-Y1:y1-Y0,X0-x0:X1-x0]; m=np.isnan(t)&~np.isnan(z); t[m]=z[m]
            if m.any(): s.used.append(k); q[m]=len(s.used)-1; T.when[k]=P.dates(k) or ('0000-00-00','0000-00-00')
        s.miss=float(np.isnan(s.z).mean())
        if s.miss>.9: raise NoGround('no 1 m survey')
    ix=ground.Ground.ix; at=ground.Ground.at; who=ground.Ground.who
GLO='/vsicurl/https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/{0}/{0}.tif'
def wide(bb):
    from rasterio.merge import merge
    H=lambda v,a,b,w:f'{a if v>=0 else b}{abs(v):0{w}d}'; L=[]
    for la in range(math.floor(bb[1]),math.floor(bb[3])+1):
        for lo in range(math.floor(bb[0]),math.floor(bb[2])+1):
            try: L.append(rasterio.open(GLO.format(f"Copernicus_DSM_COG_10_{H(la,'N','S',2)}_00_{H(lo,'E','W',3)}_00_DEM")))
            except rasterio.errors.RasterioIOError: pass
    if not L: raise NoGround('no 30 m grid')
    z,tr=merge(L,bounds=bb,nodata=-9999); [r.close() for r in L]; z=z[0].astype(float); z[z<-500]=0; return z,tr
def use(country):
    """point build.py at this country's survey"""
    global CLASS
    import build; CLASS={'NZ':NZ,'CA':CA}[country]; build.Ground=Ground; build.wide=wide; build.WIDE_SOURCE='Copernicus 30 m grid'; f=build.build
    def g(job,T):
        p,s,t,r=f(job,T); p['attribution'][1]=CLASS.credit; p['attribution'].insert(2,'Land around: Copernicus GLO-30 © DLR/Airbus, provided by ESA'); p['flight']['source']=CLASS.source if not p['elevation'].get('rough') else build.WIDE_SOURCE
        if (p['flight']['start'] or '0000')[:4]=='0000': p['flight'].update(start=None,end=None); r['flight']=['','']
        return p,s,t,r
    return g
