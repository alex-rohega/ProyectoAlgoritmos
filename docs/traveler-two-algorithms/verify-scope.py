from pathlib import Path
import hashlib,json,re,subprocess
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(__file__).resolve().parent
baseline=json.loads((OUT/'baseline-hashes.json').read_text(encoding='utf8'))
changed=[]
for name,expected in baseline.items():
 p=ROOT/name;h=hashlib.sha256()
 if not p.exists():changed.append(name);continue
 with p.open('rb') as f:
  for chunk in iter(lambda:f.read(1048576),b''):h.update(chunk)
 if h.hexdigest()!=expected:changed.append(name)
assert not changed,changed
def original(name):return subprocess.check_output(['git','show','HEAD:'+name],cwd=ROOT,text=True,encoding='utf8')
def current(name):return (ROOT/name).read_text(encoding='utf8')
name='frontend/src/game/travelerIntro/CharacterAnimator.ts'
assert original(name).replace('Math.min(4,Math.floor(act.progress*5))-2','Math.min(1,Math.floor(act.progress*2))-.5')==current(name)
name='frontend/src/game/travelerIntro/CharacterPerformance.ts'
assert original(name).split('export function performanceFor')[1]==current(name).split('export function performanceFor')[1]
oldLines=[line for line in original(name).splitlines() if not re.match(r"  '3:[456]':",line)]
newLines=[line for line in current(name).splitlines() if not re.match(r"  '3:[456]':",line)]
assert oldLines==newLines
name='frontend/src/game/travelerIntro/introConfig.ts'
dialogues=lambda s:re.search(r'export const DIALOGUES:.*?(?=export const SCENE_LEAD)',s,re.S).group(0)
texts=lambda s:re.findall(r"'([^']*)'",dialogues(s))
old,new=texts(original(name)),texts(current(name))
assert len(old)==10 and len(new)==11 and old[:6]==new[:6] and old[-2:]==new[-2:]
rest=lambda s:re.sub(r'export const ALGORITHM_NAMES = .*?;','',s.replace(dialogues(s),''))
assert rest(original(name))==rest(current(name))
name='frontend/src/components/traveler/intro/MissionTitle.tsx'
assert original(name).replace('Cinco algoritmos.','Dos algoritmos.')==current(name)
name='frontend/src/game/travelerIntro/SceneRenderer.ts'
s=original(name)
for a,b in [('s.dialogueIndex === 4 || s.dialogueIndex === 5','s.dialogueIndex >= 4'),('Math.min(5,Math.floor(progress*5)+1)','Math.min(ALGORITHM_NAMES.length,Math.floor(progress*ALGORITHM_NAMES.length)+1)'),('151 + i * 56','151 + i * 100'),('151+i*56','151+i*100'),("i<2?'","i===0?'")]:s=s.replace(a,b)
assert s==current(name)
report={'protectedFilesVerified':len(baseline),'historicalFilesVerified':sum(n.startswith('results/') for n in baseline),'assetFilesVerified':sum(n.startswith('frontend/src/assets/') for n in baseline),'allProtectedHashesUnchanged':True,'retainedSolversAndSharedAlgorithmHelpersUnchanged':True,'cinematicChangesRestrictedToAuthorizedTextNamesAndPresentationCues':True,'unchangedOriginalDialogueLines':8,'newRequestedDialogueLines':3}
(OUT/'scope-verification.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
print(json.dumps(report))
