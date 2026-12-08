"""Add the 2.0 atlas cells to the existing manifest; preserve every existing asset."""
import json
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'frontend/src/assets/traveler/intro'
SOURCE=Path(__file__).parent/'polish-source-art'
ATLAS={
 'pressBodies':('press-bodies-v2',4,2,[f'press-body-{i}' for i in range(8)]),
 'pressArms':('press-arms-v2',4,2,[f'press-gear-{i}' for i in range(8)]),
 'mouths':('mouths-v2',4,2,['mouth-closed','mouth-parted','mouth-a','mouth-e','mouth-o','mouth-smile','mouth-teeth','mouth-laugh']),
 'turns':('turns-v2',2,2,['head-left','head-back','torso-left','torso-back']),
}
manifest=json.loads((OUT/'manifest.json').read_text(encoding='utf8'))
for key,(file,cols,rows,names) in ATLAS.items():
 im=Image.open(SOURCE/(file+'.png'))
 assert im.mode=='RGBA' and im.getchannel('A').getextrema()[0]==0,key
 im.save(OUT/(file+'.webp'),quality=89,method=4)
 manifest['atlases'][key]={'file':file+'.webp','width':im.width,'height':im.height}
 for i,name in enumerate(names):
  x,y=round(i%cols*im.width/cols),round(i//cols*im.height/rows)
  right,bottom=round((i%cols+1)*im.width/cols),round((i//cols+1)*im.height/rows)
  cell=im.crop((x,y,right,bottom))
  if name.startswith('head-'):
   # The generated head extends less than a grid cell; the next torso starts inside that cell.
   # Stop at the first clear horizontal gap instead of including a second collar fragment.
   alpha=cell.getchannel('A').point(lambda a:255 if a>32 else 0)
   empty=0
   for row in range(cell.height):
    empty=empty+1 if alpha.crop((0,row,cell.width,row+1)).getbbox() is None else 0
    if row>cell.height*.5 and empty>=8:
     cell=cell.crop((0,0,cell.width,row-empty+1));break
  l,t,r,b=cell.getchannel('A').point(lambda a:255 if a>32 else 0).getbbox()
  manifest['sprites'][name]={'atlas':key,'rect':[x+l,y+t,r-l,b-t]}
  cell.crop((l,t,r,b)).save(OUT/'sprites'/(name+'.png'),optimize=True)
for side in ['left','right']:
 sprite=manifest['sprites']['shin-'+side];x,y,w,h=sprite['rect']
 for name,top,length in [('calf',0,.78),('shoe',.73,.27)]:
  manifest['sprites'][name+'-'+side]={'atlas':'character','rect':[x,y+round(h*top),w,round(h*length)]}
manifest['version']=2
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
print(json.dumps({'sprites':len(manifest['sprites']),'newAtlases':list(ATLAS)}))
