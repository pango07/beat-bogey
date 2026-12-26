import pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq, os, sys, time
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE'))
b=pc.field; t0=time.time()
BOX=[(-125,24.4,-66.8,49.5),(-160.5,18.8,-154.7,22.4),(-153,58,-141,65.5)]
theme,typ=sys.argv[1:3]; cols=['id','geometry','bbox','subtype','class','names','source_tags','sources']
d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}/',filesystem=s3,format='parquet')
import functools,operator
box=functools.reduce(operator.or_,[(b('bbox','xmin')>x0)&(b('bbox','xmax')<x1)&(b('bbox','ymin')>y0)&(b('bbox','ymax')<y1) for x0,y0,x1,y1 in BOX])
f=box
if typ=='land_use': f=f&((b('subtype')=='golf')|(b('class')=='golf_course'))
if typ=='division_area': f=f&b('subtype').isin(['region','county','locality'])&(b('country')=='US'); cols=['id','geometry','bbox','subtype','names','region']
t=d.to_table(filter=f,columns=cols); pq.write_table(t,typ+'.parquet'); print(theme,typ,t.num_rows,round(time.time()-t0))
