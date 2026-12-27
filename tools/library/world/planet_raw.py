"""Pull single ways/nodes out of the public OSM planet file with range requests (no full download)."""
import requests,struct,zlib,os,re,sys,json,threading
from concurrent.futures import ThreadPoolExecutor
U='https://osm-pds.s3.amazonaws.com/2026/planet-261221.osm.pbf'; SIZE=96568245666
L=threading.local()
def rng(a,n):
    if not hasattr(L,'s'): L.s=requests.Session()
    for k in range(4):
        try:
            r=L.s.get(U,headers={'Range':f'bytes={a}-{min(a+n,SIZE)-1}'},timeout=60); r.raise_for_status(); return r.content
        except Exception as e: err=e
    raise err
def vi(b,p):
    r=s=0
    while True:
        c=b[p]; p+=1; r|=(c&127)<<s
        if c<128: return r,p
        s+=7
def fields(b):
    p=0;n=len(b)
    while p<n:
        t,p=vi(b,p); f,w=t>>3,t&7
        if w==0: v,p=vi(b,p)
        elif w==2: l,p=vi(b,p); v=b[p:p+l]; p+=l
        elif w==1: v=b[p:p+8];p+=8
        elif w==5: v=b[p:p+4];p+=4
        else: raise ValueError(w)
        yield f,v
def packed(b):
    o=[];p=0;n=len(b)
    while p<n: v,p=vi(b,p); o.append(v)
    return o
zz=lambda v:(v>>1)^-(v&1)
def delta(l):
    o=[];s=0
    for v in l: s+=zz(v); o.append(s)
    return o
def find(a):  # first blob boundary at/after a -> (offset,hdrlen,datasize)
    n=1<<18
    while True:
        b=rng(a,n); i=-1
        while True:
            i=b.find(b'\x0a\x07OSMData',i+1)
            if i<0: break
            if i>=4:
                hl=struct.unpack('>I',b[i-4:i])[0]
                if hl<64 and i+hl<=len(b):
                    h=dict(fields(b[i:i+hl]))
                    return a+i-4,hl,h[3]
        n*=4
        if n>1<<26: raise EOFError
def block(off,hl,ds):
    raw=rng(off+4+hl,ds); d=dict(fields(raw))
    return zlib.decompress(d[3]) if 3 in d else d[1]
def kind(b):  # (type, firstid)
    for f,v in fields(b):
        if f==2:
            for g,w in fields(v):
                if g==1: return 0,next(zz(x) for h,x in fields(w) if h==1)
                if g==2:
                    return 0,zz(vi(next(x for h,x in fields(w) if h==1),0)[0])
                if g==3: return 1,next(x for h,x in fields(w) if h==1)
                if g==4: return 2,next(x for h,x in fields(w) if h==1)
def locate(t,i,lo=0,hi=SIZE):  # offset of the last block starting at or before (t,i)
    best=None
    while hi-lo>400000:
        m=(lo+hi)//2
        o,h,d=find(m)
        k=kind(block(o,h,d))
        if k<=(t,i): lo=o+4+h+d; best=(o,h,d)
        else: hi=m
    return best[0]
def walk(off):
    while True:
        b=rng(off,1<<22); p=0
        while p+80<len(b):
            hl=struct.unpack('>I',b[p:p+4])[0]; h=dict(fields(b[p+4:p+4+hl])); ds=h[3]; e=p+4+hl+ds
            if e>len(b): break
            d=dict(fields(b[p+4+hl:e])); yield zlib.decompress(d[3]) if 3 in d else d[1]
            p=e
        off+=p
def strings(b):
    return [v for f,v in fields(next(v for f,v in fields(b) if f==1))]
def ways(b,pred):
    st=None
    for f,v in fields(b):
        if f==1: st=[x for _,x in fields(v)]
    for f,v in fields(b):
        if f!=2: continue
        for g,w in fields(v):
            if g!=3: continue
            d={}
            for h,x in fields(w): d.setdefault(h,x)
            tags={st[k].decode():st[q].decode('utf8','replace') for k,q in zip(packed(d.get(2,b'')),packed(d.get(3,b'')))}
            if pred(d[1],tags): yield d[1],tags,delta(packed(d.get(8,b'')))
def nodes(b,want):
    gran=100;lo=la=0;st=None
    for f,v in fields(b):
        if f==17: gran=v
        elif f==19: la=v
        elif f==20: lo=v
    for f,v in fields(b):
        if f!=2: continue
        for g,w in fields(v):
            if g==2:
                d=dict(fields(w)); ids=delta(packed(d[1]))
                if not (want & set(ids)): continue
                A=delta(packed(d[8]));O=delta(packed(d[9]))
                for i,a,o in zip(ids,A,O):
                    if i in want: yield i,(o*gran+lo)*1e-9,(a*gran+la)*1e-9
def way_range(a,z,pred):
    out=[]
    for b in walk(locate(1,a)):
        t,i=kind(b)
        if (t,i)>(1,z): break
        if t==1 and b'golf' in b: out+=[w for w in ways(b,pred)]
    return out
def node_coords(ids):
    ids=sorted(set(ids)); groups=[]
    for i in ids:
        if groups and i-groups[-1][-1]<60000: groups[-1].append(i)
        else: groups.append([i])
    def one(g):
        o={};w=set(g)
        for b in walk(locate(0,g[0])):
            if kind(b)>(0,g[-1]): break
            for i,x,y in nodes(b,w): o[i]=(x,y)
        return o
    r={}
    with ThreadPoolExecutor(16) as e:
        for o in e.map(one,groups): r.update(o)
    return r
