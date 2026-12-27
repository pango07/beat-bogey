"""Guess the pars the map doesn't have, from the lengths. Each length says how likely a 3, a 4 or a 5 is, and a course that long usually has so many 3s and so many 5s.
guess(yards, known) -> pars. known has the map's par where there is one, or None.
pars.py AREA   learns pars.json from the courses in AREA/OUT.pkl whose pars are all known, half to learn from and half to test on.
On the US: 96 of 100 right. Cutting at fixed lengths gets 94."""
import sys,os,json,math,collections
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'pars.json'); D=None
size=lambda ys:f'{len(ys)} {min(8,int(sum(ys)/len(ys)//40))}'   # 9 or 18, and how long the holes are on average
def guess(ys,known=None):
    global D
    if D is None: D=json.load(open(F))
    known=known or [None]*len(ys); C=D['mix'].get(size(ys),{}); T=sum(C.values()); S={(0,0):(0.,[])}
    for y,k in zip(ys,known):
        N={}
        for (a,b),(s,l) in S.items():
            for p in ((k,) if k else (3,4,5)):
                q=(a+(p==3),b+(p>4)); v=s+(0 if k else D['odds'][str(p)][min(179,int(y//5))])
                if q not in N or v>N[q][0]: N[q]=(v,l+[p])
        S=N
    return max(S.items(),key=lambda x:x[1][0]+math.log((C.get(f'{x[0][0]} {x[0][1]}',0)+.05)/(T+5)))[1][1]
def learn(O):
    import numpy as np; from scipy.stats import gaussian_kde
    Y=np.array([y for o in O for y,_ in o]); P=np.array([p for o in O for _,p in o]); g=np.arange(2.5,900,5); L={p:gaussian_kde(Y[P==p],bw_method=.15)(g)*(P==p).mean() for p in(3,4,5)}; S=sum(L.values())+1e-9; C=collections.defaultdict(collections.Counter)
    for o in O: c=collections.Counter(p for _,p in o); C[size([y for y,_ in o])][f'{c[3]} {c[5]}']+=1
    return dict(odds={str(p):[round(float(v),2) for v in np.log(L[p]/S+1e-6)] for p in L},mix={k:dict(sorted(v.items())) for k,v in sorted(C.items())})
if __name__=='__main__':
    import pickle,random
    O=[[(h['y'],h['par']) for h in o['holes']] for o in pickle.load(open(sys.argv[1]+'/OUT.pkl','rb')) if o['holes'] and not o['why'] and not any(h['guess'] for h in o['holes']) and all(h['par']<6 for h in o['holes'])]
    random.seed(1); random.shuffle(O); D=learn(O[::2]); T=random.sample(O[1::2],min(2000,len(O)//2)); hit=sum(a==b for o in T for a,(_,b) in zip(guess([y for y,_ in o]),o)); print(len(O),'courses;',round(100*hit/sum(map(len,T)),1),'of 100 pars right on courses it never saw')
    json.dump(D,open(F,'w'),separators=(',',':'))
