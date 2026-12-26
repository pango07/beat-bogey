# coordinates of every golf=hole node in the world: one pass over the node part of the planet file
import sys,struct,zlib,pickle,os,time,numpy as np
from osm_planet import rng,fields,SIZE
from nodes import dec,var
from multiprocessing import Pool
END=64743328886; CH=48<<20
if not os.path.exists('want.npy'):
    W=pickle.load(open('W.pkl','rb')); np.save('want.npy',np.array(sorted({i for w in W.values() for i in w[2]}),'i8')); del W
WANT=np.load('want.npy')
def ids_of(x):
    out=[]
    for f,v in fields(x):
        if f==2:
            for h,w in fields(v):
                if h==2:
                    for a,b in fields(w):
                        if a==1: out.append(np.cumsum(var(b)))
    return np.concatenate(out) if out else None
def one(a):
    o=f'n/{a//CH}.npz'
    if os.path.exists(o): return 0
    for t in range(6):
        try: b=rng(a,CH+(5<<20)); break
        except Exception as e:
            time.sleep(2*t+1)
            if t==5: raise
    i=b.find(b'\x0a\x07OSMData'); p=i-4; I=[];X=[];Y=[]
    while p+80<len(b) and p<CH:
        hl=struct.unpack('>I',b[p:p+4])[0]; h=dict(fields(b[p+4:p+4+hl])); e=p+4+hl+h[3]
        if e>len(b) or a+p>=END: break
        d=dict(fields(b[p+4+hl:e])); p=e; x=zlib.decompress(d[3]) if 3 in d else d[1]
        s=ids_of(x)
        if s is None: continue
        l,r=np.searchsorted(WANT,[s[0],s[-1]+1])
        if l==r or not np.isin(WANT[l:r],s).any(): continue
        D=dec(x); m=np.isin(D[0],WANT[l:r]); I.append(D[0][m]);X.append(D[1][m]);Y.append(D[2][m])
    c=lambda z:np.concatenate(z) if z else np.zeros(0); np.savez(o,i=c(I).astype('i8'),x=c(X),y=c(Y)); return sum(map(len,I))
if __name__=='__main__':
    os.makedirs('n',exist_ok=True); L=list(range(0,END,CH)); t=time.time(); k=0
    with Pool(int(sys.argv[1])) as p:
        for i,v in enumerate(p.imap_unordered(one,L)):
            k+=v
            if i%25==0: print(i,len(L),k,round(time.time()-t),flush=True)
    print('done',k,round(time.time()-t))
