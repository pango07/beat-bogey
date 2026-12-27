"""Every 1 m bare-earth tile USGS publishes.
us_tiles.py   writes tiles.json. Nothing is guessed: a tile not in the list doesn't exist."""
import requests,re,concurrent.futures as cf,sys
B='https://prd-tnm.s3.amazonaws.com/'; S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=24,max_retries=4))
def ls(prefix,delim=''):
    tok=None
    while 1:
        r=S.get(B,params={'list-type':2,'prefix':prefix,'delimiter':delim,**({'continuation-token':tok} if tok else {})},timeout=60); r.raise_for_status(); t=r.text
        yield from (re.findall(r'<Prefix>([^<]+/)</Prefix>',t)[(1 if delim else 0):] if delim else re.findall(r'<Key>(.*?)</Key>.*?<Size>(\d+)</Size>',t))
        m=re.search(r'<NextContinuationToken>(.*?)</NextContinuationToken>',t)
        if not m: return
        tok=m[1]
root='StagedProducts/Elevation/1m/Projects/'
P=[p for p in ls(root,'/') if p!=root]; print(len(P),'projects',flush=True); n=0; odd=0
with cf.ThreadPoolExecutor(20) as e: L=[k for ks in e.map(lambda p:list(ls(p+'TIFF/')),P) for k,_ in ks if k.endswith('.tif')]
import json; json.dump(L,open('tiles.json','w')); print(len(L),'tiles')
