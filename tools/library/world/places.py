"""Country and state outlines, and town points, to say where a course is. places.py   writes areas.parquet and towns.parquet"""
import numpy as np,pyarrow as pa,pyarrow.parquet as pq,pyarrow.compute as pc,ov
isin=lambda c,*v:np.array(pc.fill_null(pc.is_in(c,pa.array(v)),False))
a=ov.stream('divisions','division_area',['subtype','class'],['geometry','bbox','subtype','country','region','names','class'],lambda k:isin(k['subtype'],'country','dependency','region')&isin(k['class'],'land'),workers=4); pq.write_table(a,'areas.parquet')
t=ov.stream('divisions','division',['subtype'],['geometry','subtype','country','region','names'],lambda k:isin(k['subtype'],'locality'),workers=4); pq.write_table(t,'towns.parquet'); print(len(a),len(t))
