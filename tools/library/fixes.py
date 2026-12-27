"""Bring in what agents found out about single courses. Run in an area folder, after area.py and before fill.py and group.py.
fixes.py FIXES_DIR     one FIXES_DIR/<osm id>.json a course:
{"id":"w133950867", "by":"agent name", "sources":["https://club.example/scorecard"], "why_sure":"one sentence",
 "course":"North",       only where one property has several courses: the name on the map's hole lines (golf:course:name)
 "card":{"tees":{"Blue":[18 yards],"White":[...]}, "total_par":72},
 "holes":[{"n":1,"par":4,"si":7,"way":123456,                 the hole's line on the map, when it has one
           "line":[[lon,lat],...], "green":"w987"  }]}        or a line you drew, tee first, and the map's green it ends on
           "outline":[[lon,lat],...], "imagery":"NAIP 2023"    only when the map lacks the green: trace it, and say from what
A fix that fails a check is left out and listed in fixes.bad.json. Nothing here is ever written to OpenStreetMap."""
import sys,os,json,glob,math,pickle,re,numpy as np,shapely
from shapely.geometry import LineString,Point
C={c['rid']:c for c in pickle.load(open('C.pkl','rb'))}; G=pickle.load(open('G.pkl','rb')); H=pickle.load(open('H.pkl','rb')); H=[h for h in H if h[0]>-1000000]; at={h[0]:k for k,h in enumerate(H)}; green={g['rid']:g['g'] for g in G if g['cls']=='green'}; bad={}; ok=0; drawn=-1000001; src={}
cname=lambda t:t.get('golf:course:name') or t.get('course:name') or t.get('golf:course') or t.get('course') or ''
def yards(p): p=np.array(p); d=np.diff(p,axis=0)*[111320*math.cos(math.radians(p[:,1].mean())),110950]; return float(np.hypot(*d.T).sum()/.9144)
for f in sorted(glob.glob(sys.argv[1]+'/*.json')):
    x=json.load(open(f)); why=[]; hs=sorted(x['holes'],key=lambda h:h['n']); N=len(hs); T=x.get('card',{}).get('tees',{}); out=0; put=[]
    if x['id'] not in C: continue   # another area's course
    if not x.get('sources') or not x.get('why_sure'): why.append('no source, or no reason given')
    if [h['n'] for h in hs]!=list(range(1,N+1)) or N not in(9,18): why.append(f'{N} holes, not 1 to 9 or 1 to 18')
    if any(h.get('par') not in(3,4,5,6) for h in hs): why.append('a par is missing')
    elif x.get('card',{}).get('total_par') not in(None,sum(h['par'] for h in hs)): why.append(f"pars add up to {sum(h['par'] for h in hs)}, the card says {x['card']['total_par']}")
    si=[h.get('si') for h in hs]
    if any(si) and len(set(si))!=N: why.append('stroke indexes repeat or are missing: leave them all out or fix them')
    if any(len(v)!=N for v in T.values()): why.append('a tee has the wrong number of yardages')
    seen=set(); new=[]
    for h in hs if not why else []:
        if h.get('outline'):   # a green the map lacks
            g=shapely.make_valid(shapely.Polygon(h['outline'])); m2=g.area*111320*math.cos(math.radians(g.centroid.y))*110950
            if not h.get('imagery') or g.geom_type!='Polygon' or not 120<=m2<=1500: why.append(f"hole {h['n']}: a drawn green needs its picture source and 120 to 1,500 square metres, not {m2:.0f}"); continue
            e=Point(H[at[h['way']]][2][-1]) if h.get('way') in at else Point(h['line'][-1])
            if g.distance(e)>1.5e-4: why.append(f"hole {h['n']}: the drawn green isn't where the hole ends"); continue
            h['green']=f"drawn-{x['id']}-{h['n']}"; green[h['green']]=g; new.append(dict(cls='green',g=g,tags={'drawn':h['imagery']},name=None,rid=h['green'],ds='drawn'))
        if h.get('way'):
            if h['way'] not in at: why.append(f"hole {h['n']}: no such line on the map"); continue
            i,t,p=H[at[h['way']]]
        else:
            g=green.get(h.get('green'))
            if g is None or len(h.get('line',[]))<2: why.append(f"hole {h['n']}: needs a line and a green that's on the map"); continue
            c=g.representative_point(); p=np.array(h['line'][:-1]+[[c.x,c.y]],float); i=None
            if Point(h['line'][-1]).distance(g)>3e-4: why.append(f"hole {h['n']}: the line stops short of its green"); continue
            if not C[x['id']]['g'].buffer(6e-4).contains(LineString(p)): why.append(f"hole {h['n']}: the line leaves the course")
        k=h.get('way') or h['green']
        if k in seen: why.append(f"hole {h['n']}: used twice")
        seen.add(k); y=yards(p); Y=[v[h['n']-1] for v in T.values()]
        if Y and not min(Y)-30<=y<=max(Y)+40: out+=1   # 1 of 630 hand-checked holes falls outside this
        put.append((i,h,p))
    if out>1: why.append(f'{out} holes are far from the card\'s length, so the order or the card is wrong')
    if not T and any(not h.get('way') for h in hs): why.append('numbering needs a card with yardages to be checked against')
    if why: bad[x['id']]=why; continue
    G=[g for g in G if g['rid'] not in {n['rid'] for n in new}]+new
    # the fix is the whole round: other lines of the same round on this property give way to it
    use={i for i,_,_ in put}; area=C[x['id']]['g'].buffer(6e-4); one=len({cname(t) for _,t,p in H if area.contains(Point(p[len(p)//2]))})==1
    H=[h for h in H if h[0] in use or not area.contains(LineString(h[2]).interpolate(.5,normalized=True)) or not (one or cname(h[1])==x.get('course',''))]; at={h[0]:k for k,h in enumerate(H)}
    for i,h,p in put:
        t=dict(golf='hole',ref=str(h['n']),par=str(h['par']),fixed='1',**({'golf:course:name':x['course']} if x.get('course') else {}),**({'handicap':str(h['si'])} if h.get('si') else {})); src[str(drawn if i is None else i)]=x['sources']
        if i is None: H.append((drawn,t,p)); drawn-=1
        else: H[at[i]]=(i,{**{a:b for a,b in H[at[i]][1].items() if a not in('ref','par','handicap')},**t},p)
    ok+=1
pickle.dump(H,open('H.pkl','wb')); pickle.dump(G,open('G.pkl','wb'),4); json.dump(src,open('fixed.json','w')); json.dump(bad,open('fixes.bad.json','w'),indent=1); print(ok,'fixes used,',len(bad),'refused'); [print(' ',k,v) for k,v in bad.items()]
