
const workerURL=URL.createObjectURL(new Blob([$('worker').textContent],{type:'text/javascript'}))
function exportStem(){
 let stem=$('filename').value.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').replace(/(\.(png|bmp|svg|jpg|jpeg|webp))+$/i,'').replace(/[. ]+$/,'')
 if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(stem))stem='_'+stem
 return stem||base
}
function showName(){
 $('filename').placeholder=base||'Automatic'
 $('namePreview').textContent=exportStem()?'PNG · '+exportStem()+'.png':''
}
function buttons(){$('startCrop').disabled=$('openBackground').disabled=!!job;for(let k of ['svg','png','vector','bmp','tile'])$(k).disabled=!!job||!options||(k==='vector'&&options.m===6)}
function finish(msg){
 job?.terminate();job=null;$('cancel').hidden=true;$('job').textContent=msg;buttons()
}
$('cancel').onclick=()=>finish('Export cancelled.')
for(let kind of ['svg','png','vector','bmp','tile'])$(kind).onclick=async()=>{
 const name=exportStem()+({tile:'_tiles.zip',svg:'_image.svg',png:'.png',bmp:'.bmp',vector:'_paths.svg'})[kind]
 if(kind==='tile'&&!validGrid())return $('job').textContent='Choose 1–16 rows and columns with at least one pixel per tile.'
 const worker=job=new Worker(workerURL)
 buttons();$('cancel').hidden=false
 const label='Exporting '+options.ow+' × '+options.oh+' px · '
 $('job').textContent=label+'starting…'
 worker.onerror=()=>finish('Export worker failed. Try current Firefox or Chrome.')
 worker.onmessage=({data})=>{
  if(job!==worker)return
  if(data.error)return finish(data.error)
  if(data.blob){save(data.blob,name);finish('Download requested · '+name);return}
  $('job').textContent=label+data.progress+'%'
 }
 try{
  const config=options
  await sendRender(worker,{...config,w:config.aw,h:config.ah,kind,cols:val('cols'),rows:val('rows')})
 }catch(e){if(job===worker)finish(e.message)}
}
let unit=1
const mm=k=>+(val(k)*unit).toFixed(6)
const materials=[
 ['Raw output','#ffffff','#000000'],
 ['Birch','#efcd97','#44210e','wood'],
 ['Black slate','#2c3338','#dedad2','stone'],
 ['White tile','#f0f2f3','#181b20'],
 ['Basswood','#f8ebd2','#ac7f50','wood'],
 ['Pretreated Wood','#f5e4c5','#25221e','wood'],
 ['Walnut','#75492f','#291811','wood'],
 ['MDF','#bc8c58','#49301d','stone'],
 ['Tan leather','#bd7141','#412116','stone'],
 ['Black anodized aluminum','#1c2023','#e0e4e6'],
 ['Black acrylic','#111218','#bcbfc9'],
 ['Glass on dark backing','#263d42','#d4e8e6'],
 ['Custom colors','#243038','#efe6d0']
]
const rgb=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16))
const light=hex=>rgb(hex).reduce((a,v,i)=>a+v*[.213,.715,.072][i],0)
for(let [title] of materials)$('material').add(new Option(title,title))
// Optional material measurement stays separate from the user's artwork.
let strip=null
function activeStrip(){return strip&&strip.dpi===val('dpi')&&setupCompatible(strip)?strip:null}
$('calibrate').oninput=e=>e.stopPropagation()
function stripSize(){
 const dpi=$('testDpi').value.trim()===''?val('dpi'):val('testDpi'),w=Math.round(88*dpi/25.4),h=Math.round(10*dpi/25.4)
 if(!Number.isFinite(dpi)||dpi<61||dpi>2540||h<24||w>8800)throw Error('Use 61 to 2540 DPI for the reference strip.')
 return {dpi,w,h}
}
$('makeStrip').onclick=async()=>{
 const msg=$('stripMsg')
 let worker
 try{
  const {dpi,w,h}=stripSize()
  $('testDpi').value=dpi
  $('makeStrip').disabled=true
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  const c=cv.getContext('2d')
  for(let i=0;i<=10;i++){
   const shade=Math.round(255*(1-i/10))
   c.fillStyle='rgb('+[shade,shade,shade].join(',')+')'
   c.fillRect(Math.round(w*i/11),0,Math.ceil(w/11)+1,h)
  }
  // Corner guides stay outside the sampled area.
  const r=Math.round(h/8)
  for(const x of [0,w-r])for(const y of [0,h-r]){
   c.fillStyle=x?'white':'black';c.fillRect(x,y,r,r)
  }
  const bitmap=await createImageBitmap(cv)
  worker=new Worker(workerURL)
  const blob=await new Promise((resolve,reject)=>{
   worker.onerror=()=>reject(Error('Reference export failed.'))
   worker.onmessage=({data})=>{
    if(data.error)reject(Error(data.error))
    if(data.blob)resolve(data.blob)
   }
   worker.postMessage({bitmap,kind:'png',w,h,W:88,H:10,m:3,angle:0,fx:1,fy:1,rect:[0,0,w,h],layers:[],
    lo:0,hi:255,br:0,ct:1,gamma:1,s:0,sh:0,hl:0,keep:100},[bitmap])
  })
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download='EmberPixel-Basswood-88x10mm-'+dpi+'dpi.png';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  msg.textContent=w+' × '+h+' px · '+dpi+' DPI · 0 to 100% coverage'
 }catch(e){msg.textContent=e.message}
 finally{worker?.terminate();$('makeStrip').disabled=false}
}
// Find a horizontal band that gets darker toward the right, surrounded by
// lighter wood. Work at low resolution, then sample the original bitmap.
function locateBand(im){
 const cv=document.createElement('canvas'),w=cv.width=360,h=cv.height=Math.min(900,Math.round(im.height*w/im.width))
 const c=cv.getContext('2d');c.drawImage(im,0,0,w,h)
 const pixels=c.getImageData(0,0,w,h).data,stride=w+1,sums=new Float64Array(stride*(h+1))
 for(let y=0;y<h;y++){
  let row=0
  for(let x=0;x<w;x++){
   const j=4*(y*w+x)
   row+=.213*pixels[j]+.715*pixels[j+1]+.072*pixels[j+2]
   sums[(y+1)*stride+x+1]=row+sums[y*stride+x+1]
  }
 }
 function mean(x,y,a,b){
  const i=y*stride+x,j=i+b*stride
  return (sums[j+a]-sums[j]-sums[i+a]+sums[i])/(a*b)
 }
 let best=0,rect
 for(let width=356;width>=Math.max(96,330*w/im.width);width-=6){
  const height=Math.round(width/8.8),r=Math.max(2,Math.round(height*.18)),a=Math.floor(width/11)
  for(let y=r;y<=h-height-r;y+=2)for(let x=0;x<=w-width;x+=3){
   let score=0,prev=0
   for(let k=0;k<11;k++){
    const left=x+Math.round(k*width/11)
    const top=mean(left,y-r,a,r),bottom=mean(left,y+height,a,r)
    const diff=Math.min(top,bottom)-mean(left,y,a,height)
    score+=Math.min(125,diff)*(k/10)-.8*Math.max(0,prev-diff-5)-.18*Math.abs(top-bottom)
    if(k===0)score-=Math.abs(diff)*.8
    prev=diff
   }
   if(x+width+r<=w)score-=Math.max(0,mean(x+width-2*r,y,r,height)-mean(x+width,y,r,height)+60)
   score*=Math.sqrt(width/w)
   if(score>best){best=score;rect=[x/w,y/h,(x+width)/w,(y+height)/h]}
  }
 }
 if(best<=100)return null
 // The first patch can blend into the wood. Estimate its outer edge
 // from the height of the darker patches and the known 88:10 ratio.
 const right=Math.round(rect[2]*w),height=(rect[3]-rect[1])*h
 const start=Math.round(right-height*4.5),span=Math.round(height*4)
 function edgeY(center,sign){
  let max=-Infinity,at=center
  for(let y=Math.round(center-height*.2);y<=center+height*.2;y++){
   if(y<2||y+2>h)continue
   const diff=sign*(mean(start,y-2,span,2)-mean(start,y,span,2))
   if(diff>max){max=diff;at=y}
  }
  return at
 }
 const top=edgeY(rect[1]*h,1),bottom=edgeY(rect[3]*h,-1)
 const left=right-8.8*(bottom-top)*im.height*w/(im.width*h)
 if(left>=0&&Math.abs(left-rect[0]*w)<height*1.5)return [left/w,top/h,right/w,bottom/h]
 return rect
}
const scan=$('scan'),photo=$('scanImage'),sides=['Left','Top','Right','Bottom'].map(k=>$('scan'+k))
let stripBitmap,proposed,anchor,photoDpi
function readBand(){
 const [l,t,r,b]=sides.map(el=>+el.value)
 return [l,t,r-l,b-t]
}
function drawBand(){
 const im=stripBitmap,c=photo.getContext('2d'),[x,y,w,h]=readBand()
 const sx=photo.width/im.width,sy=photo.height/im.height
 c.drawImage(im,0,0,photo.width,photo.height)
 c.save();c.scale(sx,sy)
 c.fillStyle='#07121e88';c.beginPath();c.rect(0,0,im.width,im.height);c.rect(x,y,w,h);c.fill('evenodd')
 c.lineWidth=3/sx;c.strokeStyle='#ffab36';c.strokeRect(x,y,w,h)
 for(let i=0;i<11;i++){
  c.beginPath();c.arc(x+w*(i+.5)/11,y+h/2,5/sx,0,Math.PI*2)
  c.fillStyle='white';c.fill();c.strokeStyle='#173545';c.lineWidth=1.6/sx;c.stroke()
 }
 c.restore()
 proposed=null
 try{
  if(w<330||h<=0||x<0||y<0||x+w>im.width||y+h>im.height||w/h<6.6||w/h>11.5||sides.some(el=>!el.value))
   throw Error('Select the entire horizontal strip, including the blank end. It must span at least 330 photo pixels.')
  proposed=measureStrip(im,photoDpi,[x,y,w,h],$('balance').checked)
  $('scanNote').textContent='11 samples · 50% patch measures '+Math.round(proposed.curve[5]*100)+'% darkness. '+(proposed.balanced?'Wood variation compensated.':'Using strip only.')+' '+dpiAdviceFor(proposed).headline
 }catch(e){$('scanNote').textContent=e.message}
 $('useBand').disabled=!proposed
}
function setBand(coords){
 sides.forEach((el,i)=>{el.max=i%2?stripBitmap.height:stripBitmap.width;el.value=Math.round(coords[i]*el.max)})
 drawBand()
}
function stripPoint(e){
 const r=photo.getBoundingClientRect()
 return [bound((e.clientX-r.left)/r.width,0,1),bound((e.clientY-r.top)/r.height,0,1)]
}
photo.onpointerdown=e=>{
 if(anchor||e.button!==0)return
 anchor=stripPoint(e);photo.setPointerCapture(e.pointerId)
}
photo.onpointermove=e=>{
 if(!anchor||!photo.hasPointerCapture(e.pointerId))return
 const [x,y]=stripPoint(e),[a,b]=anchor
 setBand([Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)])
}
photo.onlostpointercapture=()=>anchor=null
scan.oninput=e=>{e.stopPropagation();drawBand()}
// Single-density tonal response is evidence for a comparison, not a spot-size measurement.
// Require agreement across the middle patches; ignore small deviations and limit trial changes.
function dpiAdviceFor(profile){
 const {dpi,curve}=profile,mid=curve[5],errors=curve.slice(2,9).map((v,i)=>v-(i+2)/10)
 const bias=errors.reduce((sum,e)=>sum+e,0)/errors.length
 const positive=errors.filter(e=>e>.035).length,negative=errors.filter(e=>e<-.035).length
 let factor=1,reason='The response does not consistently favor a higher or lower density. Keep this DPI as the baseline and inspect fine detail on the material.'
 if(mid>.58&&bias>.055&&positive>=5){
  factor=mid>.72&&bias>.13?.8:.9
  reason='The strip darkens faster than the reference coverage, which can indicate overlapping marks or tonal compression. Compare wider dot spacing to preserve shadow separation.'
 }else if(mid<.42&&bias<-.055&&negative>=5){
  factor=mid<.28&&bias<-.13?1.2:1.1
  reason='The strip darkens more slowly than expected. Compare a slightly tighter dot grid if marks look separated; weak marking or material response can also cause this curve.'
 }
 const target=factor===1?dpi:Math.min(2540,Math.max(61,Math.round(dpi*factor)))
 const changed=target!==dpi
 if(factor!==1&&!changed)reason+=' Already at the test-strip DPI limit.'
 const spacing=target===dpi?25.4/dpi:25.4/target
 const headline=(changed?'Suggested next test: ':'Keep baseline: ')+target+' DPI · '+spacing.toFixed(4)+' mm/dot'
 return {target,headline,description:'Tested '+dpi+' DPI · 50% patch: '+Math.round(mid*100)+'% relative darkness. '+reason}
}
function updateDpiAdvice(){
 const visible=!!strip&&$('material').value==='Basswood'&&setupCompatible(strip)
 $('dpiCalibration').hidden=$('dpiAdvice').hidden=!visible
 if(!visible)return
 const a=dpiAdviceFor(strip)
 $('dpiResult').textContent=$('dpiAdviceResult').textContent=a.headline
 $('dpiReason').textContent=$('dpiAdviceReason').textContent=a.description
 $('useTestDpi').disabled=$('applyDpiAdvice').disabled=val('dpi')===a.target
 $('nextStripDpi').disabled=val('testDpi')===a.target&&$('testDpi').value!==''
}
function applySuggestedDpi(){
 if(!strip||$('material').value!=='Basswood'||!setupCompatible(strip))return
 const target=dpiAdviceFor(strip).target
 if(val('dpi')===target)return
 $('dpi').value=target;group=null;schedule('dpi')
}
$('useTestDpi').onclick=$('applyDpiAdvice').onclick=applySuggestedDpi
$('nextStripDpi').onclick=()=>{
 if(!strip||!setupCompatible(strip))return
 const a=dpiAdviceFor(strip)
 $('testDpi').value=a.target
 $('stripMsg').textContent='Ready to download an '+a.target+' DPI reference. Engrave it and load its photo to check the response at that DPI.'
 updateDpiAdvice()
}
$('testDpi').addEventListener('input',updateDpiAdvice)
function applyStrip(value){
 value={...value,setup:measuredSetup(),sessionKey:setupKey(currentSetup())};recordTrial(value)
 strip=value;setProjectDirty()
 $('stripMsg').textContent='Strip measured · '+strip.dpi+' DPI. The 50% patch measures '+Math.round(strip.curve[5]*100)+'% darkness. Check Recommendations in step 3.'
 $('rawCheck').checked=false
 viewProof();review()
}
$('useBand').onclick=()=>{if(proposed){applyStrip(proposed);scan.close()}}
$('cancelBand').onclick=()=>scan.close()
scan.onclose=()=>{
 stripBitmap?.close();stripBitmap=proposed=anchor=null
 photo.width=1;photo.height=1
}
function reviewPhoto(im,dpi){
 stripBitmap=im;photoDpi=dpi
 const scale=Math.min(1400/im.width,1050/im.height)
 photo.width=Math.round(im.width*scale);photo.height=Math.round(im.height*scale)
 const rect=locateBand(im)
 $('balance').checked=true
 $('scanFound').textContent=rect?'Check the orange outline. Each dot should sit inside a separate patch.':'Select the strip manually. Include all 11 patches.'
 setBand(rect||[.1,.45,.9,.55])
 scan.showModal()
}

function measureStrip(im,dpi,rect=[0,0,im.width,im.height],balance=false){

 const cv=document.createElement('canvas');cv.width=1100;cv.height=125
 const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(im,...rect,0,0,1100,125)
 const [x,y,w,h]=rect
 let base=null
 if(balance&&y>=h*.45&&y+1.45*h<=im.height){
  const bg=document.createElement('canvas');bg.width=1100;bg.height=40
  const ctx=bg.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(im,x,y-.45*h,w,h*.22,0,0,1100,20)
  ctx.drawImage(im,x,y+1.23*h,w,h*.22,0,20,1100,20)
  const levels=[]
  for(let i=0;i<=10;i++){
   const p=ctx.getImageData(i*100+22,0,56,40).data
   let above=0,below=0
   for(let j=0;j<p.length;j+=4){
    const l=(p[j]*.213+p[j+1]*.715+p[j+2]*.072)/1120
    if(j<4480)above+=l;else below+=l
   }
   if(Math.abs(above-below)>35||Math.min(above,below)<100)break
   levels.push((above+below)/2)
  }
  if(levels.length===11)base=levels
 }
 const values=[],variation=[];
 for(let i=0;i<=10;i++){
  const pixels=c.getImageData(i*100+22,30,56,65).data,avg=[0,0,0];let sum=0,squares=0;
  for(let j=0;j<pixels.length;j+=4){
   if(pixels[j+3]<255)throw Error('Use an opaque photo of the strip.')
   for(let k=0;k<3;k++)avg[k]+=pixels[j+k]/(56*65);
   const l=.213*pixels[j]+.715*pixels[j+1]+.072*pixels[j+2];sum+=l;squares+=l*l;
  }
  variation.push(Math.sqrt(Math.max(0,squares/(56*65)-(sum/(56*65))**2)));
  values.push('#'+avg.map(v=>Math.round(bound(v*(base?bound(base[0]/base[i],.85,1.15):1),0,255)).toString(16).padStart(2,'0')).join(''))
 }
 const paper=values[0],ink=values[10],range=light(paper)-light(ink)
 if(range<30)throw Error('Insufficient contrast. Check lighting and put the blank end on the left.')
 const curve=values.map(v=>bound((light(paper)-light(v))/range,0,1))
 for(let i=1;i<=10;i++){
  if(curve[i]<curve[i-1]-.09)throw Error('Uneven steps. Check alignment, glare and shadows.')
  curve[i]=Math.max(curve[i-1],curve[i])
 }
 if(curve[5]<.1||curve[5]>.95)throw Error('Midtones are indistinct. Check the strip and photo exposure.')
 return {paper,ink,curve,dpi,contrast:range,patchVariation:Math.max(variation[0],variation[10]),balanced:!!base,setup:measuredSetup(),sessionKey:setupKey(currentSetup())}
}
let reading=0
$('stripPhoto').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 e.target.value=''
 const id=++reading
 let im
 try{
  const {dpi}=stripSize()
  $('testDpi').value=dpi
  im=await decodePhotoBitmap(f)
  if(id!==reading)return
  if(im.width<330||im.height<20)throw Error('Use a larger photo. The strip must span 330 pixels or more.')
  const ratio=im.width/im.height
  if(ratio>=8&&ratio<=9.6)applyStrip(measureStrip(im,dpi))
  else{reviewPhoto(im,dpi);im=null}
 }catch(err){if(id===reading)$('stripMsg').textContent='Profile unchanged. '+err.message}
 finally{im?.close()}
}
$('forgetStrip').onclick=()=>{
 reading++;strip=null;setProjectDirty();$('stripMsg').textContent='';viewProof();review()
}
let proofCache
// A 3x3 weighted footprint models the visual blending of nearby marks.
// The exponential curve compresses dense regions toward the wood stain.
function basswoodTone(im,spread,profile){
 const {width:w,height:h,data}=im,out=new Float32Array(w*h)
 const gain=1.1+4*spread,norm=1-Math.exp(-gain)
 for(let y=0;y<h;y++){
  const above=y?-w:0,below=y<h-1?w:0
  for(let x=0;x<w;x++){
   const i=y*w+x,L=x?-1:0,R=x<w-1?1:0
   const avg=(4*data[i*4]+2*(data[(i+L)*4]+data[(i+R)*4]+data[(i+above)*4]+data[(i+below)*4])
    +data[(i+above+L)*4]+data[(i+above+R)*4]+data[(i+below+L)*4]+data[(i+below+R)*4])/4080
   const blend=.63+1.4*spread
   const darkness=1-((1-blend)*data[i*4]/255+blend*avg)
   if(profile){
    // Interpolate the observed darkness at each 10% coverage step.
    const pos=darkness*10,k=Math.min(9,Math.floor(pos)),f=pos-k
    out[i]=1-(profile.curve[k]*(1-f)+profile.curve[k+1]*f)
   }else out[i]=1-(1-Math.exp(-gain*darkness))/norm
  }
 }
 return out
}
function viewProof(){
 $('finishSummary').textContent=$('material').value+' · '+$('mode').value
 const n=$('material').selectedIndex,custom=n===materials.length-1
 let [title,paper,ink,texture]=materials[n]
 if(custom){paper=$('paper').value;ink=$('ink').value}
 const bass=title==='Basswood',profile=bass&&activeStrip()
 $('calibrate').hidden=!bass
 $('profileState').textContent=!strip?'Default estimate':profile?'Photo profile active · '+strip.dpi+' DPI'+(strip.setup?' · matching setup':' · unbound session estimate'):!setupCompatible(strip)?'Profile paused · setup differs or is unconfirmed':'Profile paused · requires '+strip.dpi+' DPI'
 $('forgetStrip').hidden=!strip
 updateDpiAdvice()
 if(profile){paper=profile.paper;ink=profile.ink}
 $('bassNote').hidden=!bass;$('spreadNote').hidden=bass
 $('pretreatedNote').hidden=title!=='Pretreated Wood'
 const pale=light(ink)>light(paper),inv=$('invert').checked
 $('colors').hidden=!custom
 $('surfaceTools').hidden=!n
 $('textureBox').hidden=!texture
 $('polarity').textContent=inv?'Inverted export · highlights become marks.':'Normal export · shadows become marks.'
 $('suggest').textContent=!n?'Black pixels represent marks.':Math.abs(light(ink)-light(paper))<12?'Low contrast between mark and surface.':pale?(inv?'Light marks on dark material. Leave inversion off in PIC Convert.':'For a positive image with light marks, check Invert image.'):(inv?'Uncheck Invert image for a positive image with dark marks.':'Dark marks on light material.')
 $('swatch').style.background='linear-gradient(90deg,'+paper+' 50%,'+ink+' 50%)'
 $('spreadVal').textContent=val('spread')+'%'
 const raw=!n||$('rawCheck').checked
 $('viewTitle').textContent=raw?'Raw dots / export preview':title+(profile?' / photo estimate':' / estimated finish')
 if(!proofCache)return
 const {im,w,h}=proofCache,out=$('result')
 out.width=w;out.height=h
 let ctx=out.getContext('2d')
 ctx.fillStyle=raw?'white':paper;ctx.fillRect(0,0,w,h)
 if(raw){ctx.putImageData(im,0,0);decorate();return}
 const surface=rgb(paper),mark=rgb(ink),pixels=ctx.createImageData(w,h),dst=pixels.data,src=im.data
 const spread=val('spread')/400,grain=texture&&$('grain').checked
 const wood=bass?basswoodTone(im,spread,profile):null
 let seed=149
 for(let y=0;y<h;y++){
  const line=grain&&texture==='wood'?4*Math.sin(y*.32)+2*Math.sin(y*.77):0
  for(let x=0;x<w;x++){
   const j=(y*w+x)*4,i=(y*im.width+x)*4
   let f=1
   if(x<im.width&&y<im.height){
    f=wood?wood[i/4]:src[i]/255
    if(!wood&&spread&&f){
     const neighbors=(x?255-src[i-4]:0)+(x+1<im.width?255-src[i+4]:0)+(y?255-src[i-4*im.width]:0)+(y+1<im.height?255-src[i+4*im.width]:0)
     f*=1-spread*neighbors/255
    }
   }
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const fiber=bass&&grain?3*Math.sin(x*.48+Math.sin(y*.013))+2*Math.cos(x*1.31+y*.024):0
   const tint=grain?fiber+line*(bass ? .35 : 1)+((seed>>>24)/255-.5)*(texture==='wood'?9:19):0
   for(let c=0;c<3;c++)dst[j+c]=mark[c]+(surface[c]-mark[c])*f+tint
   dst[j+3]=255
  }
 }
 ctx.putImageData(pixels,0,0);decorate()
}
let layers=[],active=-1,layerDrag,detailWorker,epoch=0
const controls=['arc','words','font','shade','posX','posY','sizeL','turn','opacity','visible']
function selectLayer(i){
 active=i
 $('layerPanel').hidden=i<0
 $('stack').replaceChildren()
 layers.forEach((l,j)=>$('stack').add(new Option((l.visible?'':'[off] ')+(l.image?l.name:l.words||'Empty text'),j)))
 $('place').checked=false;$('result').classList.remove('moving')
 if(i<0)return
 $('stack').selectedIndex=i
 $('lettering').hidden=!!layers[i].image
 for(const k of controls)$(k)[k==='visible'?'checked':'value']=layers[i][k]
 $('raise').disabled=i===0;$('lower').disabled=i===layers.length-1
}
function addLayer(extra){
 layers.unshift({arc:0,words:'Your text',font:'sans-serif',shade:'black',posX:50,posY:50,sizeL:40,opacity:100,turn:0,visible:true,...extra})
 selectLayer(0);$('layerMsg').textContent='';schedule()
}
$('addText').onclick=()=>{addLayer({});$('words').select()}
$('addPic').onchange=async e=>{
 const f=e.target.files[0],stamp=serial;e.target.value=''
 if(!f)return
 let url,im
 try{
  const remaining=32000000-layers.reduce((a,l)=>a+(l.image?l.image.width*l.image.height:0),0);if(layers.length>=100||remaining<1)throw Error('Image layer limit reached.');
  if(isTiff(f))im=await decodeTiffImage(f,remaining);else{if(!/\.(png|jpe?g|webp|bmp)$/i.test(f.name))throw Error();await preflightRaster(f,remaining);url=URL.createObjectURL(f);im=new Image();
  im.src=url;await im.decode()}
  if(stamp!==serial)return
  checkRasterDimensions(im.width,im.height,remaining);
  if(layers.reduce((a,l)=>a+(l.image?l.image.width*l.image.height:0),im.width*im.height)>32000000)throw Error()
  addLayer({image:im,name:f.name})
 }catch(err){$('layerMsg').textContent=isTiff(f)&&err.message?err.message:'Try PNG, JPEG, BMP, WebP or TIFF. Image layers share a 32 MP limit.'}
 finally{if(url)URL.revokeObjectURL(url)}
}
for(let [k,d] of [['raise',-1],['lower',1],['remove',0]])$(k).onclick=()=>{
 const [l]=layers.splice(active,1)
 if(d)layers.splice(active+d,0,l)
 selectLayer(Math.min(active+d,layers.length-1));schedule()
}
$('layerPanel').oninput=e=>{
 e.stopPropagation()
 const el=e.target,k=el.id
 if(k==='stack')return selectLayer(el.selectedIndex)
 if(k==='place'){
  $('result').classList.toggle('moving',el.checked)
  if(el.checked){$('wipe').checked=false;paintSplit()}
  if(el.checked&&innerWidth<=960)$('proof').scrollIntoView({block:'center'})
  return
 }
 if(!controls.includes(k)||!el.validity.valid||(el.type==='number'&&!el.value))return
 layers[active][k]=el.type==='checkbox'?el.checked:['range','number'].includes(el.type)?+el.value:el.value
 if(k==='words'||k==='visible')$('stack').selectedOptions[0].textContent=(layers[active].visible?'':'[off] ')+(layers[active].name||layers[active].words||'Empty text')
 schedule()
}
$('layerPanel').onfocusout=e=>{
 const el=e.target
 if(active>=0&&el.type==='number')el.value=layers[active][el.id]
}
async function sendRender(worker,config){
 const list=layers.filter(l=>l.visible).reverse().map(l=>({...l}))
 const bitmap=await createImageBitmap(src)
 const transfer=[bitmap]
 try{
  for(const l of list)if(l.image){l.image=await createImageBitmap(l.image);transfer.push(l.image)}
  if(![job,previewWorker,detailWorker].includes(worker))return
  const mask=strokes.length?await createImageBitmap($('mask')):null
  if(mask)transfer.push(mask)
  worker.postMessage({...config,bitmap,mask,layers:list},transfer)
 }finally{transfer.forEach(b=>b.close())}
}
function patternTip(select,output){
 const name=select.options[select.selectedIndex].text
 const entry=Array.from($('guide').querySelectorAll('dt')).find(el=>el.textContent===name)
 output.textContent=name+' — '+entry.nextElementSibling.textContent
}
function updateTip(){patternTip($('mode'),$('tipA'))}
$('mode').oninput=updateTip
updateTip()
function point(e,c=proofCache){
 const r=$('result').getBoundingClientRect()
 const scale=Math.min(r.width/c.w,r.height/c.h)
 return [e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2].map((v,i)=>100*(.5+v/(scale*(i?c.im.height:c.im.width))+(i?c.h-c.im.height:c.w-c.im.width)/2/(i?c.im.height:c.im.width)))
}
$('result').onpointerdown=e=>{
 if(!proofCache||e.button!==0||layerDrag)return
 clearDetail()
 let [x,y]=point(e)
 if(!$('place').checked){
  if($('wipe').checked){$('result').setPointerCapture(e.pointerId);moveSplit(x)}
  return
 }
 const l=layers[active]
 layerDrag={id:e.pointerId,x:l.posX-x,y:l.posY-y,cache:proofCache}
 $('result').setPointerCapture(e.pointerId)
}
$('result').onpointermove=e=>{
 if(e.pointerId!==layerDrag?.id){
  if(!proofCache)return
  const [x,y]=point(e)
  if($('wipe').checked&&$('result').hasPointerCapture(e.pointerId)&&!$('place').checked)return moveSplit(x)
  magnify(e,x,y);return
 }
 const [x,y]=point(e,layerDrag.cache),l=layers[active]
 $('posX').value=l.posX=+bound(x+layerDrag.x,0,100).toFixed(1)
 $('posY').value=l.posY=+bound(y+layerDrag.y,0,100).toFixed(1)
 schedule()
}
$('result').onlostpointercapture=$('result').onpointerup=$('result').onpointercancel=()=>{layerDrag=null}
// A square-root scale keeps sparse tones visible beside tall peaks.
function drawHistogram(hist){
 const ctx=$('hist').getContext('2d'),max=Math.max(...hist),n=hist.reduce((a,b)=>a+b,0)
 ctx.clearRect(0,0,256,65)
 for(let x=0;x<256;x++){
  ctx.fillStyle=x===0||x===255?'#ff965d':'#ffb769'
  ctx.fillRect(x,65,1,-64*Math.sqrt(hist[x]/(max||1)))
 }
 const pct=x=>(100*x/(n||1)).toFixed(1)+'%'
 $('clip').textContent=n?'Before dithering · '+pct(hist[0])+' black / '+pct(hist[255])+' white'+(Math.max(hist[0],hist[255])>.05*n?' · Check for lost detail.':''):'No visible area'
}
function validGrid(){
 return options&&['cols','rows'].every((k,i)=>Number.isInteger(val(k))&&val(k)>=1&&val(k)<=Math.min(16,i?options.oh:options.ow,i?options.H:options.W))
}
function drawGrid(){
 if(!$('tiles').open)return
 const g=$('grid'),c=g.getContext('2d')
 g.width=0
 if(!validGrid()||!proofCache)return $('tileInfo').textContent='Wait for Ready and choose 1–16 rows and columns, with at least 1 mm per tile.'
 const {ow,oh,W,H}=options,C=val('cols'),R=val('rows')
 const scale=Math.min(320/ow,180/oh)
 g.width=Math.max(1,Math.round(ow*scale));g.height=Math.max(1,Math.round(oh*scale))
 c.drawImage(clean,0,0,g.width,g.height)
 c.fillStyle='#ed6420'
 for(let i=1;i<C;i++)c.fillRect(Math.round(g.width*Math.floor(W*i/C)/W),0,2,g.height)
 for(let i=1;i<R;i++)c.fillRect(0,Math.round(g.height*Math.floor(H*i/R)/H),g.width,2)
 $('tileInfo').textContent=C*R+' tiles · '+Math.floor(W/C)+'–'+Math.ceil(W/C)+' × '+Math.floor(H/R)+'–'+Math.ceil(H/R)+' mm. Whole-mm positions and sizes in layout.csv.'
}
$('tiles').oninput=e=>{e.stopPropagation();drawGrid()}
$('tiles').ontoggle=drawGrid
const desktop=matchMedia('(min-width:861px)')

const steps=[...$('steps').querySelectorAll('button')]
let step=1
function showStep(n){
 step=n
 steps.forEach(b=>{
  if(+b.dataset.step===n)b.setAttribute('aria-current','step')
  else b.removeAttribute('aria-current')
 })
 Array.from($('pages').children).forEach((page,i)=>page.hidden=!!n&&i+1!==n)
 $('pages').classList.toggle('all',!n)
 if(!n)for(const id of ['layers','manual','formats'])$(id).open=true
 if(n>1&&$('place').checked){$('place').checked=false;$('result').classList.remove('moving');paintSplit()}
 $('pager').hidden=!n
 $('back').disabled=n===1
 $('next').hidden=n===4
 if(n&&n<4)$('next').textContent='Next · '+['','Material & style','Recommendations','Export'][n]+' →'
 $('pages').scrollTop=0
 if(!desktop.matches)$('settings').scrollIntoView({block:'start'})
}
steps.forEach(b=>b.onclick=()=>showStep(+b.dataset.step))
$('next').onclick=()=>showStep(step+1)
$('back').onclick=()=>showStep(step-1)
const clean=canvas()
function alignDivider(){
 const out=$('result'),stage=$('stage'),line=$('divider')
 const enabled=$('wipe').checked
 $('compareBar').hidden=!enabled
 out.classList.toggle('comparing',enabled)
 line.hidden=!enabled||$('place').checked||!clean.width||out.hidden
 if(line.hidden)return
 const r=out.getBoundingClientRect(),s=stage.getBoundingClientRect()
 const scale=Math.min(r.width/clean.width,r.height/clean.height)
 const width=clean.width*scale,height=clean.height*scale
 const x=r.left-s.left+stage.scrollLeft+(r.width-width)/2+width*val('split')/100
 const y=r.top-s.top+stage.scrollTop+(r.height-height)/2
 Object.assign(line.style,{left:x+'px',top:y+'px',height:height+'px'})
 line.firstElementChild.style.left=(bound(x,20,stage.clientWidth-20)-x-17)+'px'
}
const resizeProof=new ResizeObserver(alignDivider)
resizeProof.observe($('result'));resizeProof.observe($('stage'))

function decorate(){
 const out=$('result')
 clean.width=out.width;clean.height=out.height;clean.getContext('2d').drawImage(out,0,0)
 paintSplit();drawGrid()
}
function paintSplit(){
 alignDivider()
 if(!proofCache||!clean.width)return
 const c=$('result').getContext('2d')
 c.drawImage(clean,0,0)
 if(!$('wipe').checked)return
 const x=Math.round(val('split')/100*clean.width)
 c.save();c.beginPath();c.rect(0,0,x,clean.height);c.clip();c.drawImage($('before'),0,0);c.restore()

}
function moveSplit(x){$('split').value=bound(x*proofCache.im.width/proofCache.w,0,100);paintSplit()}
$('viewer').oninput=$('split').oninput=e=>{
 e.stopPropagation();clearDetail()
 if(e.target.id==='wipe'&&$('wipe').checked){$('place').checked=false;$('result').classList.remove('moving')}
 paintSplit()
}
function expand(on){
 $('proof').classList.toggle('expanded',on)
 $('full').textContent=on?'Exit full screen':'Full screen'
}
$('full').onclick=async()=>{
 if($('proof').classList.contains('expanded')){
  expand(false);if(document.fullscreenElement)await document.exitFullscreen()
 }else{
  expand(true);try{await $('proof').requestFullscreen()}catch{}
 }
}
document.onfullscreenchange=()=>{
 // Firefox can consume Escape itself when leaving native full screen.
 const escaped=!document.fullscreenElement&&$('proof').classList.contains('expanded')
 if(escaped&&cropDraft)finishCrop(false)
 expand(!!document.fullscreenElement)
}
let delay
function clearDetail(){
 epoch++;clearTimeout(delay);detailWorker?.terminate();detailWorker=null
 $('lens').hidden=true;$('lmsg').textContent=''
}
$('result').onpointerleave=clearDetail
function magnify(e,x,y){
 clearDetail()
 if(!val('mag')||!options||x<0||x>100||y<0||y>100)return
 const cv=$('lens'),ctx=cv.getContext('2d'),z=val('mag'),ticket=epoch
 cv.hidden=false;cv.style.left=bound(e.clientX-90,0,innerWidth-190)+'px';cv.style.top=bound(e.clientY-90,0,innerHeight-190)+'px'
 ctx.imageSmoothingEnabled=false;ctx.fillStyle='white';ctx.fillRect(0,0,180,180)
 ctx.drawImage(clean,90-x*proofCache.im.width*z/100,90-y*proofCache.im.height*z/100,clean.width*z,clean.height*z)
 $('lmsg').textContent='Preview · pause for export dots'
 delay=setTimeout(async()=>{
  const {aw:w,ah:h}=options,px=Math.min(w-1,Math.floor(x*w/100)),py=Math.min(h-1,Math.floor(y*h/100))
  const radius=Math.ceil(90/z),left=Math.max(0,px-radius),top=Math.max(0,py-radius)
  const dw=Math.min(w,px+radius)-left,dh=Math.min(h,py+radius)-top
  const worker=detailWorker=new Worker(workerURL)
  const fail=()=>{if(ticket===epoch){clearDetail();$('lmsg').textContent='Detail unavailable'}}
  worker.onerror=fail
  worker.onmessage=({data})=>{
   if(ticket!==epoch)return
   if(data.error)return fail()
   if(data.progress!=null){$('lmsg').textContent='Rendering dots · '+data.progress+'%';return}
   worker.terminate();detailWorker=null
   const im=new ImageData(dw,dh)
   data.proof.forEach((q,i)=>{im.data.fill(q,i*4,i*4+3);im.data[4*i+3]=255})
   const temp=canvas();temp.width=dw;temp.height=dh;temp.getContext('2d').putImageData(im,0,0)
   ctx.fillRect(0,0,180,180);ctx.drawImage(temp,90-(px-left)*z,90-(py-top)*z,dw*z,dh*z)
   $('lmsg').textContent='Raw export · '+z+'× · pixel '+px+', '+py
  }
  try{await sendRender(worker,{...options,w,h,ow:w,oh:h,kind:'detail',detail:{left,top,dw,dh}})}catch{fail()}
 },220)
}
let strokes=[],stroke=null
function paintMask(){
 const m=$('mask'),raw=$('raw')
 m.width=raw.width;m.height=raw.height
 const c=m.getContext('2d'),w=m.width,h=m.height
 c.lineCap=c.lineJoin='round';c.strokeStyle=c.fillStyle='#ff4040'
 for(const a of stroke?[...strokes,stroke]:strokes){
  c.globalCompositeOperation='source-over'
  if(a.tool===2){c.drawImage(a.area,0,0);continue}
  if(a.tool===1){c.fillRect(0,0,w,h);c.globalCompositeOperation='destination-out'}
  if(a.tool===4)c.globalCompositeOperation='destination-out'
  c.lineWidth=a.width*w/100;c.beginPath()
  for(const [x,y] of a.points)c.lineTo(x*w,y*h)
  if(a.tool===1)c.fill()
  else{const [x,y]=a.points[0];if(a.points.length===1)c.lineTo(x*w+.01,y*h);c.stroke()}
 }
 updateMaskView()
}
function flood(x,y){
 const raw=$('raw'),w=raw.width,h=raw.height,n=w*h
 const d=raw.getContext('2d').getImageData(0,0,w,h).data
 const seed=Math.min(w-1,Math.floor(x*w))+Math.min(h-1,Math.floor(y*h))*w
 const seen=new Uint8Array(n),queue=new Uint32Array(n),im=new ImageData(w,h)
 let end=0
 const limit=3*val('tol')**2
 function visit(i){
  if(seen[i])return
  seen[i]=1
  let dist=0
  for(let k=0;k<4;k++)dist+=(d[4*i+k]-d[4*seed+k])**2
  if(dist<=limit){queue[end++]=i;im.data[4*i]=im.data[4*i+3]=255}
 }
 visit(seed)
 for(let t=0;t<end;t++){
  const i=queue[t]
  if(i%w)visit(i-1)
  if(i%w<w-1)visit(i+1)
  if(i>=w)visit(i-w)
  if(i<n-w)visit(i+w)
 }
 const area=canvas();area.width=w;area.height=h;area.getContext('2d').putImageData(im,0,0)
 return area
}
// Local, nondestructive color segmentation. No model or photo is uploaded.
// The dominant border-color cluster is inferred from evenly spaced samples.
function autoBackgroundMask(){
 const raw=$('raw'),w=raw.width,h=raw.height,n=w*h,d=raw.getContext('2d').getImageData(0,0,w,h).data;
 const samples=[],step=Math.max(1,Math.floor(Math.max(w,h)/180));
 for(let x=0;x<w;x+=step){samples.push(x);if(h>1)samples.push((h-1)*w+x)}
 for(let y=step;y<h-1;y+=step){samples.push(y*w);if(w>1)samples.push(y*w+w-1)}
 const limit=3*val('tol')**2,clusterLimit=Math.max(3*12**2,limit),colorDistance=(a,b)=>{
  const i=4*a,j=4*b;if(d[i+3]<16&&d[j+3]<16)return 0;
  return (d[i]-d[j])**2+(d[i+1]-d[j+1])**2+(d[i+2]-d[j+2])**2+(d[i+3]-d[j+3])**2;
 };
 let seed=samples[0],best=0;
 for(const s of samples){let count=0;for(const p of samples)if(colorDistance(s,p)<=clusterLimit)count++;if(count>best){best=count;seed=s}}
 if(best<samples.length*.36)throw Error('No consistent edge color. Click individual background areas or use the Erase brush.');
 const seen=new Uint8Array(n),queue=new Uint32Array(n);let end=0;
 function visit(i){if(seen[i])return;seen[i]=1;if(colorDistance(i,seed)<=limit||d[4*i+3]<16)queue[end++]=i}
 for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x)}
 for(let y=1;y<h-1;y++){visit(y*w);visit(y*w+w-1)}
 for(let p=0;p<end;p++){const i=queue[p];if(i%w)visit(i-1);if(i%w<w-1)visit(i+1);if(i>=w)visit(i-w);if(i<n-w)visit(i+w)}
 if(!end||end>=n*.98)throw Error('Auto erase would remove almost all of the image. Lower tolerance or click the background manually.');
 let removed=new Uint8Array(n);for(let p=0;p<end;p++)removed[queue[p]]=1;
 for(let k=0;k<val('bgRefine');k++){const next=removed.slice();for(let i=0;i<n;i++)if(removed[i]){if(i%w)next[i-1]=1;if(i%w<w-1)next[i+1]=1;if(i>=w)next[i-w]=1;if(i<n-w)next[i+w]=1}removed=next}
 const image=new ImageData(w,h);let count=0;for(let i=0;i<n;i++)if(removed[i]){image.data[4*i]=image.data[4*i+3]=255;count++}
 if(count>=n*.98)throw Error('Edge refinement would erase nearly all of the image. Reduce refinement.');
 const area=canvas();area.width=w;area.height=h;area.getContext('2d').putImageData(image,0,0);
 return {area,pct:Math.round(count/n*100)};
}
function updateMaskView(){
 const mode=$('maskView').value,cutout=$('cutout');
 for(const k of ['white','black','transparent'])editor.classList.toggle('preview-'+k,mode===k);
 cutout.hidden=mode==='overlay';if(cutout.hidden)return;
 const raw=$('raw'),mask=$('mask');cutout.width=raw.width;cutout.height=raw.height;
 const c=cutout.getContext('2d');c.drawImage(raw,0,0);c.globalCompositeOperation='destination-out';c.drawImage(mask,0,0);
}
$('maskView').onchange=updateMaskView;
$('autoBackground').onclick=()=>{
 if(!cropDraft||stroke||drag)return;
 const status=$('backgroundStatus');try{
  const {area,pct}=autoBackgroundMask(),old=cropDraft.autoArea,i=strokes.findIndex(x=>x===old),entry={tool:2,area};
  strokes=i<0?[...strokes,entry]:strokes.map((s,j)=>j===i?entry:s);cropDraft.autoArea=entry;
  paintMask();schedule();status.textContent=pct+'% erased by edge color. Review the subject; adjust tolerance or clean up with Erase / Restore.';
 }catch(e){status.textContent=e.message||'Could not erase automatically.'}
};
$('trimSubject').onclick=()=>{
 if(!cropDraft||stroke||drag)return;
 const mask=$('mask'),w=mask.width,h=mask.height,d=mask.getContext('2d').getImageData(0,0,w,h).data;
 const raw=$('raw').getContext('2d').getImageData(0,0,w,h).data;
 const [L,T,R,B]=bounds(),l0=Math.max(0,Math.floor(L*w/src.width)),t0=Math.max(0,Math.floor(T*h/src.height)),r0=Math.min(w,Math.ceil(R*w/src.width)),b0=Math.min(h,Math.ceil(B*h/src.height));
 let l=w,t=h,r=-1,b=-1;for(let y=t0;y<b0;y++)for(let x=l0;x<r0;x++){const i=(y*w+x)*4;if(d[i+3]<128&&raw[i+3]>=16){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}}
 if(r<l||b<t){$('backgroundStatus').textContent='No remaining subject to crop.';return}
 const pad=Math.max(1,Math.ceil(Math.max(w,h)*.01));
 clearPhysicalTarget('Subject crop is free-form. Fit crop to size again to lock a physical size.');
 applyCrop([Math.max(L,(l-pad)*src.width/w),Math.max(T,(t-pad)*src.height/h),Math.min(R,(r+1+pad)*src.width/w),Math.min(B,(b+1+pad)*src.height/h)]);
 $('backgroundStatus').textContent='Crop fitted to remaining subject with a small margin. Choose Crop rectangle to inspect and adjust.';
};
$('tools').oninput=e=>{
 e.stopPropagation()
 const t=$('tool').selectedIndex
 $('tolBox').hidden=t!==2;$('radiusBox').hidden=t<3;$('backgroundTools').hidden=t!==2;$('maskViewBox').hidden=!t
 if(!t){$('maskView').value='overlay';updateMaskView()}
 box.style.display=t?'none':''
 $('trimPanel').hidden=!!t
 $('clearMask').hidden=!t
 $('toolHelp').textContent=['','Trace the part to keep. Release to close. Red areas stay unmarked.','Auto erase the dominant edge color, or click an unwanted connected color region. Change tolerance and rerun Auto if needed.','Paint over unwanted areas.','Paint to recover removed areas.'][t]
}
$('clearMask').onclick=()=>{strokes=[];if(cropDraft)cropDraft.autoArea=null;paintMask();schedule();$('backgroundStatus').textContent='All masked areas restored.'}
function pos(e){
 const r=editor.getBoundingClientRect()
 return [bound((e.clientX-r.left)/r.width,0,1),bound((e.clientY-r.top)/r.height,0,1)]
}
editor.addEventListener('pointerdown',e=>{
 const tool=$('tool').selectedIndex
 if(!tool)return
 e.stopImmediatePropagation()
 if(e.button||stroke)return
 const p=pos(e)
 if(tool===2){strokes=[...strokes,{tool,area:flood(...p)}];paintMask();schedule();$('backgroundStatus').textContent='Connected color erased. Use Restore to recover detail.';return}
 stroke={tool,width:val('radius'),points:[p],id:e.pointerId}
 editor.setPointerCapture(e.pointerId);paintMask()
},true)
editor.addEventListener('pointermove',e=>{
 if(stroke?.id!==e.pointerId)return
 stroke.points.push(pos(e));paintMask()
},true)
for(const type of ['pointerup','pointercancel','lostpointercapture'])editor.addEventListener(type,e=>{
 if(stroke?.id!==e.pointerId)return
 if(type==='pointerup'&&(stroke.tool!==1||stroke.points.length>2))strokes=[...strokes,stroke]
 stroke=null;paintMask();schedule()
},true)
const styles=[...tones.map(t=>t[0]),'dpi','invert','mode','material','paper','ink','spread','grain']
const fields=[...styles,...edges,'unit','w','h','spacing','whole','canvasFit','lock','circle','rawCheck']
function readFields(keys){
 return Object.fromEntries(keys.map(k=>[k,$(k).type==='checkbox'?$(k).checked:$(k).value]))
}
function applyFields(obj){
 for(const [k,v] of Object.entries(obj))$(k)[$(k).type==='checkbox'?'checked':'value']=k==='whole'?true:v
 updateTip()
}
let past=[],future=[],last=null,restoring=false,group=null
function snapshot(){
 return {values:readFields(fields),angle,fx,fy,active,layers:layers.map(l=>({...l})),strokes}
}
function remember(id){
 if(restoring||cropDraft)return
 const now=snapshot()
 if(last&&last.strokes===strokes&&last.layers.every((l,i)=>l.image===layers[i]?.image)&&JSON.stringify({...last,active,strokes:null})===JSON.stringify({...now,strokes:null}))return
 const key=drag?'crop':layerDrag?'move':id||document.activeElement?.id
 if(last){setProjectDirty();if(!(key&&group===key)){past.push(last);if(past.length>(src.width*src.height>32000000?16:40))past.shift()}}
 group=key;future=[];last=now
 historyButtons()
}
function historyButtons(){$('undo').disabled=!past.length;$('redo').disabled=!future.length}
for(const e of ['pointerdown','pointerup','focusin','change'])document.addEventListener(e,()=>group=null,true)
function travel(from,to){
 if(!from.length||drag||layerDrag||stroke)return
 restoring=true
 try{
  to.push(last);last=from.pop();group=null
  applyFields(last.values);unit=val('unit')
  angle=last.angle;fx=last.fx;fy=last.fy
  layers=last.layers.map(l=>({...l}));selectLayer(last.active)
  strokes=last.strokes;paintMask();schedule();historyButtons();setProjectDirty()
 }finally{restoring=false}
}
$('undo').onclick=()=>travel(past,future)
$('redo').onclick=()=>travel(future,past)
document.addEventListener('keydown',e=>{
 if(scan.open||studioBox.open)return
 if(cropDraft){
  if(e.key==='Escape'){e.preventDefault();finishCrop(false)}
  if(e.key==='Enter'&&(e.target===editor||edges.includes(e.target.id))){e.preventDefault();finishCrop(true)}
  return
 }
 if(e.key==='Escape')expand(false)
 if(!(e.ctrlKey||e.metaKey)||!['z','y'].includes(e.key.toLowerCase())||['number','text'].includes(e.target.type))return
 e.preventDefault();$(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo').click()
})
// Use the unadjusted preview so applying a recommendation never feeds
// its own tone changes back into the next analysis.
const profiles={
 'Raw output':[0,0],'Birch':[.6,25],'Black slate':[.25,15],
 'White tile':[.15,10],'Basswood':[1,35],'Pretreated Wood':[1,20],'Walnut':[.75,30],
 'MDF':[.8,30],'Tan leather':[.7,30],'Black anodized aluminum':[.1,8],
 'Black acrylic':[.2,12],'Glass on dark backing':[.25,15],'Custom colors':[0,0]
}
const recommendLabels={mode:'Pattern',invert:'Invert image',keep:'Dot coverage %',compress:'Shadow compression %',cut:'Threshold',spread:'Dot spread % • preview'}
let suggested=null
function analyzeSource(stats){
 const {bins,count,edges,pairs,flat}=stats
 if(!count)return {warning:'No visible artwork. Check the mask or crop.'}
 let sum=0,dark=0,pale=0,occupied=0
 for(let i=0;i<256;i++){
  sum+=i*bins[i]
  if(i<64)dark+=bins[i]
  if(i>191)pale+=bins[i]
  if(bins[i])occupied++
 }
 if(occupied<2)return {warning:'Only one shade is visible. Check the crop, layers and mask before adjusting tone.'}
 function quantile(f){
  let total=0
  for(let i=0;i<256;i++)if((total+=bins[i])>=count*f)return i
  return 255
 }
 // Otsu split, centered across empty bins between the two classes.
 let weight=0,moment=0,score=-1,threshold=128
 for(let i=0;i<255;i++){
  weight+=bins[i];moment+=i*bins[i]
  if(!weight||weight===count||!bins[i])continue
  const sep=(sum*weight-count*moment)**2/(weight*(count-weight))
  if(sep>score){
   score=sep
   let j=i+1
   while(!bins[j])j++
   threshold=Math.ceil((i+j)/2)
  }
 }
 const lo=quantile(.015),hi=quantile(.985),mean=sum/count
 const edge=edges/(pairs||1),smooth=flat/(pairs||1)
 const extremes=(bins[0]+bins[255])/count
 const binary=extremes>.985||occupied===2
 const automatic=binary?'line':smooth>.94&&edge>.003?'graphic':edge>.135?'detail':edge<.035?'soft':'photo'
 const style=$('artStyle').value==='auto'?automatic:$('artStyle').value
 const styleName=$('artStyle').querySelector('[value="'+style+'"]').textContent
 const surface=$('material').value,custom=surface==='Custom colors'
 const [,baseColor,markColor]=materials[$('material').selectedIndex]
 const diff=light(custom?$('ink').value:markColor)-light(custom?$('paper').value:baseColor)
 const [gain,spread]=profiles[surface]
 const invert=diff>0
 const line=style==='line',graphic=style==='graphic',detail=style==='detail',soft=style==='soft'
 const preserve=$('preservePattern').checked
 const mode=preserve?$('mode').selectedIndex:line?5:graphic?1:detail?(gain>.5?3:11):soft?(gain>.5?2:10):gain>.65?3:0
 const hard=mode===5,gray=mode===6
 const dense=(invert?pale:dark)/count
 const narrow=hi-lo<140
 const limited=hi-lo<16
 const rawLine=line||hard
 const delta=bound((128-mean)/85,-1,1)
 const black=rawLine||limited?0:Math.min(24,Math.floor(lo*.42))
 const white=rawLine||limited?255:255-Math.min(24,Math.floor((255-hi)*.42))
 const relief=rawLine||gray?0:Math.round(gain*bound((dense-.08)*32,0,15))
 // Exposure moves the middle gently. Avoid hard clipping on wide-range art.
 const gentle=rawLine||limited
 const whiteSpace=bins[255]>.02*count,blackSpace=bins[0]>.02*count
 const v={
  mode:$('mode').options[mode].value,invert,
  Black:black,White:white,
  Brightness:gentle||(whiteSpace&&delta<0)||(blackSpace&&delta>0)?0:Math.round(delta*5),
  Contrast:gentle?0:Math.round(bound((185-(hi-lo))*.075,whiteSpace||blackSpace?0:-4,12))+(graphic?4:0),
  Gamma:gentle?1:+(1+delta*.15).toFixed(2),
  Shadows:gentle||(invert&&blackSpace)?0:Math.round(18*dark/count+(!invert?relief*.45:0)),
  Highlights:gentle||whiteSpace?0:-Math.round(13*pale/count+(invert?relief*.6:0)),
  Clarity:gentle?0:Math.round((detail?14:soft?3:9)+(narrow?4:0)-edge*5),
  Texture:gentle?0:soft?-6:detail?(edge>.35?2:10):graphic?0:4,
  Sharpen:gentle?0:+((detail ? .34 : soft ? .08 : graphic ? .16 : .23)*(1-Math.min(.8,edge))).toFixed(2),
  compress:gentle||invert?0:Math.round(relief*.85),
  keep:line||hard||gray?100:100-relief,
  spread
 }
 // Limit stacked shadow lifts. Local contrast avoids clipping wide-range photographs.
 const bassPhoto=surface==='Basswood'&&!gentle&&!graphic&&!gray&&!binary
 const profile=bassPhoto&&activeStrip()
 if(bassPhoto){
  const weight=detail?1:soft ? .32 : .7
  const headroom=bound(1-edge*2,.12,1)
  v.compress=Math.round(relief*.28)
  v.Shadows=Math.round(v.Shadows*.52)
  v.Gamma=+(1+delta*.09).toFixed(2)
  v.Clarity+=Math.round(weight*(5+Math.min(5,dense*16))*headroom)
  if(!soft){
   v.Texture+=Math.round(weight*5*headroom)
   v.Sharpen=+(v.Sharpen+.045*weight*headroom).toFixed(2)
  }
  if(profile){
   // Relative to the default estimate, lift midtones if half coverage marks darker.
   const gain=1.1+spread/100
   const expected=1/(1+Math.exp(-gain/2))
   const correction=bound(profile.curve[5]-expected,-.25,.25)
   v.Gamma=+(v.Gamma+correction*.42).toFixed(2)
  }
 }
 // Dark-mark wood benefits from modest exposure lift and fewer closely spaced dots.
 // Leave binary/line art and threshold patterns alone so fine outlines remain intact.
 const pretreatedPhoto=surface==='Pretreated Wood'&&!gentle&&!graphic&&!binary&&!invert
 if(pretreatedPhoto){
  const lift=Math.round(5+5*bound((170-mean)/120,0,1))
  v.Brightness=bound(v.Brightness+lift,3,14)
  if(!gray)v.keep=Math.max(78,v.keep-Math.round(3+2*bound(dense/.5,0,1)))
 }
 if(hard)v.cut=invert?256-threshold:threshold
 if(gray)delete v.keep
 if(!surface||surface==='Raw output')delete v.spread
 const reason=[
  hard?'Threshold separates light and dark areas using the image histogram.':
  gray?'Grayscale keeps continuous tones for conversion elsewhere.':
  line?'Full coverage protects thin lines.':
  graphic?'Flat areas favor bold edges and minimal texture.':
  detail?'Extra local contrast separates fine edges.':
  soft?'Gentle sharpening protects smooth gradients.':'Moderate sharpening balances edges and shading.',
  limited?'Most tones occupy a very narrow range. Check for a flat background or faint subject.':
  rawLine?'Tone controls stay neutral to protect outlines.':
  narrow?'The tonal range is narrow, so the levels move inward.':
  Math.abs(delta)>.25?(delta>0?'Dark midtones get a gentle lift.':'Bright midtones are pulled down slightly.'):'The exposure is already fairly balanced.',
  surface==='Raw output'?'Select a Surface for material-specific advice.':
  Math.abs(diff)<12?'The surface and mark colors are very similar. Check their contrast.':
  invert?'This preview assumes a lighter mark. Inversion places dots in highlights.':'This preview assumes a darker mark. Dots go in shadows.',
  bassPhoto?'Basswood uses less shadow lift and more local contrast to separate nearby tones.':'',
  pretreatedPhoto?'Pretreated Wood assumes darker marks. A modest brightness lift'+(gray?'':' and lower dot coverage')+' helps preserve tonal detail. Check the raw output and validate on your material.':'',
  surface==='Pretreated Wood'&&!pretreatedPhoto?'Pretreated Wood leaves line art, threshold and other non-photographic tone recommendations unchanged.':'',
  profile?'The strip photo adjusts gamma using the measured 50% patch.':'',
  relief&&!line?'Reduced coverage leaves space between dense marks.':'',
  binary&&edge>.24?'This may already be dithered. Check raw dots at the original resolution.':'',
  preserve?'Your selected pattern is kept.':''
 ]
 return {v,title:styleName+' · '+surface,summary:Math.round(100*dark/count)+'% shadows · '+Math.round(100*pale/count)+'% highlights · '+Math.round(100*edge)+'% strong edges',why:reason.filter(Boolean).join(' ')}
}
$('toManual').onclick=()=>{
 $('manual').open=true
 $('manual').querySelector('summary').focus({preventScroll:true})
 $('manual').scrollIntoView({block:'start'})
}
$('showValues').onclick=()=>{
 const all=$('recList').classList.toggle('allValues')
 $('advisor').querySelector('table').hidden=!all&&!$('recList').querySelector('.change')
 $('showValues').setAttribute('aria-expanded',String(all))
 $('showValues').textContent=all?'Show changes only':'Show all settings'
}
function review(){
 const info=proofCache?.analysis
 const a=info?analyzeSource(info):{warning:'Waiting for a valid preview…'}
 suggested=a.v||null
 $('recTitle').textContent=a.warning||a.title
 $('recSummary').textContent=a.summary||''
 $('recWhy').textContent=a.why||''
 $('recDetails').hidden=!suggested
 $('applyAdvice').disabled=true
 if(!suggested)return
 const body=$('recList')
 body.replaceChildren()
 const current=readFields(Object.keys(suggested))
 const format=x=>typeof x==='boolean'?(x?'On':'Off'):String(x)
 let changed=0
 for(const [key,value] of Object.entries(suggested)){
  const row=body.insertRow()
  if(format(current[key])!==format(value)){row.className='change';changed++}
  for(const cell of [recommendLabels[key]||key,format(current[key]),format(value)])row.insertCell().textContent=cell
 }
 $('advisor').querySelector('table').hidden=!changed&&!body.classList.contains('allValues')
 $('applyAdvice').disabled=!changed
 $('applyAdvice').textContent=changed?'Apply '+changed+(changed===1?' change':' changes'):'Settings match'
}
$('artStyle').oninput=$('preservePattern').oninput=e=>{e.stopPropagation();review()}
$('applyAdvice').onclick=()=>{
 if(!suggested||!proofCache)return
 applyFields(suggested)
 group=null
 schedule()
}
$('presets').oninput=e=>e.stopPropagation()
$('savePreset').onclick=()=>save(new Blob([JSON.stringify({dotproof:1,settings:readFields(styles)},null,2)],{type:'application/json'}),exportStem()+'.json')
$('loadPreset').onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f)return
 try{
  if(f.size>20000)throw Error()
  const {dotproof,settings:v}=JSON.parse(await f.text())
  if(dotproof===1&&v&&typeof v==='object'&&!('keep' in v)&&!('compress' in v)){
   v.keep='100';v.compress='0'
  }
  if(dotproof!==1||!v||Object.keys(v).length!==styles.length||+v.Black>=+v.White)throw Error()
  for(const k of styles){
   const el=$(k),a=v[k]
   if(el.type==='checkbox'){if(typeof a!=='boolean')throw Error();continue}
   if(typeof a!=='string'||a.length>1200)throw Error()
   const copy=el.cloneNode(true);copy.value=a
   if(!a||copy.value!==a||!copy.checkValidity())throw Error()
  }
  applyFields(readValid(v));$('rawCheck').checked=false;schedule('dpi');$('pmsg').textContent='Loaded '+f.name
 }catch{$('pmsg').textContent='Invalid EmberPixel preset. Settings unchanged.'}
}
function readValid(v){return Object.fromEntries(styles.map(k=>[k,v[k]]))}
// Geometry is calculated once and shared by raw preview, masks, loupe and every export.
// The crop is proportional in the user's requested physical artwork coordinates, so
// rounding does not introduce aspect distortion (apart from integer-pixel quantization).
function wholeMillimeterFit(sourceRect,artW,artH,dpi,rotation,fit){
 const W=Math.ceil(artW-1e-9),H=Math.ceil(artH-1e-9),w=Math.round(W*dpi/25.4),h=Math.round(H*dpi/25.4);
 let aw=Math.round(artW*dpi/25.4),ah=Math.round(artH*dpi/25.4),rect=[...sourceRect],trimX=0,trimY=0;
 if(fit!=='pad'){
  aw=w;ah=h;
  if(fit==='fill'){
   const scale=Math.max(W/artW,H/artH),keepX=Math.min(1,W/(artW*scale)),keepY=Math.min(1,H/(artH*scale));
   trimX=1-keepX;trimY=1-keepY;
   const [kx,ky]=rotation%2?[keepY,keepX]:[keepX,keepY];
   const [l,t,sw,sh]=rect;rect=[l+(1-kx)*sw/2,t+(1-ky)*sh/2,sw*kx,sh*ky];
  }
 }
 return {W,H,w,h,aw,ah,rect,trimX,trimY};
}
function schedule(id){
 if(cropDraft){updateDraft();return}
 queueMicrotask(()=>remember(id))
 if(['material','rawCheck','ink','paper','spread','grain'].includes(id)){
  if(id==='material')$('rawCheck').checked=false
  clearDetail()
  viewProof();review();return
 }
 clearDetail();proofCache=null;viewProof();suggested=null;$('applyAdvice').disabled=true;$('recTitle').textContent='Updating analysis…'
 if(id==='unit'){
 for(let k of ['w','h'])$(k).value=+(mm(k)/val('unit')).toFixed(10)
 unit=val('unit')
 }
 if(id==='spacing')$('dpi').value=val(id)>0?+(25.4/val(id)).toFixed(9):''
 if(id==='dpi')$('spacing').value=val(id)>0?+(25.4/val(id)).toFixed(9):''
 if(id==='dpi'||id==='spacing')refreshMachineDpiStatus()
 clearTimeout(timer);previewWorker?.terminate();previewWorker=null;options=null;if(job)finish('Settings changed. Export cancelled.');else $('job').textContent=''
 for(let k of ['png','svg','vector','bmp','tile'])$(k).disabled=true
 for(let [k] of tones)if(document.activeElement!==$(k+'o'))$(k+'o').value=val(k)
 let m=$('mode').selectedIndex
 $('cutBox').hidden=m!==5
 $('keep').disabled=$('keepo').disabled=m===6
 $('keepNote').textContent=m===6?'Grayscale has no binary dots. Coverage is inactive.':
  'Keep about '+val('keep')+'% of the black dots. Size and spacing stay fixed. Lower values can break thin lines.'
 $('pad').textContent=$('transfer').textContent=$('advice').textContent=''
 $('stats').textContent=$('coverage').textContent=$('hint').textContent=$('pitch').textContent=''
 $('densityReadout').textContent=''
 $('refresh').textContent='Updating preview…'
 function fail(msg){review();$('status').textContent=msg;$('refresh').textContent='Preview paused · '+msg}
 let [a,b,c,d]=edges.map(val),sw=src.width*(100-a-b)/100,sh=src.height*(100-c-d)/100
 if(edges.some(k=>!$(k).value||val(k)<0||val(k)>=100)||sw<.99999||sh<.99999)return fail('Leave at least one source pixel on each axis.')
 showCrop();let ratio=angle%2?sh/sw:sw/sh
 if($('lock').checked){
 if(id==='h')$('w').value=+(val('h')*ratio).toFixed(9)
 else $('h').value=+(val('w')/ratio).toFixed(9)}
 $('selection').textContent='Crop '+[sw,sh].map(v=>+v.toFixed(3)).join(' × ')+' px'+(Math.abs(val('w')/val('h')/ratio-1)>.001?' · stretched':'');let W=mm('w'),H=mm('h'),dpi=val('dpi'),w=Math.round(W*dpi/25.4),h=Math.round(H*dpi/25.4)
 if(!(W>=.01&&H>=.01&&dpi>=1&&dpi<=100000&&w&&h))return fail('Minimum 0.01 mm and one pixel per side. DPI range 1–100,000.')
 const artW=W,artH=H,originalW=w,originalH=h,fit=$('canvasFit').value
 const output=wholeMillimeterFit([src.width*a/100,src.height*c/100,sw,sh],artW,artH,dpi,angle,fit)
 const {rect,aw,ah,trimX,trimY}=output;W=output.W;H=output.H;w=output.w;h=output.h;
 $('whole').checked=true;
 const art=+artW.toFixed(4)+' x '+ +artH.toFixed(4)+' mm',rounded=W+' x '+H+' mm';
 $('canvasFitHelp').textContent=fit==='pad'?'Keep the entire artwork at the original size; any extra canvas area stays white.':fit==='stretch'?'Scale the artwork independently on each axis to fill the rounded canvas. This may slightly change proportions.':'Fill the rounded canvas by proportionally scaling and center-cropping the artwork. No added white border.';
 const note=fit==='pad'?(w-aw)+' px right, '+(h-ah)+' px below':fit==='stretch'?(w===originalW&&h===originalH?'no size change':'independent resize; no added border'):(trimX>1e-8||trimY>1e-8?'center crop '+(100*trimX).toFixed(2)+'% width / '+(100*trimY).toFixed(2)+'% height; no added border':'no added border');
 $('pad').textContent='Art '+art+' → canvas '+rounded+' · '+note;
 $('stats').textContent=W+' × '+H+' mm   /   '+w+' × '+h+' px'
 $('pitch').textContent=w+' × '+h+' px · actual grid '+(W/w).toFixed(5)+' × '+(H/h).toFixed(5)+' mm after rounding'
 let over=w*h>128000000||Math.max(w,h)>32768
 if(over){
 let top=100000,low=0
 while(top-low>1){let mid=Math.floor((top+low)/2),x=Math.round(mid*W/25.4),y=Math.round(mid*H/25.4)
 if(x*y<=128000000&&Math.max(x,y)<=32768)low=mid;else top=mid}
 $('hint').textContent='Export target '+w+' × '+h+' px exceeds '+[w>32768?'width 32,768 px':'',h>32768?'height 32,768 px':'',w*h>128000000?'128,000,000 pixels total':''].filter(Boolean).join(' and ')+'. '+(low&&Math.round(low*Math.min(W,H)/25.4)?'At this size choose up to '+low+' whole DPI, or reduce dimensions.':'Reduce physical dimensions.')+' Preview only.'
 }
 $('status').textContent='Rendering…'
 const config={keep:val('keep'),compress:val('compress'),sh:val('Shadows'),hl:val('Highlights'),clarity:val('Clarity'),texture:val('Texture'),circle:$('circle').checked,w,h,aw,ah,ow:w,oh:h,W,H,m,angle,fx,fy,rect,lo:val('Black'),hi:val('White'),br:2.55*val('Brightness'),ct:2**(val('Contrast')/50),gamma:1/val('Gamma'),s:val('Sharpen'),inv:$('invert').checked,cut:val('cut')}
 timer=setTimeout(async()=>{
 let worker
 try{worker=previewWorker=new Worker(workerURL)}catch{return fail('Processing blocked. Open in Safari or Chrome outside the file preview.')}
 try{
 let scale=Math.min(1,1600/Math.max(w,h),Math.sqrt(1200000/(w*h)))
 let x=Math.max(1,Math.round(aw*scale)),y=Math.max(1,Math.round(ah*scale))
 const cv=$('before');cv.width=x;cv.height=y
 const ctx=cv.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,x,y)
 ctx.translate(x/2,y/2);ctx.scale(fx,fy);ctx.rotate(angle*Math.PI/2)
 const [u,v]=angle%2?[y,x]:[x,y]
 ctx.imageSmoothingQuality='high';ctx.drawImage(src,...config.rect,-u/2,-v/2,u,v)
 worker.onerror=()=>fail('Preview failed. Use a current Firefox or Chrome.')
 worker.onmessage=({data})=>{
 if(worker!==previewWorker)return
 worker.terminate()
 if(data.error)return fail(data.error)
 let im=new ImageData(x,y),p=im.data
 for(let i=0,j=0;i<x*y;i++,j+=4){p[j]=p[j+1]=p[j+2]=data.proof[i];p[j+3]=255}
 $('coverage').textContent=scale<1?'Approximate preview '+x+' × '+y:'Full grid'
 $('densityReadout').textContent=(scale<1?'Preview estimate · ':'')+(100*data.sum/(x*y*255)).toFixed(1)+(m===6?'% mean darkness':'% of artwork marked')+' · '+dpi+' DPI'
 drawHistogram(data.hist);proofCache={im,analysis:data.analysis,w:Math.max(1,Math.round(w*scale)),h:Math.max(1,Math.round(h*scale))}
 viewProof();review()
 const out=$('result')
 out.hidden=false;alignDivider();$('refresh').textContent=''
 $('original').textContent=src.width+' × '+src.height+' px original · '+angle*90+'°'+(fx<0?' · X flipped':'')+(fy<0?' · Y flipped':'')
 base='EmberPixel_'+W+'x'+H+'mm_'+dpi+'dpi'
 showName()
 if(!over){
 options=config;buttons();drawGrid()
 $('transfer').textContent=(config.inv?'Inverted · ':'Normal · ')+W+' × '+H+' mm · '+dpi+' DPI · '+w+' × '+h+' px · '+(h/H).toFixed(4)+' rows/mm · '+(H/h).toFixed(6)+' mm/row'
 $('advice').textContent=(m===6?'Grayscale tones remain. Choose this if PIC Convert will apply its own pattern.':'Dots already rendered. Try Bitmap Algorithm → None. Avoid further dithering, smoothing or inversion.')+' Open PNG or BMP in the converter. Enter the canvas width and height manually. PIC Convert 1.14 tests showed Density 10 at 254 DPI and 20 at 508 DPI. Confirm dimensions after import. Check the conversion preview before using its G-code. BMP ≈ '+((((3*w+3)&~3)*h+54)/1e6).toFixed(1)+' MB.'
 $('hint').textContent='Full export · '+w+' × '+h+' px at '+dpi+' DPI. '+(m===6?'Grayscale requires raster artwork.':'For photos use PNG. Filled paths omit white margins and stop at 50,000 runs.')
 }
 $('status').textContent=over?'Preview only':'Ready'
 }
 await sendRender(worker,{...config,w:x,h:y,ow:x,oh:y,kind:'preview'})
 }catch(e){if(worker===previewWorker)fail(e.message)}
 },drag||layerDrag?30:100)
}
document.oninput=e=>{
 let id=e.target.id
 if(e.target.dataset.slider){
  id=e.target.dataset.slider
  const n=e.target.valueAsNumber
  if(!Number.isFinite(n)||!e.target.validity.valid)return
  if((id==='White'&&n<=val('Black'))||(id==='Black'&&n>=val('White')))return
  $(id).value=n
 }
 if(id==='filename')return showName()
 if(id==='file'||id==='addPic')return
 if(id==='zoom')return $('result').classList.toggle('zoom',$('zoom').checked)
 if(val('Black')>=val('White')){if(id==='Black')$('White').value=val('Black')+1;else $('Black').value=val('White')-1}
 schedule(id)
}
// Read only the embedded data URL. Never load or execute the SVG document.
$('recover').oninput=e=>e.stopPropagation()
$('recover').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 const report=$('report')
 report.textContent='Checking embedded PNG…'
 try{
 if(file.size>200000000)throw Error('File exceeds the 200 MB recovery limit.')
 const xml=await file.text(),marker='href="data:image/png;base64,',i=xml.indexOf(marker)
 if(i<0)throw Error('No embedded EmberPixel PNG found. A filled-path SVG contains no PNG.')
 const start=i+marker.length,end=xml.indexOf('"',start)
 if(end<=start||xml.indexOf(marker,end)>=0)throw Error('Choose a complete, single-image EmberPixel SVG.')
 const pieces=[]
 for(let j=start;j<end;j+=262144){
 const bin=atob(xml.slice(j,Math.min(end,j+262144))),bytes=new Uint8Array(bin.length)
 for(let k=0;k<bin.length;k++)bytes[k]=bin.charCodeAt(k)
 pieces.push(bytes)
 if(pieces.length%16===0)await new Promise(resolve=>setTimeout(resolve,0))
 }
 const blob=new Blob(pieces,{type:'image/png'})
 if(blob.size<45)throw Error('Incomplete PNG.')
 const head=new DataView(await blob.slice(0,24).arrayBuffer()),tail=new DataView(await blob.slice(-12).arrayBuffer())
 if(head.getUint32(0)!==0x89504e47||head.getUint32(4)!==0x0d0a1a0a||head.getUint32(12)!==0x49484452||tail.getUint32(4)!==0x49454e44||tail.getUint32(8)!==0xae426082)throw Error('PNG header or ending is missing. Re-export PNG from the source.')
 const dims=xml.slice(0,1024).match(/width="([0-9.]+)mm" height="([0-9.]+)mm"/)
 const size=dims?dims[1]+' × '+dims[2]+' mm':'check physical size manually'
 save(blob,file.name.replace(/(_image)?[.]svg$/i,'')+'_recovered.png')
 report.textContent='PNG download requested · '+head.getUint32(16)+' × '+head.getUint32(20)+' px · '+size+'. Check size in M-Laser.'
 }catch(err){report.textContent='Recovery failed. '+err.message}
}
function save(blob,name){
 let a=$('saveAgain')
 if(a.href)URL.revokeObjectURL(a.href)
 a.href=URL.createObjectURL(blob);a.download=name;a.textContent='Save again · '+name;a.hidden=false;a.click()
}

// Pre-beta tools
