from pathlib import Path
from PIL import Image
import argparse
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
parser = argparse.ArgumentParser(description="Derive periodic embossed relief from the owner-supplied lizard hide.")
parser.add_argument('source', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
with Image.open(args.source) as photo:
 if photo.size != (1153, 2048):
  raise ValueError("Expected full-resolution 1153 x 2048 hide reference")
 im = np.asarray(photo.convert("L"), dtype=float)[900:1440,404:1044]
h, w = im.shape
y,x=np.mgrid[:h,:w]
s0=nd.gaussian_filter(im,1.4)
gy,gx=np.gradient(s0)
e=np.hypot(gy,gx)
e/=nd.gaussian_filter(e,12)+0.23
edge=np.zeros_like(im)
for ang in np.arange(0,180,12):
 a=np.deg2rad(ang);g=np.abs(gx*np.sin(a)-gy*np.cos(a))/(nd.gaussian_filter(np.hypot(gy,gx),12)+0.2)
 q=0
 for j in np.linspace(-4,4,9):q+=nd.map_coordinates(g,[y+j*np.sin(a),x+j*np.cos(a)],order=1,mode='nearest')/9
 edge=np.maximum(edge,q)
dist=nd.distance_transform_edt(edge<1.20);ds=nd.gaussian_filter(dist,2.0)
pot=ds *(0.7+np.minimum(ds,9)/20)
cand=(pot==nd.maximum_filter(pot,size=11)) & (ds>2.3)
ordered=np.dstack(np.where(cand))[0]; ordered=ordered[np.argsort(-pot[tuple(ordered.T)])]
good=[];taken=np.zeros_like(cand)
for Y,X in ordered:
 if taken[Y,X]:continue
 good.append((Y,X));taken |= (y-Y)**2+(x-X)**2<11.0**2
pts=np.array(good)
# A periodic watershed whose costs prefer photograph-measured seams over scratches.
# Raster data below depends solely on the final compartments, not the photographed pixel values.
import heapq
edge=nd.gaussian_filter(np.minimum(2.6,edge),1.15)
cost=0.47+edge**2.2
D=np.full_like(cost,np.inf); lab=np.zeros((h,w),np.int32);queue=[]
for i,(Y,X) in enumerate(pts,1):D[Y,X]=0; lab[Y,X]=i;heapq.heappush(queue,(0,int(Y),int(X),i))
nbr=[(0,-1,1),(0,1,1),(1,0,1),(-1,0,1),(-1,-1,1.414),(-1,1,1.414),(1,-1,1.414),(1,1,1.414)]
while queue:
 dc,Y,X,i=heapq.heappop(queue)
 if dc>D[Y,X]:continue
 v=cost[Y,X]
 for oy,ox,wt in nbr:
  yy,xx=(Y+oy)%h,(X+ox)%w
  dd=dc+wt*(v+cost[yy,xx])*0.5
  if dd<D[yy,xx]:D[yy,xx]=dd;lab[yy,xx]=i;heapq.heappush(queue,(dd,yy,xx,i))
# Round the biting angles of individual plate corners, not the entire network into pebbles.
# local majority filtering 2 rounds avoids pixel steps.
for _ in range(2):
 groups=np.stack([np.roll(lab,(dy,dx),(0,1)) for dy,dx in ((-1,0),(1,0),(0,-1),(0,1),(-1,-1),(-1,1),(1,-1),(1,1),(0,0))])
 counts=np.stack([(groups==k).sum(0) for k in groups]);lab=np.take_along_axis(groups,counts.argmax(0)[None],axis=0)[0]
# Distance measured periodically; soft narrow beveled edge, dark joint, smoothed shallow face.
ed=(lab!=np.roll(lab,1,0))|(lab!=np.roll(lab,1,1));dd=nd.distance_transform_edt(~np.pad(ed,32,mode='wrap'))[32:-32,32:-32]
height=nd.gaussian_filter(1-np.exp(-dd/1.5),.80,mode='wrap')
gy=(np.roll(height,-1,0)-np.roll(height,1,0))*.5;gx=(np.roll(height,-1,1)-np.roll(height,1,1))*.5
rng=np.random.default_rng(1937);face=rng.normal(0,1.3,len(pts)+1)[lab]
val=128+face-43*(1-height)+157*(-.70*gx-.71*gy)
r=Image.fromarray(np.clip(np.rint(val),0,255).astype('uint8'),'L')
r.save(args.output, format="WEBP", quality=76, method=6)
