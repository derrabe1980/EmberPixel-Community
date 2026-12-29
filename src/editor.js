
const $=id=>document.getElementById(id), val=id=>+$(id).value, canvas=()=>document.createElement('canvas')
// Hosted accounts use an opaque per-account scope; offline builds keep existing keys.
const epStorageScope=document.querySelector('meta[name="emberpixel-account"]')?.content||'';
function epStorageKey(key){return /^[0-9a-f]{32}$/.test(epStorageScope)?key+'.account.'+epStorageScope:key}
let src=canvas(),angle=0,fx=1,fy=1,timer,previewWorker,job,options,base,serial=0
const tones=[['Black',0,254,0],['White',1,255,255],['Brightness',-100,100,0],['Contrast',-100,100,0],['Gamma',.2,3,1,.01],['Sharpen',0,3,0,.01]]
for(const name of ['Shadows','Highlights','Clarity','Texture'])tones.push([name,-100,100,0])
tones.push(['keep',0,100,100],['compress',0,100,0],['cut',0,255,128])
for(let [k,a,b,v,step=1] of tones){
 const name=({cut:'Threshold',keep:'Dot coverage %',compress:'Shadow compression %'})[k]||k
 const wrap=document.createElement('div')
 wrap.className='adjust'
 const limits=`min="${a}" max="${b}" step="${step}" value="${v}"`
 wrap.innerHTML=`<label for="${k}o">${name}</label><input type=number id="${k}o" data-slider="${k}" ${limits} title="${a} to ${b}"><input aria-label="${name} slider" type=range id="${k}" ${limits}>`
 $(({cut:'cutBox',keep:'retention',compress:'shadowCurve'})[k]||'tones').append(wrap)
 const field=$(k+'o')
 field.onfocus=()=>field.select()
 field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
 field.onblur=()=>{
  if(Number.isFinite(field.valueAsNumber)&&field.valueAsNumber!==val(k)){
   $(k).value=field.value
   $(k).dispatchEvent(new Event('input',{bubbles:true}))
  }
  field.value=$(k).value
 }
}
const edges=['Left','Right','Top','Bottom']
let cropDraft=null
for(const k of edges){
 $('crops').insertAdjacentHTML('beforeend',`<label for="${k}">${k} %<input type=number id="${k}" value=0 min=0 max=100 step=any><input type=range aria-label="${k} trim percent" id="${k}Range" value=0 min=0 max=100 step=any></label>`)
 // A slider cannot cross the opposite edge. Numeric inputs allow finer precision.
 $(k+'Range').oninput=()=>{$(k).value=Math.min(+val(k+'Range').toFixed(2),+$(k+'Range').max)}
}
function cropMode(active){
 $('proof').classList.toggle('cropping',active)
 $('viewTitle').hidden=active
 $('startCrop').hidden=$('processed').hidden=active
 $('startCrop').setAttribute('aria-expanded',String(active))
 $('frame').hidden=$('applyCrop').hidden=$('cancelCrop').hidden=!active
 for(const el of document.querySelectorAll('header,nav,#settings,article>section'))el.inert=active
 $('proof').scrollTop=0
}
function startCrop(){
 if(cropDraft||job||layerDrag)return
 clearDetail()
 cropDraft={values:readFields([...edges,'circle']),strokes,autoArea:null,target:null,targetDirty:false,cropUnit:val('unit')}
 $('cropUnit').value=$('unit').value;$('cropWidth').value=$('w').value;$('cropHeight').value=$('h').value;
 $('physicalCropHelp').textContent='Enter the canvas size and fit the crop. Apply crop will also set the output dimensions.';syncPhysicalControls();
 $('maskView').value='overlay';$('backgroundStatus').textContent='';updateMaskView()
 $('tool').selectedIndex=0
 $('tool').dispatchEvent(new Event('input',{bubbles:true}))
 cropMode(true)
 sizeEditor();updateDraft()
 if(!desktop.matches||$('proof').getBoundingClientRect().bottom>innerHeight)$('proof').scrollIntoView({block:'start'})
 editor.focus({preventScroll:true})
}
function finishCrop(commit){
 if(!cropDraft||commit&&($('applyCrop').disabled||stroke||drag))return
 drag=null;stroke=null
 if(!commit){
  applyFields(cropDraft.values)
  strokes=cropDraft.strokes
  paintMask()
 }
 const target=commit?cropDraft.target:null;
 cropDraft=null;group=null;syncPhysicalControls();
 if(target){$('unit').value=String(target.unit);unit=target.unit;$('w').value=target.width;$('h').value=target.height;$('lock').checked=true}
 cropMode(false)
 $('startCrop').focus({preventScroll:true})
 if(commit)schedule()
 else{showCrop();alignDivider()}
}
$('startCrop').onclick=startCrop
$('openBackground').onclick=()=>{
 if(cropDraft||job||layerDrag||projectBusy)return
 startCrop();if(!cropDraft)return
 $('tool').selectedIndex=2;$('tool').dispatchEvent(new Event('input',{bubbles:true}));$('autoBackground').focus({preventScroll:true})
}
$('applyCrop').onclick=()=>finishCrop(true)
$('cancelCrop').onclick=()=>finishCrop(false)
$('frame').oninput=e=>{e.stopPropagation();updateDraft()}
// The target is draft-only until Apply. A unit change converts the entered numbers,
// while fitting computes the largest centered rectangle with the exact requested ratio.
function syncPhysicalControls(){
 const locked=!!cropDraft?.target;
 $('freePhysical').hidden=!locked;$('epFitCrop').disabled=locked;
 for(const k of edges){$(k).disabled=locked;$(k+'Range').disabled=locked}
}
function clearPhysicalTarget(message){
 if(!cropDraft)return;
 cropDraft.target=null;cropDraft.targetDirty=false;syncPhysicalControls();
 $('physicalCropHelp').textContent=message||'Free crop is active. Fit crop to size again to lock the shape.';
}
function physicalFieldsChanged(){
 if(!cropDraft)return;
 if(cropDraft.target){cropDraft.targetDirty=true;$('physicalCropHelp').textContent='Size changed. Select Fit crop to size again or unlock the crop.';}
 updateDraft();
}
$('cropWidth').oninput=$('cropHeight').oninput=physicalFieldsChanged;
$('cropUnit').onchange=()=>{
 if(!cropDraft)return;
 const next=val('cropUnit'),prev=cropDraft.cropUnit;
 if(next!==prev)for(const id of ['cropWidth','cropHeight'])if($(id).value&&Number.isFinite(val(id)))$(id).value=+(val(id)*prev/next).toFixed(10);
 cropDraft.cropUnit=next;physicalFieldsChanged();
};
function fitPhysicalCrop(){
 if(!cropDraft||stroke||drag)return;
 const width=val('cropWidth'),height=val('cropHeight'),u=val('cropUnit'),dpi=val('dpi');
 if(![width,height].every(v=>Number.isFinite(v)&&v>0&&v<=1000000)||width*u<.01||height*u<.01||Math.round(width*u*dpi/25.4)<1||Math.round(height*u*dpi/25.4)<1){$('physicalCropHelp').textContent='Enter positive dimensions large enough for at least one output pixel per side.';return;}
 const ratio=angle%2?height/width:width/height,w=src.width,h=src.height,x=Math.min(w,h*ratio),y=Math.min(h,w/ratio);
 if(!(x>=1&&y>=1)){$('physicalCropHelp').textContent='This aspect ratio is too narrow for the source image.';return;}
 cropDraft.target={width,height,unit:u,ratio};cropDraft.targetDirty=false;$('circle').checked=false;syncPhysicalControls();
 $('physicalCropHelp').textContent='Shape locked. Drag the crop to reposition it, or drag a handle to resize proportionally. Apply crop sets the requested output size.';
 applyCrop([(w-x)/2,(h-y)/2,(w+x)/2,(h+y)/2]);
}
$('fitPhysical').onclick=fitPhysicalCrop;
$('freePhysical').onclick=()=>{clearPhysicalTarget();updateDraft()};
function updateDraft(){
 const [l,t,r,b]=bounds(),w=r-l,h=b-t
 const valid=edges.every(k=>$(k).value&&val(k)>=0&&val(k)<100)&&w>=.99999&&h>=.99999
 $('applyCrop').disabled=!valid||!!cropDraft?.targetDirty
 if(!valid){
  $('tool').disabled=true
  $('cropSize').textContent='Leave at least one pixel on each axis.'
  $('cropSize').setAttribute('role','alert');$('cropOut').textContent=''
  return
 }
 $('tool').disabled=false
 $('cropSize').removeAttribute('role')
 $('cropSize').textContent=+w.toFixed(2)+' × '+ +h.toFixed(2)+' source px'
 const ratio=angle%2?h/w:w/h
 const target=cropDraft?.target,x=target?target.width:val('w'),height=target?target.height:$('lock').checked?x/ratio:val('h'),u=target?target.unit:val('unit');
 $('cropOut').textContent='Output '+x+' x '+ +height.toFixed(8)+(u===1?' mm':' in')+(Math.abs(x/height/ratio-1)>.001?' · stretched':'')+(target?' · M-Laser canvas '+Math.ceil(x*u-1e-9)+' x '+Math.ceil(height*u-1e-9)+' mm':'');
 const y=height
 const dx=angle%2?y:x,dy=angle%2?x:y
 box.classList.toggle('round',$('circle').checked)
 box.style.setProperty('--cw',100*Math.min(1,dy/dx)+'%')
 box.style.setProperty('--ch',100*Math.min(1,dx/dy)+'%')
 edges.forEach((k,i)=>{
  const slider=$(k+'Range')
  slider.max=Math.max(0,100-val(edges[i^1])-100/(i<2?src.width:src.height))
  slider.value=val(k)
 })
 showCrop()
}
const editor=$('editor'),box=$('box')
let drag=null
for(const dir of ['n','e','s','w','nw','ne','sw','se']){
 const h=document.createElement('i');h.dataset.dir=dir
 h.style.left=(dir.includes('w')?0:dir.includes('e')?100:50)+'%'
 h.style.top=(dir.includes('n')?0:dir.includes('s')?100:50)+'%'
 h.style.cursor=dir+'-resize';box.append(h)
}
function sizeEditor(){
 const m=$('mount');if(!m.clientWidth)return
 const scale=Math.min((m.clientWidth-32)/src.width,(m.clientHeight-36)/src.height)
 editor.style.width=src.width*scale+'px';editor.style.height=src.height*scale+'px'
}
new ResizeObserver(sizeEditor).observe($('mount'))
function drawSource(){
 const c=$('raw'),s=Math.min(1,1500/Math.max(src.width,src.height))
 c.width=Math.max(1,Math.round(src.width*s));c.height=Math.max(1,Math.round(src.height*s))
 c.getContext('2d').drawImage(src,0,0,c.width,c.height);sizeEditor();paintMask()
}
function showCrop(){
 const [l,r,t,b]=edges.map(val)
 Object.assign(box.style,{left:l+'%',right:r+'%',top:t+'%',bottom:b+'%'})
}
function clearCrop(){clearPhysicalTarget();strokes=[];paintMask();$('circle').checked=false;edges.forEach(k=>$(k).value=0);schedule()}
function bounds(){
 const [l,r,t,b]=edges.map(val),w=src.width,h=src.height
 return [w*l/100,h*t/100,w*(1-r/100),h*(1-b/100)]
}
function applyCrop([l,t,r,b]){
 const w=src.width,h=src.height
 ;[l/w,1-r/w,t/h,1-b/h].forEach((v,i)=>$(edges[i]).value=+(100*Math.max(0,v)).toFixed(12))
 schedule()
}
function fitCrop(){
 clearPhysicalTarget();
 const ratio=angle%2?val('h')/val('w'):val('w')/val('h')
 const w=src.width,h=src.height,x=Math.min(w,h*ratio),y=Math.min(h,w/ratio)
 if(!(x>=1&&y>=1))return $('status').textContent='Choose a size that fits at least one source pixel.'
 applyCrop([(w-x)/2,(h-y)/2,(w+x)/2,(h+y)/2])
}
const bound=(n,a,b)=>Math.min(b,Math.max(a,n))
function shiftCrop([l,t,r,b],x,y){
 x=bound(x,-l,src.width-r);y=bound(y,-t,src.height-b)
 return [l+x,t+y,r+x,b+y]
}
editor.onkeydown=e=>{
 if($('tool').selectedIndex||$('applyCrop').disabled)return
 drag=null
 const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
 if(d){e.preventDefault();applyCrop(shiftCrop(bounds(),...d.map(n=>n*(e.shiftKey?10:1))))}
}
editor.onpointerdown=e=>{
 if(drag||e.button!==0||$('applyCrop').disabled)return
 const rect=editor.getBoundingClientRect()
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,rect,start:bounds(),dir:e.target.dataset.dir||(e.target===box?'move':'draw')}
 editor.setPointerCapture(e.pointerId);editor.focus({preventScroll:true})
}
// An exact-size crop keeps its aspect ratio on every drag. Corners anchor the opposite
// corner, edges anchor the opposite edge and resize around the other axis' midpoint.
function resizePhysicalCrop(start,dir,dx,dy,drawX,drawY){
 const k=cropDraft?.target?.ratio;if(!k)return null;
 const [l,t,r,b]=start,w=src.width,h=src.height,sx=r-l,sy=b-t;
 let ax,ay,signX,signY,want,maxW,make;
 if(dir==='draw'){
  ax=bound(drawX,0,w);ay=bound(drawY,0,h);signX=dx<0?-1:1;signY=dy<0?-1:1;
  want=Math.max(Math.abs(dx),Math.abs(dy)*k);maxW=Math.min(signX>0?w-ax:ax,(signY>0?h-ay:ay)*k);
  make=q=>[Math.min(ax,ax+signX*q),Math.min(ay,ay+signY*q/k),Math.max(ax,ax+signX*q),Math.max(ay,ay+signY*q/k)];
 }else if(dir.length===2){
  signX=dir.includes('e')?1:-1;signY=dir.includes('s')?1:-1;ax=signX>0?l:r;ay=signY>0?t:b;
  want=Math.abs(dx)/sx>=Math.abs(dy)/sy?sx+signX*dx:(sy+signY*dy)*k;
  maxW=Math.min(signX>0?w-ax:ax,(signY>0?h-ay:ay)*k);
  make=q=>[Math.min(ax,ax+signX*q),Math.min(ay,ay+signY*q/k),Math.max(ax,ax+signX*q),Math.max(ay,ay+signY*q/k)];
 }else if(dir==='e'||dir==='w'){
  signX=dir==='e'?1:-1;ax=signX>0?l:r;ay=(t+b)/2;want=sx+signX*dx;maxW=Math.min(signX>0?w-ax:ax,2*Math.min(ay,h-ay)*k);
  make=q=>[Math.min(ax,ax+signX*q),ay-q/(2*k),Math.max(ax,ax+signX*q),ay+q/(2*k)];
 }else if(dir==='n'||dir==='s'){
  signY=dir==='s'?1:-1;ay=signY>0?t:b;ax=(l+r)/2;want=(sy+signY*dy)*k;maxW=Math.min(2*Math.min(ax,w-ax),(signY>0?h-ay:ay)*k);
  make=q=>[ax-q/2,Math.min(ay,ay+signY*q/k),ax+q/2,Math.max(ay,ay+signY*q/k)];
 }else return null;
 const minW=Math.max(1,k);if(maxW<minW)return start;return make(bound(want,minW,maxW));
}
editor.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 if(!e.buttons){drag=null;schedule();return}
 const {rect,x,y,dir,start}=drag,w=src.width,h=src.height
 const dx=Math.round((e.clientX-x)*w/rect.width),dy=Math.round((e.clientY-y)*h/rect.height)
 let [l,t,r,b]=start
 if(dir==='move')return applyCrop(shiftCrop(start,dx,dy))
 if(cropDraft?.target){const locked=resizePhysicalCrop(start,dir,dx,dy,Math.round((x-rect.left)*w/rect.width),Math.round((y-rect.top)*h/rect.height));if(locked)return applyCrop(locked)}
 if(dir==='draw'){
 const a=bound(Math.round((x-rect.left)*w/rect.width),0,w),c=bound(Math.round((y-rect.top)*h/rect.height),0,h)
 const u=bound(a+dx,0,w),v=bound(c+dy,0,h)
 if(u!==a&&v!==c)applyCrop([Math.min(a,u),Math.min(c,v),Math.max(a,u),Math.max(c,v)])
 return
 }
 if(dir.includes('w'))l=bound(l+dx,0,r-1)
 if(dir.includes('e'))r=bound(r+dx,l+1,w)
 if(dir.includes('n'))t=bound(t+dy,0,b-1)
 if(dir.includes('s'))b=bound(b+dy,t+1,h)
 applyCrop([l,t,r,b])
}
editor.onlostpointercapture=editor.onpointerup=editor.onpointercancel=e=>{
 if(drag?.id===e.pointerId){drag=null;schedule()}
}

function resetFrame(){strokes=[];paintMask();$('circle').checked=false;angle=0;fx=fy=1;edges.forEach(k=>$(k).value=0);schedule()}
function resetTone(){tones.forEach(([k,a,b,v])=>$(k).value=v);schedule()}
function rotate(){angle=(angle+1)%4;[fx,fy]=[fy,fx];if($('lock').checked)[$('w').value,$('h').value]=[$('h').value,$('w').value];schedule()}
function flip(i){if(i)fy*=-1;else fx*=-1;schedule()}

// Validate common raster headers before handing data to the browser's decoder.
const rasterFileLimit=100*1024*1024;
function checkRasterDimensions(w,h,limit=50000000){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>32768||h>32768||w*h>limit)throw Error('Image exceeds the pixel or dimension limit.');
 return [w,h];
}
function rasterHeader(bytes,limit=50000000){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=bytes.length;
 const ascii=(p,k)=>String.fromCharCode(...bytes.subarray(p,p+k));
 const u16=(p,le=false)=>d.getUint16(p,le),u32=(p,le=false)=>d.getUint32(p,le);
 const result=(w,h)=>checkRasterDimensions(w,h,limit);
 if(n<16)throw Error('Invalid image header.');
 if(bytes[0]===137&&ascii(1,3)==='PNG'&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10){
  if(n<33||u32(8)!==13||ascii(12,4)!=='IHDR')throw Error('Invalid PNG header.');
  return result(u32(16),u32(20));
 }
 if(bytes[0]===255&&bytes[1]===216){
  let p=2;
  const sof=new Set([192,193,194,195,197,198,199,201,202,203,205,206,207]);
  while(p<n){
   if(bytes[p++]!==255)throw Error('Invalid JPEG header.');
   while(p<n&&bytes[p]===255)p++;
   if(p>=n)break;
   const marker=bytes[p++];
   if(marker===217||marker===218)break;
   if(marker===1||(marker>=208&&marker<=215))continue;
   if(p+2>n)break;
   const len=u16(p);if(len<2||p+len>n)break;
   if(sof.has(marker)){if(len<8)throw Error('Invalid JPEG frame.');return result(u16(p+5),u16(p+3));}
   p+=len;
  }
  throw Error('JPEG dimensions not found within the header limit.');
 }
 if(ascii(0,2)==='BM'){
  if(n<26)throw Error('Invalid BMP header.');
  const size=u32(14,true);
  if(size===12)return result(u16(18,true),u16(20,true));
  if(size>=40&&n>=30)return result(d.getInt32(18,true),Math.abs(d.getInt32(22,true)));
  throw Error('Unsupported BMP header.');
 }
 if(ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'){
  const tag=ascii(12,4),three=p=>bytes[p]+256*bytes[p+1]+65536*bytes[p+2];
  if(tag==='VP8X'&&n>=30)return result(three(24)+1,three(27)+1);
  if(tag==='VP8L'&&n>=25&&bytes[20]===47){const bits=u32(21,true);return result((bits&16383)+1,((bits>>>14)&16383)+1);}
  if(tag==='VP8 '&&n>=30&&bytes[23]===157&&bytes[24]===1&&bytes[25]===42)return result(u16(26,true)&16383,u16(28,true)&16383);
  throw Error('Unsupported WebP header.');
 }
 // HEIF/AVIF dimensions are ISO-BMFF spatial extents. Reject unknown or huge metadata;
 // final dimensions are checked again after native decoding.
 if(ascii(4,4)==='ftyp'){
  const end=Math.min(n,u32(0)),brands=[];if(end<16||end>1024)throw Error('Invalid HEIF header.');
  for(let p=8;p+4<=end;p+=4)if(p!==12)brands.push(ascii(p,4));
  if(!brands.some(b=>['avif','avis','heic','heix','hevc','hevx','mif1','msf1'].includes(b)))throw Error('Unsupported image type.');
  let found=null;
  for(let p=end+4;p+16<=n;p++)if(bytes[p]===105&&ascii(p,4)==='ispe'&&u32(p-4)===20&&u32(p+4)===0){const dim=result(u32(p+8),u32(p+12));if(!found||dim[0]*dim[1]>found[0]*found[1])found=dim;}
  if(found)return found;throw Error('HEIF/AVIF dimensions not found. Try a PNG or JPEG copy.');
 }
 throw Error('Unrecognized raster image. SVG and executable content are not accepted as photos.');
}
async function preflightRaster(f,limit=50000000){
 if(!f||!Number.isFinite(f.size)||f.size<16||f.size>rasterFileLimit)throw Error('Raster file exceeds the 100 MB limit or is invalid.');
 return rasterHeader(new Uint8Array(await f.slice(0,4*1024*1024).arrayBuffer()),limit);
}
function isTiff(f){return /\.tiff?$/i.test(f.name||'')||/^image\/(?:x-)?tiff?$/i.test(f.type||'')}
async function decodeTiffImage(f,limit=50000000){
 if(f.size>200*1024*1024)throw Error('TIFF exceeds 200 MB. Choose a smaller copy.');
 const buffer=await f.arrayBuffer();
 const url=URL.createObjectURL(new Blob([$('tiffDecoder').textContent],{type:'text/javascript'}));
 let worker,timer;
 try{
  worker=new Worker(url);
  const result=await new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error('TIFF decoding timed out. Try a smaller or simpler TIFF.')),30000);
   worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);
   worker.onerror=()=>reject(Error('TIFF decoder failed. Try a PNG or simpler TIFF.'));
   worker.postMessage({buffer,limit},[buffer]);
  });
  const {width:w,height:h,orientation:o,rgba}=result;
  const raw=canvas();raw.width=w;raw.height=h;raw.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba),w,h),0,0);
  if(o===1)return raw;
  const oriented=canvas();oriented.width=o>=5?h:w;oriented.height=o>=5?w:h;
  const ctx=oriented.getContext('2d');
  ctx.setTransform(...([null,[1,0,0,1,0,0],[-1,0,0,1,w,0],[-1,0,0,-1,w,h],[1,0,0,-1,0,h],[0,1,1,0,0,0],[0,1,-1,0,h,0],[0,-1,-1,0,h,w],[0,-1,1,0,0,w]][o]));
  ctx.drawImage(raw,0,0);return oriented;
 }finally{clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)}
}
async function decodePhotoBitmap(f,limit=50000000){
 if(!isTiff(f))await preflightRaster(f,limit);
 const im=isTiff(f)?await createImageBitmap(await decodeTiffImage(f,limit)):await createImageBitmap(f);
 try{checkRasterDimensions(im.width,im.height,limit);return im}catch(e){im.close();throw e}
}

async function openFile(f){
 if(!f||cropDraft)return
 let n=++serial,url,im
 $('status').textContent='Opening photo…'
 try{if(isTiff(f))im=await decodeTiffImage(f);else{await preflightRaster(f);url=URL.createObjectURL(f);im=new Image();if(!/^image\/(png|jpeg|bmp|webp|heic|heif|avif|x-ms-bmp)$/i.test(f.type)&&!(/\.(png|jpe?g|bmp|webp|heic|heif|avif)$/i.test(f.name)&&(!f.type||f.type==='application/octet-stream')))throw Error()
 im.src=url;await im.decode();}if(n!==serial||cropDraft)return
 checkRasterDimensions(im.width,im.height);
 $('artStyle').value='auto';$('preservePattern').checked=false;strokes=[];past=[];future=[];last=null;layers=[];selectLayer(-1);src=im;setProjectDirty();$('invert').checked=false;$('filename').value='';$('saveAgain').hidden=true;drag=null;drawSource();$('nameTag').textContent=f.name;if(step!==0&&step!==1)showStep(1);resetFrame();resetTone();past=[];future=[];last=null;remember()
 }catch(err){if(n===serial)$('status').textContent=isTiff(f)?(err.message||'Cannot decode TIFF.'):'Cannot decode this photo. Try a JPEG or PNG copy.'}finally{if(url)URL.revokeObjectURL(url)}}
$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''}
ondragover=e=>e.preventDefault();ondrop=e=>{e.preventDefault();openFile(e.dataTransfer.files[0])}

// Bind known controls without inline event attributes (strict hosted CSP).
$('epRotate').onclick=()=>rotate();
$('epFlipX').onclick=()=>flip(0);
$('epFlipY').onclick=()=>flip(1);
$('epResetFrame').onclick=()=>resetFrame();
$('epCompare').onclick=()=>openTools('compare');
$('epResetTone').onclick=()=>resetTone();
$('epRecover').onclick=()=>$('recover').click();
$('epFitCrop').onclick=()=>fitCrop();
$('epClearCrop').onclick=()=>clearCrop();
