"""Tee colors that OpenStreetMap's volunteers entered (tee=white), put on the course files' tee boxes.
tees.py FOLDER... OUT   reads land_use.parquet (from pull.py) in the working folder and every course file in each FOLDER,
like public/library and public/courses, and writes OUT, public/tees.json. The format is in docs/COURSE_FORMAT.md."""
import sys,json,glob,os,re,math,collections,pyarrow.parquet as pq,pyarrow.compute as pc,shapely
*folders,out=sys.argv[1:]; OURS=('Black','Blue','White','Red','Gold','Green'); WORDS=set('black blue white red gold golden yellow green silver orange purple bronze copper maroon teal grey gray brown pink tan burgundy'.split()); PLAIN={'tee','tees','box','teebox','and'}
def colors(tags,name):
    for v,strict in((tags.get('tee'),0),(tags.get('colour') or tags.get('color'),0),(name,1)): # a name counts only when it's nothing but colors, like "White Tee"
        w=[x for x in re.split('[^a-z]+',(v or '').lower()) if x]; c=[x for x in w if x in WORDS]
        if c and not(strict and set(w)-WORDS-PLAIN): return set(c)
    return set()
t=pq.read_table('land_use.parquet',columns=['class','geometry','source_tags','names']); P=[]; K=[]
for r in t.filter(pc.equal(t['class'],'tee')).to_pylist():
    c=colors(dict(r['source_tags'] or []),(r['names'] or {}).get('primary'))
    if c: q=shapely.from_wkb(r['geometry']).centroid; P.append((q.x,q.y)); K.append(c)
T=shapely.STRtree(shapely.points(P)); rows={}; n=collections.Counter()
for f in sorted(f for d in folders for f in glob.glob(d+'/*.json')):
    d=json.load(open(f)); d=d.get('course',d) if isinstance(d,dict) else {}
    if d.get('format')!='golfpack/1': continue
    o=d['origin']; H=d['holes']; by=collections.defaultdict(lambda:[None]*len(H)); n['courses']+=1
    for j,h in enumerate(H):
        end=h['green']['center']; got=collections.defaultdict(list)
        for i,b in enumerate(h['tees'][:36]):
            x,y=o['lon']+b['c'][0]/o['mPerDegLon'],o['lat']+b['c'][1]/o['mPerDegLat']
            hit=[k for k in T.query(shapely.Point(x,y).buffer(4e-5)) if math.hypot((P[k][0]-x)*o['mPerDegLon'],(P[k][1]-y)*o['mPerDegLat'])<2] # the same outline, so the same middle
            for c in (K[hit[0]] if hit else ()): got[{'yellow':'yellow','golden':'gold'}.get(c,c)].append((math.dist(b['c'],end),i))
        for c,L in got.items(): m=sum(q[0] for q in L)/len(L); by[c][j]=min(L,key=lambda q:abs(q[0]-m))[1]
    if 'yellow' in by and 'gold' not in by: by['gold']=by.pop('yellow') # the wiki's word for it
    keep={c:''.join('-' if v is None else '0123456789abcdefghijklmnopqrstuvwxyz'[v] for v in by[c.lower()]) for c in OURS if c.lower() in by and sum(v is not None for v in by[c.lower()])*3>=2*len(H)}
    if keep: rows[d['id']]=dict(boxes=''.join('0123456789abcdefghijklmnopqrstuvwxyz'[min(35,len(h['tees']))] for h in H),**keep); n.update(list(keep))
with open(out,'w') as f: f.write('{"format":"golftees/1","courses":{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in sorted(rows.items()))+'\n}}\n')
print(len(P),'tees with a color,',len(rows),'courses',dict(n),os.path.getsize(out)//1024,'KB')
