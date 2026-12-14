(()=>{
"use strict";
const script=document.currentScript;
const archiveName="Atelier_SNT_2027-2028_36_seances_sujets_corriges.zip";
const rootURL=new URL(".",script.src);
const archiveURL=new URL(archiveName,rootURL);
const lesson=document.querySelector("[data-lesson]");
const library=document.querySelector("[data-library]");
if(!lesson&&!library)return;
const id=lesson?.dataset.lesson;
const panel=document.createElement("section");panel.className="panel";
panel.innerHTML='<div class="eyebrow">Dossier pédagogique · PDF et annexes</div><h2>Documents de '+(id?'cette séance':'toute l’année')+'</h2><p>Retrouve les sujets illustrés, les corrigés et les fichiers de travail du dossier de 170 fichiers.</p><p class="warning">Les corrigés sont destinés aux enseignants. Si le ZIP est publié sur ce site public, ils ne sont pas protégés par un mot de passe.</p><div class="row"><button type="button" data-load>Charger le dossier du site</button><a data-catalog class="btn secondary">Bibliothèque complète</a></div><label>Prévisualiser un ZIP depuis ton appareil <input type="file" accept=".zip,application/zip" data-local></label><p class="small">Le fichier sélectionné localement reste dans ton navigateur ; il n’est pas envoyé à GitHub.</p><div class="result" data-docstatus role="status">Vérification de la disponibilité du dossier…</div><div data-doclist></div>';
if(library)library.append(panel);
else {const hero=lesson.querySelector(".hero");if(hero)hero.after(panel);else lesson.prepend(panel)}
const $=s=>panel.querySelector(s), status=$("[data-docstatus]"),load=$("[data-load]"),out=$("[data-doclist]");
$("[data-catalog]").href=new URL("documents.html",rootURL).href;
if(library)$("[data-catalog]").hidden=true;
function say(s){status.textContent=s}
function el(tag,txt){let x=document.createElement(tag);if(txt)x.textContent=txt;return x}
const decoder=new TextDecoder();
function readZip(buf){
 const v=new DataView(buf),bytes=new Uint8Array(buf);let end=-1;
 if(v.byteLength<22||v.byteLength>50*1024*1024)throw Error("Taille du ZIP non prise en charge.");
 for(let i=v.byteLength-22;i>=Math.max(0,v.byteLength-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===v.byteLength){end=i;break}
 if(end<0||v.getUint16(end+4,true)!==0||v.getUint16(end+6,true)!==0)throw Error("Archive ZIP simple attendue.");
 const count=v.getUint16(end+10,true),len=v.getUint32(end+12,true),offset=v.getUint32(end+16,true);
 if(count>2000||offset+len>end)throw Error("Répertoire ZIP invalide.");
 let p=offset;const entries=[];
 for(let i=0;i<count;i++){
  if(p+46>offset+len||v.getUint32(p,true)!==0x02014b50)throw Error("Entrée ZIP invalide.");
  const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),size=v.getUint32(p+20,true),raw=v.getUint32(p+24,true),n=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),local=v.getUint32(p+42,true);
  if(p+46+n+extra+comment>offset+len)throw Error("Nom ZIP invalide.");
  const name=decoder.decode(bytes.subarray(p+46,p+46+n));p+=46+n+extra+comment;
  if(!name.startsWith("SNT_2027-2028/")||name.includes("..")||name.includes("\\")||name.endsWith("/"))continue;
  if(flags&1||![0,8].includes(method)||raw>30*1024*1024||local+30>offset||v.getUint32(local,true)!==0x04034b50)throw Error("Document ZIP non pris en charge.");
  const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);
  if(start+size>offset)throw Error("Document tronqué.");
  entries.push({name,method,crc,raw,start,size});
 }
 for(let i=1;i<=36;i++){
  const prefix="S"+String(i).padStart(2,"0")+"_";
  if(!entries.some(x=>x.name.includes("/Sujets/"+prefix)&&x.name.endsWith("_sujet.pdf"))||!entries.some(x=>x.name.includes("/Corriges/"+prefix)&&x.name.endsWith("_corrige.pdf")))throw Error("Dossier incomplet : séance "+i+".");
 }
 return {bytes,entries};
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function mime(name){return name.endsWith(".pdf")?"application/pdf":name.endsWith(".jpg")?"image/jpeg":name.endsWith(".csv")?"text/csv;charset=utf-8":"text/plain;charset=utf-8"}
async function extract(zip,entry){
 let data=zip.bytes.subarray(entry.start,entry.start+entry.size);
 if(entry.method===8){
  if(typeof DecompressionStream!=="function")throw Error("Ce navigateur ne prend pas en charge la décompression ZIP. Télécharge l’archive complète.");
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader=stream.getReader();const parts=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>entry.raw||total>30*1024*1024)throw Error("Document décompressé trop volumineux.");parts.push(value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  data=new Uint8Array(total);let at=0;for(const part of parts){data.set(part,at);at+=part.length}
 }
 if(data.length!==entry.raw||crc32(data)!==entry.crc)throw Error("Contrôle d’intégrité du document non valide.");
 return new Blob([data],{type:mime(entry.name)});
}
function fileButton(zip,entry,label,target){
 const b=el("button",label);b.type="button";b.className="secondary";
 b.addEventListener("click",async()=>{b.disabled=true;try{
  const blob=await extract(zip,entry),url=URL.createObjectURL(blob),a=el("a");
  a.href=url;a.download=entry.name.split("/").pop();document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),120000);say("Document téléchargé : "+entry.name.split("/").pop());
 }catch(e){say("Téléchargement impossible : "+e.message)}finally{b.disabled=false}});
 target.append(b);
}
const groups=["Données et vie privée","Algorithmes et programmation","IA prédictive","IA générative","Infrastructures et environnement","Projet transversal"];
const bounds=[6,13,20,28,34,36];
let previewURL;
function render(zip){
 out.replaceChildren();
 if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}
 say("Dossier chargé : "+zip.entries.length+" documents. Les 36 couples sujet/corrigé ont été vérifiés.");
 function forLesson(n,where){
  const prefix="S"+String(n).padStart(2,"0")+"_";
  const subject=zip.entries.find(x=>x.name.includes("/Sujets/"+prefix)&&x.name.endsWith(".pdf"));
  const correction=zip.entries.find(x=>x.name.includes("/Corriges/"+prefix)&&x.name.endsWith(".pdf"));
  const docs=zip.entries.filter(x=>x.name.includes("/Documents/"+prefix));
  const row=el("div");row.className="row";
  fileButton(zip,subject,"Sujet élève · PDF",row);
  fileButton(zip,correction,"Corrigé enseignant · PDF",row);
  where.append(row);
  const details=el("details"),sum=el("summary","Documents annexes ("+docs.length+")");
  details.append(sum);const annex=el("div");annex.className="row";
  for(const d of docs)fileButton(zip,d,d.name.split("/").pop().replace(prefix,""),annex);
  details.append(annex);where.append(details);
  if(id){
   const image=docs.find(x=>x.name.endsWith("_illustration_IA.jpg"));
   if(image)extract(zip,image).then(blob=>{
    previewURL=URL.createObjectURL(blob);const figure=el("figure"),img=el("img");
    img.src=previewURL;img.alt="Illustration photographique générée par IA pour la séance "+id;img.style.cssText="max-width:100%;width:320px;height:auto;border-radius:12px";
    figure.append(img,el("figcaption","Illustration générée par IA — document pédagogique."));where.prepend(figure)
   }).catch(()=>{});
  }
 }
 if(id){forLesson(Number(id),out);return}
 const guide=zip.entries.find(x=>x.name.endsWith("/00_Sommaire_et_guide.pdf"));if(guide)fileButton(zip,guide,"Sommaire et guide · PDF",out);
 let start=1;
 for(let g=0;g<groups.length;g++){
  const group=el("section");group.className="panel";group.append(el("h3",groups[g]));
  const prefix="SNT_2027-2028/0"+(g+1)+"_";
  const row=el("div");row.className="row";
  for(const [suffix,label] of [["/Tous_les_sujets.pdf","Recueil des sujets"],["/Tous_les_corriges.pdf","Recueil des corrigés"]]){
   const entry=zip.entries.find(x=>x.name.startsWith(prefix)&&x.name.endsWith(suffix));if(entry)fileButton(zip,entry,label,row)
  }group.append(row);
  for(let n=start;n<=bounds[g];n++){
   const article=el("div");article.className="task";const link=el("a","Séance "+String(n).padStart(2,"0"));
   link.href=new URL("seances/"+String(n).padStart(2,"0")+".html",rootURL);article.append(link);forLesson(n,article);group.append(article)
  }out.append(group);start=bounds[g]+1;
 }
}
let loading=false;
async function useFile(file){
 if(loading)return;loading=true;load.disabled=true;out.replaceChildren();say("Lecture et contrôle du dossier…");
 try{render(readZip(await file.arrayBuffer()))}catch(e){say("Impossible de lire ce dossier : "+e.message)}finally{loading=false;load.disabled=false}
}
$("[data-local]").addEventListener("change",e=>{const f=e.target.files[0];if(f)useFile(f)});
load.addEventListener("click",async()=>{
 if(loading)return;loading=true;load.disabled=true;say("Téléchargement du dossier du site…");
 try{const response=await fetch(archiveURL,{cache:"default"});if(!response.ok)throw Error("Le ZIP n’est pas encore publié sur GitHub Pages.");const data=await response.arrayBuffer();render(readZip(data));}
 catch(e){say(e.message+" Tu peux sélectionner le ZIP original depuis ton appareil pour consulter les documents.");}finally{loading=false;load.disabled=false}
});
fetch(archiveURL,{method:"HEAD",cache:"no-cache"}).then(r=>{
 if(loading||out.childElementCount)return;
 if(r.ok){say("Dossier disponible sur le site. Clique sur « Charger le dossier du site ».");const a=el("a","Télécharger le ZIP complet");a.href=archiveURL.href;a.download=archiveName;a.className="btn secondary";load.parentElement.append(a)}
 else say("Le ZIP n’est pas encore publié sur le site. Sélectionne le fichier original pour prévisualiser les documents.");
}).catch(()=>{if(!loading&&!out.childElementCount)say("Disponibilité du ZIP non vérifiée. Tu peux sélectionner un fichier local.")});
})();