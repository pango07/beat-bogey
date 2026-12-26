#!/usr/bin/env python3
"""Write test/vectors.json: distances and slopes worked out a second way, for the app's own maths to be held against.
Three positions a hole. Needs numpy pyproj shapely."""
import json,glob,os,base64,math,random,numpy as np
from pyproj import Proj,Geod
from shapely.geometry import Polygon,LineString
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..',''); G=Geod(ellps='WGS84'); out=[]; random.seed(7); SIGMA=1.5
for f in sorted(glob.glob(R+'public/courses/*.json')):
    if f.endswith('index.json'): continue
    p=json.load(open(f)); o=p['origin']; ll=lambda q:(o['lon']+q[0]/o['mPerDegLon'],o['lat']+q[1]/o['mPerDegLat'])
    for h in p['holes']:
        L=LineString(h['line']); g=h['green']; k=g['grid']; z=np.frombuffer(base64.b64decode(k['z']),'<i2').reshape(k['ny'],k['nx'])*k['unit']; X,Y=np.meshgrid(k['x0']+np.arange(k['nx'])*k['step'],k['y0']+np.arange(k['ny'])*k['step'])
        c=g['center']; dx,dy=X-c[0],Y-c[1]; d2=dx*dx+dy*dy; m=d2<=9*SIGMA**2; w=np.exp(-d2[m]/(2*SIGMA**2))**.5; a=np.linalg.lstsq(np.c_[dx[m],dy[m],np.ones(m.sum())]*w[:,None],z[m]*w,rcond=None)[0]
        for t in (.02,.45,.8):
            q=L.interpolate(t*L.length); lon,lat=ll((q.x+random.uniform(-15,15),q.y+random.uniform(-15,15))); A=Proj(proj='aeqd',lat_0=lat,lon_0=lon,ellps='WGS84')   # from here, every straight line is a geodesic
            poly=Polygon([A(*ll(v)) for v in g['poly']]); 
            if poly.distance(__import__('shapely').Point(0,0))<3: continue
            x,y=A(*ll(c)); s=1+80/math.hypot(x,y); i=LineString([(0,0),(x*s,y*s)]).intersection(poly); r=[math.hypot(*v) for e in getattr(i,'geoms',[i]) for v in e.coords]
            out.append(dict(course=p['id'],hole=h['n'],lat=round(lat,8),lon=round(lon,8),front=round(min(r),3),center=round(G.inv(lon,lat,*ll(c))[2],3),back=round(max(r),3),slopePct=round(math.hypot(*a[:2])*100,3),downhillDeg=round(math.degrees(math.atan2(-a[0],-a[1]))%360,2)))
json.dump(dict(about='Distances in metres from WGS84 geodesics (pyproj); slope at the green centre from numpy least squares.',cases=out),open(R+'test/vectors.json','w'),separators=(',',':')); print(len(out))
