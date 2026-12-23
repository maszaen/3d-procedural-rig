"""Render final H.264/AAC and validate the delivered bitstream against the shot manifest."""
from pathlib import Path
import json,subprocess,hashlib,sys,re,time
from zipfile import ZipFile,ZIP_DEFLATED
from scipy.io.wavfile import read
import numpy as np
from voice import analyse,activity
def run(*args):
    print(*args,flush=True)
    subprocess.run(args,check=True)
def digest(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
meta=json.load(open("time.json"))
bounds=meta["cuts"]
fps=meta["fps"]
R=48000
n=45*R
review=Path("review")
dest=Path('Gold-Mine-W.Pit-07.mp4')
def visuals():
    assert bounds[-1]==45*fps
    seen=[]
    for i,(a,b) in enumerate(zip(bounds,bounds[1:]),1):
        ids=[]
        for p in sorted(review.glob(f'S{i:02}_*.jpg')):
            start,last=map(int,re.findall(r'\d+',p.stem)[1:])
            ids.extend(range(start,last+1))
        hashes=json.loads((review/f'S{i:02}.json').read_text())
        assert ids==list(range(a,b))==list(map(int,hashes))
        for j in ids:
            d=digest(f'plates/{j}.jpg')
            assert d==hashes[str(j)]
            seen.append(d)
    assert len(set(seen))==bounds[-1]
    print('All frames verified',len(seen),flush=True)
    run('ffmpeg','-v','error','-y','-framerate',str(fps),'-start_number','0','-i','plates/%d.jpg','-frames:v',str(bounds[-1]),
        '-vf','scale=out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
        '-c:v','libx264','-threads','5','-preset','fast','-crf','15','-movflags','+faststart','-an','plates/picture.mp4')
    (review/'visual.json').write_text(json.dumps(dict(picture=digest('plates/picture.mp4'),timeline=meta,frames=len(seen),source=digest('film.js'))))
def finish():
    assert digest('plates/picture.mp4')==json.loads((review/'visual.json').read_text())['picture']
    run(sys.executable,'voice.py')
    run(sys.executable,'sound.py')
    run('ffmpeg','-v','error','-y','-i','plates/picture.mp4','-i','.audio/mix.wav','-c:v','copy','-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart','-metadata','title=Gold Mine | Pengolahan Air Tambang W.Pit 07',str(dest))
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(dest)]))
    v,a=info['streams']
    assert v['nb_frames']==str(fps*45) and v['r_frame_rate']==f'{fps}/1'
    assert (v['width'],v['height'])==(1920,1080) and float(a['duration'])==float(v['duration'])==45
    assert a['channels']==2 and a['sample_rate']=='48000'
    pts=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_frames','-select_streams','v','-show_entries','frame=pts_time','-of','json',str(dest)]))['frames']
    assert len(pts)==1080 and all(abs(float(f['pts_time'])-i/fps)<.000001 for i,f in enumerate(pts))
    audio=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(dest),'-vn','-f','f32le','-']),'<f4').reshape(-1,2)
    assert n<=len(audio)<n+1024
    audio=audio[:n]
    _,mix=read('.audio/mix.wav')
    _,voice=read('.audio/voice.wav')
    corr=float(np.corrcoef(mix.mean(axis=1),audio.mean(axis=1))[0,1])
    assert corr>.98 and abs(audio).max()<1 and len(voice)==n
    pauses=analyse(voice)
    x,y=activity(voice)
    results=dict(voice=(Path('.audio')/'source.txt').read_text(encoding='utf8').strip(),duration=45,frames=len(pts),sampleRate=R,stereoSamples=n,peakDB=round(float(20*np.log10(abs(audio).max())),3),monoSimilarity=corr,firstVO=x[0]/100,lastVO=y[-1]/100,maxPause=max([round(b-a,2) for a,b in pauses]+[0]),takes=json.load(open('.audio/takes.json')),sha256=digest(dest))
    (review/'master.json').write_text(json.dumps(results,indent=2))
    print(results)
def archive():
    with ZipFile('Review-W.Pit-07.zip','w',ZIP_DEFLATED) as z:
        for pat in ('S*.jpg','*.json','*.md'):
            for p in review.glob(pat):z.write(p)
    # Include all non-library runtime dependencies of the standalone 3D movie and map.
    entries="""import {build} from 'esbuild';
const {metafile}=await build({entryPoints:['film.js','../viewer.ts'],outdir:'tmp',write:false,metafile:true,bundle:true});
console.log(JSON.stringify(Object.keys(metafile.inputs).filter(n=>n.startsWith('../../../src/'))))"""
    files=json.loads(subprocess.check_output(['node','--input-type=module','-e',entries]))
    with ZipFile('Project-W.Pit-07.zip','w',ZIP_DEFLATED) as z:
        z.writestr('package.json',json.dumps({'name':'gold-mine-wpit07','private':True,'type':'module','dependencies':{'three':'0.187.0','esbuild':'0.28.2'}},indent=2))
        z.writestr('README.md',Path('README.md').read_bytes())
        for path in [Path('../../../public/audio/sfx/wind_tall_grass.mp3'),Path('../W.Pit-07.rigmo'),Path('../W.Pit-07.html'),Path('../viewer.ts'),Path('../build.mjs'),Path('../check.ts'),*map(Path,files),Path('../../../src/studio/wPit07Pack.ts')]:
            z.write(path,path.resolve().relative_to(Path('../../..').resolve()))
        for pat in ['*.js','*.mjs','*.py','time.json','roxy.json','Narasi.txt','README.md','W.Pit-07-Film.html','.audio/*.wav','.audio/takes.json','.audio/source.txt']:
            for p in Path('.').glob(pat):
                if p.name!='roxy.wav':z.write(p,'mine-film/wp07/film/'+p.as_posix())
if __name__=='__main__':
    if 'picture' in sys.argv:visuals()
    if 'finish' in sys.argv:finish()
    if 'archive' in sys.argv:archive()
