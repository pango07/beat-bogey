"""Add finished areas to a library that's already there. combine.py [--open] LIBRARY AREA [AREA...]
With --open it adds the courses unnumbered.py made, from AREA/olib, to the catalog's `open` list.
LIBRARY has catalog.json, waiting.json and one file a course, like public/library. AREA is a folder where run.py and check.mjs are done.
A course with a fault in lib.bad.json, or whose id is in held.json beside this file, stays out. Nothing already in the library changes, and nothing is deleted.
(publish.py builds a whole library from one area instead, and empties its folder of everything it didn't make.)"""
import sys,os,json,gzip,hashlib,pickle,collections
from multiprocessing import Pool
here=os.path.dirname(os.path.abspath(__file__)); PLACE={'NZL':'New Zealand'}   # how a country is written after the town
def city(c): a,_,b=c.rpartition(', '); return f'{a}, {PLACE[b]}' if b in PLACE else c
def why(w):
    w=' '.join(w)
    if 'drawn' in w and 'hole lines' in w: return 'holes'
    if 'number' in w or 'nine alone' in w: return 'numbers'
    if 'green' in w: return 'greens'
    if 'par missing' in w: return 'par'
    return 'check'
def one(a):
    area,L,d,name=a; i=d['id']; D=f'{area}/olib' if 'n' in (d['row'][11:] or [''])[0].split() else f'{area}/lib'; c=json.load(open(f'{D}/{i}.json')); row=d['row'][:]; c['name']=row[1]=name; c['city']=row[2]=city(c['city'])
    b=('{"course":%s,"ground":%s,"trees":%s}'%(json.dumps(c,separators=(',',':'),ensure_ascii=False),*(open(f'{D}/{i}{n}.json').read() for n in('-ground','-trees')))).encode()
    row[8]=round(len(gzip.compress(b,6))/1024); row[9]=hashlib.sha256(b).hexdigest()[:8]; open(L+i+'.tmp','wb').write(b); os.replace(L+i+'.tmp',L+i+'.json'); return row
if __name__=='__main__':
    op='--open' in sys.argv; sys.argv=[a for a in sys.argv if a!='--open']; L=sys.argv[1].rstrip('/')+'/'; lib='olib' if op else 'lib'; opens={r[0]:r for r in json.load(open(L+'catalog.json')).get('open',[])}; load=lambda f:json.load(open(f))['courses']; cat={r[0]:r for r in load(L+'catalog.json')}; wait=load(L+'waiting.json'); was=len(cat); held=json.load(open(here+'/held.json')); reg=json.load(open(here+'/ids.json')); new=[]
    for area in sys.argv[2:]:
        area=area.rstrip('/'); R={}
        for l in open(f'{area}/{lib}.jsonl'): d=json.loads(l); R[d['id']]=d
        bad=json.load(open(f'{area}/{lib}.bad.json')); names=json.load(open(area+('/open-names.json' if op else '/names.json'))); J=[]
        for i,d in sorted(R.items()):
            if 'row' not in d or i in cat or i in held or i not in names or op and i in opens: continue
            if i not in bad: sys.exit('run check.mjs first: '+i)
            if not bad[i]: J.append((area,L,d,names[i]))
        with Pool(4) as p: rows=p.map(one,J,chunksize=8)
        if op:
            off=json.load(open(area+'/open-off.json')); at=[off[r[0]] for r in rows]
            for r in rows: opens[r[0]]=r
            k=[w for w in wait if w not in at]; print(area,len(rows),'to number,',len(wait)-len(k),'off the waiting list'); wait=k; new+=rows; continue
        for r in rows: cat[r[0]]=r; opens.pop(r[0],None)   # one the map has numbered since
        new+=rows; C=pickle.load(open(area+'/C.pkl','rb')); O=pickle.load(open(area+'/OUT.pkl','rb')); by=collections.defaultdict(list); [by[o['c']].append(o) for o in O]; at=collections.defaultdict(list)
        for j in by: p=C[j]['g'].centroid; at[round(p.y,3),round(p.x,3)].append(j)
        keep=[]
        for w in wait:   # by place, since a course can be here under another name
            js=[j for dy in(-.001,0,.001) for dx in(-.001,0,.001) for j in at.get((round(w[2]+dy,3),round(w[3]+dx,3)),())]
            if any(reg.get(f"{C[j]['rid']}|{o['sub']}") in cat for j in js for o in by[j]): continue
            if js: o=max((o for j in js for o in by[j]),key=lambda o:o.get('n',0)); w=[*w[:4],why(o['still']) if o.get('still') else 'holes' if not o.get('n') else 'check']
            keep.append(w)
        print(area,len(rows),'added,',len(wait)-len(keep),'off the waiting list'); wait=keep
    line=lambda R:'[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]}\n'
    open(L+'catalog.json','w').write('{"format":"golflibrary/1","base":"","courses":'+line(sorted(cat.values(),key=lambda r:r[0])).rstrip('}\n')+(',"open":'+line(sorted(opens.values(),key=lambda r:r[0])) if opens else '}\n')); open(L+'waiting.json','w').write('{"format":"golflibrary/1","courses":'+line(sorted(wait)))
    print(was,'before,',len(cat),'now,',len(wait),'waiting',collections.Counter(w[4] for w in wait)); less=[r for r in new if len(r)>11]; print(len(less),'of the new ones with less:',{k:sum(any(x[0]==k for x in r[11].split()) for r in less) for k in 'hgspn'})
    print({f:(os.path.getsize(L+f)//1024,len(gzip.compress(open(L+f,'rb').read(),9))//1024) for f in('catalog.json','waiting.json')},'KB, plain and zipped;',round(sum(r[8] for r in new)/1024),'MB of new courses zipped')
