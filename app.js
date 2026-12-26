/* The admin app of The Chandigarh Walk website. It is a separate app: the website itself knows nothing of it.
   Every change is saved as a file in the website's own GitHub repository, with a key that only the owner of that repository can make.
   The key is kept on this device only, scrambled with the owner's password. Without the password it is of no use, and it never leaves the device except to GitHub.
   Enquiries and earlier versions go into a second repository, which has to be private. */
window.TCWApp=(()=>{
const WHO='arnavkohli1610-prog',SITE='the-chandigarh-walk',SAFE='tcw-private-data',HOME='../'+SITE+'/',API='https://api.github.com/repos/'+WHO+'/',PIX='img/up/',nap=t=>new Promise(r=>setTimeout(r,t)),copy=o=>structuredClone(o),fail=(code,m)=>Object.assign(Error(m||code),{code});
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),raw=t=>new Uint8Array(t.match(/../g).map(x=>parseInt(x,16))),b64=async b=>{const u=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)});return u.slice(u.indexOf(',')+1)},un64=t=>Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0));

/* ---------- the login: the password opens the key ---------- */
const BOX='tcw-admin-lock',ROUNDS=600000;let key='';
const lock={get(){try{const L=JSON.parse(localStorage.getItem(BOX));return L&&L.box?L:null}catch(e){return null}},set(L){try{L?localStorage.setItem(BOX,JSON.stringify(L)):localStorage.removeItem(BOX)}catch(e){throw fail('device','This browser does not let the app remember anything. Turn off private browsing and try again.')}}};
const stretch=async(pw,salt,n)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:raw(salt),iterations:n},await crypto.subtle.importKey('raw',new TextEncoder().encode(pw.normalize('NFKC')),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']),low=t=>String(t).trim().toLowerCase();
const close=async(name,pw,k)=>{const salt=hex(crypto.getRandomValues(new Uint8Array(16))),iv=hex(crypto.getRandomValues(new Uint8Array(12)));lock.set({name:name.trim(),salt,iv,n:ROUNDS,box:hex(await crypto.subtle.encrypt({name:'AES-GCM',iv:raw(iv)},await stretch(pw,salt,ROUNDS),new TextEncoder().encode(k)))})};
const unlock=async(name,pw)=>{const L=lock.get();if(!L)return'';let k='';try{k=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw(L.iv)},await stretch(pw,L.salt,L.n),raw(L.box)))}catch(e){}return low(name)===low(L.name)?k:''};
const login={has:()=>!!lock.get(),name:()=>(lock.get()||{}).name||'',signedIn:()=>!!key,
 async signIn(name,pw){const k=await unlock(name,pw);if(!k)return false;key=k;return true},
 /* the first time on a device, or with a new key: the key is tried before it is kept */
 async connect(k,name,pw){k=k.trim();if(!/^(github_pat_|ghp_)\w{20,}$/.test(k))throw fail('key','This does not look like a GitHub key. It starts with github_pat_');const was=key;key=k;try{let r;try{r=await call(SITE,'')}catch(e){throw e.code==='gone'?fail('key','This key cannot open the website’s repository. Make it again and choose '+SITE+'.'):e}
   try{await call(SITE,'/git/blobs',{method:'POST',body:{content:'ok',encoding:'utf-8'}})}catch(e){throw e.code==='refused'||e.code==='gone'?fail('key','This key can read the website but not change it. Under Permissions, set Contents to Read and write.'):e}}catch(e){key=was;throw e}
  await close(name,pw,k)},
 async change(now,name,next){const k=await unlock(login.name(),now);if(!k)return false;await close(name,next||now,k);return true},
 /* after thirty quiet minutes the key is put away. What was being written stays */sleep(){key=''},
 signOut(){key='';for(const f of Object.values(FILE)){f.data=null;f.sha=null;f.todo.clear()}},forget(){login.signOut();lock.set(null)},
 link:'https://github.com/settings/personal-access-tokens/new?name=TCW+admin&description=Admin+app+of+The+Chandigarh+Walk+website&target_name='+WHO+'&expires_in=365&contents=write'};

/* ---------- GitHub ---------- */
async function call(repo,path,o={}){let r;try{r=await fetch(API+repo+path,{method:o.method||'GET',cache:'no-store',headers:{authorization:'Bearer '+key,accept:o.raw?'application/vnd.github.raw+json':'application/vnd.github+json','x-github-api-version':'2022-11-28',...(o.body?{'content-type':'application/json'}:{})},body:o.body?JSON.stringify(o.body):undefined})}catch(e){throw fail('offline','Check your connection and try again.')}
 if(r.ok)return o.raw?r.text():r.status===204?null:r.json();
 if(r.status===401)throw fail('expired','Your GitHub key is no longer valid. Log out, then press “Use a new key”.');if(r.status===404)throw fail('gone','Not found on GitHub.');if(r.status===409||r.status===422)throw fail('clash');if(r.status===403||r.status===429)throw fail(r.headers.get('x-ratelimit-remaining')==='0'||r.status===429?'busy':'refused',r.headers.get('x-ratelimit-remaining')==='0'||r.status===429?'GitHub is asking for a short break. Try again in a few minutes.':'GitHub did not allow this. The key may not have the right to change the website.');throw fail('offline','GitHub does not answer right now. Try again in a minute.')}
/* two files: what the website shows, and what only the team may see. If the private repository cannot be used, the second one stays on this device */
const FILE={open:{repo:SITE,path:'saved.json',data:null,sha:null,todo:new Map()},own:{repo:SAFE,path:'team.json',data:null,sha:null,todo:new Map(),device:false}},OWN='tcw-admin-own',which=p=>/^(leads|history)\//.test(p)?FILE.own:FILE.open;
async function read(f){if(f.device){try{f.data=JSON.parse(localStorage.getItem(OWN))||{}}catch(e){f.data={}}f.base=copy(f.data);return}let m;try{m=await call(f.repo,'/contents/'+f.path+'?ref=main')}catch(e){if(e.code!=='gone')throw e;f.data={};f.base={};f.sha=null;return}
 f.sha=m.sha;const t=m.content&&m.encoding==='base64'?new TextDecoder().decode(un64(m.content)):await call(f.repo,'/contents/'+f.path+'?ref=main',{raw:true});let d;try{d=JSON.parse(t)}catch(e){throw fail('broken','The file '+f.path+' on GitHub is damaged. Ask Claude to repair it. Nothing was changed.')}f.data=d&&typeof d==='object'&&!Array.isArray(d)?d:{};f.base=copy(f.data)}
const lay=(f)=>{for(const[p,d]of f.todo)if(d===null)delete f.data[p];else f.data[p]=d};
async function push(f){if(!f.todo.size)return;if(!f.data)await read(f);for(let i=0;;i++){lay(f);const text=JSON.stringify(Object.fromEntries(Object.entries(f.data).sort(([a],[b])=>a<b?-1:1)),null,1),sent=new Map(f.todo);
  if(f.device){try{localStorage.setItem(OWN,text)}catch(e){throw fail('device','This device has no room left for this.')}f.base=JSON.parse(text);f.todo.clear();return}
  try{const r=await call(f.repo,'/contents/'+f.path,{method:'PUT',body:{message:f===FILE.open?'Website changed in the admin':'Team notes',content:await b64(new Blob([text])),branch:'main',...(f.sha?{sha:f.sha}:{})}});f.sha=r.content.sha;f.base=JSON.parse(text);for(const[p,d]of sent)if(f.todo.get(p)===d)f.todo.delete(p);return}
  catch(e){/* somebody saved from another device in between: take their version and put this change on top */if(f===FILE.own&&(e.code==='refused'||e.code==='gone')){f.device=true;const now=f.data;await read(f);f.data={...f.data,...now};continue}if(e.code!=='clash'||i>2)throw e;await nap(400*(i+1));await read(f)}}}
let line=Promise.resolve();const flush=()=>{const p=line.then(async()=>{await push(FILE.own);await push(FILE.open)});line=p.catch(()=>{});return p};
const db={doc:p=>({async set(d){which(p).todo.set(p,copy(d));const f=which(p);if(f.data)lay(f)},async delete(){which(p).todo.set(p,null);const f=which(p);if(f.data)lay(f)}}),flush,/* forget what could not be saved */drop(){for(const f of Object.values(FILE)){f.todo.clear();if(f.base)f.data=copy(f.base)}},all:c=>Object.entries((which(c+'/x').data)||{}).filter(([p])=>p.startsWith(c+'/')).map(([p,d])=>({...copy(d),id:p.slice(c.length+1)}))};
/* everything is read fresh from GitHub after each login */
async function open(){FILE.own.device=false;try{const r=await call(SAFE,'');if(!r.private)FILE.own.device=true}catch(e){if(e.code==='gone'||e.code==='refused')FILE.own.device=true;else throw e}await Promise.all([read(FILE.open),read(FILE.own)]);return FILE.open.data}

/* ---------- uploads ---------- */
const EXT={'image/webp':'webp','image/jpeg':'jpg','image/png':'png','image/gif':'gif','image/svg+xml':'svg','video/mp4':'mp4'},KIND=Object.fromEntries(Object.entries(EXT).map(([a,b])=>[b,a]));
const assets={async list(){let A;try{A=await call(SITE,'/contents/'+PIX.slice(0,-1)+'?ref=main')}catch(e){if(e.code!=='gone')throw e;A=[]}return{assets:A.filter(x=>x.type==='file'&&/^[\w-]+\.\w+$/.test(x.name)).map(x=>({id:x.name,sha:x.sha,contentType:KIND[x.name.split('.').pop()]||'image/jpeg'})).reverse()}},
 async upload(b){const x=EXT[b.type];if(!x)throw fail('kind','Use a JPG, PNG, WebP, GIF or SVG picture, or an MP4 video.');if(b.size>24*1048576)throw fail('size','This file is over 24 MB. Make it smaller.');const id=Date.now().toString(36)+'-'+hex(crypto.getRandomValues(new Uint8Array(4)))+'.'+x,body={message:'Picture added in the admin',content:await b64(b),branch:'main'};const p=line.then(async()=>{for(let i=0;;i++)try{return await call(SITE,'/contents/'+PIX+id,{method:'PUT',body})}catch(e){if(e.code!=='clash'||i>2)throw e;await nap(500*(i+1))}});line=p.catch(()=>{});await p;/* it is on the website in a minute or two; until then this device shows its own copy */(win().TCWFresh=win().TCWFresh||{})[PIX+id]=URL.createObjectURL(b);return{id}},
 async delete(id){const a=(await assets.list()).assets.find(x=>x.id===id);if(a)await call(SITE,'/contents/'+PIX+id,{method:'DELETE',body:{message:'Picture removed in the admin',sha:a.sha,branch:'main'}})}};

/* ---------- the website behind the app: the real one, in a frame ---------- */
const frame=document.getElementById('site'),win=()=>frame.contentWindow;
const site=()=>new Promise((ok,no)=>{const t0=Date.now(),t=setInterval(()=>{let W=null;try{W=win().TCWSite}catch(e){}if(W&&W.ready&&win().TCWGo){clearInterval(t);const inner=W.src;W.src=u=>{const r=inner(u);return/^(blob:|https?:)/.test(r)?r:HOME+r};W.doc=win().document;W.win=win();Promise.resolve(W.ready).then(()=>ok(W))}else if(Date.now()-t0>25000){clearInterval(t);no(fail('site','The website did not open.'))}},120)});
return{login,db,assets,open,site,PIX,HOME,address:'https://'+WHO+'.github.io/'+SITE+'/',device:()=>FILE.own.device,SAFE,SITE}})();
