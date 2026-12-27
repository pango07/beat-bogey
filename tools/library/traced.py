"""Builds a course that was drawn by hand, from a GeoJSON in traced/, straight into the app's public folder.
  traced.py ID NAME CITY PUBLIC
Tags are OpenStreetMap's: golf=green, tee and hole with ref, and par and handicap on the hole. Run build_index.py and stamp.mjs after it.
Lines run from the longest tee to the middle of the green. SURVEY says which 1 m tiles to read, so none of the library's big downloads are needed."""
import sys,os,json,collections,shapely
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shapely.geometry import shape
from build import build
from run import check
SURVEY={'newport-beach-gc':('CA_CaliforniaGaps_B23',11,[(41,373),(42,373)],('2023/09/05','2023/12/11'))}
CARD={'newport-beach-gc':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['Greens 11 and 12 are across the channel. Tell us if the app has them the wrong way round.'],**{'from':'traced'})}
class Tiles:
    def __init__(s,p,zone,at,when): s.when={p:when}; s.at=collections.defaultdict(list,{a:[(zone,p,f'StagedProducts/Elevation/1m/Projects/{p}/TIFF/USGS_1M_{zone}_x{a[0]}y{a[1]}_{p}.tif')] for a in at})
def job(i,name,city):
    F=[(f['properties'],shape(f['geometry'])) for f in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'traced',i+'.geojson')))['features']]
    pick=lambda k,v=None:[g for p,g in F if (p.get(k)==v if v else k in p) and 'ref' not in p]; of=lambda k,n:[g for p,g in F if p.get('golf')==k and p.get('ref')==n]
    H=[dict(n=p['ref'],par=p['par'],si=p['handicap'],line=list(g.coords),green=of('green',p['ref'])[0],tees=of('tee',p['ref'])) for p,g in F if p.get('golf')=='hole']
    feats=dict(green=pick('golf','green'),bunker=pick('golf','bunker'),fairway=[g for p,g in F if p.get('golf')=='fairway'],driving_range=pick('golf','driving_range'),water=pick('golf','water_hazard'),stream=pick('waterway'),path=pick('highway'),wood=pick('natural'))
    return dict(id=i,name=name,city=city,holes=sorted(H,key=lambda h:h['n']),feats=feats,drawn='Aerial photo and terrain',card=CARD[i],
      credit=['Course drawn from USDA aerial photos and U.S. Geological Survey terrain, with greens and paths © OpenStreetMap contributors (ODbL)'])
if __name__=='__main__':
    i,name,city,pub=sys.argv[1:5]; pack,scene,trees,rep=build(job(i,name,city),Tiles(*SURVEY[i]))
    for h in rep['holes']: print(*(f'{k} {v}' for k,v in h.items()))
    print({k:v for k,v in rep.items() if k!='holes'},'faults:',check(rep) or 'none')
    for f,d in((f'courses/{i}',pack),(f'scenes/{i}',scene),(f'scenes/{i}-trees',trees)): json.dump(d,open(f'{pub}/{f}.json','w'),separators=(',',':'),ensure_ascii=False)
