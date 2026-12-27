"""Cut one area out of the world files, in the shape group.py and jobs.py read.
area.py WORLD OUTDIR country=NZ [region=CA-ON]     WORLD holds golf.parquet holes.pkl water.parquet catalog.csv"""
import sys,os,csv,pickle,collections,numpy as np,pyarrow as pa,pyarrow.parquet as pq,pyarrow.compute as pc,shapely
W,out=sys.argv[1:3]; Q=dict(a.split('=') for a in sys.argv[3:]); os.makedirs(out,exist_ok=True)
ISO3=dict(NZ='NZL',GB='GBR',AU='AUS',FR='FRA',DE='DEU',ES='ESP',SE='SWE',FI='FIN',IE='IRL',CH='CHE',NL='NLD',ZA='ZAF',AT='AUT',NO='NOR',BE='BEL',DK='DNK',JP='JPN',IT='ITA',PT='PRT',PL='POL',CZ='CZE')
row={r['id']:r for r in csv.DictReader(open(W+'/catalog.csv')) if all(r[k]==v for k,v in Q.items())}; print(len(row),'courses in the area')
P=np.array([(float(r['lon']),float(r['lat'])) for r in row.values()]); cell=lambda x,y:np.floor(np.asarray(x)/.05).astype(int)*10000+np.floor(np.asarray(y)/.05).astype(int)
keep=np.unique(np.concatenate([cell(P[:,0]+i*.05,P[:,1]+j*.05) for i in(-1,0,1) for j in(-1,0,1)]))   # 5 km cells around each course
def near(t): b=t['bbox'] if isinstance(t,pa.RecordBatch) else t['bbox'].combine_chunks(); return np.isin(cell((np.asarray(b.field('xmin'),float)+np.asarray(b.field('xmax'),float))/2,(np.asarray(b.field('ymin'),float)+np.asarray(b.field('ymax'),float))/2),keep)
C=[];G=[]
for t in pq.ParquetFile(W+'/golf.parquet').iter_batches(100000,columns=['geometry','bbox','class','names','source_tags','sources']):
    m=near(t)
    if not m.any(): continue
    for r in t.filter(pa.array(m)).to_pylist():
        rid=((r['sources'] or [{}])[0].get('record_id') or '').split('@')[0]; g=shapely.make_valid(shapely.from_wkb(r['geometry']))
        e=dict(cls=r['class'],g=g,tags=dict(r['source_tags'] or []),name=(r['names'] or {}).get('primary'),rid=rid,ds='OpenStreetMap')
        if r['class']!='golf_course': G.append(e); continue
        q=row.get(rid)
        if q and g.area: st=q['region'].split('-')[-1] if q['country'] in('US','CA') else ISO3.get(q['country'],q['country']); C.append(dict(e,st=st,locality=q['town'],country=q['country']))
def us_places(C):
    """In the US, the town or county a course lies in says more than the nearest place name, which can be a housing tract. Needs division_area.parquet from pull.py in WORLD."""
    D=pq.read_table(W+'/division_area.parquet',columns=['geometry','subtype','names']).to_pylist(); at=shapely.points([shapely.get_coordinates(shapely.point_on_surface(c['g']))[0] for c in C])
    for k in('county','locality'):
        L=[d for d in D if d['subtype']==k]
        for i,j in zip(*shapely.STRtree(shapely.from_wkb([d['geometry'] for d in L])).query(at,predicate='within')): C[i]['locality']=(L[j]['names'] or {}).get('primary') or C[i]['locality']
if Q.get('country')=='US' and os.path.exists(W+'/division_area.parquet'): us_places(C)
box=(P[:,0].min()-.1,P[:,1].min()-.1,P[:,0].max()+.1,P[:,1].max()+.1)
H=[(i,t,np.array(p)) for i,t,p,_ in pickle.load(open(W+'/holes.pkl','rb')) if len(p)>1 and None not in p and box[0]<p[0][0]<box[2] and box[1]<p[0][1]<box[3] and cell(p[0][0],p[0][1]) in keep]
A=[]
for t in pq.ParquetFile(W+'/water.parquet').iter_batches(100000,columns=['geometry','bbox','class']):
    b=t['bbox']; x0,y0,x1,y1=[np.asarray(b.field(k),float) for k in('xmin','ymin','xmax','ymax')]; m=near(t)|(((x1-x0>.05)|(y1-y0>.05))&(x1>box[0])&(x0<box[2])&(y1>box[1])&(y0<box[3])); t=t.filter(pa.array(m)); A+=zip(t['geometry'].to_pylist(),t['class'].to_pylist())
sea=[g for g,c in A if c=='ocean']; A=[a for a in A if a[1] not in('swimming_pool','fountain','ocean')]; O=[]
if sea:
    S=[g for g in shapely.from_wkb(sea) if 'Polygon' in g.geom_type]; T=shapely.STRtree(S)
    for c in C:
        b=shapely.box(*c['g'].bounds).buffer(.003)
        for i in T.query(b,predicate='intersects'):
            g=shapely.make_valid(S[i]).intersection(b)
            if g.area: O.append(g)
for n,v in(('C',C),('G',G),('H',H),('water',A),('ocean',O)): pickle.dump(v,open(f'{out}/{n}.pkl','wb'),4)
print(len(C),'outlines',len(G),'shapes',len(H),'hole lines',len(A),'waters')
