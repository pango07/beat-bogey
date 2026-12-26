"""Build every job, check it, write it. run.py JOBS OUT WORKERS [id...]. Safe to stop and start again: finished ones are skipped, unless AGAIN=1."""
import sys,os,json,pickle,gzip,hashlib,time,signal,collections
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from multiprocessing import Pool
def check(r):
    """reasons a built course isn't good enough to play"""
    bad=[]
    for h in r['holes']:
        if h['relief']>4.8 or h['tilt']>11: bad.append(f"green {h['n']} falls {h['relief']} m, {h['tilt']}%")
        if h['relief']<.12: bad.append(f"green {h['n']} is dead flat, so it was water or missing in the survey")
        if h['rough']>.75: bad.append(f"green {h['n']} is not smooth")
        if abs(h['rise'])>110: bad.append(f"hole {h['n']} climbs {h['rise']} m")
    return bad
def stop(*a): raise TimeoutError('took too long')
def one(a):
    jobs,out,i=a; global T
    try: T
    except NameError:
        from ground import Tiles; T=Tiles(os.path.dirname(jobs.rstrip('/')) or '.')
    from build import build,Bad; from ground import NoGround; o=f'{out}/{i}'; signal.signal(signal.SIGALRM,stop); err=None
    for k in range(3):
        try: signal.alarm(240); p,g,t,r=build(pickle.load(open(f'{jobs}/{i}.pkl','rb')),T); signal.alarm(0); break
        except NoGround as e: signal.alarm(0); return i,dict(why='survey',note=str(e))
        except Bad as e: signal.alarm(0); return i,dict(why='check',note=str(e))
        except Exception as e: signal.alarm(0); err=f'{type(e).__name__}: {e}'
    else: return i,dict(why='error',note=err)
    bad=check(r)
    if bad: return i,dict(why='check',note='; '.join(bad[:4]),holes=r['holes'])
    S=[json.dumps(x,separators=(',',':'),ensure_ascii=False) for x in(p,g,t)]; kb=0; h=hashlib.sha256()
    for s,n in zip(S,('','-ground','-trees')): open(o+n+'.json','w').write(s); kb+=len(gzip.compress(s.encode(),6)); h.update(s.encode())
    y=[f[:4] for f in r['flight']]
    return i,dict(row=[i,p['name'],p['city'],round(p['origin']['lat'],3),round(p['origin']['lon'],3),''.join(str(x['par']) for x in p['holes']),sum(x['yards']['Map'] for x in p['holes']),y[0] if y[0]==y[1] else y[0]+'-'+y[1],round(kb/1024),h.hexdigest()[:8],*([p['access']] if 'access' in p else [])],holes=r['holes'],projects=r['projects'],trees=r['trees'],wide=r['wide'])
if __name__=='__main__':
    jobs,out,w=sys.argv[1:4]; os.makedirs(out,exist_ok=True); log=out.rstrip('/')+'.jsonl'; done={}
    if os.path.exists(log):
        for l in open(log): d=json.loads(l); done[d['id']]=d
    L=sys.argv[4:] or sorted(f[:-4] for f in os.listdir(jobs)); L=[i for i in L if os.environ.get('AGAIN') or i not in done or done[i].get('why')=='error']; t=time.time(); c=collections.Counter(); print(len(L),'to build')
    with Pool(int(w),maxtasksperchild=60) as p,open(log,'a') as f:
        for k,(i,r) in enumerate(p.imap_unordered(one,[(jobs,out,i) for i in L]),1):
            f.write(json.dumps(dict(id=i,**r))+'\n'); f.flush(); c[r.get('why','ok')]+=1
            if k%50==0 or k==len(L): print(k,len(L),dict(c),round(time.time()-t),flush=True)
