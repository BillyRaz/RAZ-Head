import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import cv2 as cv
import numpy as np
from observations import align, camera, trace, track, appearance, silhouette, verify_registration

pts=np.float32([[25,25],[74,27],[50,64],[72,75]])
m=align(pts,2*pts+1)
assert np.allclose(m,[[2,0,1],[0,2,1]])
xyz=np.random.default_rng(12).normal(size=(14,3))
k=np.array([[600.,0,250],[0,600,250],[0,0,1]])
uv=cv.projectPoints(xyz,np.zeros(3),np.array([0.,0,8]),k,None)[0].reshape(-1,2)
assert abs(camera(xyz,uv,k)[1][2,0]-8)<1e-5
frame=np.zeros((100,100,3),np.uint8)
for pt in pts:
    cv.circle(frame,tuple(pt.astype(int)),6,(70,120,180),-1)
shift=cv.warpAffine(frame,np.float32([[1,0,3],[0,1,0]]),(100,100))
verify_registration(frame,frame,pts)
try:
    verify_registration(frame,shift,pts)
except ValueError:
    pass
else:
    raise AssertionError('Missed camera drift')
rows=track(frame,shift,[dict(xy=p) for p in pts])
assert np.allclose(np.array([r['xy'] for r in rows]),pts+[3,0],atol=.1)
assert silhouette(frame,'left',[25,50])==[[19,25],None]
assert appearance(frame,frame[:,:,0]>0)['L']>10
rows=trace(frame,[dict(id='a',region='nose',points=[[18,23],[18,25],[18,27]],held=[1],confidence=.8)])
assert rows[1]['holdout'] and abs(rows[1]['xy'][0]-19)<=1
print('Camera, alignment, registration rejection, optical flow, contour and Lab checks passed')