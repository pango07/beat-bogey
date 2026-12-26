# index of every USGS 1 m tile: zone, x, y, project, plus each project's flight dates
import requests,re,json,sqlite3,collections
from concurrent.futures import ThreadPoolExecutor
S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=40))
P=[r[0] for r in sqlite3.connect('fesm.gpkg').execute("select product_link from fesm_1m")]
def ls(link):
    pre=link.split('amazonaws.com/')[1].rstrip('/')+'/TIFF/'; tok=None; out=[]
    while 1:
        q={'list-type':2,'prefix':pre}; 
        if tok: q['continuation-token']=tok
        for k in range(5):
            try: r=S.get('https://prd-tnm.s3.amazonaws.com/',params=q,timeout=40); r.raise_for_status(); break
            except Exception: 
                if k==4: raise
        out+=re.findall(r'<Key>([^<]*\.tif)</Key>',r.text); m=re.search('<NextContinuationToken>(.*?)<',r.text)
        if not m: return out
        tok=m[1]
with ThreadPoolExecutor(32) as e: L=[k for l in e.map(ls,P) for k in l]
json.dump(L,open('tiles.json','w')); print(len(P),'projects',len(L),'tiles'); print(L[:2],L[-2:]); bad=[k for k in L if not re.search(r'_(\d\d)_x(\d+)y(\d+)_',k)]; print('odd',len(bad),bad[:5])
