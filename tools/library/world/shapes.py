"""Every golf shape in the world from Overture (OpenStreetMap, already joined into polygons).
shapes.py OUT.parquet   about 19 GB streamed, only the golf rows kept."""
import sys,numpy as np,pyarrow.compute as pc,pyarrow.parquet as pq,ov
def golf(k): return np.array(pc.fill_null(pc.or_kleene(pc.equal(k['subtype'],'golf'),pc.equal(k['class'],'golf_course')),False))
pq.write_table(ov.stream('base','land_use',['subtype','class'],['id','geometry','bbox','subtype','class','names','source_tags','sources'],golf),sys.argv[1],compression='zstd')
