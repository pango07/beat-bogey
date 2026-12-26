"""Water, woods and paths around the courses in jobs.pkl, streamed out of Overture. features.py THEME TYPE"""
import pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,os,sys,time,pickle,numpy as np,shapely
from multiprocessing.pool import ThreadPool
theme,typ=sys.argv[1:3]; J=pickle.load(open('boxes.pkl','rb')); C=.01; X0,Y0=-161.,18.; nx,ny=int(95/C),int(48/C); M=np.zeros((ny+1,nx+1),'i4')
for a,b,c,d in J: M[int((b-Y0)/C)+1:int((d-Y0)/C)+2,int((a-X0)/C)+1:int((c-X0)/C)+2]=1
S=M.cumsum(0).cumsum(1); s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE')); b=pc.field
f=(b('bbox','xmin')>-161)&(b('bbox','xmax')<-66.5)&(b('bbox','ymin')>18.5)&(b('bbox','ymax')<65.6)
if typ=='land': f=f&b('class').isin(['wood','forest','scrub','grove','shrub'])
if typ=='segment': f=f&(b('subtype')=='road')&b('class').isin(['path','footway','service','track','cycleway','pedestrian','unclassified','residential'])
if typ=='water': f=f&~b('class').isin(['swimming_pool','ocean','fountain'])
d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}/',filesystem=s3,format='parquet'); out=[]; t0=time.time(); n=0
for k,t in enumerate(d.scanner(filter=f,columns=['geometry','bbox','class'],batch_size=65536,batch_readahead=8,fragment_readahead=4).to_batches()):
    n+=t.num_rows
    if not t.num_rows: continue
    bb=t.column('bbox'); x0,x1,y0,y1=[np.asarray(bb.field(q)).astype(float) for q in('xmin','xmax','ymin','ymax')]
    i0,i1=[np.clip(((v-X0)/C).astype(int),0,nx-1) for v in(x0,x1)]; j0,j1=[np.clip(((v-Y0)/C).astype(int),0,ny-1) for v in(y0,y1)]
    m=(S[j1+1,i1+1]-S[j0,i1+1]-S[j1+1,i0]+S[j0,i0])>0; w=np.flatnonzero(m)
    if len(w): g=t.column('geometry').take(__import__('pyarrow').array(w)).to_pylist(); c=t.column('class').take(__import__('pyarrow').array(w)).to_pylist(); out+=zip(g,c)
    if k%200==0: print(k,n,len(out),round(time.time()-t0),flush=True)
pickle.dump(out,open(typ+'.pkl','wb'),4); print(typ,n,len(out),round(time.time()-t0))
