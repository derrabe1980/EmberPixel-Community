function trialDpi(){const d=val('trial');if(!(d>=61&&d<=2540)){note('Choose 61–2540 DPI.');return 0}return d}
$('trialStrip').onclick=()=>{const d=trialDpi();if(d){$('testDpi').value=d;$('makeStrip').click();note('Requested '+d+' DPI strip. Check downloads and calibration status.')}}
$('goScan').onclick=()=>{const d=trialDpi();if(!d)return;$('testDpi').value=d;studioBox.close();showStep(2);$('material').value='Basswood';schedule('material');$('calibrate').open=true;$('calibrate').scrollIntoView()}
$('lines').onclick=()=>{
 const d=trialDpi();if(!d)return
 const cv=document.createElement('canvas'),w=cv.width=Math.round(24*d/25.4),h=cv.height=Math.round(12*d/25.4),c=cv.getContext('2d')
 c.fillStyle='white';c.fillRect(0,0,w,h);c.fillStyle='black'
 for(let n=1;n<=3;n++){const x=Math.round((n-1)*w/3)+1,r=Math.round(n*w/3)-1,m=Math.floor(h/2)
 for(let j=x;j+n<=r;j+=2*n)c.fillRect(j,1,n,m-2)
 for(let j=m+1;j+n<h;j+=2*n)c.fillRect(x,j,r-x,n)}
 cv.toBlob(b=>{if(b)downloadLocal(b,'Lines-24x12mm-'+d+'dpi.png')});note('Set the imported line target to 24 × 12 mm. Keep its original pixel grid.')
}
async function rangeArchive(files){
 const body=[],directory=[],enc=new TextEncoder()
 let offset=0,count=0
 const u=x=>[x&255,(x>>>8)&255],v=x=>[...u(x),...u(x>>>16)]
 async function add(name,data){
  const key=enc.encode(name)
  let crc=-1
  for(let x of data){crc^=x;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const info=[20,0,0,0,0,0,0,0,33,0,...v(~crc),...v(data.length),...v(data.length),...u(key.length),0,0]
  body.push(Uint8Array.of(80,75,3,4,...info,...key),data)
  directory.push(Uint8Array.of(80,75,1,2,20,0,...info,...Array(10).fill(0),...v(offset),...key))
  offset+=30+key.length+data.length;count++
 }

 for(const [name,data] of files)await add(name,data)
 return new Blob([...body,...directory,Uint8Array.of(80,75,5,6,0,0,0,0,...u(count),...u(count),...v(directory.reduce((n,a)=>n+a.length,0)),...v(offset),0,0)],{type:'application/zip'})
}


async function makeRangeRow(dpi,fit){
 const {w,h,W,H}=nativeRowGeometry(dpi,fit,designSpec()),cv=document.createElement('canvas')
 cv.width=w;cv.height=h
 const c=cv.getContext('2d')
 c.fillStyle='white';c.fillRect(0,0,w,h)
 for(let i=0;i<=10;i++){
 const v=Math.round(255*(1-i/10)),x=Math.round(w*(22+i*8)/110)
 c.fillStyle='rgb('+[v,v,v].join(',')+')';c.fillRect(x,0,w,h)
 }
 c.fillStyle='black';c.font='bold '+Math.round(h*.32)+'px sans-serif';c.textBaseline='middle';c.fillText(dpi+' DPI',h*.15,h*.5,h*1.9)
 const r=Math.max(2,Math.round(h*.12))
 for(const y of [0,h-r]){c.fillStyle='black';c.fillRect(0,y,r,r);c.fillStyle='white';c.fillRect(w-r,y,r,r)}
 let worker
 try{
   const bitmap=await createImageBitmap(cv)
  worker=new Worker(workerURL)
  const blob=await new Promise((resolve,reject)=>{
   worker.onerror=()=>reject(Error('Reference export failed.'))
   worker.onmessage=({data})=>{
    if(data.error)reject(Error(data.error))
    if(data.blob)resolve(data.blob)
   }
   worker.postMessage({bitmap,kind:'png',w,h,W,H,m:3,angle:0,fx:1,fy:1,rect:[0,0,w,h],layers:[],
    lo:0,hi:255,br:0,ct:1,gamma:1,s:0,sh:0,hl:0,keep:100},[bitmap])
  })

 return new Uint8Array(await blob.arrayBuffer())
 }finally{worker?.terminate()}
}
function validateDpiList(rows){
 if(!Array.isArray(rows)||rows.length<2||rows.length>20||!rows.every(d=>Number.isInteger(d)&&d>=61&&d<=2540)||new Set(rows).size!==rows.length)throw Error('Enter 2–20 distinct whole DPI values from 61 to 2540, in actual top-to-bottom order.');
 return rows;
}
function parseDpiList(value){return validateDpiList(String(value).trim().split(/[,;\s]+/).filter(Boolean).map(Number))}
function updateRangeMode(){
 const custom=$('rangeMode').value==='custom';
 $('rangeFields').hidden=custom;$('rangeCustomWrap').hidden=!custom;
}
function setRowList(rows){
 validateDpiList(rows);$('rangeMode').value='custom';$('rangeCustom').value=rows.join(', ');
 $('rMin').value=Math.min(...rows);$('rMax').value=Math.max(...rows);$('rCount').value=rows.length;updateRangeMode();
}
function rangeValues(a=val('rMin'),b=val('rMax'),n=val('rCount')){
 if(arguments.length===0&&$('rangeMode').value==='custom')return parseDpiList($('rangeCustom').value);
 if(![a,b,n].every(Number.isInteger)||a<61||b>2540||b<=a||n<2||n>20||b-a<n-1)throw Error('Choose 2–20 distinct whole DPI values between 61 and 2540, with minimum below maximum.')
 return Array.from({length:n},(_,i)=>Math.round(a+(b-a)*i/(n-1)))
}
let sheetPhoto=null,sheetBox=[0,0,1,1],sheetStart=null,combinedWinner=null
const sheetMsg=t=>$('rangeStatus').textContent=t

// Enhanced DPI target: 132 x 24 mm rows, 2 mm gaps; standard target remains unchanged.
// Each human-readable label has two complementary binary tracks (12-bit DPI + CRC4).
// A valid prefix and checksum reject unreadable or incorrectly aligned rows.
function labelCrc(n){
 let r=0;for(let i=11;i>=0;i--){const bit=((r>>3)^((n>>i)&1))&1;r=(r<<1)&15;if(bit)r^=3;}return r;
}
function dpiLabelBits(dpi){
 return [1,0,...Array.from({length:12},(_,i)=>(dpi>>(11-i))&1),...Array.from({length:4},(_,i)=>(labelCrc(dpi)>>(3-i))&1)];
}
function readLabelBits(bits){
 if(bits.length!==18||bits[0]!==1||bits[1]!==0)return null;
 const d=bits.slice(2,14).reduce((v,b)=>(v<<1)|b,0),crc=bits.slice(14).reduce((v,b)=>(v<<1)|b,0);
 return d>=61&&d<=2540&&labelCrc(d)===crc?d:null;
}

function designSpec(){
 return $('rangeDesign').value==='enhanced'?{id:'enhanced',W:132,row:24,pitch:26,tx:26,ty:1,tw:88,th:10}:{id:'standard',W:110,row:10,pitch:12,tx:22,ty:0,tw:88,th:10};
}
function sheetSize(ds=rangeValues(),spec=designSpec()){return {W:spec.W,H:spec.pitch*ds.length-2}}
// Design coordinates are logical. Render directly at the physical size, never resize a completed native dot grid.
const TEST_MAX_W=100,TEST_MAX_H=150;
function targetFit(ds=rangeValues(),spec=designSpec()){
 const g=sheetSize(ds,spec);return Math.min(1,TEST_MAX_W/g.W,TEST_MAX_H/g.H);
}
function layoutGeometry(ds=rangeValues(),spec=designSpec(),mode='whole'){
 const fit=mode==='legacy'?1:targetFit(ds,spec),n=ds.length;
 const W=mode==='whole'?Math.min(TEST_MAX_W,Math.ceil(spec.W*fit-1e-9)):spec.W*fit;
 const gap=mode==='whole'?Math.max(1,Math.ceil(2*fit-1e-9)):2*fit;
 const row=mode==='whole'?Math.min(Math.ceil(spec.row*fit-1e-9),Math.floor((TEST_MAX_H-(n-1)*gap)/n)):spec.row*fit;
 return {W,H:n*row+(n-1)*gap,row,gap,pitch:row+gap,sx:W/spec.W,sy:row/spec.row};
}
function checkTargetFit(ds,spec=designSpec()){
 const g=layoutGeometry(ds,spec);
 if(spec.id==='enhanced'&&Math.min(...ds)*g.sx/25.4<2)throw Error('Too many rows for readable coded labels at the lowest DPI in 100 × 150 mm. Use fewer rows, a higher minimum DPI, or the Standard tone-only target.');
 return g;
}
function nativeRowGeometry(dpi,g,spec){
 const W=g.W,H=g.row,w=Math.round(W*dpi/25.4),h=Math.round(H*dpi/25.4);
 return {w,h,W,H};
}
const fmtMm=v=>String(v);
function scanGeometry(ds=rangeValues()){return layoutGeometry(ds,designSpec(),$('rangeLegacySize').value)}

async function enhancedRow(dpi,fit){
 const spec=designSpec(),{W,H,w,h}=nativeRowGeometry(dpi,fit,spec),cv=canvas();
 cv.width=w;cv.height=h;const ctx=cv.getContext('2d'),X=x=>Math.round(x*w/spec.W),Y=y=>Math.round(y*h/spec.row);
 const box=(x,y,a,b,color='black')=>{ctx.fillStyle=color;ctx.fillRect(X(x),Y(y),X(x+a)-X(x),Y(y+b)-Y(y))};
 box(0,0,spec.W,spec.row,'white');
 for(let i=0;i<=10;i++){const v=Math.round(255*(1-i/10));box(26+i*8,1,8,10,'rgb('+v+','+v+','+v+')')}
 // Fiducials along the left and right margins, outside analysis patches.
 for(const x of [1,127])for(const y of [1,19])box(x,y,4,4);
 ctx.fillStyle='black';ctx.font='bold '+Math.max(9,Y(3))+'px sans-serif';ctx.textBaseline='middle';ctx.fillText(dpi+' DPI',X(6),Y(6),X(19));
 dpiLabelBits(dpi).forEach((bit,i)=>{box(6.5+i,bit?8.4:10.3,1,1.3)});
 for(let n=1;n<=4;n++){
  const x=X(8+(n-1)*10),r=X(8+n*10)-1;
  for(let p=x;p+n<=r;p+=2*n)ctx.fillRect(p,Y(13),n,Y(17.5)-Y(13));
  for(let p=Y(18);p+n<=Y(22.5);p+=2*n)ctx.fillRect(x,p,r-x,n);
  const dx=X(85+(n-1)*10),dr=X(85+n*10)-1;
  for(let yy=Y(13);yy+n<=Y(23);yy+=2*n)for(let xx=dx;xx+n<=dr;xx+=2*n)ctx.fillRect(xx,yy,n,n);
 }
 box(56,13,12,10);
 let worker;
 try{
  const bitmap=await createImageBitmap(cv);worker=new Worker(workerURL);
  const blob=await new Promise((resolve,reject)=>{
   worker.onerror=()=>reject(Error('Enhanced target export failed.'));
   worker.onmessage=({data})=>{if(data.error)reject(Error(data.error));if(data.blob)resolve(data.blob)};
   worker.postMessage({bitmap,kind:'png',w,h,W,H,m:3,angle:0,fx:1,fy:1,rect:[0,0,w,h],layers:[],lo:0,hi:255,br:0,ct:1,gamma:1,s:0,sh:0,hl:0,keep:100},[bitmap]);
  });
  return new Uint8Array(await blob.arrayBuffer());
 }finally{worker?.terminate()}
}
function makeDesignedRow(dpi,fit=layoutGeometry()){return designSpec().id==='enhanced'?enhancedRow(dpi,fit):makeRangeRow(dpi,fit)}
function bandData(image,rect,W=528,H=96){
 const c=canvas();c.width=W;c.height=H;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,...rect,0,0,W,H);
 const p=ctx.getImageData(0,0,W,H).data,l=new Float32Array(W*H);
 for(let i=0;i<l.length;i++)l[i]=.213*p[i*4]+.715*p[i*4+1]+.072*p[i*4+2];
 return {l,W,H};
}
function measureDetail(image,rect,profile){
 // Work at actual available scan sampling (up to 24 px/mm). Don't claim detail below Nyquist.
 const g=scanGeometry(),scale=Math.min(24,rect[2]/g.W,rect[3]/g.row);
 if(scale<3)return {lineScore:0,dotScore:0,edgeScore:0,resolvedGroups:0,edgeWidth:null,sampling:scale,quality:'Insufficient sampling'};
 const W=Math.max(1,Math.round(scale*g.W)),H=Math.max(1,Math.round(scale*g.row)),{l}=bandData(image,rect,W,H);
 const X=x=>Math.round(x*W/132),Y=y=>Math.round(y*H/24),contrast=Math.max(30,light(profile.paper)-light(profile.ink));
 function samples(x,y,w,h,axis){
  const a=[];for(let i=axis==='x'?X(x):Y(y);i<(axis==='x'?X(x+w):Y(y+h));i++){
   let sum=0,n=0;for(let j=axis==='x'?Y(y):X(x);j<(axis==='x'?Y(y+h):X(x+w));j++){sum+=axis==='x'?l[j*W+i]:l[i*W+j];n++}a.push(sum/n)
  }return a;
 }
 function modulation(a,period){
  if(period<3||a.length<period*3)return null;
  const mean=a.reduce((s,v)=>s+v,0)/a.length;let u=0,v=0;
  for(let i=0;i<a.length;i++){const t=2*Math.PI*i/period;u+=(a[i]-mean)*Math.cos(t);v+=(a[i]-mean)*Math.sin(t)}
  return bound(Math.hypot(u,v)*Math.PI/a.length/contrast,0,1);
 }
 const line=[],dots=[];
 for(let n=1;n<=4;n++){
  const px=2*n*25.4/profile.dpi*W/(g.W),py=2*n*25.4/profile.dpi*H/(g.row);
  const x=8+(n-1)*10,dx=85+(n-1)*10;
  const vx=modulation(samples(x+.5,13.3,9,3.8,'x'),px),hy=modulation(samples(x+.5,18.1,9,4.3,'y'),py);
  if(vx!==null&&hy!==null)line.push(Math.min(vx,hy));
  if(px>=3&&py>=3){
   let sum=0,sq=0,count=0;for(let yy=Y(13.5);yy<Y(22.5);yy++)for(let xx=X(dx+.5);xx<X(dx+9.5);xx++){const v=l[yy*W+xx];sum+=v;sq+=v*v;count++;}
   if(count)dots.push(bound(Math.sqrt(Math.max(0,sq/count-(sum/count)**2))*2.3/contrast,0,1));
  }
 }
 const edge=samples(60,14,16,8,'x'),left=edge.slice(0,Math.max(1,Math.floor(edge.length/4))),right=edge.slice(-Math.max(1,Math.floor(edge.length/4)));
 const lo=left.reduce((s,v)=>s+v,0)/left.length,hi=right.reduce((s,v)=>s+v,0)/right.length,delta=hi-lo;
 let edgeWidth=null,edgeScore=0;
 if(delta>=20){const low=edge.findIndex(v=>v>=lo+.1*delta),high=edge.findIndex((v,i)=>i>=low&&v>=lo+.9*delta);if(low>=0&&high>=low){edgeWidth=(high-low)*g.W/W;edgeScore=bound(1-edgeWidth/1.2,0,1)}}
 const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
 return {lineScore:avg(line),dotScore:avg(dots),edgeScore,resolvedGroups:line.length,edgeWidth,sampling:scale,quality:line.length<2?'Limited scan sampling':'Detail estimate'};
}
// Four-point homography; sample the source to a rectified sheet using the selected corners.
function solveProjection(src,dst){
 const a=[];
 for(let i=0;i<4;i++){const [x,y]=src[i],[u,v]=dst[i];a.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v])}
 for(let i=0;i<8;i++){
  let k=i;for(let j=i+1;j<8;j++)if(Math.abs(a[j][i])>Math.abs(a[k][i]))k=j;
  [a[i],a[k]]=[a[k],a[i]];
  const d=a[i][i];if(Math.abs(d)<1e-9)throw Error('Registration corners are degenerate.');
  for(let j=i;j<9;j++)a[i][j]/=d;
  for(let k=0;k<8;k++)if(k!==i){const f=a[k][i];for(let j=i;j<9;j++)a[k][j]-=f*a[i][j]}
 }
 const q=a.map(r=>r[8]);return (x,y)=>{const d=q[6]*x+q[7]*y+1;return [(q[0]*x+q[1]*y+q[2])/d,(q[3]*x+q[4]*y+q[5])/d]};
}
function markerComponents(image,expected){
 const factor=Math.min(1,1300/Math.max(image.width,image.height)),w=Math.round(image.width*factor),h=Math.round(image.height*factor);
 const {l}=bandData(image,[0,0,image.width,image.height],w,h),hist=new Uint32Array(256);
 for(const v of l)hist[Math.round(v)]++;
 let count=0,dark=0,bright=255;for(let i=0;i<256;i++){count+=hist[i];if(count>=l.length*.03){dark=i;break}}
 count=0;for(let i=255;i>=0;i--){count+=hist[i];if(count>=l.length*.15){bright=i;break}}
 if(bright-dark<35)throw Error('Insufficient marker contrast.');
 const threshold=dark+(bright-dark)*.35,seen=new Uint8Array(l.length),queue=new Int32Array(l.length),candidates=[];
 const maxSize=Math.max(w,h)*.12;
 for(let i=0;i<l.length;i++){
  if(seen[i]||l[i]>threshold)continue;
  let end=1,begin=0,x0=w,x1=0,y0=h,y1=0;queue[0]=i;seen[i]=1;
  const add=j=>{if(!seen[j]&&l[j]<=threshold){seen[j]=1;queue[end++]=j}};
  while(begin<end){const j=queue[begin++],x=j%w,y=(j/w)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);if(x)add(j-1);if(x+1<w)add(j+1);if(y)add(j-w);if(y+1<h)add(j+w)}
  const a=x1-x0+1,b=y1-y0+1;
  if(a>=4&&b>=4&&a<=maxSize&&b<=maxSize&&a/b>.55&&a/b<1.8&&end/(a*b)>.7)candidates.push({x:(x0+x1)/2/factor,y:(y0+y1)/2/factor,size:Math.sqrt(a*b)/factor});
 }
 // Select outer approximate TL, TR, BR, BL among similarly sized square candidates.
 if(candidates.length<4)throw Error('Could not find four registration markers.');
 const scored=candidates.filter(p=>p.size>=Math.max(2,Math.min(image.width,image.height)*.008));
 if(scored.length<4)throw Error('Markers too small.');
 const picks=[p=>p.x/image.width+p.y/image.height,p=>-p.x/image.width+p.y/image.height,p=>-p.x/image.width-p.y/image.height,p=>p.x/image.width-p.y/image.height].map(f=>scored.slice().sort((a,b)=>f(a)-f(b))[0]);
 if(new Set(picks).size!==4||Math.max(...picks.map(p=>p.size))/Math.min(...picks.map(p=>p.size))>1.9)throw Error('Ambiguous marker candidates; select four corners manually.');
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const ratio=(dist(picks[0],picks[1])+dist(picks[3],picks[2]))/(dist(picks[0],picks[3])+dist(picks[1],picks[2]));
 if(expected&&Math.abs(ratio/(expected.W-6*(expected.sx||1))*(expected.H-6*(expected.sy||1))-1)>.35)throw Error('Detected marker geometry does not match selected row count.');
 return picks.map(p=>[p.x,p.y]);
}
function rectifySheet(image,points,markers,g=scanGeometry()){
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const mx=3*(g.sx||1),my=3*(g.sy||1),from=markers?[[mx,my],[g.W-mx,my],[g.W-mx,g.H-my],[mx,g.H-my]]:[[0,0],[g.W,0],[g.W,g.H],[0,g.H]];
 const signed=points.reduce((v,p,i)=>v+p[0]*points[(i+1)%4][1]-p[1]*points[(i+1)%4][0],0);
 if(signed<=0||points.some((p,i)=>distance(p,points[(i+1)%4])<20))throw Error('Select corners clockwise: upper-left, upper-right, lower-right, lower-left.');
 const projected=solveProjection(from,points);
 const scale=Math.max(3,Math.min(24,(distance(points[0],points[1])+distance(points[2],points[3]))/(2*(g.W-(markers?2*mx:0))),Math.sqrt(16000000/(g.W*g.H))));
 const w=Math.round(g.W*scale),h=Math.round(g.H*scale);
 const shrink=Math.min(1,Math.sqrt(20000000/(image.width*image.height))),iw=Math.round(image.width*shrink),ih=Math.round(image.height*shrink);
 const src=canvas();src.width=iw;src.height=ih;const ctx=src.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,iw,ih);
 const pix=ctx.getImageData(0,0,iw,ih).data,out=canvas();out.width=w;out.height=h;const o=out.getContext('2d'),data=o.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const [u,v]=projected((x+.5)*g.W/w,(y+.5)*g.H/h),sx=Math.floor(u*shrink),sy=Math.floor(v*shrink),i=(y*w+x)*4;
  if(sx<0||sy<0||sx>=iw||sy>=ih){data.data[i]=data.data[i+1]=data.data[i+2]=255;data.data[i+3]=255}
  else{const j=(sy*iw+sx)*4;data.data[i]=pix[j];data.data[i+1]=pix[j+1];data.data[i+2]=pix[j+2];data.data[i+3]=pix[j+3]}
 }
 o.putImageData(data,0,0);return out;
}
// Decode row labels directly in the source image, trying all legal row counts.
function detectCodedRows(image,points=markerComponents(image,null)){
 const shrink=Math.min(1,Math.sqrt(16000000/(image.width*image.height))),w=Math.max(1,Math.round(image.width*shrink)),h=Math.max(1,Math.round(image.height*shrink));
 const c=canvas();c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,w,h);
 const pixels=ctx.getImageData(0,0,w,h).data,candidates=[];
 for(let n=2;n<=20;n++){
  const g=layoutGeometry(Array(n).fill(300),designSpec(),$('rangeLegacySize').value),mx=3*g.sx,my=3*g.sy,project=solveProjection([[mx,my],[g.W-mx,my],[g.W-mx,g.H-my],[mx,g.H-my]],points),rows=[];
  // Average tiny neighborhoods within a cell to tolerate scan noise.
  function sample(x,y){
   let sum=0;
   for(const dx of [-.17,0,.17])for(const dy of [-.17,0,.17]){
    const [u,v]=project(x+dx*g.sx,y+dy*g.sy),sx=Math.round(u*shrink),sy=Math.round(v*shrink);
    if(sx<0||sy<0||sx>=w||sy>=h)return NaN;
    const p=(sy*w+sx)*4;sum+=.213*pixels[p]+.715*pixels[p+1]+.072*pixels[p+2];
   }return sum/9;
  }
  for(let j=0;j<n;j++){
   const bits=[];
   for(let i=0;i<18;i++){
    const top=sample((7+i)*g.sx,9.05*g.sy+j*g.pitch),bottom=sample((7+i)*g.sx,10.95*g.sy+j*g.pitch);
    if(!Number.isFinite(top+bottom)||Math.abs(top-bottom)<28)break;
    bits.push(top<bottom?1:0);
   }
   const d=readLabelBits(bits);if(d===null)break;rows.push(d);
  }
  if(rows.length===n&&new Set(rows).size===n)candidates.push({rows,points});
 }
 if(candidates.length!==1)throw Error(candidates.length?'Ambiguous DPI labels. Verify manually.':'No complete, readable coded DPI labels. Use manual row values.');
 return candidates[0];
}
let sheetOriginal=null,cornerMode=false,cornerPoints=[],sheetTicket=0;
function autoReadLabels(){
 if(!sheetOriginal||designSpec().id!=='enhanced')return false;
 try{
  const {rows,points}=detectCodedRows(sheetOriginal);
  const corrected=rectifySheet(sheetOriginal,points,true,layoutGeometry(rows,designSpec(),$('rangeLegacySize').value));
  setRowList(rows);clearCombinedResults();sheetPhoto=null;showRange();setSheet(corrected);$('rangeRead').disabled=false;
  $('rangeLabelStatus').textContent='Detected '+rows.length+' coded labels: '+rows.join(' / ')+' DPI. Verify the order and visible labels before analyzing.';
  sheetMsg('DPI labels and row count detected. Review the aligned scan before analyzing.');cornerMode=false;cornerPoints=[];return true;
 }catch(err){$('rangeLabelStatus').textContent=err.message+' Older sheets or damaged codes can be analyzed with a manually entered list.';return false;}
}
$('rangeLabels').onclick=()=>{if(!autoReadLabels())sheetMsg('Enter the exact DPI values in top-to-bottom order; then align the scan.')};

function setSheet(image){
 sheetPhoto=image;sheetBox=[0,0,1,1];
 const scale=Math.min(1,1450/image.width,1800/image.height);
 sheetCanvas.width=Math.round(image.width*scale);sheetCanvas.height=Math.round(image.height*scale);
 $('rangeReview').hidden=false;paintSheet();
}
function resetRegistration(){cornerMode=false;cornerPoints=[];if(sheetOriginal)setSheet(sheetOriginal)}
function autoRegistration(){
 if(!sheetOriginal||designSpec().id!=='enhanced')return sheetMsg('Load an enhanced target scan with its registration markers.');
 try{const points=markerComponents(sheetOriginal,scanGeometry());setSheet(rectifySheet(sheetOriginal,points,true));sheetMsg('Registration markers found; inspect the corrected alignment and labels before analysis.');cornerMode=false;cornerPoints=[]}
 catch(err){sheetMsg(err.message+' Use four-corner correction or manual crop.')}
}
$('rangeAuto').onclick=autoRegistration;
$('rangeCorners').onclick=()=>{if(!sheetOriginal)return;resetRegistration();cornerMode=true;sheetMsg('Click the outer corners: upper-left, upper-right, lower-right, lower-left.')};
function pickCorner(e){
 const [x,y]=sheetPoint(e);cornerPoints.push([x*sheetOriginal.width,y*sheetOriginal.height]);sheetMsg('Corner '+cornerPoints.length+'/4 selected.');
 const ctx=sheetCanvas.getContext('2d');ctx.fillStyle='#ff8f20';ctx.beginPath();ctx.arc(x*sheetCanvas.width,y*sheetCanvas.height,6,0,Math.PI*2);ctx.fill();
 if(cornerPoints.length===4){cornerMode=false;try{setSheet(rectifySheet(sheetOriginal,cornerPoints,false));sheetMsg('Perspective corrected. Verify every row and DPI label.')}catch(err){sheetMsg(err.message);resetRegistration()}}
}

function combinedGeometry(ds=rangeValues()){
 const dpi=$('rangeCarrier').value.trim()===''?Math.max(...ds):val('rangeCarrier'),fit=checkTargetFit(ds);
 if(!Number.isInteger(dpi)||dpi<Math.max(...ds)||dpi>2540)throw Error('Combined scan DPI must be a whole number at least the highest row DPI (up to 2540).');
 const {W,H}=fit,w=Math.round(W*dpi/25.4),h=Math.round(H*dpi/25.4);
 if(w>32768||h>32768||w*h>50000000)throw Error('Combined sheet exceeds 50 MP. Use fewer rows or a lower scan DPI, or download the native ZIP.');
 return {dpi,W,H,w,h,fit};
}
function showCarrier(ds){
 $('rangeCombined').disabled=true;
 try{
  const {dpi,W,H,w,h}=combinedGeometry(ds);
  $('carrierInfo').textContent=fmtMm(W)+' × '+fmtMm(H)+' mm exact import size · '+w+' × '+h+' px · scan at '+dpi+' DPI ('+(25.4/dpi).toFixed(5)+' mm interval). '+(ds.every(d=>dpi%d===0)?'Whole-number nominal grid ratios.':'Some nominal grids need nearest-neighbor rounding.');
  $('rangeCombined').disabled=false;
 }catch(err){$('carrierInfo').textContent=err.message}
}
async function makeCombinedSheet(ds,g){
 const cv=canvas();cv.width=g.w;cv.height=g.h;
 const ctx=cv.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,g.w,g.h);ctx.imageSmoothingEnabled=false;
 for(const [i,d] of ds.entries()){
  sheetMsg('Preparing combined row '+(i+1)+' of '+ds.length+' · '+d+' DPI');
  const row=await createImageBitmap(new Blob([await makeDesignedRow(d,g.fit)],{type:'image/png'}));
  try{
   const y=Math.round(i*g.fit.pitch*g.h/g.H),bottom=Math.round((i*g.fit.pitch+g.fit.row)*g.h/g.H);
   ctx.drawImage(row,0,y,g.w,bottom-y);
  }finally{row.close()}
 }
 let worker;
 try{
  const bitmap=await createImageBitmap(cv);worker=new Worker(workerURL);
  return await new Promise((resolve,reject)=>{
   worker.onerror=()=>reject(Error('Combined PNG export failed.'));
   worker.onmessage=({data})=>{if(data.error)reject(Error(data.error));else if(data.blob)resolve(data.blob)};
   worker.postMessage({bitmap,kind:'png',w:g.w,h:g.h,W:g.W,H:g.H,m:6,angle:0,fx:1,fy:1,rect:[0,0,g.w,g.h],layers:[],lo:0,hi:255,br:0,ct:1,gamma:1,s:0,sh:0,hl:0,keep:100},[bitmap]);
  });
 }finally{worker?.terminate()}
}
$('rangeCombined').onclick=async()=>{
 const fields=[...$('rangeFields').querySelectorAll('input'),$('rangeMode'),$('rangeCustom'),$('rangeDesign'),$('rangeCarrier'),$('rangeScanType'),$('rangePhoto')];
 try{
  const ds=rangeValues(),g=combinedGeometry(ds);
  fields.forEach(el=>el.disabled=true);
  $('rangeCombined').disabled=$('rangeZip').disabled=$('rangeRead').disabled=$('rangeConfig').disabled=true;
  $('rangeScanType').value='combined';$('rangeLegacySize').value='whole';
  const blob=await makeCombinedSheet(ds,g);
  downloadLocal(blob,'EmberPixel-Combined-'+Math.min(...ds)+'-'+Math.max(...ds)+'dpi-'+ds.length+'rows-scan'+g.dpi+'dpi-'+fmtMm(g.W)+'x'+fmtMm(g.H)+'mm.png');
  sheetMsg('Combined PNG ready. Set imported width × height to '+fmtMm(g.W)+' × '+fmtMm(g.H)+' mm; scan at '+g.dpi+' DPI. If your laser software ignores PNG resolution metadata, enter these dimensions manually before engraving. No additional dithering.');
 }catch(err){sheetMsg(err.message)}
 finally{fields.forEach(el=>el.disabled=false);$('rangeConfig').disabled=false;showRange()}
};
function clearCombinedResults(){combinedWinner=null;$('combinedResults').hidden=true}
function rankCombined(data){
 const rows=qualityRows(data);rows.sort(compareQuality);
 combinedWinner=rows[0].dpi;
 $('combinedBest').textContent='Best screened candidate: '+combinedWinner+' DPI · '+(25.4/combinedWinner).toFixed(4)+' mm/dot · '+rows[0].steps+'/10 distinct transitions';
 $('combinedRanks').replaceChildren(...rows.map((row,i)=>{const p=document.createElement('p');p.textContent=(i+1)+'. '+row.dpi+' DPI · '+row.steps+'/10 transitions · '+Math.round(row.error*100)+'% tone error · contrast '+Math.round(row.contrast)+'/255 · score '+Math.round(row.score*100)+'/100 · '+row.confidence+detailSummary(row.detail);return p}));
 $('combinedResults').hidden=false;
}
$('combinedUse').onclick=()=>{
 if(combinedWinner==null)return;
 $('dpi').value=$('testDpi').value=combinedWinner;
 group=null;schedule('dpi');refreshMachineDpiStatus();studioBox.close();
};

function showRange(){
 const cv=$('rangePreview');cv.width=550;cv.height=1
 $('rangeZip').disabled=$('rangeRead').disabled=$('rangeCombined').disabled=true
 $('carrierInfo').textContent='';
 try{
 const ds=rangeValues(),spec=designSpec(),g=checkTargetFit(ds,spec);cv.height=ds.length*36;showCarrier(ds)
 $('rangeInfo').textContent=fmtMm(g.W)+' × '+fmtMm(g.H)+' mm maximum layout · '+ds.join(' / ')+' DPI';$('designExplanation').textContent=spec.id==='enhanced'?'Enhanced target includes a printed and coded DPI label per row, registration markers, tone response, fine lines, dots and an edge. Preview is schematic.':'Standard target compares tone only. Use enhanced for detail scoring.';
 const c=cv.getContext('2d');c.font='bold 14px sans-serif'
 ds.forEach((d,j)=>{c.fillStyle='#eee6d8';c.fillRect(0,j*36,550,30);c.fillStyle='#141e28';c.fillText(d+' DPI',6,j*36+20)
 for(let i=0;i<11;i++){c.fillStyle='hsl(0 0% '+(100-i*10)+'%)';c.fillRect(110+i*40,j*36,40,spec.id==='enhanced'?15:30)}if(spec.id==='enhanced'){c.fillStyle='#303030';for(let k=0;k<16;k++)c.fillRect(115+k*7,j*36+19,2+k%3,10);c.fillRect(260,j*36+19,75,10);for(let k=0;k<35;k++)c.fillRect(355+k*5,j*36+21,2,5)}})
 $('rangeZip').disabled=false;$('rangeRead').disabled=!sheetPhoto;
 if(sheetPhoto)paintSheet()
 }catch(e){$('rangeInfo').textContent=e.message;if(sheetPhoto&&$('rangeLegacySize').value!=='whole'){try{rangeValues();$('rangeRead').disabled=false;paintSheet()}catch{}}}
}
function rangeChanged(){
 clearCombinedResults();$('rangeLabelStatus').textContent='';updateRangeMode();
 if(sheetOriginal){try{rangeValues();resetRegistration();sheetMsg('Range or design changed. Verify the scan and row labels before analysis.')}catch(err){sheetMsg(err.message)}}else sheetMsg('');showRange();
}
$('rangeFields').oninput=$('rangeCarrier').oninput=$('rangeCustom').oninput=$('rangeMode').onchange=$('rangeDesign').onchange=rangeChanged
$('rangeLegacySize').onchange=()=>{clearCombinedResults();if(sheetOriginal)resetRegistration();showRange();sheetMsg('Verify the selected physical layout and scan labels.');};
$('rangeScanType').onchange=()=>{sheetMsg('');if($('rangeScanType').value==='native')clearCombinedResults()}
$('rangeZip').onclick=async()=>{
 const fields=[...$('rangeFields').querySelectorAll('input'),$('rangeMode'),$('rangeCustom'),$('rangeDesign'),$('rangeCarrier'),$('rangeScanType'),$('rangePhoto')]
 try{
 const ds=rangeValues(),spec=designSpec(),fit=checkTargetFit(ds,spec),files=[],encoder=new TextEncoder()
 fields.forEach(el=>el.disabled=true);$('rangeZip').disabled=$('rangeCombined').disabled=$('rangeConfig').disabled=true;$('rangeScanType').value='native';$('rangeLegacySize').value='whole';clearCombinedResults()
 let csv='file,dpi,interval_mm,x_mm,y_mm,width_mm,height_mm\n'
 for(const [i,d] of ds.entries()){
 sheetMsg('Preparing row '+(i+1)+' of '+ds.length)
 const name='Row-'+String(i+1).padStart(2,'0')+'-'+d+'dpi.png'
 const g=nativeRowGeometry(d,fit,spec);files.push([name,await makeDesignedRow(d,fit)])
 csv+=[name,d,(25.4/d).toFixed(7),0,i*fit.pitch,g.W,g.H].join(',')+'\n'
 }
 files.push(['layout.csv',encoder.encode(csv)],['range.json',encoder.encode(JSON.stringify({emberRange:1,rows:ds,design:spec.id,fit:'whole100x150'}))])
 downloadLocal(await rangeArchive(files),'EmberPixel-'+Math.min(...ds)+'-'+Math.max(...ds)+'dpi-'+ds.length+'rows.zip')
 sheetMsg('Download requested. Use layout.csv to set each row interval and position.')
 }catch(e){sheetMsg(e.message)}finally{fields.forEach(el=>el.disabled=false);$('rangeConfig').disabled=false;showRange()}
}
$('rangeConfig').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 try{if(f.size>4096)throw Error()
 const {emberRange,rows,design='standard',fit}=JSON.parse(await f.text())
 if(emberRange!==1||!['standard','enhanced'].includes(design))throw Error();validateDpiList(rows);
 $('rangeDesign').value=design;setRowList(rows);$('rangeLegacySize').value=fit==='whole100x150'?'whole':fit==='100x150'?'fitted':'legacy';$('rangeScanType').value='native';clearCombinedResults();showRange();sheetMsg('Range restored. Verify the photo labels before analysis.')
 }catch{sheetMsg('Use the range.json from your extracted ZIP.')}
}
const sheetCanvas=$('rangeScan')
function sheetRects(w,h){
 const ds=rangeValues(),spec=designSpec(),size=scanGeometry(ds),[x,y,r,b]=sheetBox,X=(r-x)*w/size.W,Y=(b-y)*h/size.H;
 return ds.map((dpi,i)=>({dpi,rect:[x*w+spec.tx*size.sx*X,y*h+(i*size.pitch+spec.ty*size.sy)*Y,spec.tw*size.sx*X,spec.th*size.sy*Y],full:[x*w,y*h+i*size.pitch*Y,size.W*X,size.row*Y]}))
}
function paintSheet(){
 const c=sheetCanvas.getContext('2d'),w=sheetCanvas.width,h=sheetCanvas.height
 c.drawImage(sheetPhoto,0,0,w,h)
 c.strokeStyle='#ff8f20';c.lineWidth=2
 for(const {dpi,rect:[x,y,a,b],full} of sheetRects(w,h)){
 c.strokeRect(...full);c.fillStyle='#ffbe75';c.font='bold '+Math.max(12,Math.min(22,b/3))+'px sans-serif';c.fillText(dpi+' DPI',full[0]+4,full[1]+Math.max(14,Math.min(25,b/2)))
 for(let i=0;i<11;i++){c.beginPath();c.arc(x+a*(i+.5)/11,y+b/2,Math.min(5,b/6),0,Math.PI*2);c.fillStyle='#00efec';c.fill();c.stroke()}
 }
}
$('rangePhoto').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 const ticket=++sheetTicket;
 try{const im=await decodePhotoBitmap(f);if(ticket!==sheetTicket){im.close();return}if(im.width*im.height>50000000){im.close();throw Error('Scan exceeds 50 MP.')}sheetOriginal?.close?.();sheetOriginal=im;sheetPhoto=null;clearCombinedResults();$('rangeConfidence').textContent='';$('rangeLabelStatus').textContent='';if(autoReadLabels())return;rangeValues();resetRegistration();$('rangeRead').disabled=false;sheetMsg('Check the outline and label order.');if(designSpec().id==='enhanced')autoRegistration()
 }catch(err){if(ticket===sheetTicket)sheetMsg(err.message)}
}
$('rangeReset').onclick=()=>{resetRegistration();sheetMsg('Check the outline against all four outer corners.')}
function sheetPoint(e){const r=sheetCanvas.getBoundingClientRect();return [bound((e.clientX-r.left)/r.width,0,1),bound((e.clientY-r.top)/r.height,0,1)]}
sheetCanvas.onpointerdown=e=>{if($('rangeRead').disabled)return;if(cornerMode){pickCorner(e);return};sheetStart=sheetPoint(e);sheetCanvas.setPointerCapture(e.pointerId)}
sheetCanvas.onpointermove=e=>{if(!sheetStart||!sheetCanvas.hasPointerCapture(e.pointerId))return
 const [x,y]=sheetPoint(e),[a,b]=sheetStart;sheetBox=[Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)];paintSheet()}
sheetCanvas.onlostpointercapture=()=>sheetStart=null
$('rangeRead').onclick=()=>{
 try{
 const data=[],bad=[]
 if(!sheetPhoto)throw Error('Load an engraved sheet photo first.');for(const {dpi,rect,full} of sheetRects(sheetPhoto.width,sheetPhoto.height)){
 if(rect[2]<330||rect[3]<20||Math.abs(rect[2]/rect[3]/(8.8*scanGeometry().sx/scanGeometry().sy)-1)>.15)throw Error('Check the selection and row count. Use a larger, straight-on image with at least 330 pixels across the patches.')
 try{const p=measureStrip(sheetPhoto,dpi,rect);if(designSpec().id==='enhanced')p.detail=measureDetail(sheetPhoto,full,p);data.push(p)}catch(e){bad.push(dpi+' DPI — '+e.message)}
 }
 if(bad.length)throw Error('Comparisons unchanged. '+bad.join(' '));$('rangeConfidence').textContent=data.map(p=>p.dpi+' DPI: '+qualityScore(p).confidence).join(' · ')
 if($('rangeScanType').value==='combined'){rankCombined(data);sheetMsg(data.length+' rows analyzed. '+$('combinedBest').textContent+'. Confirm with a native-DPI strip.');$('combinedResults').scrollIntoView({block:'center'});return;}
  trials.clear();for(const profile of data)recordTrial(profile)
 drawTrials();sheetMsg(data.length+' rows analyzed. '+$('bestTrial').textContent);$('bestTrial').scrollIntoView({block:'center'})
 }catch(e){sheetMsg(e.message)}
}
showRange()

function drawTrials(){
 const values=[...trials.values()],quality=qualityRows(values.map(t=>t.profile)),rows=values.map((t,i)=>({...t,...quality[i]}))
 const list=$('runs');list.replaceChildren()
 for(const t of rows){
 const d=t.profile.dpi,el=document.createElement('article'),title=document.createElement('strong'),select=document.createElement('select'),use=document.createElement('button')
 title.textContent=d+' DPI · '+t.steps+'/10 distinct transitions · '+Math.round(t.error*100)+'% mean tone error · contrast '+Math.round(t.contrast)+'/255 · score '+Math.round(t.score*100)+'/100 · '+t.confidence+detailSummary(t.detail)
 select.setAttribute('aria-label','Finest resolved lines at '+d+' DPI')
 ;['Unrated','1 dot','2 dots','3 dots','None resolved'].forEach((v,i)=>select.add(new Option(v,i)))
 select.value=t.rating;select.onchange=()=>{trials.get(d).rating=+select.value;drawTrials()}
 use.textContent=setupCompatible(t.profile)?'Use '+d+' DPI and curve':'Setup mismatch · retest';use.disabled=!setupCompatible(t.profile);use.onclick=()=>{studioBox.close();$('material').value='Basswood';$('dpi').value=$('testDpi').value=d;strip=t.profile;$('rawCheck').checked=false;$('stripMsg').textContent='Comparison curve loaded.';group=null;schedule('dpi')}
 const store=document.createElement('button');store.textContent='Store verified machine DPI…';store.disabled=!setupCompatible(t.profile);store.onclick=()=>openMachineDpi(d,t.profile.setup||currentSetup());el.append(title,select,use,store);list.append(el)
 }
 const rated=rows.length>1&&rows.every(t=>t.rating)
 const width=t=>t.rating===4?Infinity:t.rating/t.profile.dpi
 rows.sort((a,b)=>(rated?width(a)-width(b):0)||compareQuality(a,b))
 $('bestTrial').textContent=rows.length<2?'Load at least two different test densities.':(rated?'Recommended DPI with line ratings':'Recommended DPI by measured quality')+' · '+rows[0].profile.dpi+' DPI · '+(25.4/rows[0].profile.dpi).toFixed(4)+' mm/dot · '+rows[0].steps+'/10 transitions. Verify on this material. Ties favor lower DPI.'
}
$('clearTrials').onclick=()=>{if(confirm('Clear all comparison results?')){trials.clear();drawTrials()}}
$('previewReport').onclick=()=>{
 const report={app:'EmberPixel 2.33.4 community',category:$('category').value,equipment:$('rig').value,steps:$('repro').value,result:$('observed').value}
 if($('diagnostics').checked)Object.assign(report,{browser:navigator.userAgent,platform:navigator.platform,settings:readFields([...styles,'artStyle','w','h','unit'])})
 $('reportText').value=JSON.stringify(report,null,2)
}
$('downloadReport').onclick=()=>{$('previewReport').click();downloadLocal(new Blob([$('reportText').value],{type:'application/json'}),'EmberPixel-feedback.json')}

