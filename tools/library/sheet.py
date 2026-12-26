"""Contact sheet of finished courses, to look over by eye. sheet.py LIB OUT.png ID..."""
import sys,json,matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as P
lib,out,*ids=sys.argv[1:]; n=len(ids); c=6; r=-(-n//c); f,A=plt.subplots(r,c,figsize=(c*3.2,r*3.2)); A=A.ravel()
for a in A: a.axis('off')
for a,i in zip(A,ids):
    p=json.load(open(f'{lib}/{i}.json')); F=p['features']
    for k,col in(('scrub','#cfe0c0'),('water',"#5aa7e8"),('fairways','#8fce77'),('bunkers','#e6cd93'),('greens','#2f8f3f')):
        for q in F[k]: a.add_patch(P(q['poly'] if k=='water' else q,fc=col,ec='none'))
    for q in F['paths']: a.plot(*zip(*q),c='#bbb',lw=.3)
    for h in p['holes']: a.add_patch(P(h['green']['poly'],fc='#167a2c')); a.plot(*zip(*h['line']),c='k',lw=.7); a.text(*h['line'][0],str(h['n']),fontsize=6,color='r')
    X=[q for h in p['holes'] for q in h['line']]; x,y=zip(*X); a.set_xlim(min(x)-80,max(x)+80); a.set_ylim(min(y)-80,max(y)+80); a.set_aspect('equal'); a.set_title(f"{p['name'][:34]} {p['city'][-2:]}",fontsize=7)
plt.subplots_adjust(0,0,1,.97,.02,.08); plt.savefig(out,dpi=95)
