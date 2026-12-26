import pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,os,pickle,numpy as np,shapely
from shapely.strtree import STRtree
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE')); b=pc.field
f=(b('bbox','xmax')>-161)&(b('bbox','xmin')<-66.5)&(b('bbox','ymax')>18.5)&(b('bbox','ymin')<65.6)&((b('class')=='ocean')|(b('subtype')=='ocean'))
t=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=base/type=water/',filesystem=s3,format='parquet').to_table(filter=f,columns=['geometry','class','subtype']); print(t.num_rows,t.nbytes//1e6)
G=[g for g in shapely.from_wkb(t['geometry'].to_pylist()) if 'Polygon' in g.geom_type]; B=pickle.load(open('boxes.pkl','rb')); T=STRtree(G); O=[]
for x in B:
    q=shapely.box(*x)
    for i in T.query(q,predicate='intersects'):
        c=shapely.make_valid(G[i]).intersection(q)
        if c.area>0: O.append(c)
print(len(G),len(O),'pieces'); pickle.dump(O,open('ocean.pkl','wb'),4)
