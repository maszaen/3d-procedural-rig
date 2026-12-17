"""Checks for the exported 24 fps scene. Run python scripts/test-bloom.py WORK_DIR."""
from pathlib import Path
import json,sys
import numpy as np
work=Path(sys.argv[1])
coords=work/'coords.json'
if not coords.exists(): coords=work/'review/coords.json'
d=json.loads(coords.read_text())
file=json.loads((work/'bloom.rigmo').read_text())
assert (file['map']['id'],file['map']['base'])==('wild_west','town')
film=file['projects'][0]
assert (film['id'],film['fps'],film['duration'])==('last_bloom_s01',24,864)
assert [q['frame'] for q in film['cinematography']['cuts']]==[0,82,245,348,437,540,720]
assert len(d)==720
for i,r in enumerate(d):
 assert i==r['f']
 cut=[c for c in film['cinematography']['cuts'] if c['frame']<=i][-1]
 assert r['shot']==cut['label']
def col(s):return np.asarray([v[s] for v in d],dtype=float)
x=85.2+col('horse')[:,0]
z=col('horse')[:,2]+col('z')
assert 134<x[82]<178 and abs(z[82]-22.5)<3 and abs(col('ground')[82]-3.2)<.01
assert (x[82:180]>91).all() and (z[82:180]>22).all()
assert (x[82:241]>87.55).all()
assert (col('z')[:82]>50).all()
assert np.allclose(np.diff(col('z')[:595]),-.4)
assert (col('z')[245:595]+6<50).all()
assert z[719]>z[649] and x[719]>100
for i in [82,150,224,245,297,313,495,576,594,650,719]:
 print(f'{i} horse ({x[i]:.2f},{z[i]:.2f}), speed {d[i]["speed"]:.2f} m/s')
offset=72
d=d[offset:]
c=col('c')
for a,b in [(225,241),(504,522)]:
 # We subtract the uniformly travelling car origin. Acceleration must be identical in both frames.
 acc=np.diff(c[a:b+1],n=2,axis=0)*24**2
 err=np.max(abs(acc-[0,-9.81,0]))
 print(f'{a+offset}–{b+offset}  airborne {(b-a)/24:.3f} s, max acceleration error {err:.3g} m/s², apex {a+offset+c[a:b,1].argmax()}')
 assert err<1e-6
assert abs(c[241,1]-c[246,1]-.30)<.03
assert abs(c[522,1]-c[526,1]-.23)<.03
assert max(abs(col('speed')[225:523]-9.6))<.001
assert abs(col('ankle')[241,0,1]-1.608)<.001
assert abs(col('ankle')[504,1,1]-1.608)<.001
for i in [228,229,517,518]:
 assert col('ankle')[i,1,1]-col('horse')[i,1]>.66
gap=np.linalg.norm(col('hand')[423:441,1]-col('gold')[423:441],axis=1)
assert max(gap)<.001
print('Gold contact 495–512, maximum separation',round(1000*max(gap),4),'mm')
assert np.min(col('horse')[560:645,0])>3
assert col('horse')[640,0]>14
print('PASS · 720 action samples + 144 title frames')
