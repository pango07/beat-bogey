"""Shared: stream an Overture theme from S3, keeping only the rows a test accepts."""
import os,time,concurrent.futures as cf,pyarrow as pa,pyarrow.fs as fs,pyarrow.parquet as pq
REL=os.environ.get('OVERTURE','2026-12-16.0')
def s3(): return fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE'))
def stream(theme,typ,first,cols,test,group=None,workers=12):
    """first: columns read to run test(table)->mask. cols: columns kept. group(stats bbox)->bool skips row groups unread."""
    S=s3(); P=f'overturemaps-us-west-2/release/{REL}/theme={theme}/type={typ}/'; files=[f.path for f in S.get_file_info(fs.FileSelector(P)) if f.path.endswith('.parquet')]; t=time.time()
    def one(p):
        f=pq.ParquetFile(S.open_input_file(p)); keep=[]; m=f.metadata; ix={m.schema.column(i).path:i for i in range(m.num_columns)}
        for g in range(f.num_row_groups):
            if group:
                b=[m.row_group(g).column(ix['bbox.'+k]).statistics for k in('xmin','ymin','xmax','ymax')]
                if all(x is not None and x.has_min_max for x in b) and not group(b[0].min,b[1].min,b[2].max,b[3].max): continue
            k=test(f.read_row_group(g,columns=first))
            if k.any(): keep.append(f.read_row_group(g,columns=cols).filter(pa.array(k)))
        return pa.concat_tables(keep) if keep else None
    T=[]
    with cf.ThreadPoolExecutor(workers) as e:
        for i,x in enumerate(e.map(one,files)):
            if x is not None: T.append(x)
            print(typ,i+1,len(files),sum(len(y) for y in T),round(time.time()-t),'s',flush=True)
    return pa.concat_tables(T)
