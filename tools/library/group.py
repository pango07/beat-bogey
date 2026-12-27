# hole lines -> courses. Keeps a course only when the map itself settles which hole is which.
# A course that's only short of green outlines or pars is kept too, with what it lacks marked ("lite"), and the app tells the player.
import pickle,shapely,numpy as np,re,sys,pars
from collections import Counter,defaultdict
from shapely.strtree import STRtree
C=pickle.load(open('C.pkl','rb')); G=pickle.load(open('G.pkl','rb')); H=pickle.load(open('H.pkl','rb'))
L=[shapely.LineString(h[2]) for h in H]; M=shapely.points([l.interpolate(.5,True).coords[0] for l in L])
gr=[g for g in G if g['cls']=='green']; T=STRtree([g['g'] for g in gr])
CT=STRtree([c['g'] for c in C]); a,b=CT.query(M,predicate='within'); own={}
for i,j in zip(a,b):
    if i not in own or C[j]['g'].area<C[own[i]]['g'].area: own[i]=j
BY=defaultdict(list)
for i,j in own.items(): BY[j].append(i)
YD=.9144
def yards(l):
    c=np.array(l.coords); la=np.radians(c[:,1].mean()); d=np.diff(c,axis=0)*[111320*np.cos(la),110950]; return float(np.hypot(*d.T).sum()/YD)
def num(t,k):
    m=re.fullmatch(r'\W*(\d{1,2})\W*',t.get(k,'') or ''); return int(m[1]) if m else None
def ref(t):
    """(hole number, course label) out of refs people wrote like 'Green - 1', '3 - North', '1 - #2', 'B12', or names like 'White 1' and 'Hole 5'"""
    for v in(t.get('ref'),t.get('name')):
        v=(v or '').replace('`','').strip()
        if not v: continue
        m=re.fullmatch(r'\W*(\d{1,2})\W*',v)
        if m: return int(m[1]),''
        m=re.fullmatch(r'(\d{1,2})(?:st|nd|rd|th)?\s*[-–_/,: ]\s*(\D.*|#\s*\d+)',v) or re.fullmatch(r'(\d{1,2})([A-Za-z])',v)
        if m: n,l=m[1],m[2]
        else:
            m=re.fullmatch(r'(\D+?)[\s#:–-]*(\d{1,2})',v)
            if not m: continue
            n,l=m[2],m[1]
        l=re.sub(r'(?i)\b(hole|no|number|tee)\b\.?','',l).strip(' -–#:,.()_') if not re.fullmatch(r'#\s*\d+',l.strip()) else l.strip().replace('#','No. ').replace('  ',' '); return int(n),l if len(l)<40 else ''
    return None,''
# A line can sit just outside its course's outline. Hand it over only when it fills a number that course lacks.
near=[i for i in range(len(H)) if i not in own and ref(H[i][1])[0]]; k,j=CT.query_nearest(M[near],max_distance=9e-4) if near else ([],np.array([])); back=0
for i,j in sorted(zip([near[q] for q in k],j.tolist()),key=lambda x:C[x[1]]['g'].distance(M[x[0]])):
    if i in own or not BY.get(j) or ref(H[i][1])[0] in {ref(H[q][1])[0] for q in BY[j]}: continue
    own[i]=j; BY[j].append(i); back+=1
print(back,'lines taken back from just outside an outline')
def endgreen(l,p):
    k=T.query(p.buffer(1.5e-4),predicate='intersects')
    return min(k,key=lambda q:gr[q]['g'].distance(p)) if len(k) else None
TIGHT={3:(45,290),4:(190,560),5:(370,760),6:(560,900)}; WIDE={3:(40,330),4:(150,620),5:(325,820),6:(540,950)}
xy=lambda p,q:float(np.hypot(*((np.array(p)-q)*[111320*np.cos(np.radians(p[1])),110950])))
def ends(i):
    """the line pointed from tee to green, and its green"""
    l=L[i]; g=endgreen(l,shapely.Point(l.coords[-1]))
    if g is None:
        g=endgreen(l,shapely.Point(l.coords[0]))
        if g is not None: l=l.reverse()
    return l,g
def settle(R,ix):
    """A few holes with two lines, or one line with the wrong number: decide by the walk from the last green and to the next tee. None when it isn't clear."""
    by=defaultdict(list); [by[r].append(i) for r,i in zip(R,ix)]; n=9 if max(R)<=9 else 18
    if min(R)<1 or max(R)>n: return None
    if len(by)==n:   # every number is there, and one has a second line that stops short of any green: that one is a scrap
        for k,v in by.items():
            on=[i for i in v if ends(i)[1] is not None]
            if len(v)>1 and len(on)==1: by[k]=on
        ix=[i for v in by.values() for i in v]
        if len(ix)==n: return [(k,by[k][0]) for k in range(1,n+1)]
    miss=[k for k in range(1,n+1) if k not in by]; dup=[k for k in by if len(by[k])>1]
    if len(miss)>1 or (miss and (len(dup)!=1 or len(by[dup[0]])!=2)) or len(ix)>n+4 or not dup: return None
    walk=lambda k,i:sum(min(xy(ends(q)[0].coords[-1],ends(i)[0].coords[0]) for q in by[a]) if a in by else 0 for a in [k-1])+sum(min(xy(ends(i)[0].coords[-1],ends(q)[0].coords[0]) for q in by[a]) if a in by else 0 for a in [k+1])
    if miss:
        m,d=miss[0],dup[0]; a,b=by[d]; u,v=walk(m,a)+walk(d,b),walk(m,b)+walk(d,a)
        if abs(u-v)<150: return None
        by[m],by[d]=([a],[b]) if u<v else ([b],[a])
    else:
        for k in dup:
            if len({ends(i)[1] for i in by[k]})==1: by[k]=[max(by[k],key=lambda i:L[i].length)]; continue
            w=sorted((walk(k,i),i) for i in by[k])
            if w[1][0]-w[0][0]<150: return None
            by[k]=[w[0][1]]
    return [(k,by[k][0]) for k in range(1,n+1)]
def check(ix,lite=False):
    """list of reasons why these lines are not a course, and the holes"""
    bad=[]; R=[ref(H[i][1])[0] for i in ix]
    if None in R:
        rest=[(r,i) for r,i in zip(R,ix) if r is not None]; have={r for r,_ in rest}; none=[i for r,i in zip(R,ix) if r is None]
        if len(rest)-len(have)<=2 and have in(set(range(1,10)),set(range(1,19))): R,ix=[r for r,_ in rest],[i for _,i in rest]      # a practice hole or a second line
        elif len(none)==1 and len(rest)==len(have) and len(rest) in(8,17) and have<=set(range(1,len(rest)+2)):
            m=(set(range(1,len(rest)+2))-have).pop(); p={r:ends(i)[0] for r,i in rest}; l=ends(none[0])[0]   # the one line without a number is the one number without a line
            if (m-1 in p and xy(p[m-1].coords[-1],l.coords[0])>400) or (m+1 in p and xy(l.coords[-1],p[m+1].coords[0])>400): return ['a hole has no number'],None
            R,ix=[r for r,_ in rest]+[m],[i for _,i in rest]+none
        else: return ['a hole has no number'],None
    n=len(ix)
    P=sorted(zip(R,ix))
    if sorted(R)!=list(range(1,n+1)) or n not in(9,18):
        P=settle(R,ix)
        if P is None:
            if sorted(R)==list(range(10,19)): return ['back nine alone'],None
            d=[k for k,v in Counter(R).items() if v>1]; return ['two holes share a number' if d else f'{n} holes numbered'],None
        n=len(P)
    ho=[]; odd=0; off=0; none=[r for r,i in P if num(H[i][1],'par') is None]
    for r,i in P:
        t=H[i][1]; l,g=ends(i)
        if g is None and not lite: bad.append('no green drawn'); continue
        p=num(t,'par'); y=yards(l); guess=False
        if p is None and len(none)<=2: p=3 if y<215 else 4 if 300<y<430 else 5 if 500<y<650 else None; guess=True   # one or two missing, and the length leaves no doubt
        if p is None and lite and 40<=y<=820: p=3 if y<=235 else 4 if y<=465 else 5; guess='weak'   # a first idea, settled below. Shown as a guess until the player reads the card
        if lite and p and not guess and 40<=y<=820 and not WIDE.get(p,(0,0))[0]<=y<=WIDE.get(p,(0,0))[1]: p=3 if y<=235 else 4 if y<=465 else 5; guess='weak'; off+=1   # a slip in the map's par, like the stroke index typed there
        if p is None: bad.append('par missing')
        elif not WIDE.get(p,(0,0))[0]<=y<=WIDE.get(p,(0,0))[1]: bad.append('length does not fit the par')
        elif not TIGHT[p][0]<=y<=TIGHT[p][1]:
            odd+=1
            if lite: guess=guess or 'odd'
        ho.append(dict(n=r,par=p,guess=guess,si=num(t,'handicap') or num(t,'handicap:men'),y=y,line=np.array(l.coords),way=H[i][0],green=None if g is None else int(g)))
    for k,h in enumerate(ho):   # no green to say which end is which: turn it round only when the walk clearly says so
        if h['green'] is None:
            a,b=(ho[k-1]['line'][-1] if k else None),(ho[k+1]['line'][0] if k+1<len(ho) else None); w=lambda s,e:(xy(a,s) if a is not None else 0)+(xy(e,b) if b is not None else 0)
            if w(h['line'][-1],h['line'][0])+150<w(h['line'][0],h['line'][-1]): h['line']=h['line'][::-1]
    free=[h for h in ho if h['guess']=='weak']
    if free and len(ho) in(9,18):
        for h,p in zip(ho,pars.guess([h['y'] for h in ho],[None if h['guess']=='weak' else h['par'] for h in ho])): h['par']=p
    if odd>(6 if lite else 2) or off>4: bad.append('length does not fit the par')
    for h in ho:   # one or two like this are normal. More, and those pars are shown as a guess
        if h['guess']=='odd': h['guess']='weak' if odd>2 else False
    if not bad:
        gs=Counter(h['green'] for h in ho if h['green'] is not None) or Counter([0])
        if max(gs.values())>1:   # fine for a double green, or nine greens played twice
            twice=all(ho[k]['green']==ho[k+9]['green'] for k in range(9)) if n==18 else False
            for g,k in gs.items():
                e=[h['line'][-1] for h in ho if h['green']==g]
                if k>2 or (k==2 and not twice and xy(e[0],e[1])<14): bad.append('two holes share a green'); break
        w=[xy(a['line'][-1],b['line'][0]) for a,b in zip(ho,ho[1:])]
        if sorted(w)[len(w)//2]>220 or sum(x>700 for x in w)>2: bad.append('hole order looks wrong')
        si=[h['si'] for h in ho]
        if sorted(x or 0 for x in si) not in (list(range(1,n+1)),list(range(1,2*n,2)),list(range(2,2*n+1,2))):
            for h in ho: h['si']=None
    return sorted(set(bad)),ho
def part(ix):
    """Lines of one outline that hold two or three unnamed courses: follow the walk from each green to the next tee. [(label, lines)] or None when a step isn't clear."""
    from itertools import permutations
    R=[ref(H[i][1])[0] for i in ix]
    if None in R: return None
    by=defaultdict(list); [by[r].append(i) for r,i in zip(R,ix)]; k=len(by.get(1,())); top=max(R); n=9 if top==9 else 18
    if top in(27,36) and len(by)==len(ix)==top: return [('1 to 18',[by[r][0] for r in range(1,19)]),(f'19 to {top}',[by[r][0] for r in range(19,top+1)])]
    if k not in(2,3) or top not in(9,18) or any(len(by.get(r,()))!=k for r in range(1,10)): return None
    two=top==9 or all(len(by.get(r,()))==k for r in range(1,19)); one=not two and all(len(by.get(r,()))==1 for r in range(10,19))
    if not(two or one): return None
    E={i:ends(i)[0].coords for i in ix}; ch=[[i] for i in by[1]]
    def step(r):
        w=sorted((sum(xy(E[c[-1]][-1],E[i][0]) for c,i in zip(ch,p)),p) for p in permutations(by[r]))
        if w[1][0]-w[0][0]<120: return False
        [c.append(i) for c,i in zip(ch,w[0][1])]; return True
    for r in range(2,(n if two else 9)+1):
        if not step(r): return None
    if one:
        w=sorted((xy(E[c[-1]][-1],E[by[10][0]][0]),j) for j,c in enumerate(ch))
        if w[1][0]-w[0][0]<120: return None
        ch[w[0][1]]+=[by[r][0] for r in range(10,19)]
    M=[np.mean([np.mean(E[i],0) for i in c],0) for c in ch]; dx,dy=np.ptp([m[0] for m in M])*92,np.ptp([m[1] for m in M])*111; ax=0 if dx>dy else 1; o=np.argsort([m[ax] for m in M]); W=[['western','eastern'],['southern','northern']][ax]; W=W if k==2 else [W[0],'middle',W[1]]
    return [(f'{W[list(o).index(j)]} {len(c)}',c) for j,c in enumerate(ch)]
def cname_(t): return t.get('golf:course:name') or t.get('course:name') or t.get('golf:course') or t.get('course') or ''
cname=lambda t:cname_(t) or ref(t)[1]
OUT=[];WHY=Counter()
gc=Counter(); 
ga,gb=CT.query([g['g'].centroid for g in gr],predicate='within')
for j in gb: gc[j]+=1
for j,c in enumerate(C):
    ix=BY.get(j,[]); c['greens']=gc[j]
    if c['g'].area*111000*92500<40000 and not ix: continue
    if not ix: OUT.append(dict(c=j,sub='',why=['no hole lines drawn'],holes=None)); continue
    g=defaultdict(list)
    for i in ix: g[cname(H[i][1])].append(i)
    if len(g)>1 and '' in g and len(ix) in(9,18): g={'':ix}
    whole=(set(range(1,10)),set(range(1,19))); nums=lambda I:{ref(H[i][1])[0] for i in I}-{None}
    if len(g)>1 and len(ix)-len(nums(ix))<=2 and nums(ix) in whole and not any(nums(I) in whole for I in g.values()): g={'':ix}   # one round, with a stray label on a hole or two
    if len(g)==1 and not all('fixed' in H[i][1] for i in ix): g={'':ix}
    for sub,I in g.items():
        bad,ho=check(I); q=part(I) if bad in(['two holes share a number'],['27 holes numbered'],['36 holes numbered']) else None
        for lab,K in q or [('',I)]:
            if q: 
                if lab.startswith('19'):
                    for i in K: H[i]=(H[i][0],{**H[i][1],'ref':str(ref(H[i][1])[0]-18)},H[i][2])
                bad,ho=check(K)
            strict=bad; b2,h2=check(K,True) if bad else (bad,ho)
            OUT.append(dict(c=j,sub=', '.join(x for x in(sub,lab) if x),why=strict,holes=None if b2 else h2,lite=bool(bad),still=b2,n=len(K)))
for o in OUT: WHY[tuple(o['why'])]+=1
print(len(H),'lines in the US,',len(own),'on a course;',len(OUT),'course entries;',sum(1 for o in OUT if o['holes'] and not o.get('lite')),'pass,',sum(1 for o in OUT if o['holes'] and o.get('lite')),'more with less')
for k,v in WHY.most_common(30): print(v,k)
print('with less, by what the map lacks:',Counter(tuple(o['why']) for o in OUT if o['holes'] and o.get('lite')).most_common(12)); print('still out:',Counter(tuple(o['still']) for o in OUT if not o['holes'] and o.get('still')).most_common(25))
pickle.dump(OUT,open('OUT.pkl','wb'),4)
ok=[o for o in OUT if o['holes']]; print('with index',sum(all(h['si'] for h in o['holes']) for o in ok),'18 holes',sum(len(o['holes'])==18 for o in ok)); print(Counter(C[o['c']].get('st') for o in ok).most_common(55))
