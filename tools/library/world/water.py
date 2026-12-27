"""Water on or near any golf course in the world. water.py golf.parquet OUT.parquet   up to 29 GB streamed."""
import sys,numpy as np,pyarrow.parquet as pq,pyarrow.compute as pc,ov
src,out=sys.argv[1:3]; t=pq.read_table(src,columns=['class','bbox']); t=t.filter(pc.equal(t['class'],'golf_course')); b=t['bbox'].combine_chunks()
x0,y0,x1,y1=[np.asarray(b.field(k),float) for k in('xmin','ymin','xmax','ymax')]
CELL=.05; NX,NY=int(360/CELL)+1,int(180/CELL)+1; M=np.zeros((NY,NX),bool)   # 5 km cells that hold a course
c=lambda v,o:((v+o)/CELL).astype(int)
for a,d,e,f in zip(c(x0-.002,180),c(x1+.002,180),c(y0-.002,90),c(y1+.002,90)):
    if d-a<20 and f-e<20: M[e:f+1,a:d+1]=True
I=np.pad(M.astype(np.int32).cumsum(0).cumsum(1),((1,0),(1,0)))
def hit(x0,y0,x1,y1):
    a,d,e,f=c(np.asarray(x0,float),180),c(np.asarray(x1,float),180)+1,c(np.asarray(y0,float),90),c(np.asarray(y1,float),90)+1; d=np.minimum(d,NX); f=np.minimum(f,NY); return (I[f,d]-I[e,d]-I[f,a]+I[e,a])>0
def test(k): b=k['bbox'].combine_chunks(); return hit(*[np.asarray(b.field(q),float) for q in('xmin','ymin','xmax','ymax')])
T=ov.stream('base','water',['bbox'],['id','geometry','bbox','subtype','class','names'],test,group=lambda *b:bool(hit(*b)),workers=5)
T=T.filter(pc.is_in(T['subtype'],__import__('pyarrow').array(['lake','pond','reservoir','river','stream','canal','water','ocean','human_made']))); pq.write_table(T,out,compression='zstd'); print(len(T))
