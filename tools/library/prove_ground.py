"""Does a new country's elevation really show green slope? prove_ground.py LIB.jsonl   after building at least 10 courses there.
Compares the greens with 630 hand-checked ones in the US. A grid that was filled in from a coarser one comes out too smooth."""
import sys,json,numpy as np
R=[json.loads(l) for l in open(sys.argv[1])]; H=[h for r in R if r.get('holes') for h in r['holes']]; ok=[r for r in R if 'row' in r]; m=lambda k:float(np.median([h[k] for h in H])); no=[]
print(len(ok),'of',len(R),'courses built,',len(H),'greens')
for k,a,b,ref in(('tilt',1.6,3.6,2.61),('relief',.45,1.2,.81),('rough',.03,.11,.068)):
    v=m(k); print(f'  {k:7} median {v:.3f}   allowed {a} to {b}   US {ref}'); 
    if not a<=v<=b: no.append(k)
flat=sum(h['rough']<.01 for h in H)/max(1,len(H)); print(f'  dead smooth greens {flat:.1%}   allowed 3%')
if flat>.03: no.append('smooth')
if len(ok)<10: no.append('fewer than 10 courses')
print('PASS' if not no else 'FAIL: '+', '.join(no)); sys.exit(bool(no))
