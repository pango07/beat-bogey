# every golf course outline in the US, with its place name
import pyarrow.parquet as pq,shapely,pickle,numpy as np
from shapely.strtree import STRtree
t=pq.read_table('land_use.parquet',columns=['geometry','class','subtype','names','source_tags','sources']).to_pylist()
C=[];G=[]
for r in t:
    g=shapely.from_wkb(r['geometry']); e=dict(cls=r['class'],g=g,tags=dict(r['source_tags'] or []),name=(r['names'] or {}).get('primary'),rid=(r['sources'][0].get('record_id') or '').split('@')[0],ds=r['sources'][0].get('dataset'))
    (C if r['class']=='golf_course' else G).append(e)
D=pq.read_table('division_area.parquet',columns=['geometry','subtype','names','region']).to_pylist(); D=[(r['subtype'],(r['names'] or {}).get('primary'),(r['region'] or '')[3:],shapely.from_wkb(r['geometry'])) for r in D]
P=shapely.points([shapely.get_coordinates(c['g'].representative_point())[0] for c in C])
for k in('region','county','locality'):
    L=[d for d in D if d[0]==k]; T=STRtree([d[3] for d in L]); a,b=T.query(P,predicate='within')
    for i,j in zip(a,b): C[i][k]=L[j][1]; C[i]['st']=L[j][2]
pickle.dump(C,open('C.pkl','wb'),4); pickle.dump(G,open('G.pkl','wb'),4); print(len(C),len(G)); from collections import Counter; print(Counter(c['g'].geom_type for c in C),sum(1 for c in C if c['name']),sum('locality' in c for c in C)); print(Counter(c.get('st') for c in C).most_common(60))
