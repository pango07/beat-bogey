"""Every golf=hole line in the world, out of the ways in the OpenStreetMap planet file. Writes scan/*.pkl, then W.pkl. Needs w.so, built from w.c."""
import sys,struct,zlib,pickle,os,time,glob
from osm_planet import *
from multiprocessing import Pool
CH=48<<20
import ctypes
LIB=ctypes.CDLL('./w.so'); LIB.find.argtypes=[ctypes.c_char_p,ctypes.c_size_t,ctypes.c_uint64,ctypes.c_uint64,ctypes.c_void_p,ctypes.c_int]; BUF=(ctypes.c_int64*20000)()
def holes_in(b):
    out=[]
    if b.find(b'\x0a\x04golf')<0 or b.find(b'\x0a\x04hole')<0: return out
    st=next([x for _,x in fields(v)] for f,v in fields(b) if f==1)
    if b'golf' not in st or b'hole' not in st: return out
    n=LIB.find(b,len(b),st.index(b'golf'),st.index(b'hole'),BUF,10000)
    for i in range(n):
        w=b[BUF[2*i]:BUF[2*i]+BUF[2*i+1]]; d={}
        for h,x in fields(w): d.setdefault(h,x)
        inf=dict(fields(d[4])) if 4 in d else {}
        out.append((d[1],{st[k].decode():st[q].decode('utf8','replace') for k,q in zip(packed(d[2]),packed(d[3]))},delta(packed(d[8])),inf.get(3)))
    return out
def one(a):
    o=f'scan/{a//CH}.pkl'
    if os.path.exists(o): return 0
    n=min(CH+(4<<20),SIZE-a); b=rng(a,n); i=b.find(b'\x0a\x07OSMData'); p=i-4; out=[]; first=None
    # make sure p is a real blob start
    while p+80<len(b) and p<CH:
        hl=struct.unpack('>I',b[p:p+4])[0]; h=dict(fields(b[p+4:p+4+hl])); e=p+4+hl+h[3]
        if e>len(b): break
        d=dict(fields(b[p+4+hl:e])); x=zlib.decompress(d[3]) if 3 in d else d[1]
        if first is None: first=kind(x)
        if b'\x0a\x04golf' in x: out+=holes_in(x)
        p=e
    pickle.dump((first,out),open(o,'wb')); return len(out)
if __name__=='__main__':
    os.makedirs('scan',exist_ok=True); s=locate(1,1); r=locate(2,1); print('ways',s,r,(r-s)/1e9,flush=True); t=time.time(); tot=0
    with Pool(14) as p:
        L=list(range(s//CH*CH,r+CH,CH))
        for i,k in enumerate(p.imap_unordered(one,L)):
            tot+=k
            if i%40==0: print(i,len(L),tot,round(time.time()-t),flush=True)
    W={w[0]:w for f in glob.glob('scan/*.pkl') for w in pickle.load(open(f,'rb'))[1]}; pickle.dump(W,open('W.pkl','wb'),4); print('done',tot,len(W),'lines')
