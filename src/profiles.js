const studioBox=$('studio'), profileKey=epStorageKey('EmberPixel.profiles.1'), trials=new Map()
let book=[],lessonIndex=0
const note=t=>$('studioMsg').textContent=t
const metaLabels=['Profile name','Laser make and model','Laser type','Rated watts','Material and thickness','Power (include units)','Speed (include units)','Frequency (include units)','Test date','Notes']
metaLabels.forEach((label,i)=>{const l=document.createElement('label'),el=document.createElement(i===9?'textarea':'input');l.textContent=label;el.id='meta'+i;el.maxLength=1200;if(i===8){el.type='date';el.value=new Date().toISOString().slice(0,10)}l.append(el);$('metadata').append(l)})
// Pre-beta calibration and profile identity helpers.
// Independent machine DPI defaults: no material curve and no machine commands.
const machineDpiKey=epStorageKey('EmberPixel.machineDpi.1');
const laserLabel={CO2:'CO₂',Fiber:'Fiber',Diode:'Diode',Other:'Other'};
let machineDpiStore={emberMachineDpi:1,active:'',records:[]};
const machineDpiNote=t=>$('machineDpiNote').textContent=t;
const machineNormalize=x=>String(x||'').trim().toLowerCase();
function normalizeWatts(x){return machineNormalize(x).replace(/\s*w(?:atts?)?\s*$/,'').trim()}
function normalizedLaser(x){const v=machineNormalize(x).replace(/₂/g,'2').replace(/\s+/g,'');return v.includes('co2')?'CO2':v.includes('fiber')?'Fiber':v.includes('diode')?'Diode':'Other'}
function machinePresetKey(r){return JSON.stringify([machineNormalize(r.machine),r.laser,normalizeWatts(r.watts),machineNormalize(r.optics)])}
function machinePresetLabel(r){return r.machine+' · '+laserLabel[r.laser]+(r.watts?' · '+normalizeWatts(r.watts)+' W':'')+(r.optics?' · '+r.optics:'')+' · '+r.dpi+' DPI'}
function checkedMachineDefaults(data){
 if(data?.emberMachineDpi!==1||typeof data.active!=='string'||!Array.isArray(data.records)||data.records.length>100)throw Error('Invalid machine default file.');
 const records=data.records.map(r=>{
  if(!r||!['CO2','Fiber','Diode','Other'].includes(r.laser)||!Number.isInteger(r.dpi)||r.dpi<61||r.dpi>2540||typeof r.machine!=='string'||!r.machine.trim()||r.machine.length>100||typeof r.watts!=='string'||!r.watts.trim()||r.watts.length>40||!Number.isFinite(+normalizeWatts(r.watts))||+normalizeWatts(r.watts)<=0||typeof r.optics!=='string'||r.optics.length>100||typeof r.date!=='string'||r.date.length>30||r.verified!==true)throw Error('Invalid machine DPI record.');
  return {machine:r.machine.trim(),laser:r.laser,watts:normalizeWatts(r.watts),optics:r.optics.trim(),dpi:r.dpi,date:r.date,verified:true};
 });
 if(new Set(records.map(machinePresetKey)).size!==records.length||data.active&&!records.some(r=>machinePresetKey(r)===data.active))throw Error('Duplicate or missing machine default.');
 return {emberMachineDpi:1,active:data.active,records};
}
try{const raw=localStorage.getItem(machineDpiKey);if(raw)machineDpiStore=checkedMachineDefaults(JSON.parse(raw))}catch{}
function activeMachineDpi(){return machineDpiStore.records.find(r=>machinePresetKey(r)===machineDpiStore.active)||null}
function selectedMachineDpi(){return machineDpiStore.records.find(r=>machinePresetKey(r)===$('machineDpiList').value)||null}
function refreshMachineDpiStatus(){
 const active=activeMachineDpi(),d=val('dpi'),s=currentSetup();
 const different=active&&s.machine&&(machineNormalize(s.machine)!==machineNormalize(active.machine)||normalizedLaser(s.laser)!==active.laser||normalizeWatts(s.watts)!==normalizeWatts(active.watts));
 $('machineDpiState').textContent=active?'Startup default: '+machinePresetLabel(active)+(different?' · current setup differs':d!==active.dpi?' · current project overrides it':''):'No verified machine DPI default stored.';
}
function refreshMachineDpiList(selected=machineDpiStore.active){
 const list=$('machineDpiList');list.replaceChildren(new Option('Select a saved machine / head',''),...machineDpiStore.records.map(r=>new Option(machinePresetLabel(r),machinePresetKey(r))));
 list.value=selected;const valid=!!selectedMachineDpi();
 $('machineDpiActivate').disabled=$('machineDpiRemove').disabled=!valid;$('machineDpiOff').disabled=!machineDpiStore.active;$('machineDpiBackup').disabled=!machineDpiStore.records.length;
 refreshMachineDpiStatus();
}
function persistMachineDpi(){
 refreshMachineDpiList();
 try{localStorage.setItem(machineDpiKey,JSON.stringify(machineDpiStore));return true}
 catch{machineDpiNote('Browser storage unavailable. Export a machine defaults backup before closing.');return false}
}
function fillMachineDpiForm(dpi=val('dpi'),setup=currentSetup()){
 $('machineDpiMachine').value=setup.machine||'';$('machineDpiLaser').value=setup.laser?normalizedLaser(setup.laser):'CO2';$('machineDpiWatts').value=normalizeWatts(setup.watts);$('machineDpiOptics').value='';
 const existing=activeMachineDpi();if(existing&&machineNormalize(existing.machine)===machineNormalize(setup.machine)&&existing.laser===normalizedLaser(setup.laser)&&normalizeWatts(existing.watts)===normalizeWatts(setup.watts))$('machineDpiOptics').value=existing.optics;
 $('machineDpiValue').value=Number.isInteger(dpi)?dpi:Math.round(dpi||254);$('machineDpiConfirm').checked=false;$('machineDpiSave').disabled=true;
}
function applyMachineDpi(record,startup=false,old=null){
 const s=currentSetup(),changed=machineNormalize(s.machine)!==machineNormalize(record.machine)||normalizedLaser(s.laser)!==record.laser||normalizeWatts(s.watts)!==normalizeWatts(record.watts)||!!(old&&machinePresetKey(old)!==machinePresetKey(record));
 if(changed&&!startup){for(let i=4;i<=7;i++)$('meta'+i).value='';$('setupFocus').value='';$('rawCheck').checked=false;}
 if(changed||startup){$('meta1').value=record.machine;$('meta2').value=laserLabel[record.laser];$('meta3').value=record.watts+' W';}
 $('dpi').value=$('testDpi').value=$('trial').value=record.dpi;$('spacing').value=+(25.4/record.dpi).toFixed(9);
 if(!startup){setProjectDirty();group=null;schedule('dpi');setupStatus();drawTrials()}
 refreshMachineDpiStatus();
}
function openMachineDpi(dpi=val('dpi'),setup=currentSetup()){
 openTools('profiles');$('machineDpiPanel').open=true;fillMachineDpiForm(dpi,setup);refreshMachineDpiList();$('machineDpiPanel').scrollIntoView({block:'start'});
}
$('openMachineDpi').onclick=()=>openMachineDpi();
$('machineDpiList').onchange=()=>{const r=selectedMachineDpi();$('machineDpiActivate').disabled=$('machineDpiRemove').disabled=!r;if(r){$('machineDpiMachine').value=r.machine;$('machineDpiLaser').value=r.laser;$('machineDpiWatts').value=r.watts;$('machineDpiOptics').value=r.optics;$('machineDpiValue').value=r.dpi;$('machineDpiConfirm').checked=false;$('machineDpiSave').disabled=true}};
$('machineDpiConfirm').onchange=()=>{$('machineDpiSave').disabled=!$('machineDpiConfirm').checked};
for(const k of ['machineDpiMachine','machineDpiLaser','machineDpiWatts','machineDpiOptics','machineDpiValue'])$(k).addEventListener('input',()=>{$('machineDpiConfirm').checked=false;$('machineDpiSave').disabled=true});
$('machineDpiSave').onclick=()=>{
 try{
  if(!$('machineDpiConfirm').checked)throw Error('Confirm a real native test before storing the default.');
  const r={machine:$('machineDpiMachine').value.trim(),laser:$('machineDpiLaser').value,watts:normalizeWatts($('machineDpiWatts').value),optics:$('machineDpiOptics').value.trim(),dpi:val('machineDpiValue'),date:new Date().toISOString().slice(0,10),verified:true};
  const key=machinePresetKey(r),i=machineDpiStore.records.findIndex(x=>machinePresetKey(x)===key),old=activeMachineDpi();
  const next=machineDpiStore.records.slice();if(i<0)next.push(r);else next[i]=r;
  const validated=checkedMachineDefaults({emberMachineDpi:1,active:key,records:next});
  if(i>=0&&machineDpiStore.records[i].dpi!==r.dpi&&!confirm('Replace this machine/head DPI default?'))return;
  machineDpiStore=validated;applyMachineDpi(r,false,old);
  if(persistMachineDpi())machineDpiNote('Saved startup default: '+machinePresetLabel(r));
  $('machineDpiConfirm').checked=false;$('machineDpiSave').disabled=true;
 }catch(err){machineDpiNote(err.message)}
};
$('machineDpiActivate').onclick=()=>{
 const r=selectedMachineDpi();if(!r)return;
 const old=activeMachineDpi();machineDpiStore.active=machinePresetKey(r);applyMachineDpi(r,false,old);
 if(persistMachineDpi())machineDpiNote('Active and saved for next launch: '+machinePresetLabel(r));
};
$('machineDpiRemove').onclick=()=>{
 const r=selectedMachineDpi();if(!r||!confirm('Remove this saved machine DPI preset?'))return;
 const key=machinePresetKey(r);machineDpiStore.records=machineDpiStore.records.filter(x=>machinePresetKey(x)!==key);
 if(machineDpiStore.active===key)machineDpiStore.active='';
 if(persistMachineDpi())machineDpiNote('Preset removed. Current project DPI was not changed.');
};
$('machineDpiOff').onclick=()=>{machineDpiStore.active='';if(persistMachineDpi())machineDpiNote('Startup default disabled. Current project DPI was not changed.');};
$('machineDpiBackup').onclick=()=>downloadLocal(new Blob([JSON.stringify(machineDpiStore,null,2)],{type:'application/json'}),'EmberPixel-machine-DPI-defaults.json');
$('machineDpiImport').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{if(f.size>200000)throw Error('Machine defaults file exceeds 200 KB.');
 const data=checkedMachineDefaults(JSON.parse(await f.text()));
 if(machineDpiStore.records.length&&!confirm('Replace this browser’s machine DPI defaults with the backup?'))return;
 const old=activeMachineDpi();machineDpiStore=data;const r=activeMachineDpi();if(r)applyMachineDpi(r,false,old);
 if(persistMachineDpi())machineDpiNote('Machine defaults imported. Verify the selected head before use.');
 }catch(err){machineDpiNote(err.message)}
};
function initializeMachineDpi(){
 const r=activeMachineDpi();if(r)applyMachineDpi(r,true);refreshMachineDpiList();
}
for(const k of ['dpi','spacing'])$(k).addEventListener('input',()=>queueMicrotask(refreshMachineDpiStatus));

function currentSetup(){
 const keys=['machine','laser','watts','material','power','speed','frequency'];
 const setup=Object.fromEntries(keys.map((k,i)=>[k,($('meta'+(i+1))?.value||'').trim()]));
 setup.focus=($('setupFocus')?.value||'').trim();
 return setup;
}
function setupKey(setup){return JSON.stringify(['machine','laser','watts','material','power','speed','frequency','focus'].map(k=>String(setup?.[k]||'').trim().toLowerCase()))}
function completeSetup(s){return ['machine','laser','watts','material','power','speed','frequency','focus'].every(k=>typeof s?.[k]==='string'&&s[k].trim().length>0&&s[k].length<=1200)}
function measuredSetup(){const s=currentSetup();return completeSetup(s)?s:null}
function setupCompatible(profile){
 // Legacy/unbound curves are session estimates only; saved unbound curves need explicit confirmation.
 return !profile?.setup?!profile?.legacyLocked&&(!profile?.sessionKey||profile.sessionKey===setupKey(currentSetup())):completeSetup(profile.setup)&&setupKey(profile.setup)===setupKey(currentSetup());
}
let comparisonSetup='';
function recordTrial(profile,rating=0){
 const key=profile.setup?setupKey(profile.setup):profile.sessionKey||setupKey(currentSetup());
 if(trials.size&&comparisonSetup&&comparisonSetup!==key)trials.clear();
 comparisonSetup=key;trials.set(profile.dpi,{profile,rating});
}
function qualityScore(profile,includeDetail=true){
 const a=profile.curve,steps=a.slice(1).filter((x,i)=>x-a[i]>=.04).length;
 const error=a.slice(1,-1).reduce((v,x,i)=>v+Math.abs(x-(i+1)/10),0)/9;
 const contrast=Math.max(0,light(profile.paper)-light(profile.ink));
 const detail=profile.detail||null;
 const tone=.42*steps/10+.30*Math.max(0,1-error*3)+.28*Math.min(1,contrast/150);
 const detailAvailable=includeDetail&&!!detail&&detail.resolvedGroups>=2&&Number.isFinite(detail.lineScore)&&Number.isFinite(detail.dotScore)&&Number.isFinite(detail.edgeScore);
 const score=detailAvailable?.60*tone+.18*detail.lineScore+.12*detail.dotScore+.10*detail.edgeScore:tone;
 const confidence=contrast<60?'Low contrast':profile.patchVariation>35?'Uneven blank/solid patch: check lighting or surface':detailAvailable?(detail.resolvedGroups<4?'Limited scan sampling':'Detail measured'):detail?'Detail excluded: insufficient comparable sampling':'Tone-only';
 return {dpi:profile.dpi,steps,error,contrast,score,confidence,detailAvailable,detail};
}
function qualityRows(profiles){const comparable=profiles.every(p=>p.detail?.resolvedGroups>=2);return profiles.map(p=>qualityScore(p,comparable))}
function detailSummary(d){return d?' · lines '+Math.round(d.lineScore*100)+'% · dots '+Math.round(d.dotScore*100)+'% · edge '+(d.edgeWidth==null?'unresolved':d.edgeWidth.toFixed(2)+' mm')+' · sampled '+d.sampling.toFixed(1)+' px/mm':''}
function compareQuality(a,b){return b.score-a.score||b.steps-a.steps||a.error-b.error||a.dpi-b.dpi}
function setupStatus(){
 const s=currentSetup();
 $('setupStatus').textContent=completeSetup(s)?'Setup is complete. New measurements are bound to these settings.':'Complete all setup fields (use N/A where appropriate) to bind a calibration. Unbound scans are provisional session estimates.';
 if(strip){viewProof();review()}setProjectDirty();refreshMachineDpiStatus()
}
function sharedProfileFromSetup(){
 const s=currentSetup();return {emberSharedMaterial:1,sourceApp:'EmberPixel',profile:{name:($('meta0').value||'EmberPixel setup').trim(),machine:s.machine,laser:s.laser,watts:s.watts,material:s.material,power:s.power,speed:s.speed,frequency:s.frequency,focus:s.focus,process:'engrave',dpi:val('dpi'),notes:$('meta9').value,date:$('meta8').value,calibrated:false}};
}
function validateShared(d){
 if(d?.emberSharedMaterial!==1||!d.profile||typeof d.profile!=='object')throw Error('Not a shared Ember material profile.');
 const p=d.profile;
 for(const k of ['name','machine','laser','watts','material','power','speed','frequency','focus','notes','date','process'])if(typeof p[k]!=='string'||p[k].length>1200)throw Error('Invalid shared profile field: '+k);
 if(!['engrave','cut'].includes(p.process)||!p.machine||!p.material||!Number.isFinite(p.dpi)||p.dpi<0||p.dpi>100000)throw Error('Invalid shared profile.');
 return p;
}
$('sharedExport').onclick=()=>{
 const s=currentSetup();if(!completeSetup(s))return note('Complete the setup fields before exporting a shared profile.');
 downloadLocal(new Blob([JSON.stringify(sharedProfileFromSetup(),null,2)],{type:'application/json'}),'EmberPixel-material-profile.json');note('Shared setup exported; no automatic machine settings or calibration curve are transferred.');
};
$('sharedImport').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
  if(f.size>100000)throw Error('Profile exceeds 100 KB.');
  let d=JSON.parse(await f.text());
  // Older EmberMaterial winning profile files can be read directly, as reference only.
  if(d.emberMaterialProfile===1){
   const p=d.profile;if(!p||typeof p.source!=='string'||typeof p.material!=='string'||!Number.isFinite(p.power)||!Number.isFinite(p.speed))throw Error('Invalid EmberMaterial profile.');
   d={emberSharedMaterial:1,profile:{name:p.material,machine:p.source,laser:p.source,watts:'',material:p.material,power:p.power+' '+p.powerUnit,speed:p.speed+' '+p.speedUnit,frequency:'',focus:String(p.fixedSetup||''),notes:'EmberMaterial recorded '+p.mode+' result; confirm all setup fields.',date:String(p.date||'').slice(0,10),process:p.mode,dpi:0}};
  }
  const p=validateShared(d);if(!confirm('Import this reference setup? Current profile metadata will change. Existing calibration will pause if the setup differs.'))return;
  const values=[p.name,p.machine,p.laser,p.watts,p.material,p.power,p.speed,p.frequency,p.date,p.notes];
  values.forEach((v,i)=>$('meta'+i).value=v);$('setupFocus').value=p.focus;
  setupStatus();note('Reference setup loaded ('+p.process+'). Verify it physically; missing fields must be completed. No machine commands or calibration curve imported.');
 }catch(err){note(err.message)}
};
for(const id of [...Array.from({length:7},(_,i)=>'meta'+(i+1)),'setupFocus'])$(id).addEventListener('input',()=>{setupStatus();drawTrials()});

const lessons=[['Frame the image','Open a photo or use the landscape. Crop first, then set physical size and DPI. Linked dimensions preserve proportions.'],['Choose the material','Select a surface and artwork style. Basswood calibration accepts an engraved strip photo. Use Compare DPI for multiple tests.'],['Check the proof','Review tone suggestions, use the loupe and check raw dots. Undo restores applied image settings.'],['Export and verify','Download PNG, verify dimensions in your laser software and save your profile. Export a profile backup for the next build.']]
function teach(i){lessonIndex=i;$('lesson').textContent=(i+1)+' / 4 · '+lessons[i][0];$('lessonText').textContent=lessons[i][1];$('prevLesson').disabled=!i;$('nextLesson').textContent=i===3?'Finish':'Next'}
function dismissTour(){$('welcome').hidden=true;try{localStorage.setItem(epStorageKey('epTour1'),'done')}catch{}}
function openTools(id){
 if(cropDraft)return alert('Apply or cancel your crop first.')
 for(const b of studioBox.querySelectorAll('[data-tool]')){const active=b.dataset.tool===id;$(b.dataset.tool).hidden=!active;b.setAttribute('aria-pressed',String(active))}
 note('');teach(0);refreshMachineDpiList();if(id==='profiles')fillMachineDpiForm();$('setupStatus').textContent=completeSetup(currentSetup())?'Setup complete. Measurements bind to these settings.':'Complete all setup fields to bind calibration. Unbound scans are provisional session estimates.';$('trial').value=$('testDpi').value||$('dpi').value
 $('profileSummary').textContent=$('material').value+' · '+val('dpi')+' DPI · '+$('mode').value+($('material').value==='Basswood'&&strip?' · Includes '+strip.dpi+' DPI calibration':'')
 drawTrials();if(!studioBox.open)studioBox.showModal();studioBox.scrollTop=0
}
studioBox.oninput=e=>e.stopPropagation()
studioBox.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>openTools(b.dataset.tool))
$('openStudio').onclick=()=>openTools('profiles')
$('tour').onclick=()=>openTools('learn')
$('dismiss').onclick=dismissTour
$('closeStudio').onclick=()=>studioBox.close()
$('prevLesson').onclick=()=>teach(lessonIndex-1)
$('skipLesson').onclick=()=>{dismissTour();studioBox.close()}
$('nextLesson').onclick=()=>lessonIndex===3?$('skipLesson').click():teach(lessonIndex+1)
for(const [id,t] of Object.entries({dpi:'Dots per inch. Higher density decreases spacing.',spacing:'Center-to-center dot spacing in millimeters.',spread:'Preview estimate of neighboring marks blending.',Gamma:'Adjust midtone brightness.',keep:'Percentage of black dots retained after dithering.',compress:'Lift the darkest tones before dithering.',testDpi:'Use the actual engraving grid of this test.'}))if($(id))$(id).title=t
function validProfile(p){
 if(!p||!Array.isArray(p.meta)||p.meta.length!==10||!p.meta.every(x=>typeof x==='string'&&x.length<=1200)||!p.meta[0].trim())return false
 const v=p.settings,c=p.curve;if(p.focus!==undefined&&(typeof p.focus!=='string'||p.focus.length>1200))return false;if(c?.setup&&!completeSetup(c.setup))return false;if(c?.detail&&(!Number.isInteger(c.detail.resolvedGroups)||!['lineScore','dotScore','edgeScore'].every(k=>Number.isFinite(c.detail[k])&&c.detail[k]>=0&&c.detail[k]<=1)))return false
 if(!v||!(+v.Black<+v.White)||!(+v.dpi>=1&&+v.dpi<=100000))return false
 for(const k of [...styles,'artStyle','preservePattern']){
  const el=$(k).cloneNode(true),a=v[k]
  if(el.type==='checkbox'){if(typeof a!=='boolean')return false;continue}
  if(typeof a!=='string'||!a||a.length>1200)return false
  el.value=a;if(el.value!==a||!el.checkValidity())return false
 }
 return c===null||(v.material==='Basswood'&&Number.isFinite(c.dpi)&&c.dpi>=61&&c.dpi<=2540&&[c.paper,c.ink].every(x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x))&&Array.isArray(c.curve)&&c.curve.length===11&&c.curve.every((x,i,a)=>Number.isFinite(x)&&x>=0&&x<=1&&(!i||x>=a[i-1])))
}
function refreshBook(i=0){
 $('profileList').replaceChildren(...book.map((p,j)=>new Option(p.meta[0]+' · '+p.settings.material+' · '+p.settings.dpi+' DPI',j)))
 $('profileList').selectedIndex=i
 for(const k of ['restoreProfile','deleteProfile','backupProfiles'])$(k).disabled=!book.length
}
function persist(i){
 refreshBook(i)
 try{localStorage.setItem(profileKey,JSON.stringify(book));note('Profiles saved in this browser.')}
 catch{note('Browser storage unavailable. Export profiles now to keep them.')}
}
try{
 $('welcome').hidden=!!localStorage.getItem(epStorageKey('epTour1'))
 const saved=JSON.parse(localStorage.getItem(profileKey)||'[]')
 if(!Array.isArray(saved)||saved.length>200||!saved.every(validProfile))throw Error()
 book=saved;$('storageNote').textContent='Stored locally in this browser. Back up before upgrading.'
}catch{$('welcome').hidden=false;$('storageNote').textContent='Local profiles unavailable. Use JSON backup.'}
refreshBook()
$('saveProfile').onclick=()=>{
 const p={meta:metaLabels.map((_,i)=>$('meta'+i).value.trim()),focus:$('setupFocus').value.trim(),settings:readFields([...styles,'artStyle','preservePattern']),curve:$('material').value==='Basswood'&&strip?.setup&&setupCompatible(strip)?strip:null}
 if(!validProfile(p))return note('Enter a profile name and check the image settings.')
 let i=book.findIndex(x=>x.meta[0]===p.meta[0])
 if(i>=0&&!confirm('Replace this saved profile?'))return
 if(i<0){if(book.length>=200)return note('Profile limit reached. Back up and remove an old profile first.');i=book.length}
 book[i]=p;persist(i);if(strip&&!p.curve&&$('material').value==='Basswood')note($('studioMsg').textContent+' Unbound or mismatched curve was not saved. Complete setup and retest.');
}
$('restoreProfile').onclick=()=>{
 const p=book[$('profileList').selectedIndex];if(!validProfile(p))return
 p.meta.forEach((v,i)=>$('meta'+i).value=v);$('setupFocus').value=p.focus||''
 applyFields(Object.fromEntries([...styles,'artStyle','preservePattern'].map(k=>[k,p.settings[k]])))
 reading++;strip=p.curve?{...p.curve,legacyLocked:!p.curve.setup}:null;$('testDpi').value=strip?.dpi||'';$('stripMsg').textContent=strip?'Saved calibration loaded.':''
 $('rawCheck').checked=false;group=null;schedule('dpi');refreshMachineDpiStatus();studioBox.close()
}
$('deleteProfile').onclick=()=>{if(confirm('Delete the selected profile?')){book.splice($('profileList').selectedIndex,1);persist(0)}}
function downloadLocal(data,name){const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
$('backupProfiles').onclick=()=>downloadLocal(new Blob([JSON.stringify({emberProfiles:1,book},null,2)],{type:'application/json'}),'EmberPixel-profiles.json')
$('importProfiles').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 try{if(f.size>5000000)throw Error()
 const d=JSON.parse(await f.text());if(d.emberProfiles!==1||!Array.isArray(d.book)||!d.book.length||d.book.length>200||!d.book.every(validProfile))throw Error()
 const before=book.length
 for(const p of d.book){if(!book.some(x=>x.meta[0]===p.meta[0]))book.push(p)}
 persist(0);note($('studioMsg').textContent+' Added '+(book.length-before)+' profiles. Existing names skipped.')
 }catch{note('Invalid or oversized profile backup.')}
}
