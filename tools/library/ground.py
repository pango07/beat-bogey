"""Bare-earth heights and tree heights for any spot in the US, read straight from public buckets.
  USGS 3DEP 1 m tiles     public domain
  USGS 1/3 arc-second     public domain, for the land around
  Meta/WRI canopy height  CC BY 4.0, version 2, for trees"""
import os,json,re,csv,collections,threading,numpy as np
os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR'); os.environ.setdefault('GDAL_HTTP_MAX_RETRY','4'); os.environ.setdefault('GDAL_HTTP_RETRY_DELAY','1'); os.environ.setdefault('VSI_CACHE','TRUE')
import rasterio
from rasterio.windows import from_bounds,Window
from pyproj import Transformer
from scipy.ndimage import map_coordinates
S3='/vsicurl/https://prd-tnm.s3.amazonaws.com/'
WIDE=S3+'StagedProducts/Elevation/13/TIFF/current/{0}/USGS_13_{0}.tif'
CHM='/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/{0}.tif'
class Tiles:
    """Which 1 m tiles exist where, newest survey first. tiles.json from tiles.py, wesm.csv from USGS."""
    def __init__(s,d):
        s.at=collections.defaultdict(list); s.when={}
        for r in csv.DictReader(open(d+'/wesm.csv')):
            for k in (r['project'],r['workunit']):
                if r['collect_start'] and r['collect_end']: a,b=s.when.get(k,('9','0')); s.when[k]=(min(a,r['collect_start']),max(b,r['collect_end']))
        for k in json.load(open(d+'/tiles.json')):
            p=k.split('/')[4]; m=re.search(r'_(?:(\d\d?)_)?x(\d+)y(\d+)_',k.split('/')[-1])
            if m: s.at[int(m[2]),int(m[3])].append((int(m[1]) if m[1] else 0,p,k))
        for p in {p for l in s.at.values() for _,p,_ in l}-set(s.when):   # a few folders are named a little differently
            y=re.search(r'(20[012]\d)',p); s.when[p]=(y[1]+'/01/01',y[1]+'/12/31') if y else ('2015/01/01','2015/12/31')
class NoGround(Exception): pass
class Ground:
    """1 m bare earth over a lon/lat box. .z is north up, 1 m cells, UTM."""
    def __init__(s,T,box,must=None):
        lon=(box[0]+box[2])/2; s.zone=int((lon+180)//6)+1; best=None
        for zone in [s.zone]+[z for z in (s.zone-1,s.zone+1) if abs(lon-(z*6-183))<3.6]:
            U=Transformer.from_crs(4326,26900+zone,always_xy=True); xs=np.linspace(box[0],box[2],9); ys=np.linspace(box[1],box[3],9)
            E,N=U.transform(np.r_[xs,xs,np.full(9,box[0]),np.full(9,box[2])],np.r_[np.full(9,box[1]),np.full(9,box[3]),ys,ys]); x0,x1,y0,y1=int(np.floor(E.min()))-2,int(np.ceil(E.max()))+2,int(np.floor(N.min()))-2,int(np.ceil(N.max()))+2
            Z=np.full((y1-y0,x1-x0),np.nan,'f4'); src=np.full(Z.shape,-1,'i2'); by=collections.defaultdict(list)
            for i in range(x0//10000,x1//10000+1):
                for j in range(y0//10000+1,y1//10000+2):
                    for z,p,k in T.at.get((i,j),()):
                        if z in(0,zone): by[p].append(k)
            used=[]
            for p in sorted(by,key=lambda p:T.when[p][1],reverse=True):
                for k in by[p]:
                    try: r=rasterio.open(S3+k)
                    except rasterio.errors.RasterioIOError: continue
                    with r:
                        if r.crs.to_epsg() not in(26900+zone,32600+zone,6300+zone+29) and f'zone {zone}N' not in str(r.crs.to_wkt()): continue
                        B=r.bounds; X0,Y0,X1,Y1=[int(v) for v in(max(x0,np.ceil(B.left)),max(y0,np.ceil(B.bottom)),min(x1,B.right),min(y1,B.top))]
                        if X1<=X0 or Y1<=Y0: continue
                        z=r.read(1,window=from_bounds(X0,Y0,X1,Y1,r.transform)); z=np.where((z<-500)|(z>7000)|(z==(r.nodata if r.nodata is not None else -999999)),np.nan,z)
                    t=Z[y1-Y1:y1-Y0,X0-x0:X1-x0]; q=src[y1-Y1:y1-Y0,X0-x0:X1-x0]; z=z[:t.shape[0],:t.shape[1]]; t=t[:z.shape[0],:z.shape[1]]; q=q[:z.shape[0],:z.shape[1]]; m=np.isnan(t)&~np.isnan(z); t[m]=z[m]
                    if m.any():
                        if p not in used: used.append(p)
                        q[m]=used.index(p)
                if used and not np.isnan(Z).any(): break
            miss=float(np.isnan(Z).mean())
            if best is None or miss<best[0]-.02: best=(miss,Z,x0,y1,U,used,src,zone)
            if miss<.02: break
        s.miss,s.z,s.x0,s.y1,s.U,s.used,s.src,s.zone=best
        if s.miss>.9: raise NoGround('no 1 m survey')
    def ix(s,lon,lat): e,n=s.U.transform(np.asarray(lon,float),np.asarray(lat,float)); return s.y1-n-.5,e-s.x0-.5
    def at(s,lon,lat): r=map_coordinates(s.z,[np.atleast_1d(v) for v in s.ix(lon,lat)],order=1,mode='nearest'); return r if np.ndim(lon) else r[0]
    def who(s,lon,lat): r,c=s.ix(lon,lat); return s.src[np.clip(np.round(r).astype(int),0,s.src.shape[0]-1),np.clip(np.round(c).astype(int),0,s.src.shape[1]-1)]
def wide(bb):
    """10 m national grid over a lon/lat box: heights and a function from lon/lat to its rows and columns"""
    from rasterio.merge import merge
    T=[f'n{int(np.floor(la))+1:02d}w{int(np.ceil(-lo)):03d}' for la in range(int(np.floor(bb[1])),int(np.floor(bb[3]))+1) for lo in range(int(np.floor(bb[0])),int(np.floor(bb[2]))+1)]; S=[]
    for t in T:
        try: S.append(rasterio.open(WIDE.format(t)))
        except rasterio.errors.RasterioIOError: pass   # open sea
    if not S: raise NoGround('no 10 m grid')
    z,tr=merge(S,bounds=bb,nodata=-9999); [r.close() for r in S]; z=z[0].astype(float); z[z<-500]=np.nan; z=np.where(np.isnan(z),np.nanmin(z) if not np.isnan(z).all() else 0,z); return z,tr
def quad(x,y,l):
    return ''.join(str(((x>>i)&1)|(((y>>i)&1)<<1)) for i in range(l-1,-1,-1))
def canopy(box):
    """tree heights in metres over a lon/lat box, web mercator cells: array, left, top, cell size; None where nothing is there"""
    M=Transformer.from_crs(4326,3857,always_xy=True); (a,c),(b,d)=[M.transform(box[i],box[i+1]) for i in(0,2)]; H=20037508.342789244; L=10; W=2*H/2**L; out=None
    for tx in range(int((a+H)//W),int((b+H)//W)+1):
        for ty in range(int((H-d)//W),int((H-c)//W)+1):
            try: r=rasterio.open(CHM.format(quad(tx,ty,L)))
            except rasterio.errors.RasterioIOError: continue
            with r:
                p=r.res[0]
                if out is None: nx,ny=int(np.ceil((b-a)/p)),int(np.ceil((d-c)/p)); out=np.zeros((ny,nx),'f4')
                B=r.bounds; x0,x1,y0,y1=max(a,B.left),min(b,B.right),max(c,B.bottom),min(d,B.top)
                if x1-x0<p or y1-y0<p: continue
                z=r.read(1,window=from_bounds(x0,y0,x1,y1,r.transform).round_offsets().round_lengths()); z=np.where(z==(r.nodata if r.nodata is not None else 255),0,z).astype('f4')
                i,j=int(round((x0-a)/p)),int(round((d-y1)/p)); h,w=min(z.shape[0],ny-j),min(z.shape[1],nx-i); out[j:j+h,i:i+w]=z[:h,:w]
    return None if out is None else (out,a,d,p)
