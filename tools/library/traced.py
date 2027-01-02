"""Builds a course that was drawn by hand, from a GeoJSON in traced/, straight into the app's public folder.
  traced.py ID NAME CITY PUBLIC
Tags are OpenStreetMap's: golf=green, tee and hole with ref, and par and handicap on the hole. Run build_index.py and stamp.ts after it.
Lines run from the first tee of each hole, the one the scorecard is measured from, to the middle of the green. SURVEY says which 1 m tiles to read, so none of the library's big downloads are needed.
A course with None there was rebuilt after its survey. It goes in with no green slopes or hills, and the app says so, because old slopes on new greens would be wrong.
A point tagged was=tree is one the canopy map still has and the photo doesn't.
A tee can say its colors, like tee=black;blue. Those go in tees.json, so run this after tees.py, which starts that file over."""
import sys,os,json,math,collections,shapely
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shapely.geometry import shape
from build import build
from run import check
SURVEY={'buckeye-hills-country-club-oh':('OH_Statewide_Phase3_2021_B21',17,[(28,437),(29,437)],('2020/12/10','2023/01/15')),
  'hilltop-golf-course-manchester-oh':('OH_Statewide_Phase3_2021_B21',17,[(27,429)],('2020/12/10','2023/01/15')),
  '797-elks-golf-club-oh':('OH_Clinton_2018',17,[(25,438),(26,438)],('2018/03/04','2018/12/11')),
  'jasper-hills-golf-club-oh':('OH_Statewide_Phase3_2021_B21',17,[(25,440)],('2020/12/10','2023/01/15')),
  'newport-beach-gc':('CA_CaliforniaGaps_B23',11,[(41,373),(42,373)],('2023/09/05','2023/12/11')),
  'river-birch-golf-course-id':('ID_SouthernGaps_D23',11,[(54,484),(54,485)],('2023/09/12','2024/08/27')),
  'the-hamptons-golf-club-fl':('FL_Peninsular_FDEM_2018_D19_DRRA',17,[(41,311)],('2018/11/30','2020/01/20')),
  'oasis-country-club-golf-course-ca':('CA_SaltonSea_EarthMRI_2021_D21',11,[(56,374)],('2021/11/02','2023/08/04')),
  'falling-river-country-club-va':('VA_ChesapeakeBaySouth_2015',17,[(68,414)],('2015/11/15','2016/03/30')),
  'riverside-golf-course-san-antonio-tx':None,
  'oak-wings-golf-club-la':('LA_Sabine_River_Lidar_2018_D18',15,[(54,347)],('2018/01/14','2018/12/10')),
  'coeur-dalene-golf-club-id':('ID_NorthernID_2019_D19',11,[(51,529)],('2019/11/09','2020/10/02')),
  'hail-ridge-golf-course-mo':('MO_FEMANRCS_2020_D20',15,[(52,431),(52,432)],('2020/04/08','2020/12/05')),
  'chesley-oaks-golf-course-al':('AL_11County_B23',16,[(52,379),(52,380),(53,379),(53,380)],('2024/02/05','2024/03/27')),
  'scotland-yards-golf-club-fl':('FL_2018PascoCounty_C22',17,[(38,313),(38,314)],('2018/01/14','2018/01/25')),
  'lake-of-the-pines-golf-course-ca':('CA_SierraNevada_B22',10,[(66,433)],('2021/11/03','2022/09/23')),
  'links-at-spruce-creek-fl':('FL_Peninsular_2018_D18',17,[(40,321)],('2018/12/04','2019/04/28')),
  'eagle-dunes-golf-club-fl':('FL_Peninsular_2018_D18',17,[(44,320)],('2018/12/04','2019/04/28'))}
CARD={'buckeye-hills-country-club-oh':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['We couldn’t get the club’s own card, so the yards are from GolfPass. Other listings have different yards for the gold and red tees.', 'On 9, the line goes round the corner in the fairway. It’s about 13 yards shorter than the card from the white tee, and about 11 longer from the green tee.', 'On 12, the gold tee on the map is about 11 yards shorter than the card.', 'The red tees on 2, 7, 10, 12, 13, 16 and 18, and the green tee on 2, don’t show on the photo, so they’re placed from the card.'],**{'from':'traced'}),
  'hilltop-golf-course-manchester-oh':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['We couldn’t get the club’s own card, so the yards are from GolfPass.','On 18, the card says 440 yards from Blue. The farthest spot that looks like a tee is about 394 out, so the blue tee’s place is approximate.','On 1, the map is 23 yards shorter than the card from Blue and 13 shorter from White, and 21 longer from Red.','The blue tees on 7 and 11 are 11 yards shorter than the card. The red tee is 16 longer on 7 and 30 shorter on 8.','The white tee on 10 is hard to see in the photo, so its place is approximate.'],**{'from':'traced'}),
  '797-elks-golf-club-oh':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['We couldn’t get the club’s own card, so the yards are from GolfPass. Its yellow tees are called gold here.','Most of the red tees, and the gold tee on 6, don’t show on the photo, so they’re placed from the card.','On 13, the farthest tee on the photo is about 449 yards out. The card says 468 from Blue.','Some small mown tees aren’t on the card. They’re on the map with no color.','Some players wrote in September 2026 that weeds have grown over the sand.'],**{'from':'traced'}),
  'jasper-hills-golf-club-oh':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['On 3, the farthest tee on the photo is about 554 yards out. The card says 579 from Black.','On 9, the white tee on the map is about 11 yards shorter than the card.'],**{'from':'traced'}),
  'newport-beach-gc':dict(tees=['Map'],sources=['the course’s scorecard'],notes=[],**{'from':'traced'}),
  'river-birch-golf-course-id':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['The 15th green is new since the photos were taken. Its middle is good to about 4 yards, and its edges are approximate.'],**{'from':'traced'}),
  'the-hamptons-golf-club-fl':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['The green outlines are approximate.'],**{'from':'traced'}),
  'oasis-country-club-golf-course-ca':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['5 and 9 share one long green. The map gives each hole its own half.'],**{'from':'traced'}),
  'falling-river-country-club-va':dict(tees=['Map'],sources=['the course’s scorecard'],notes=[],**{'from':'traced'}),
  'riverside-golf-course-san-antonio-tx':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['It was rebuilt in 2023 and drawn from a photo taken after that. The height survey is older, so there are no green slopes or hills.','The photo doesn’t show where the fairways end, so their edges are approximate.','On 18, the farthest tee on the photo is about 358 yards out. The card says 431 from Black.'],**{'from':'traced'}),
  'oak-wings-golf-club-la':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['The club spells its name OakWing.','On 12 and 14 the drawing comes out 7 to 16 yards shorter than the card.'],**{'from':'traced'}),
  'coeur-dalene-golf-club-id':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['Trees shade part of the greens on 4, 8, 9, 10 and 12 in the newest photo, so their edges there are approximate.'],**{'from':'traced'}),
  'hail-ridge-golf-course-mo':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['The drawing comes out about 10 yards a hole shorter than the card from the back tees.'],**{'from':'traced'}),
  'chesley-oaks-golf-course-al':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['The photo doesn’t show clearly where the fairways end, so their edges are approximate.','The red tee on 3 and the white and red tees on 8 don’t show on the photo, so they’re placed from the card.'],**{'from':'traced'}),
  'scotland-yards-golf-club-fl':dict(tees=['Map'],sources=['the course’s scorecard'],notes=[],**{'from':'traced'}),
  'lake-of-the-pines-golf-course-ca':dict(tees=['Map'],sources=['the course’s scorecard'],notes=['A tree covers part of the 8th green in the photo, so its edge there is approximate.','The blue tee on 6 and the green and gold tees on 8 don’t show on the photo, so their places are approximate.','The card has 17 as 15 yards longer from the white tee and 19 from the red than the drawing does.'],**{'from':'traced'}),
  'eagle-dunes-golf-club-fl':dict(tees=['Map'],sources=['the club’s scorecard'],notes=['On 10, the line stays in the fairway beside the pond, so it’s 12 to 20 yards longer than the card. On 14, it goes round the sand by the green, so it’s 10 to 14 yards longer.','The gold tee on 2 doesn’t show in the photos, so its place is approximate. On 3, we can’t tell which of the two front pads is white and which is red.','On 17, the map’s white tee is about 11 yards longer than the card.','The club’s rule sheet says none of the sand here is a hazard. You play it like the rest of the course.'],**{'from':'traced'}),
  'links-at-spruce-creek-fl':dict(tees=['Map'],sources=['the club’s scorecard'],notes=['On 9, the line goes round the corner in the fairway, past the bunkers, so it’s about 35 yards longer than the card.','A few front tees on the map are 8 to 10 yards off the card, on 1, 6 and 10.','The two front tees on 5 don’t show in the photos, so their places are approximate. The front tee on 8 doesn’t show either, so it’s placed from the card.','The edges of the fairway on 5 are hard to see, so they’re approximate.','The photo is from July 2025. A player’s review from December 2026 says the course has been renovated, so greens and tees may have changed.'],**{'from':'traced'})}
MAPPED={'797-elks-golf-club-oh':'greens, tees, fairways, sand, the ditch and paths','hilltop-golf-course-manchester-oh':'greens, tees, fairways, ponds and paths',
  'jasper-hills-golf-club-oh':'tees, fairways, most of the sand, ponds, paths, Caesar Creek and six of the greens','newport-beach-gc':'greens and paths','river-birch-golf-course-id':'ponds','the-hamptons-golf-club-fl':'some of the ponds','oasis-country-club-golf-course-ca':'ponds, paths and some of the sand','riverside-golf-course-san-antonio-tx':'most of the ponds and paths','oak-wings-golf-club-la':'some of the water','coeur-dalene-golf-club-id':'paths','hail-ridge-golf-course-mo':'greens, tees, fairways, ponds and paths','chesley-oaks-golf-course-al':'the big ponds','scotland-yards-golf-club-fl':'greens, tees, fairways, ponds and sand','lake-of-the-pines-golf-course-ca':'the lake, the creek on 8, and the greens, fairways and sand on 1, 2 and 3','links-at-spruce-creek-fl':'most of the ponds and cart paths'}   # what OpenStreetMap already had
MORE={'river-birch-golf-course-id':['The 15th green: contains modified Copernicus Sentinel data 2019 to 2026']}
OLD={'OH_Clinton_2018','VA_ChesapeakeBaySouth_2015'}   # projects whose tiles have the older file name, with no zone in it
class Tiles:
    def __init__(s,p='',zone=0,at=(),when=None): s.when={p:when}; s.at=collections.defaultdict(list,{a:[(zone,p,f'StagedProducts/Elevation/1m/Projects/{p}/TIFF/USGS_{"one_meter" if p in OLD else f"1M_{zone}"}_x{a[0]}y{a[1]}_{p}.tif')] for a in at})
shapes=lambda i:[(f['properties'],shape(f['geometry'])) for f in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'traced',i+'.geojson')))['features']]
def job(i,name,city):
    F=shapes(i)
    pick=lambda k,v=None:[g for p,g in F if (p.get(k)==v if v else k in p) and 'ref' not in p]; of=lambda k,n:[g for p,g in F if p.get('golf')==k and p.get('ref')==n]
    H=[dict(n=p['ref'],par=p['par'],si=p['handicap'],line=list(g.coords),green=of('green',p['ref'])[0],tees=of('tee',p['ref'])) for p,g in F if p.get('golf')=='hole']
    feats=dict(green=pick('golf','green'),bunker=pick('golf','bunker'),fairway=[g for p,g in F if p.get('golf')=='fairway'],driving_range=pick('golf','driving_range'),water=pick('golf','water_hazard'),stream=pick('waterway'),path=pick('highway'),wood=pick('natural'))
    return dict(id=i,name=name,city=city,holes=sorted(H,key=lambda h:h['n']),feats=feats,drawn='Aerial photo and terrain' if SURVEY[i] else 'Aerial photo',card=CARD[i],
      credit=['Course drawn from USDA aerial photos'+(' and U.S. Geological Survey terrain' if SURVEY[i] else '')+(', with '+MAPPED[i]+' © OpenStreetMap contributors (ODbL)' if i in MAPPED else ''),*MORE.get(i,[])])
def felled(i,pack,trees):
    """leaves out the trees that were cut since the canopy map was made: points tagged was=tree"""
    o=pack['origin']; P=[((g.x-o['lon'])*o['mPerDegLon'],(g.y-o['lat'])*o['mPerDegLat']) for p,g in shapes(i) if p.get('was')=='tree']; n=len(trees['trees']); trees['trees']=[t for t in trees['trees'] if all(math.dist(t[:2],p)>2 for p in P)]; print('trees cut since:',n-len(trees['trees']))
def colors(i,pack,pub):
    """the colors drawn on the tees, as a row of tees.json. Each hole has a box for some colors and - for the others"""
    o=pack['origin']; F=[(p,g.centroid) for p,g in shapes(i)]; K='0123456789abcdefghijklmnopqrstuvwxyz'
    at=lambda h,c:min(range(len(h['tees'])),key=lambda k:math.dist(h['tees'][k]['c'],((c.x-o['lon'])*o['mPerDegLon'],(c.y-o['lat'])*o['mPerDegLat'])))
    row={C:''.join(next((K[at(h,c)] for p,c in F if p.get('ref')==h['n'] and C.lower() in p.get('tee','').split(';')),'-') for h in pack['holes']) for C in('Black','Blue','White','Red','Gold','Green')}; row={C:r for C,r in row.items() if r.strip('-')}
    if not row: return
    f=pub+'/tees.json'; T=json.load(open(f)); T['courses'][i]=dict(boxes=''.join(K[len(h['tees'])] for h in pack['holes']),**row); print('colors',T['courses'][i])
    with open(f,'w') as w: w.write('{"format":"golftees/1","courses":{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in sorted(T['courses'].items()))+'\n}}\n')
if __name__=='__main__':
    i,name,city,pub=sys.argv[1:5]; pack,scene,trees,rep=build(job(i,name,city),Tiles(*SURVEY[i] or ()))
    if any(p.get('was')=='tree' for p,_ in shapes(i)): felled(i,pack,trees)
    for h in rep['holes']: print(*(f'{k} {v}' for k,v in h.items()))
    print({k:v for k,v in rep.items() if k!='holes'},'faults:',check(rep) or 'none')
    for f,d in((f'courses/{i}',pack),(f'scenes/{i}',scene),(f'scenes/{i}-trees',trees)): json.dump(d,open(f'{pub}/{f}.json','w'),separators=(',',':'),ensure_ascii=False)
    colors(i,pack,pub)
