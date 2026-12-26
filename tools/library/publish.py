"""Turn finished builds into what the app downloads: one file a course, the catalog, and the list of courses that aren't ready.
publish.py LIB PUBLIC [--states CA,NV]   LIB is run.py's OUT (with OUT.jsonl beside it); PUBLIC is the app's public folder."""
import sys,json,os,pickle,gzip,hashlib,collections
lib,pub=sys.argv[1:3]; st=set(sys.argv[4].split(',')) if len(sys.argv)>4 else None; out=pub+'/library/'; os.makedirs(out,exist_ok=True); work=os.path.dirname(os.path.abspath(lib))
R={}
for l in open(lib.rstrip('/')+'.jsonl'): d=json.loads(l); R[d['id']]=d
NAMES=json.load(open(work+'/names.json')); FAULT=json.load(open(lib.rstrip('/')+'.bad.json')); rows=[]; keep={'catalog.json','waiting.json'}
for i,d in sorted(R.items()):
    if 'row' in d and st and d['row'][2][-2:] not in st: continue
    if 'row' in d and i not in FAULT: raise SystemExit('run check.mjs first: '+i)
    if 'row' in d and FAULT[i]: d.clear(); d.update(why='check'); continue
    if 'row' not in d: continue
    c=json.load(open(f'{lib}/{i}.json')); c['name']=d['row'][1]=NAMES.get(i,c['name'])
    s='{"course":%s,"ground":%s,"trees":%s}'%(json.dumps(c,separators=(',',':'),ensure_ascii=False),*(open(f'{lib}/{i}{n}.json').read() for n in('-ground','-trees'))); b=s.encode(); row=d['row'][:]; row[8]=round(len(gzip.compress(b,6))/1024); row[9]=hashlib.sha256(b).hexdigest()[:8]
    p=out+i+'.json'; keep.add(i+'.json')
    if not os.path.exists(p) or open(p,'rb').read()!=b: open(p,'wb').write(b)
    rows.append(row)
for f in os.listdir(out):
    if f not in keep: os.remove(out+f)
line=lambda L:'[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in L)+'\n]'
open(out+'catalog.json','w').write('{"format":"golflibrary/1","base":"","courses":'+line(rows)+'}\n')
# the rest: every other named course outline, with the first thing that's missing
C=pickle.load(open(work+'/C.pkl','rb')); O=pickle.load(open(work+'/OUT.pkl','rb')); reg=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/ids.json')); own=json.load(open(pub+'/courses/index.json')); got={r[0] for r in rows}; W=[]; seen=set(); import shapely; PT=shapely.STRtree(shapely.points([r[4] for r in rows],[r[3] for r in rows]))
def why(w,note=None):
    w=' '.join(w)
    if 'drawn' in w and 'hole lines' in w: return 'holes'
    if 'green' in w: return 'greens'
    if 'number' in w or 'nine alone' in w: return 'numbers'
    if 'par missing' in w: return 'par'
    return 'check'
by=collections.defaultdict(list); [by[o['c']].append(o) for o in O]
for j,L in by.items():
    c=C[j]
    if not c['name'] or not c.get('st') or (st and c['st'] not in st): continue
    if any(reg.get(f"{c['rid']}|{o['sub']}") in got for o in L): continue
    y,x=c['g'].centroid.y,c['g'].centroid.x
    if any(abs(y-q['lat'])<.007 and abs(x-q['lon'])<.008 for q in own): continue
    if len(PT.query(c['g'],predicate='intersects')): continue   # its courses are in the library under their own names
    if c['g'].area*111000*92500<60000: continue   # pitch and putts, ranges and scraps of outline
    b=[R.get(reg.get(f"{c['rid']}|{o['sub']}"),{}).get('why') for o in L]; w='survey' if 'survey' in b else 'check' if any(b) else why(max(L,key=lambda o:o.get('n',0))['why'])
    k=(c['name'],round(y,1),round(x,1))
    if k in seen: continue
    seen.add(k); W.append([c['name'],', '.join(v for v in(c.get('locality') or c.get('county'),c['st']) if v),round(y,3),round(x,3),w])
W.sort(); open(out+'waiting.json','w').write('{"format":"golflibrary/1","courses":'+line(W)+'}\n')
sz=sum(r[8] for r in rows); print(len(rows),'ready,',round(sz/1024),'MB zipped,',len(W),'waiting',collections.Counter(w[4] for w in W)); print({f:(os.path.getsize(out+f)//1024,len(gzip.compress(open(out+f,'rb').read()))//1024) for f in('catalog.json','waiting.json')},'KB')
