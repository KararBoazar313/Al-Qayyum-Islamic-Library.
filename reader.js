'use strict';
const $=s=>document.querySelector(s);
const demo=[
 {title:'مقدمة الكتاب',body:[
 'بسم الله الرحمن الرحيم. هذا نموذج قراءة موسّع أُعدّ خصيصاً لاختبار قارئ مكتبة القيّوم، وفيه نصوص تعليمية أصلية توضّح طريقة عرض الكتب وتقليب الصفحات وحفظ المواضع والتعليقات.',
 'الغرض من هذا النموذج أن يرى المستخدم صفحات حقيقية ذات عناوين وفقرات، لا صفحة فارغة أو مجرد غلاف. هذا المحتوى تجريبي حديث، وليس كتاباً تراثياً منسوباً إلى عالم أو مؤلف بعينه.'
 ]},
 {title:'الفصل الأول: كيف نقرأ الكتاب؟',body:[
 'تبدأ القراءة العلمية بمعرفة موضوع الكتاب وغايته، ثم النظر في ترتيب أبوابه وفصوله. فالعنوان يعطي فكرة أولية، والمقدمة تكشف غالباً عن الدافع إلى التأليف والمنهج الذي اتبعه الكاتب.',
 'ومن المفيد أن يقرأ الطالب الفقرة كاملة، ثم يعيد صياغة معناها بلغته، مع المحافظة على الفروق بين عبارة المؤلف وشرح القارئ أو تعليقه.'
 ]},
 {title:'الفصل الثاني: فهم المصطلحات',body:[
 'قد يستعمل المؤلف لفظاً بمعنى خاص يختلف عن استعماله في الكلام اليومي. لذلك ينبغي الرجوع إلى تعريف المصطلح في الكتاب نفسه، وملاحظة المواضع التي تكرر فيها.',
 'ولا يصح حمل اللفظ على معنى واحد في جميع العلوم؛ فقد يختلف استعماله في الفقه أو أصول الفقه أو الحديث أو الفلسفة، ويُعرف المراد من السياق والقرائن.'
 ]},
 {title:'الفصل الثالث: ترتيب الفكرة والدليل',body:[
 'من طرق الدراسة النافعة فصل الدعوى عن الدليل وعن النتيجة. تُكتب الفكرة الأساسية أولاً، ثم تُذكر الشواهد التي استند إليها المؤلف، وبعد ذلك تُلاحظ كيفية انتقاله من المقدمات إلى النتيجة.',
 'إذا كان في الكلام أكثر من دليل، فمن الأفضل ترقيم الأدلة وتلخيص وجه الاستدلال في سطر مستقل، كي يسهل الرجوع إليها عند المراجعة.'
 ]},
 {title:'الفصل الرابع: التوثيق ومراجعة المصدر',body:[
 'عند نقل نص من كتاب، ينبغي إثبات اسم المؤلف والعنوان والطبعة والجزء والصفحة، أو رقم الحديث أو الباب بحسب طبيعة المصدر. وإذا كانت النسخة رقمية فيُسجل رابطها وبياناتها.',
 'قد تختلف أرقام الصفحات بين الطبعات، ولهذا لا بد من تحديد الطبعة المعتمدة. كما أن وجود كتاب في موقع إلكتروني لا يعني بالضرورة أن إعادة نشر ملفه مسموحة.'
 ]},
 {title:'الفصل الخامس: تدوين الملاحظات',body:[
 'تساعد الملاحظات المختصرة على تثبيت المعلومات. يمكن وضع عنوان لكل فكرة مهمة، وكتابة اقتباس قصير منها، ثم إضافة تعليق يوضح سبب أهميتها أو السؤال الذي تحتاج إلى مراجعته.',
 'وينبغي التمييز بين المعلومة المنقولة والرأي الشخصي، حتى لا تختلط الملاحظات عند إعداد بحث أو كتابة تقرير علمي.'
 ]},
 {title:'الفصل السادس: المراجعة والاستفادة',body:[
 'بعد إكمال الفصل، تُراجع عناوينه الرئيسية وتُستخرج المسائل التي تحتاج إلى مزيد من البحث. ويمكن تحويل كل عنوان إلى سؤال، ثم محاولة الإجابة عنه من دون النظر إلى النص.',
 'القراءة المتأنية لا تعني الإكثار من التظليل؛ بل تعني معرفة موضع الفكرة، وفهم علاقتها بما قبلها وما بعدها، والقدرة على الرجوع إليها عند الحاجة.'
 ]},
 {title:'خاتمة النموذج التجريبي',body:[
 'انتهى هذا النموذج التعليمي، وقد أُضيفت صفحاته لاختبار تجربة القراءة في مكتبة القيّوم. يمكنك تجربة الفهرس، والتنقل بين الصفحات، وتكبير الخط، والوضع الليلي، والقلم، والتظليل، والعلامة المرجعية.',
 'تذكير: هذا النص أُنشئ للاختبار فقط، ولا يُنسب إلى مصدر تراثي. ستُعرض الكتب الفعلية مع بيانات مؤلفيها ومصادرها وطبعاتها بعد التحقق منها.'
 ]}
];
let pages=demo,page=1,fontSize=22,pdfDoc=null,epubBook=null,kind='demo';
function toast(s){const el=$('#toast');el.textContent=s;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2200)}
function render(){const item=pages[page-1]||{title:'الكتاب',body:[]};$('#paperContent').style.fontSize=fontSize+'px';$('#paperContent').style.fontFamily='"'+$('#fontSelect').value+'",serif';if(kind==='pdf'){$('#paperContent').innerHTML='<canvas id="pdfCanvas"></canvas>';drawPdf(page).catch(()=>toast('تعذر رسم صفحة PDF'));}else if(kind==='images'){$('#paperContent').innerHTML='<div class="scan-page"><img src="'+escapeHtml(item.imageUrl||'')+'" alt="صفحة '+page+' من الكتاب"></div><div class="paper-number">'+page+'</div>';}else if(kind==='epub'){if(!$('#epubView'))$('#paperContent').innerHTML='<div id="epubView" style="height:68vh"></div>';if(epubBook&&!window.qayyumEpubReady){epubBook.renderTo('epubView',{width:'100%',height:'100%',flow:'paginated'});epubBook.display();window.qayyumEpubReady=true;}}else{const paragraphs=Array.isArray(item.body)?item.body:[];$('#paperContent').innerHTML='<div class="paper-kicker">مكتبة القيّوم · نسخة تجريبية تعليمية</div><h2>'+escapeHtml(item.title||'صفحة من الكتاب')+'</h2>'+(paragraphs.length?paragraphs.map(p=>'<p>'+escapeHtml(p)+'</p>').join(''):'<p>هذا فصل تجريبي من كتاب مكتبة القيّوم. انتقل بين الصفحات من أزرار التنقل أو من الفهرس الجانبي.</p>')+'<div class="paper-number">'+page+'</div>'; }$('#pageInput').value=page;$('#pageCount').textContent=pages.length;$('#totalPages').textContent=pages.length+' صفحات';$('#progressBar').style.width=(page/pages.length*100)+'%';$('#progressText').textContent=Math.round(page/pages.length*100)+'%';$('#prevBtn').disabled=$('#edgePrev').disabled=page<=1;$('#nextBtn').disabled=$('#edgeNext').disabled=page>=pages.length;$('#toc').innerHTML=pages.map((p,i)=>'<button class="'+(i===page-1?'active':'')+'" data-page="'+(i+1)+'">'+(i+1)+'. '+escapeHtml(p.title)+'</button>').join('');}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function go(n){page=Math.max(1,Math.min(pages.length,Number(n)||1));render();try{localStorage.setItem(scopedKey('qayyum-reader-position'),JSON.stringify({page,title:$('#bookTitle').textContent}))}catch{}}
$('#prevBtn').onclick=$('#edgePrev').onclick=()=>go(page-1);$('#nextBtn').onclick=$('#edgeNext').onclick=()=>go(page+1);
$('#pageInput').onchange=e=>go(e.target.value);
$('#fontUp').onclick=()=>{fontSize=Math.min(34,fontSize+2);render()};$('#fontDown').onclick=()=>{fontSize=Math.max(15,fontSize-2);render()};
$('#fontSelect').onchange=render;$('#themeBtn').onclick=()=>{document.body.classList.toggle('night');$('#themeBtn').textContent=document.body.classList.contains('night')?'☀':'☾'};
$('#bookmarkBtn').onclick=()=>{try{localStorage.setItem('qayyum-reader-bookmark',JSON.stringify({page,title:$('#bookTitle').textContent,at:new Date().toISOString()}));toast('تم حفظ موضع القراءة على هذا الجهاز')}catch{toast('تعذر حفظ الموضع')}};
$('#libraryBtn').onclick=()=>location.href='./#library';$('#fullscreenBtn').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('#readingStage').requestFullscreen?.();
$('#openFileBtn').onclick=()=>$('#bookFile').click();
$('#toc').onclick=e=>{const b=e.target.closest('[data-page]');if(b)go(b.dataset.page)};
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(Error('تعذر تحميل مورد القراءة'));document.head.append(s)})}
async function openFile(fileInput){if(!fileInput)return;const files=Array.from(fileInput.length!==undefined&&typeof fileInput!=='string'?fileInput:[fileInput]).filter(Boolean);const imageFiles=files.filter(f=>/\.(png|jpe?g|webp)$/i.test(f.name));if(imageFiles.length){if(imageFiles.length!==files.length){toast('افتح الصور وحدها أو افتح ملف PDF منفرداً');return}kind='images';pdfDoc=null;epubBook=null;pages=imageFiles.map(f=>({title:f.name,body:[],imageUrl:URL.createObjectURL(f)}));$('#bookTitle').textContent=imageFiles.length===1?imageFiles[0].name:'كتاب مصوّر ('+imageFiles.length+' صفحات)';$('#bookAuthor').textContent='صفحات صور من جهازك';$('#bookType').textContent='صور';$('#textDownloadBtn').disabled=true;$('#textDownloadBtn').title='الكتاب المصوّر لا يحتوي نصاً قابلاً للنسخ';render();renderNotes();toast('تم فتح الكتاب المصوّر؛ كل صورة صفحة مستقلة');return}const file=files[0];if(!file)return;const ext=file.name.split('.').pop().toLowerCase();$('#textDownloadBtn').disabled=false;$('#bookTitle').textContent=file.name;$('#bookAuthor').textContent='ملف محلي من جهازك';$('#bookType').textContent=ext.toUpperCase();kind=ext;toast('جارٍ فتح الملف…');try{if(ext==='pdf'){await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';pdfDoc=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;pages=[];for(let i=1;i<=pdfDoc.numPages;i++)pages.push({title:'صفحة '+i,body:['صفحة PDF رقم '+i]});$('#paperContent').innerHTML='<canvas id="pdfCanvas"></canvas>';await drawPdf(1);toast('تم فتح ملف PDF')}else if(ext==='epub'){await loadScript('https://cdn.jsdelivr.net/npm/epubjs/dist/epub.min.js');epubBook=ePub(await file.arrayBuffer());window.qayyumEpubReady=false;const nav=await epubBook.loaded.navigation;pages=(nav.toc||[]).map((x,i)=>({title:x.label||'قسم '+(i+1),body:['قسم من كتاب EPUB. استخدم قارئ EPUB المدمج للتنقل في النص الكامل.']}));if(!pages.length)pages=[{title:file.name,body:['تم تحميل كتاب EPUB.']}];render();await epubBook.ready;toast('تم فتح كتاب EPUB')}else throw Error('الصيغة المدعومة PDF وEPUB فقط');render();if(typeof renderNotes==='function')renderNotes();try{const saved=JSON.parse(localStorage.getItem(scopedKey('qayyum-reader-position'))||'null');if(saved?.page)go(saved.page)}catch{}}catch(err){toast(err.message||'تعذر فتح الملف')}}
async function drawPdf(n){if(!pdfDoc)return;const p=await pdfDoc.getPage(n),v=p.getViewport({scale:1.35}),canvas=$('#pdfCanvas');canvas.width=v.width;canvas.height=v.height;canvas.style.width='100%';canvas.style.height='auto';await p.render({canvasContext:canvas.getContext('2d'),viewport:v}).promise;page=n}
$('#bookFile').onchange=e=>{openFile(e.target.files);e.target.value=''};
async function init(){
 const params=new URLSearchParams(location.search);
 const fileId=params.get('file');
 if(fileId){
  const title=params.get('title')||'كتاب من مكتبة القيّوم';
  const author=params.get('author')||'';
  $('#bookTitle').textContent=title;
  $('#bookAuthor').textContent=author||'نسخة رقمية معتمدة داخل مكتبة القيّوم';
  try{
   const apiBase=(document.querySelector('meta[name="qayyum-api-base"]')?.content||'').trim().replace(/\/$/,'');
   const token=localStorage.getItem('qayyum-session-token')||sessionStorage.getItem('qayyum-session-token')||'';
   if(!apiBase)throw new Error('عنوان خادم مكتبة القيّوم غير مضبوط.');
   if(!token)throw new Error('سجّل الدخول إلى مكتبة القيّوم أولاً لقراءة هذه النسخة.');
   const response=await fetch(apiBase+'/api/files/'+encodeURIComponent(fileId)+'/read',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
   if(!response.ok){
    const data=await response.json().catch(()=>({}));
    if(response.status===401)throw new Error('انتهت جلسة الدخول؛ سجّل الدخول ثم افتح الكتاب مجدداً.');
    if(response.status===403)throw new Error('هذه النسخة لم تعتمد للقراءة بعد أو أن إتاحتها غير مفتوحة.');
    throw new Error(data.error||'تعذر جلب ملف الكتاب من خادم القيّوم.');
   }
   const blob=await response.blob();
   const extension=(blob.type||'').includes('pdf')?'pdf':'epub';
   const safeName=title.replace(/[\\/:*?"<>|]+/g,'_').slice(0,120)||'qayyum-book';
   const file=new File([blob],safeName+'.'+extension,{type:blob.type||'application/epub+zip'});
   await openFile(file);
   $('#bookTitle').textContent=title;
   $('#bookAuthor').textContent=author||'نسخة رقمية معتمدة داخل مكتبة القيّوم';
   $('#bookType').textContent=extension.toUpperCase()+' · مستضاف في القيّوم';
   document.title=title+' · قارئ مكتبة القيّوم';
  }catch(error){
   $('#bookTitle').textContent='تعذر فتح الكتاب';
   $('#bookAuthor').textContent=error.message||'تعذر فتح النسخة الرقمية.';
   toast(error.message||'تعذر فتح الكتاب');
   render();
  }
 }else if(params.get('book')!=='demo'){
  $('#bookTitle').textContent='قارئ مكتبة القيّوم';
  $('#bookAuthor').textContent='اختر كتاباً معتمداً من المكتبة أو افتح ملفاً من جهازك';
  render();
 }else{
  try{const saved=JSON.parse(localStorage.getItem(scopedKey('qayyum-reader-position'))||'null');if(saved?.title===$('#bookTitle').textContent&&saved.page)page=saved.page}catch{}
  render();
 }
 if('serviceWorker'in navigator&&location.protocol.startsWith('http')){}
}
init();
/* Export, highlighting, study notes and movable reading ribbon */
let selectedRange=null,pendingImportant=null,activeInkTool='select',inkDrawing=false,lastInkPoint=null;
const marksKey='qayyum-reader-marks-v1',notesKey='qayyum-reader-notes-v1',ribbonKey='qayyum-reader-ribbon-v1';
function getSaved(key){try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}}
function putSaved(key,val){try{localStorage.setItem(key,JSON.stringify(val))}catch{toast('مساحة الحفظ غير متاحة')}}
function downloadBlob(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
function currentText(){if(kind==='demo')return pages.map((p,i)=>'\n'+(i+1)+'. '+p.title+'\n'+p.body.join('\n')).join('\n');return $('#paperContent').innerText||''}
async function exportText(){
 let bookPages=[];
 try{
  if(kind==='demo'){bookPages=pages.map(p=>({title:p.title,body:p.body||[]}));}
  else if(kind==='pdf'&&pdfDoc){
   for(let n=1;n<=pdfDoc.numPages;n++){const p=await pdfDoc.getPage(n),tc=await p.getTextContent();bookPages.push({title:'',body:[tc.items.map(x=>x.str).join(' ')]});}
  }else if(kind==='epub'&&epubBook){
   for(const section of epubBook.spine.spineItems){try{const doc=await section.load(epubBook.load.bind(epubBook));const body=doc.body||doc.documentElement;bookPages.push({title:'',body:[body?.innerText||body?.textContent||'']});}catch{}}
  }
 }catch{}
 if(!bookPages.length)bookPages=[{title:'الكتاب',body:[$('#paperContent').innerText||'']}];
 let cover='';
 try{if(kind==='pdf'&&pdfDoc){const first=await pdfDoc.getPage(1),vp=first.getViewport({scale:1.15}),cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;await first.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;cover=cv.toDataURL('image/jpeg',.88)}else{const res=await fetch($('#bookCover').src);if(res.ok){const blob=await res.blob();cover='data:'+blob.type+';base64,'+btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())));}}}catch{}
 const title=$('#bookTitle').textContent||'كتاب';
 const pagesHtml=bookPages.map((p,i)=>'<section class="printed-page">'+(p.title?'<h2>'+escapeHtml(p.title)+'</h2>':'')+(p.body||[]).map(x=>'<p>'+escapeHtml(x)+'</p>').join('')+'<footer>'+(i+1)+'</footer></section>').join('');
 const doc='<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHtml(title)+'</title><link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Noto+Naskh+Arabic:wght@400;700&display=swap" rel="stylesheet"><style>*{box-sizing:border-box}body{margin:0;background:#e9ece9;color:#292f2b;font-family:"Noto Naskh Arabic",serif}.book{max-width:900px;margin:24px auto;background:#fffefa;box-shadow:0 12px 45px #0002}.cover{min-height:100vh;display:grid;place-items:center;text-align:center;padding:45px;background:linear-gradient(135deg,#092c24,#174a3b);color:#fff;page-break-after:always}.cover img{max-width:210px;max-height:300px;object-fit:contain;margin-bottom:25px;filter:drop-shadow(0 12px 12px #0005)}.cover h1{font:700 34px Amiri,serif}.printed-page{position:relative;min-height:270mm;padding:28mm 25mm 25mm;background:#fffefa;border:1px solid #e5dfd2;page-break-after:always;line-height:2.15;font-size:19px;text-align:justify}.printed-page:before{content:"";position:absolute;inset:12mm;border:1px solid #e8e2d7;pointer-events:none}.printed-page h2{text-align:center;font:700 28px Amiri,serif;color:#174a3b;margin:0 0 22mm}.printed-page p{margin:0 0 18px;text-indent:2em;white-space:pre-wrap}.printed-page footer{position:absolute;bottom:12mm;left:0;right:0;text-align:center;color:#9b927f;font-size:12px}@media print{body{background:white}.book{margin:0;box-shadow:none;max-width:none}.cover,.printed-page{min-height:100vh;break-after:page}.printed-page{min-height:270mm}}@media screen{.printed-page{margin:18px 0}}</style></head><body><main class="book"><section class="cover">'+(cover?'<img src="'+cover+'" alt="غلاف الكتاب">':'')+'<h1>'+escapeHtml(title)+'</h1><p>نسخة نصية منسّقة للطباعة والبحث</p></section>'+pagesHtml+'</main></body></html>';
 downloadBlob(new Blob(['\ufeff',doc],{type:'text/html;charset=utf-8'}),title+'-نسخة-مطبوعة.html');
 toast('تم إنشاء نسخة كتاب منسّقة قابلة للبحث والطباعة');
}
async function exportImage(){const originalPage=page;try{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');if(kind==='epub'){const canvas=await html2canvas($('#paper'),{scale:2,backgroundColor:'#fffefa',ignoreElements:e=>e.id==='ribbonMarker'});downloadBlob(await new Promise(r=>canvas.toBlob(r,'image/png')),'page-'+page+'.png');toast('حُفظت صورة الصفحة الحالية من EPUB');return}await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');const zip=new JSZip();for(let n=1;n<=pages.length;n++){page=n;if(kind==='pdf')await drawPdf(n);else{render();await new Promise(r=>setTimeout(r,180))}const canvas=await html2canvas($('#paper'),{scale:1.6,backgroundColor:document.body.classList.contains('night')?'#202a25':'#fffefa',ignoreElements:e=>e.id==='ribbonMarker'});const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));zip.file('page-'+String(n).padStart(4,'0')+'.png',blob);$('#readingStatus').textContent='تجهيز الصورة '+n+' / '+pages.length}const out=await zip.generateAsync({type:'blob'});downloadBlob(out,($('#bookTitle').textContent||'book')+'-pages.zip');page=originalPage;render();toast('تم تجهيز صفحات الكتاب كصور داخل ملف ZIP')}catch{page=originalPage;render();toast('تعذر تجهيز الصور')}$('#readingStatus').textContent='جاهز للقراءة'}
$('#textDownloadBtn').onclick=()=>{if(kind==='images'){toast('هذه نسخة مصوّرة؛ لا يوجد نص قابل للنسخ أو التصدير');return}exportText()};$('#imageDownloadBtn').onclick=exportImage;
function setTool(tool){activeInkTool=tool;document.querySelectorAll('.annotation-btn').forEach(b=>b.classList.toggle('active',b.id===({select:'selectTool',pen:'penTool',yellow:'yellowTool',red:'redTool',green:'greenTool',eraser:'eraserTool'}[tool])));$('#paper').classList.toggle('pen-mode',tool==='pen'||tool==='eraser');$('#inkCanvas').style.pointerEvents=(tool==='pen'||tool==='eraser')?'auto':'none'}
[['selectTool','select'],['penTool','pen'],['yellowTool','yellow'],['redTool','red'],['greenTool','green'],['eraserTool','eraser']].forEach(([id,t])=>$('#'+id).onclick=()=>setTool(t));
function applyMark(color,range=window.getSelection()?.getRangeAt(0)){
 if(!range||range.collapsed)return false;
 try{
  const text=range.toString();if(!text.trim())return false;
  const mark=document.createElement('mark');mark.className='reader-mark '+color;
  mark.appendChild(range.extractContents());range.insertNode(mark);
  const all=getSaved(marksKey);all.push({page,color,text});putSaved(marksKey,all);setDirty();window.getSelection().removeAllRanges();$('#selectionMenu').hidden=true;setDirty();toast('تم تمييز النص وحفظه');return true;
 }catch{toast('تعذر تمييز هذا المقطع؛ جرّب تحديد النص من جديد');return false}
}
document.addEventListener('mouseup',e=>{if(activeInkTool!=='select')return;const sel=window.getSelection();if(!sel||sel.isCollapsed||!$('#paper').contains(sel.anchorNode))return;selectedRange=sel.getRangeAt(0).cloneRange();const r=selectedRange.getBoundingClientRect();const menu=$('#selectionMenu');menu.hidden=false;menu.style.left=Math.max(8,Math.min(innerWidth-210,r.left))+'px';menu.style.top=Math.max(8,r.top-95)+'px'});
$('#markImportant').onclick=()=>{pendingImportant=selectedRange?.cloneRange();$('#selectionMenu').hidden=true;if(!pendingImportant||!pendingImportant.toString().trim()){toast('حدد النص أولاً ثم اختر مهم');return}$('#noteDialog').hidden=false;$('#noteTitle').value='';setTimeout(()=>$('#noteTitle').focus(),30)};
$('#pageImportantBtn').onclick=()=>{pendingImportant=null;$('#selectionMenu').hidden=true;$('#noteDialog').hidden=false;$('#noteTitle').value='';$('#noteDialog label').textContent='عنوان الصفحة المهمة';setTimeout(()=>$('#noteTitle').focus(),30)};
$('#markUnimportant').onclick=()=>{$('#selectionMenu').hidden=true;window.getSelection().removeAllRanges();toast('تم إغلاق خيارات النص')};
document.querySelectorAll('[data-mark]').forEach(b=>b.onclick=()=>applyMark(b.dataset.mark,selectedRange));
$('#saveNoteBtn').onclick=()=>{const title=$('#noteTitle').value.trim();if(!title){toast('اكتب عنواناً أولاً');return}const quote=pendingImportant?pendingImportant.toString():'';const arr=getSaved(notesKey);arr.push({id:Date.now(),title,quote,page,created:new Date().toISOString(),pageOnly:!quote});if(!putSaved(notesKey,arr))return;if(pendingImportant)applyMark('yellow',pendingImportant);pendingImportant=null;$('#noteDialog').hidden=true;$('#noteDialog label').textContent='عنوان النص المهم';renderNotes();setDirty();toast('تم حفظ العلامة المهمة لهذه الصفحة')};
$('#cancelNoteBtn').onclick=()=>{$('#noteDialog').hidden=true;pendingImportant=null};
$('#noteTitle').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#saveNoteBtn').click()}else if(e.key==='Escape')$('#cancelNoteBtn').click()});
function renderNotes(){const arr=getSaved(notesKey);$('#notesList').innerHTML=arr.length?arr.map(n=>'<button class="note-chip" data-note="'+n.id+'">'+escapeHtml(n.title)+'<small>صفحة '+n.page+'</small></button>').join(''):'<span>لا توجد نصوص محفوظة بعد</span>'}
renderNotes();
$('#notesList').onclick=e=>{const b=e.target.closest('[data-note]');if(!b)return;const n=getSaved(notesKey).find(x=>String(x.id)===b.dataset.note);if(!n)return;go(n.page);$('#paper').scrollIntoView({behavior:'smooth',block:'center'});if(!n.quote){toast('وصلت إلى الصفحة المهمة: '+n.title);return}setTimeout(()=>{const walker=document.createTreeWalker($('#paperContent'),NodeFilter.SHOW_TEXT);let node,found=null;while(node=walker.nextNode()){const i=node.textContent.indexOf(n.quote);if(i>=0){found={node,i};break}}if(found){const range=document.createRange();range.setStart(found.node,found.i);range.setEnd(found.node,found.i+n.quote.length);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);$('#paper').scrollIntoView({behavior:'smooth',block:'center'});toast('وصلت إلى النص المحفوظ')}else toast('تم فتح الصفحة التي حفظت عنوانها')},100)};
$('#clearMarksBtn').onclick=()=>{if(!confirm('تمسح كل التظليلات والرسومات من هذا الكتاب على هذا الجهاز؟'))return;$('#paperContent').querySelectorAll('mark.reader-mark').forEach(m=>m.replaceWith(document.createTextNode(m.textContent)));putSaved(marksKey,[]);ctx.clearRect(0,0,ink.width,ink.height);try{localStorage.removeItem(scopedKey(inkKey+'-'+page))}catch{}setDirty();toast('تم مسح العلامات')};
const ink=$('#inkCanvas'),ctx=ink.getContext('2d');
const inkKey='qayyum-reader-ink-v2';
function scopedKey(k){const title=$('#bookTitle').textContent||'book';const slug=title.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g,'-').slice(0,70)||'book';return k+'-'+slug}
function getSaved(k){try{return JSON.parse(localStorage.getItem(scopedKey(k))||'[]')}catch{return []}}
function putSaved(k,v){try{localStorage.setItem(scopedKey(k),JSON.stringify(v));return true}catch{toast('مساحة الحفظ غير كافية على هذا الجهاز');return false}}
let hasUnsavedChanges=false;
function setDirty(){hasUnsavedChanges=true;const b=$('#saveAllBtn');if(b)b.textContent='● حفظ التغييرات'}
function saveEverything(){
 try{
  localStorage.setItem(scopedKey('qayyum-reader-position'),JSON.stringify({page,title:$('#bookTitle').textContent}));
  const top=parseFloat(ribbon.style.top)||24;
  localStorage.setItem(scopedKey('qayyum-reader-bookmark'),JSON.stringify({page,title:$('#bookTitle').textContent,top,at:new Date().toISOString()}));
  localStorage.setItem(scopedKey(ribbonKey),JSON.stringify({page,top,title:$('#bookTitle').textContent}));
  if(ink.width&&ink.height)localStorage.setItem(scopedKey(inkKey+'-'+page),ink.toDataURL('image/png'));
  hasUnsavedChanges=false;$('#saveAllBtn').textContent='✓ تم الحفظ';toast('انحفظت كل ملاحظاتك وعلاماتك وموضع القراءة');return true;
 }catch{toast('تعذر حفظ بعض البيانات؛ قد تكون مساحة الجهاز ممتلئة');return false}
}
function loadInkPage(){ctx.clearRect(0,0,ink.width,ink.height);try{const data=localStorage.getItem(scopedKey(inkKey+'-'+page));if(data){const img=new Image();img.onload=()=>ctx.drawImage(img,0,0,ink.width/(devicePixelRatio||1),ink.height/(devicePixelRatio||1));img.src=data}}catch{}}
function sizeInk(){
 const r=$('#paper').getBoundingClientRect(),d=devicePixelRatio||1;
 let snapshot=null;try{if(ink.width&&ink.height)snapshot=ink.toDataURL('image/png')}catch{}
 ink.width=Math.round(r.width*d);ink.height=Math.round(r.height*d);ink.style.width=r.width+'px';ink.style.height=r.height+'px';ctx.setTransform(d,0,0,d,0,0);
 if(snapshot){const img=new Image();img.onload=()=>ctx.drawImage(img,0,0,r.width,r.height);img.src=snapshot}else loadInkPage();
}
sizeInk();addEventListener('resize',sizeInk);
function inkPoint(e){const r=ink.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
ink.addEventListener('pointerdown',e=>{if(activeInkTool!=='pen'&&activeInkTool!=='eraser')return;ink.setPointerCapture(e.pointerId);inkDrawing=true;lastInkPoint=inkPoint(e);setDirty()});
ink.addEventListener('pointermove',e=>{if(!inkDrawing)return;const p=inkPoint(e);ctx.save();ctx.globalCompositeOperation=activeInkTool==='eraser'?'destination-out':'source-over';ctx.strokeStyle='#174b37';ctx.lineWidth=activeInkTool==='eraser'?22:2.5;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(lastInkPoint.x,lastInkPoint.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.restore();lastInkPoint=p});
['pointerup','pointercancel','lostpointercapture'].forEach(ev=>ink.addEventListener(ev,()=>{if(inkDrawing){inkDrawing=false;lastInkPoint=null;try{localStorage.setItem(scopedKey(inkKey+'-'+page),ink.toDataURL('image/png'))}catch{}setDirty()}}));
const ribbon=$('#ribbonMarker');let draggingRibbon=false,ribbonStartY=0,ribbonStartTop=0,ribbonMoved=false,ignoreRibbonClick=false;
function loadRibbon(){try{const saved=JSON.parse(localStorage.getItem(scopedKey(ribbonKey))||'null');if(saved&&Number.isFinite(Number(saved.top))){ribbon.style.top=Math.max(24,Math.min($('#paper').clientHeight-125,Number(saved.top)))+'px';ribbon.style.setProperty('--ribbon-top',ribbon.style.top);ribbon.classList.add('saved')}else{ribbon.style.top='24px';ribbon.style.setProperty('--ribbon-top','24px');ribbon.classList.remove('saved')}}catch{ribbon.style.top='24px';ribbon.style.setProperty('--ribbon-top','24px')}}
loadRibbon();
ribbon.addEventListener('pointerdown',e=>{draggingRibbon=true;ribbonMoved=false;ribbonStartY=e.clientY;ribbonStartTop=parseFloat(ribbon.style.top)||24;ribbon.setPointerCapture(e.pointerId);e.preventDefault()});
ribbon.addEventListener('pointermove',e=>{if(!draggingRibbon)return;const dy=e.clientY-ribbonStartY;if(Math.abs(dy)>3)ribbonMoved=true;if(!ribbonMoved)return;const top=Math.max(0,Math.min($('#paper').clientHeight-125,ribbonStartTop+dy));ribbon.style.top=top+'px';ribbon.style.setProperty('--ribbon-top',top+'px')});
function saveRibbonPosition(){const top=parseFloat(ribbon.style.top)||24;try{localStorage.setItem(scopedKey(ribbonKey),JSON.stringify({page,top,title:$('#bookTitle').textContent}));localStorage.setItem(scopedKey('qayyum-reader-bookmark'),JSON.stringify({page,top,title:$('#bookTitle').textContent,at:new Date().toISOString()}));ribbon.classList.add('saved');setDirty();toast('انحفظ موضع شريط الكتاب')}catch{toast('تعذر حفظ العلامة')}}
ribbon.addEventListener('pointerup',()=>{if(!draggingRibbon)return;draggingRibbon=false;if(ribbonMoved){saveRibbonPosition();ignoreRibbonClick=true;setTimeout(()=>ignoreRibbonClick=false,250)}});
ribbon.addEventListener('click',e=>{e.preventDefault();if(ignoreRibbonClick){ignoreRibbonClick=false;return}if(!draggingRibbon)saveRibbonPosition()});
$('#saveAllBtn').onclick=saveEverything;
window.addEventListener('beforeunload',e=>{if(hasUnsavedChanges){e.preventDefault();e.returnValue='';}});
function restoreSavedMarks(){const saved=getSaved(marksKey).filter(x=>x.page===page);for(const item of saved){const walker=document.createTreeWalker($('#paperContent'),NodeFilter.SHOW_TEXT);let node,match=null;while(node=walker.nextNode()){if(node.parentElement?.closest('mark.reader-mark'))continue;const i=node.textContent.indexOf(item.text);if(i>=0){match={node,i};break}}if(match){try{const range=document.createRange();range.setStart(match.node,match.i);range.setEnd(match.node,match.i+item.text.length);const mark=document.createElement('mark');mark.className='reader-mark '+item.color;range.surroundContents(mark)}catch{}}}}
const baseRender=render;
render=function(){baseRender();if(kind==='demo'||kind==='epub')restoreSavedMarks();if(typeof sizeInk==='function')sizeInk();if(typeof loadInkPage==='function')loadInkPage();if(typeof loadRibbon==='function')loadRibbon()};
render();
$('#bookmarkBtn').onclick=()=>{saveRibbonPosition();};
