"""Every golf=hole line in the world, with coordinates, straight out of the OpenStreetMap planet file on S3.
holes.py OUT.pkl [WORKERS]   streams about 97 GB, keeps about 60 MB. Safe to stop and run again: finished pieces are kept in ./parts.
Two passes: the ways (tags and node numbers), then the nodes those ways use."""
import sys,os,struct,zlib,pickle,time,osmium,requests,threading,numpy as np
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import planet_raw as R
CH=64<<20; OUT=sys.argv[1] if len(sys.argv)>1 else 'holes.pkl'; NW=int(sys.argv[2]) if len(sys.argv)>2 else min(8,os.cpu_count()*2)
def pull(a,n):
    """one byte range over six connections"""
    from concurrent.futures import ThreadPoolExecutor
    global EX
    if 'EX' not in globals(): EX=ThreadPoolExecutor(6)
    k=12<<20; return b''.join(EX.map(lambda o:R.rng(o,min(k,a+n-o)),range(a,a+n,k)))
def head():
    b=R.rng(0,1<<16); hl=struct.unpack('>I',b[:4])[0]; h=dict(R.fields(b[4:4+hl])); return b[:4+hl+h[3]]
def blobs(a):
    """whole data blocks that start inside [a, a+CH)"""
    b=pull(a,min(CH+(3<<20),R.SIZE-a)); i=b.find(b'\x0a\x07OSMData'); p=s=i-4
    while p<CH and p+80<len(b):
        hl=struct.unpack('>I',b[p:p+4])[0]; h=dict(R.fields(b[p+4:p+4+hl])); e=p+4+hl+h[3]
        if e>len(b): break
        p=e
    return HEAD+b[s:p]
def ways(a):
    o=f'parts/w{a//CH}.pkl'
    if os.path.exists(o): return pickle.load(open(o,'rb'))
    fp=osmium.FileProcessor(osmium.io.FileBuffer(blobs(a),'pbf'),osmium.osm.WAY).with_filter(osmium.filter.TagFilter(('golf','hole')))
    r=[(w.id,dict((t.k,t.v) for t in w.tags),[n.ref for n in w.nodes],w.timestamp.isoformat()[:10]) for w in fp]
    pickle.dump(r,open(o,'wb')); return r
def nodes(a):
    """only blocks that hold a wanted node are unpacked in full; the rest are read just far enough to see their first number"""
    o=f'parts/n{a//CH}.pkl'
    if os.path.exists(o): return pickle.load(open(o,'rb'))
    b=memoryview(blobs(a)); p=len(HEAD); Q=[]
    while p<len(b):
        hl=struct.unpack('>I',b[p:p+4])[0]; h=dict(R.fields(bytes(b[p+4:p+4+hl]))); e=p+4+hl+h[3]; raw=b[p+4+hl:e]; q=0
        while 1:
            t,q=R.vi(raw,q)
            if t&7==0: _,q=R.vi(raw,q); continue
            l,q=R.vi(raw,q)
            if t>>3==3: break
            q+=l
        z=raw[q:q+l]; n=1<<16
        while 1:
            try: k=R.kind(zlib.decompressobj().decompress(z,n))
            except (IndexError,StopIteration,RuntimeError): k=None
            if k: break
            n*=8
        Q.append((k[1] if k[0]==0 else 1<<62,z)); p=e
    r=[]
    for j,(f,z) in enumerate(Q):
        lo=np.searchsorted(WANT,f); hi=np.searchsorted(WANT,Q[j+1][0]) if j+1<len(Q) else len(WANT)
        if f==1<<62 or lo==hi: continue
        D=dec(zlib.decompress(z)); w=WANT[lo:hi]; ix=np.minimum(np.searchsorted(D[0],w),len(D[0])-1); m=D[0][ix]==w; r+=[(int(i),round(float(x),7),round(float(y),7)) for i,x,y in zip(w[m],D[1][ix[m]],D[2][ix[m]])]
    pickle.dump(r,open(o,'wb')); return r
def var(b):
    a=np.frombuffer(b,'u1'); e=np.flatnonzero(a<128); s=np.r_[0,e[:-1]+1]; v=np.zeros(len(e),'u8'); n=e-s+1
    for k in range(int(n.max())): m=n>k; v[m]|=(a[s[m]+k].astype('u8')&np.uint64(127))<<np.uint64(7*k)
    return ((v>>np.uint64(1)).astype('i8'))^-((v&np.uint64(1)).astype('i8'))
def dec(x):
    g=100;lo=la=0;out=[]
    for f,v in R.fields(x):
        if f==17: g=v
        elif f==19: la=v
        elif f==20: lo=v
    for f,v in R.fields(x):
        if f!=2: continue
        for h,w in R.fields(v):
            if h==2: d=dict(R.fields(w)); out.append((np.cumsum(var(d[1])),(np.cumsum(var(d[9]))*g+lo)*1e-9,(np.cumsum(var(d[8]))*g+la)*1e-9))
    return [np.concatenate(z) for z in zip(*out)]
def init(h,w):   # every worker gets its own copy, so this also runs where processes don't share memory (macOS, Python 3.14)
    global HEAD,WANT; HEAD,WANT=h,w
def run(f,a,b):
    t=time.time(); L=list(range(a//CH*CH,b,CH)); r=[]
    with Pool(NW,init,(HEAD,WANT)) as p:
        for i,x in enumerate(p.imap_unordered(f,L)):
            r+=x
            if i%25==0: print(f.__name__,i,len(L),len(r),round(time.time()-t),flush=True)
    return r
if __name__=='__main__':
    os.makedirs('parts',exist_ok=True); HEAD=head(); WANT=None; w0,r0=R.locate(1,1),R.locate(2,1); print('ways from',w0,'to',r0,flush=True)
    W=pickle.load(open('ways.pkl','rb')) if os.path.exists('ways.pkl') else list({w[0]:w for w in run(ways,w0,r0)}.values()); pickle.dump(W,open('ways.pkl','wb')); WANT=np.array(sorted({n for w in W for n in w[2]})); print(len(W),'lines',len(WANT),'nodes',flush=True)
    N={i:(x,y) for i,x,y in run(nodes,0,w0)}
    pickle.dump([(i,t,[N.get(n) for n in ns],d) for i,t,ns,d in W],open(OUT,'wb')); print('done, nodes not found',len(WANT)-len(N)); [os.remove('parts/'+f) for f in os.listdir('parts')]
