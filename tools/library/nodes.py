"""Look up many OSM nodes in the planet file at once: a shared index of block starts, then a few probes per block."""
import sys,struct,zlib,pickle,os,bisect,time
import numpy as np
from osm_planet import rng,fields,kind,SIZE,zz,vi
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
END=64743328886; STEP=64<<20
def at(a,n=1<<17):
    """(offset, next, first id, raw) of the first data block at or after a"""
    while 1:
        b=rng(a,n); i=b.find(b'\x0a\x07OSMData')
        while i>=0:
            if i>=4:
                hl=struct.unpack('>I',b[i-4:i])[0]
                if hl<64:
                    h=dict(fields(b[i:i+hl])); e=i+hl+h[3]
                    if e<=len(b):
                        d=dict(fields(b[i+hl:e])); x=zlib.decompress(d[3]); return a+i-4,a+e,kind(x),x
                    break
            i=b.find(b'\x0a\x07OSMData',i+1)
        n*=2
def blob(d):
    p=0
    while 1:
        t,p=vi(d,p); l,p=vi(d,p)
        if t==26: return p
        if t&7==2: p+=l
def pr(a):
    n=1<<18; b=b''; 
    while 1:
        b+=rng(a+len(b),n); i=b.find(b'\x0a\x07OSMData')
        if i>=4 and len(b)>i+60000:
            hl=struct.unpack('>I',b[i-4:i])[0]; d=b[i+hl:i+hl+60000]
            j=blob(d); x=zlib.decompressobj().decompress(d[j:],1<<20); break
    try: k=kind(x)
    except (IndexError,StopIteration): k=None
    if k is None: _,_,k,_=at(a+i-4,1<<21)
    return a+i-4,(k[1] if k[0]==0 else 1<<62)
EX={}
def th(f,l,n=10):
    k=(os.getpid(),); EX.setdefault(k,None)
    if EX[k] is None: EX[k]=ThreadPoolExecutor(n)
    return list(EX[k].map(f,l))
def idx_(l): return th(pr,l)
def index():
    if os.path.exists('nidx.pkl'): return pickle.load(open('nidx.pkl','rb'))
    L=list(range(0,END,STEP)); 
    with Pool(6) as p: r=[x for y in p.imap(idx_,[L[i::64] for i in range(64)]) for x in y]
    r=sorted(set(r)); pickle.dump(r,open('nidx.pkl','wb')); return r
def var(b):
    a=np.frombuffer(b,'u1'); e=np.flatnonzero(a<128); s=np.r_[0,e[:-1]+1]; v=np.zeros(len(e),'u8'); n=e-s+1
    for k in range(int(n.max())): m=n>k; v[m]|=(a[s[m]+k].astype('u8')&np.uint64(127))<<np.uint64(7*k)
    return ((v>>np.uint64(1)).astype('i8'))^-((v&np.uint64(1)).astype('i8'))
def dec(x):
    g=100;lo=la=0;out=[]
    for f,v in fields(x):
        if f==17: g=v
        elif f==19: la=v
        elif f==20: lo=v
    for f,v in fields(x):
        if f!=2: continue
        for h,w in fields(v):
            if h==2: d=dict(fields(w)); out.append((np.cumsum(var(d[1])),(np.cumsum(var(d[9]))*g+lo)*1e-9,(np.cumsum(var(d[8]))*g+la)*1e-9))
    return [np.concatenate(z) for z in zip(*out)] if out else None
def seek(a):
    ids,lo,li,hi=a; w=ids[0]; a0,i0,a1,i1=lo,li[0],hi,li[1]; D=None
    for t in range(60):
        gap=a1-a0; m=a0 if gap<3<<20 or t>14 else int(a0+gap*max(0,min(.97,(w-i0)/max(1,i1-i0)))-(1<<20)); m=max(a0,m)
        o,e,k,x=at(m,1<<21); f=k[1] if k[0]==0 else 1<<62
        if f>w:
            if m<=a0: return None
            a1,i1=m,f; continue
        D=dec(x)
        if D[0][-1]>=w: break
        a0,i0=e,int(D[0][-1]); D=None
    if D is None: return None
    I=D[0]; p=np.searchsorted(I,ids); g={}
    for q,j in zip(ids,p):
        if j<len(I) and I[j]==q: g[q]=(float(D[1][j]),float(D[2][j]))
    return g,int(I[-1])
def job(l):
    def one(a):
        ids,lo,li,hi=a; r={}
        while ids:
            z=seek((ids,lo,li,hi))
            if not z: ids=ids[1:]; continue
            g,last=z; r.update(g); ids=[q for q in ids if q>last]
        return r
    r={}
    for x in th(one,l): r.update(x)
    return r
def lookup(ids):
    ix=index(); S=[k for _,k in ix]; G={}
    for q in sorted(set(ids)): G.setdefault(bisect.bisect_right(S,q)-1,[]).append(q)
    J=[]
    for g,l in G.items():
        cur=[l[0]]
        for q in l[1:]:
            if q-cur[-1]>50000: J.append((cur,g)); cur=[]
            cur.append(q)
        J.append((cur,g))
    J=[(c,ix[g][0],(ix[g][1],ix[min(g+1,len(ix)-1)][1]),ix[min(g+1,len(ix)-1)][0]+1) for c,g in J]; r={}
    with Pool(6) as p:
        for x in p.imap_unordered(job,[J[i::max(1,min(64,len(J)))] for i in range(max(1,min(64,len(J))))]): r.update(x)
    return r
if __name__=='__main__':
    t=time.time(); i=index(); print(len(i),i[:2],i[-1],time.time()-t); assert all(a[1]<=b[1] for a,b in zip(i,i[1:]))
    H=pickle.load(open('../holes.pkl','rb')); print(H[0][:2])
