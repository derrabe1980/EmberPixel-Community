// The only network activity in the Community app: opt-out public release metadata.
// No local file, project, preferences, settings, or identifying parameters are sent.
(()=>{
 'use strict';
 const installedVersion = '2.33.4';
 const repo='https://github.com/derrabe1980/EmberPixel-Community';
 const preferenceKey='emberpixel.update.auto';
 const get=id=>document.getElementById(id);
 const dialog=get('updateDialog'), trigger=get('checkUpdates'), auto=get('autoUpdateCheck');
 const status=get('updateStatus'), latest=get('updateLatest'), notes=get('updateNotes');
 const download=get('updateDownload'), release=get('updateReleasePage'), history=get('updateChangelog');
 let busy=false,available=false;
 get('updateInstalled').textContent=installedVersion;
 try{auto.checked=localStorage.getItem(preferenceKey)!=='off'}catch{auto.checked=true}
 auto.addEventListener('change',()=>{try{localStorage.setItem(preferenceKey,auto.checked?'on':'off')}catch{}});

 function parseVersion(tag){
  if(typeof tag!=='string'||!/^v(?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5})$/.test(tag))return null;
  return tag.slice(1).split('.').map(Number);
 }
 function isNewer(candidate,current){
  for(let i=0;i<3;i++){if(candidate[i]!==current[i])return candidate[i]>current[i]}
  return false;
 }
 function clearResult(){
  available=false;trigger.textContent='Check updates';latest.textContent='Not checked';
  notes.textContent='';notes.hidden=true;download.hidden=release.hidden=history.hidden=true;
  for(const link of [download,release,history])link.removeAttribute('href');
 }
 function openDialog(){if(!dialog.open&&!document.querySelector('dialog[open]'))dialog.showModal()}
 async function check(manual){
  if(manual)openDialog();
  if(busy)return;
  busy=true;get('refreshUpdates').disabled=true;clearResult();
  status.textContent='Checking GitHub for the latest release…';
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),6000);
  try{
   if(navigator.onLine===false){status.textContent='Offline — you can keep working and check again when connected.';return}
   const response=await fetch('https://api.github.com/repos/derrabe1980/EmberPixel-Community/releases/latest',{method:'GET',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:controller.signal});
   if(!response.ok)throw Error('release unavailable');
   const data=await response.json(), version=parseVersion(data?.tag_name), current=parseVersion('v'+installedVersion);
   if(!version||data.draft!==false||data.prerelease!==false)throw Error('invalid release metadata');
   latest.textContent=data.tag_name.slice(1);
   available=isNewer(version,current);
   if(!available){status.textContent=isNewer(current,version)?'Your installed version is newer than the published release.':'You are up to date.';return}
   status.textContent='A newer version is available. Would you like to download it?';
   trigger.textContent='Update available';
   // Release notes are untrusted text. Never render remote HTML, scripts or URLs.
   const body=typeof data.body==='string'?data.body.trim().slice(0,24000):'';
   notes.textContent=body||'No notes were supplied for this release. Open the release page for details.';
   notes.hidden=false;
   const tag='v'+version.join('.');
   download.href=repo+'/archive/refs/tags/'+tag+'.zip';
   release.href=repo+'/releases/tag/'+tag;
   history.href=repo+'/blob/'+tag+'/CHANGELOG.md';
   download.hidden=release.hidden=history.hidden=false;
   // Don't replace another open modal or interrupt an active tool.
   if(auto.checked||manual)openDialog();
  }catch{
   status.textContent='Could not check for updates. EmberPixel still works offline; try again later.';
  }finally{clearTimeout(timer);busy=false;get('refreshUpdates').disabled=false}
 }
 trigger.addEventListener('click',()=>{openDialog();if(!available)check(true)});
 get('refreshUpdates').addEventListener('click',()=>check(true));
 get('closeUpdates').addEventListener('click',()=>dialog.close());
 const start=()=>{if(auto.checked)check(false);else status.textContent='Automatic checks are off. You can check manually any time.'};
 if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
})();
