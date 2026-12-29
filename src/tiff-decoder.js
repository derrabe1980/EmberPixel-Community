
// EmberPixel classic TIFF worker. Deliberately reads only the first image IFD;
// EXIF, GPS, nested IFDs, maker notes, thumbnails, and unknown metadata are ignored.
// Supported raster layouts: chunky strips/tiles, gray/RGB/indexed, raw/LZW/zlib/PackBits.
const TIFF_LIMIT=256*1024*1024;
const tiffTagSet=new Set([256,257,258,259,262,266,273,274,277,278,279,284,317,320,322,323,324,325,338,339]);
function readTiffPage(buffer){
 const d=new DataView(buffer);
 if(d.byteLength<8)throw Error('Invalid TIFF header.');
 const marker=d.getUint16(0),le=marker===0x4949;
 if((!le&&marker!==0x4d4d)||d.getUint16(2,le)!==42)throw Error('Use a classic TIFF (not BigTIFF).');
 const pos=d.getUint32(4,le);
 if(pos<8||pos+2>d.byteLength)throw Error('Invalid TIFF image directory.');
 const count=d.getUint16(pos,le);
 if(!count||count>4096||pos+2+count*12+4>d.byteLength)throw Error('Invalid or oversized TIFF directory.');
 const tags=Object.create(null);
 for(let i=0;i<count;i++){
  const p=pos+2+i*12,tag=d.getUint16(p,le);
  if(!tiffTagSet.has(tag))continue;
  if(tags[tag])throw Error('Duplicate TIFF image tag.');
  const type=d.getUint16(p+2,le),n=d.getUint32(p+4,le);
  const size=type===3?2:type===4?4:0;
  const large=[273,279,324,325].includes(tag),max=large?262144:tag===320?768:[258,338,339].includes(tag)?4:1;
  if(!size||!n||n>max)throw Error('Invalid TIFF image tag.');
  const length=n*size,start=length<=4?p+8:d.getUint32(p+8,le);
  if(start+length>d.byteLength)throw Error('TIFF tag data is truncated.');
  const values=new Array(n);
  for(let j=0;j<n;j++)values[j]=size===2?d.getUint16(start+j*2,le):d.getUint32(start+j*4,le);
  tags[tag]=values;
 }
 return {tags,le};
}
function unpackPackBits(src,expected){
 const out=new Uint8Array(expected);let p=0,n=0;
 while(p<src.length){
  const k=src[p++],c=k>127?k-256:k;
  if(c===-128)continue;
  const length=c>=0?c+1:1-c;
  if(n+length>expected)throw Error('TIFF PackBits output exceeds its pixel budget.');
  if(c>=0){if(p+length>src.length)throw Error('Truncated TIFF PackBits data.');out.set(src.subarray(p,p+length),n);p+=length;}
  else{if(p>=src.length)throw Error('Truncated TIFF PackBits data.');out.fill(src[p++],n,n+length);}
  n+=length;
 }
 if(n!==expected)throw Error('Incomplete TIFF PackBits pixels.');
 return out;
}
function unpackLzw(src,expected){
 const out=new Uint8Array(expected),prefix=new Uint16Array(4096),suffix=new Uint8Array(4096),stack=new Uint8Array(4096);
 let bit=0,at=0,width=9,next=258,prev=-1,ended=false;
 function read(){let c=0;for(let i=0;i<width;i++,bit++)c=(c<<1)|((src[bit>>>3]>>(7-(bit&7)))&1);return c;}
 function expand(code){
  let n=0,c=code;
  while(c>=258){if(c>=next||n>=4095)throw Error('Invalid TIFF LZW dictionary.');stack[n++]=suffix[c];c=prefix[c];}
  if(c>255)throw Error('Invalid TIFF LZW code.');
  stack[n++]=c;return n;
 }
 while(bit+width<=src.length*8){
  const code=read();
  if(code===256){width=9;next=258;prev=-1;continue;}
  if(code===257){ended=true;break;}
  if(code>next||(code===next&&prev<0)||code>=4096)throw Error('Invalid TIFF LZW code.');
  const repeat=code===next,n=expand(repeat?prev:code),first=stack[n-1];
  const count=n+(repeat?1:0);if(at+count>expected)throw Error('TIFF LZW output exceeds its pixel budget.');
  for(let i=n-1;i>=0;i--)out[at++]=stack[i];
  if(repeat)out[at++]=first;
  if(prev>=0&&next<4096){prefix[next]=prev;suffix[next]=first;next++;if(width<12&&next===(1<<width)-1)width++;}
  prev=code;
 }
 if(!ended||at!==expected)throw Error('Incomplete TIFF LZW pixels.');
 return out;
}
async function unpackDeflate(src,expected){
 if(typeof DecompressionStream!=='function')throw Error('This browser does not support bounded TIFF Deflate decoding. Update the browser or use uncompressed TIFF.');
 const reader=new Blob([src]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
 const out=new Uint8Array(expected);let n=0;
 try{
  while(true){const {value,done}=await reader.read();if(done)break;if(n+value.length>expected)throw Error('TIFF Deflate output exceeds its pixel budget.');out.set(value,n);n+=value.length;}
  if(n!==expected)throw Error('Incomplete TIFF Deflate pixels.');
  return out;
 }finally{try{await reader.cancel()}catch{}reader.releaseLock();}
}
async function tiffBlock(src,expected,compression){
 if(!Number.isSafeInteger(expected)||expected<1||expected>TIFF_LIMIT)throw Error('TIFF block exceeds its pixel budget.');
 if(compression===1){if(src.length!==expected)throw Error('Incorrect uncompressed TIFF block size.');return src.slice();}
 if(compression===5)return unpackLzw(src,expected);
 if(compression===32773)return unpackPackBits(src,expected);
 return unpackDeflate(src,expected);
}
function normalizeBlock(block,w,h,bits,spp,le,predictor){
 const row=Math.ceil(w*bits*spp/8);
 if(bits===16){
  const d=new DataView(block.buffer,block.byteOffset,block.byteLength);
  for(let y=0;y<h;y++)for(let x=0;x<w*spp;x++){
   const p=y*row+x*2;let v=d.getUint16(p,le);
   if(predictor===2&&x>=spp)v=(v+d.getUint16(p-spp*2,true))&65535;
   d.setUint16(p,v,true);
  }
 }else if(predictor===2){
  for(let y=0;y<h;y++)for(let x=spp;x<row;x++){const p=y*row+x;block[p]=(block[p]+block[p-spp])&255;}
 }
}
function tiffRGBA(raster,width,height,bits,spp,photo,alpha,palette){
 const row=Math.ceil(width*bits*spp/8),rgba=new Uint8Array(width*height*4),mask=(1<<Math.min(bits,8))-1;
 const sample=(p,k)=>bits===16?raster[p+k*2+1]:raster[p+k];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const q=(y*width+x)*4,p=y*row+Math.floor(x*bits*spp/8);
  if(photo===2){rgba[q]=sample(p,0);rgba[q+1]=sample(p,1);rgba[q+2]=sample(p,2);rgba[q+3]=spp===4&&[1,2].includes(alpha)?sample(p,3):255;
   if(alpha===1&&rgba[q+3]>0)for(let k=0;k<3;k++)rgba[q+k]=Math.min(255,Math.round(rgba[q+k]*255/rgba[q+3]));
  }else{
   const i=bits<8?(raster[p]>>(8-bits-((x*bits)&7)))&mask:sample(p,0);
   if(photo===3){const n=1<<bits;rgba[q]=palette[i]>>>8;rgba[q+1]=palette[n+i]>>>8;rgba[q+2]=palette[2*n+i]>>>8;}
   else{let v=bits<8?Math.round(i*255/mask):i;if(photo===0)v=255-v;rgba[q]=rgba[q+1]=rgba[q+2]=v;}
   rgba[q+3]=255;
  }
 }
 return rgba;
}
self.onmessage=async ({data:{buffer,limit}})=>{
 try{
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>200*1024*1024||!Number.isInteger(limit)||limit<1||limit>50000000)throw Error('Invalid TIFF request.');
  const {tags,le}=readTiffPage(buffer),t=(n,f)=>tags[n]?.[0]??f;
  const width=t(256,0),height=t(257,0),bits=t(258,1),spp=t(277,1),photo=t(262,0),compression=t(259,1),orientation=t(274,1),predictor=t(317,1),alpha=t(338,0);
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>32768||height>32768||width*height>limit)throw Error('TIFF exceeds the image size limit.');
  if(![1,5,8,32946,32773].includes(compression)||t(284,1)!==1||t(266,1)!==1||![1,2].includes(predictor)||predictor===2&&bits<8||tags[339]?.some(x=>x!==1)||tags[258]?.some(x=>x!==bits))throw Error('Unsupported TIFF encoding. Use uncompressed, LZW, Deflate or PackBits RGB/grayscale TIFF.');
  if(!((photo===0||photo===1)&&spp===1&&[1,4,8,16].includes(bits)||photo===2&&[3,4].includes(spp)&&[8,16].includes(bits)||photo===3&&spp===1&&[1,2,4,8].includes(bits)))throw Error('Unsupported TIFF color mode. Use grayscale, RGB or indexed color.');
  if(orientation<1||orientation>8)throw Error('Invalid TIFF orientation.');
  if(photo===3&&(!tags[320]||tags[320].length!==3*(1<<bits)))throw Error('Invalid TIFF palette.');
  const tiled=!!tags[322],offsets=tiled?tags[324]:tags[273],counts=tiled?tags[325]:tags[279],tw=tiled?t(322,0):width,th=tiled?t(323,0):Math.min(t(278,height),height);
  if(!tw||!th||tw>32768||th>32768||tiled&&tw*bits*spp%8!==0)throw Error('Invalid TIFF block dimensions.');
  const cols=Math.ceil(width/tw),rows=Math.ceil(height/th),expected=cols*rows,blockRow=Math.ceil(tw*bits*spp/8),row=Math.ceil(width*bits*spp/8);
  if(expected>262144||row*height>TIFF_LIMIT||blockRow*th>TIFF_LIMIT||!offsets||!counts||offsets.length!==expected||counts.length!==expected||offsets.some((o,i)=>o<8||counts[i]<1||o+counts[i]>buffer.byteLength)||counts.reduce((a,b)=>a+b,0)>buffer.byteLength)throw Error('Incomplete or oversized TIFF image data.');
  const raster=new Uint8Array(row*height);
  for(let i=0;i<expected;i++){
   const x=(i%cols)*tw,y=Math.floor(i/cols)*th,h=tiled?th:Math.min(th,height-y),src=new Uint8Array(buffer,offsets[i],counts[i]);
   const block=await tiffBlock(src,blockRow*h,compression);
   normalizeBlock(block,tw,h,bits,spp,le,predictor);
   const copy=Math.ceil(Math.min(tw,width-x)*bits*spp/8),dstX=Math.floor(x*bits*spp/8);
   for(let j=0;j<Math.min(h,height-y);j++)raster.set(block.subarray(j*blockRow,j*blockRow+copy),(y+j)*row+dstX);
  }
  const rgba=tiffRGBA(raster,width,height,bits,spp,photo,alpha,tags[320]);
  self.postMessage({width,height,orientation,rgba:rgba.buffer},[rgba.buffer]);
 }catch(err){self.postMessage({error:err?.message||'TIFF decoding failed.'});}
};
