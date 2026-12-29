// Portable, offline project documents (decoded raster pixels, not original TIFF bytes).
let projectDirty=false,projectBusy=false,projectEpoch=0;
const projectKeys=[...fields,'artStyle','preservePattern','filename','cols','rows'];
const projectStatus=t=>$('projectStatus').textContent=t;
function setProjectDirty(){projectDirty=true;projectEpoch++}
async function encodeProjectImage(image){
 const c=canvas();c.width=image.width;c.height=image.height;
 c.getContext('2d').drawImage(image,0,0);
 const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Unable to encode image.')),'image/png'));
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Unable to read project image.'));r.readAsDataURL(blob)});
}
async function decodeProjectImage(value,limit=50000000){
 if(typeof value!=='string'||value.length>180000000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value))throw Error('Invalid project image.');
 // A valid PNG signature and IHDR must fit the remaining budget before decode.
 const head=Uint8Array.from(atob(value.slice(22,22+48)),c=>c.charCodeAt(0));rasterHeader(head,limit);if(head[0]!==137)throw Error('Project image must be PNG.');
 const im=new Image();im.src=value;await im.decode();
 if(!im.width||!im.height||im.width>32768||im.height>32768||im.width*im.height>limit)throw Error('Project image exceeds size limits.');
 return im;
}
function checkedProjectFields(values){
 if(!values||typeof values!=='object')throw Error('Missing project settings.');
 const result={};
 for(const k of projectKeys){
  const el=$(k),v=values[k];
  // Projects saved before 2.33.1 used white padding, so preserve their framing.
  if(k==='canvasFit'&&v===undefined){result[k]='pad';continue;}
  if(el.type==='checkbox'){if(typeof v!=='boolean')throw Error('Invalid '+k);result[k]=v;continue;}
  if(typeof v!=='string'||v.length>1200)throw Error('Invalid '+k);
  if(el.type==='number'||el.type==='range'){
   if(!v.trim()||!Number.isFinite(+v))throw Error('Invalid '+k);
   if(edges.includes(k)){if(+v<0||+v>=100)throw Error('Invalid crop.');}
   else if(['w','h','spacing','dpi'].includes(k)){if(+v<=0||+v>1000000)throw Error('Invalid size or DPI.');}
   else{const clone=el.cloneNode(true);clone.value=v;if(clone.value!==v||!clone.checkValidity())throw Error('Invalid '+k);}
  }else if(el.tagName==='SELECT'&&!Array.from(el.options).some(o=>o.value===v))throw Error('Unknown '+k);
  result[k]=v;
 }
 if(+result.Left+ +result.Right>=100||+result.Top+ +result.Bottom>=100||+result.Black>=+result.White)throw Error('Invalid crop or tone range.');
 return result;
}
function checkedLayer(l){
 if(!l||typeof l!=='object'||typeof l.visible!=='boolean'||typeof l.words!=='string'||l.words.length>10000||typeof l.name!=='string'&&l.name!==undefined||!['sans-serif','serif','monospace'].includes(l.font)||!['black','white'].includes(l.shade))throw Error('Invalid image/text layer.');
 const out={words:l.words,name:typeof l.name==='string'?l.name.slice(0,255):undefined,visible:l.visible,font:l.font,shade:l.shade};
 for(const k of ['arc','posX','posY','sizeL','opacity','turn']){
  if(typeof l[k]!=='number'||!Number.isFinite(l[k])||Math.abs(l[k])>10000)throw Error('Invalid layer geometry.');out[k]=+l[k];
 }
 if(out.opacity<0||out.opacity>100||out.sizeL<=0||out.sizeL>1000)throw Error('Invalid layer size or opacity.');
 return out;
}
function validateProjectCurve(curve,meta,settings,focus){
 if(curve==null)return null;
 const p={meta,settings:{...Object.fromEntries([...styles,'artStyle','preservePattern'].map(k=>[k,settings[k]])),material:'Basswood'},curve};
 if(!validProfile(p))throw Error('Invalid saved calibration curve.');
 if(curve.setup&&!completeSetup(curve.setup))throw Error('Invalid calibration setup.');
 // Bound curves can be restored. Unbound saved curves require a fresh test/confirmation.
 return {...curve,legacyLocked:!curve.setup};
}
$('saveProject').onclick=async()=>{
 if(projectBusy||cropDraft||drag||stroke||job)return projectStatus('Finish the current operation before saving.');
 const ticket=++projectEpoch;projectBusy=true;$('saveProject').disabled=$('loadProject').disabled=true;
 try{
  const values=readFields(projectKeys),source=src,sourceName=$('nameTag').textContent,layerCopy=layers.map(l=>({...l})),strokeCopy=strokes.slice(),state={angle,fx,fy,active,step},meta=metaLabels.map((_,i)=>$('meta'+i).value),focus=$('setupFocus').value,curve=strip?JSON.parse(JSON.stringify(strip)):null;
  projectStatus('Packing project images…');
  const sourcePng=await encodeProjectImage(source),savedLayers=[];
  for(const l of layerCopy){const {image,...rest}=l;savedLayers.push({...rest,image:image?await encodeProjectImage(image):null})}
  const savedStrokes=[];
  for(const a of strokeCopy)savedStrokes.push(a.tool===2?{tool:2,area:await encodeProjectImage(a.area)}:{tool:a.tool,width:a.width,points:a.points.map(p=>[...p])});
  const data={emberPixelProject:1,appVersion:'2.33.2',values,sourceName,sourcePng,layers:savedLayers,strokes:savedStrokes,state,meta,focus,curve};
  const blob=new Blob([JSON.stringify(data)],{type:'application/json'});
  if(blob.size>180000000)throw Error('Project exceeds 180 MB. Reduce source/layer sizes or save a smaller copy.');
  if(ticket!==projectEpoch)throw Error('Project changed while saving; try again.');
  downloadLocal(blob,(exportStem()||'EmberPixel')+'.emberpixel.json');projectDirty=false;projectStatus('Project download requested. Keep the file to resume editing.');
 }catch(err){projectStatus(err.message||'Project save failed.')}
 finally{projectBusy=false;$('saveProject').disabled=$('loadProject').disabled=false}
};
$('loadProject').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file||projectBusy)return;
 if(projectDirty&&!confirm('Replace the current project? Save it first if needed.'))return;
 const ticket=++projectEpoch;projectBusy=true;$('saveProject').disabled=$('loadProject').disabled=true;
 try{
  if(file.size>180000000)throw Error('Project exceeds 180 MB.');
  const data=JSON.parse(await file.text());
  if(data?.emberPixelProject!==1||!Array.isArray(data.layers)||data.layers.length>100||!Array.isArray(data.strokes)||data.strokes.length>1000||!Array.isArray(data.meta)||data.meta.length!==10||data.meta.some(v=>typeof v!=='string'||v.length>1200)||typeof data.focus!=='string'||data.focus.length>1200)throw Error('Invalid or unsupported EmberPixel project.');
  const values=checkedProjectFields(data.values),s=data.state;
  if(!s||![0,1,2,3].includes(s.angle)||![-1,1].includes(s.fx)||![-1,1].includes(s.fy)||!Number.isInteger(s.active)||s.active< -1||s.active>=data.layers.length||![0,1,2,3,4].includes(s.step))throw Error('Invalid project frame.');
  const original=await decodeProjectImage(data.sourcePng),newLayers=[],newStrokes=[];let total=0,points=0,maskPixels=0;
  for(const l of data.layers){
   const layer=checkedLayer(l);
   if(l.image){layer.image=await decodeProjectImage(l.image,32000000-total);total+=layer.image.width*layer.image.height;if(total>32000000)throw Error('Image layers exceed 32 MP.');}
   newLayers.push(layer);
  }
  for(const a of data.strokes){
   if(!a||![1,2,3,4].includes(a.tool))throw Error('Invalid mask stroke.');
   if(a.tool===2){const area=await decodeProjectImage(a.area,Math.min(2250000,32000000-maskPixels));maskPixels+=area.width*area.height;if(maskPixels>32000000)throw Error('Mask data exceeds size limit.');newStrokes.push({tool:2,area});continue;}
   if(!Array.isArray(a.points)||!a.points.length||!Number.isFinite(a.width)||a.width<0||a.width>100||a.points.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>1)))throw Error('Invalid mask points.');
   points+=a.points.length;if(points>1000000)throw Error('Too many mask points.');newStrokes.push({tool:a.tool,width:a.width,points:a.points});
  }
  const meta=data.meta.slice();if(!meta[0].trim())meta[0]='Restored project';
  const curve=validateProjectCurve(data.curve,meta,values,data.focus);
  if(ticket!==projectEpoch)throw Error('Project changed while loading.');
  // Commit only after every field and image has been decoded and validated.
  serial++;reading++;if(job)finish('Project replaced.');restoring=true;
  try{
   src=original;angle=s.angle;fx=s.fx;fy=s.fy;layers=newLayers;strokes=newStrokes;strip=curve;
   data.meta.forEach((v,i)=>$('meta'+i).value=v);$('setupFocus').value=data.focus;$('testDpi').value=curve?.dpi||'';
   applyFields(values);unit=val('unit');selectLayer(s.active);drawSource();$('nameTag').textContent=String(data.sourceName||file.name).slice(0,255);
   past=[];future=[];last=null;group=null;$('saveAgain').hidden=true;showStep(s.step);schedule('dpi');historyButtons();
  }finally{restoring=false}
  projectDirty=false;refreshMachineDpiStatus();projectStatus('Project restored. Review setup and output before exporting.');
 }catch(err){projectStatus('Project not loaded: '+(err.message||'Invalid file.'))}
 finally{projectBusy=false;$('saveProject').disabled=$('loadProject').disabled=false}
};
for(const id of ['meta0','meta8','meta9','artStyle','preservePattern','filename','cols','rows'])$(id).addEventListener('input',setProjectDirty);
window.addEventListener('beforeunload',e=>{if(projectDirty){e.preventDefault();e.returnValue=''}});

src.width=1200;src.height=900
let pen=src.getContext('2d'),sky=pen.createLinearGradient(0,0,0,900)
sky.addColorStop(0,'#305573');sky.addColorStop(.58,'#ffd197');sky.addColorStop(1,'#527587')
pen.fillStyle=sky;pen.fillRect(0,0,1200,900);pen.fillStyle='#fff6cf';pen.beginPath();pen.arc(825,293,130,0,7);pen.fill()
for(let i=0;i<4;i++){
 pen.fillStyle=['#b28f80','#796e71','#3a5261','#162f3a'][i]
 for(let x=0;x<1200;x++){
 let y=420+i*105+85*Math.sin(x/150+i*2)+31*Math.sin(x/54+i)+8*Math.cos(x/10)+4*Math.sin(x*3)
 pen.fillRect(x,y,1,900)
 if(i===3&&x%15===0){
 let h=60+80*Math.sin(x*x)**2
 for(let j=0;j<5;j++){let t=y-h+j*h/6;pen.beginPath();pen.moveTo(x,t);pen.lineTo(x-10-j*3,t+h*.45);pen.lineTo(x+10+j*3,t+h*.45);pen.fill()}
 }
 }}
$('boot').hidden=true
initializeMachineDpi();drawSource();schedule()
