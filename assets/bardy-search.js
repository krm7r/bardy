    let deferredInstallPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;document.querySelectorAll('[data-install-app]').forEach(b=>b.classList.add('visible'));});document.addEventListener('click',async e=>{const b=e.target.closest('[data-install-app]');if(!b||!deferredInstallPrompt)return;deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;b.classList.remove('visible');});window.addEventListener('appinstalled',()=>{deferredInstallPrompt=null;document.querySelectorAll('[data-install-app]').forEach(b=>b.classList.remove('visible'));});
    const WORKER='/api/worker';
    async function fetchWorkerUrl(url, options={}, attempts=2){const target=String(url),{timeoutMs=40000,signal:providedSignal,...fetchOptions}=options,lastErrorMessage='request failed';let lastError;for(let attempt=0;attempt<attempts;attempt++){try{const signal=providedSignal||(typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(timeoutMs):undefined);const response=await fetch(target,{...fetchOptions,...(signal?{signal}:{})});let payload=null;try{payload=await response.json();}catch{}if(response.ok&&payload?.success!==false)return payload;lastError=Error(payload?.error||`HTTP ${response.status}`);lastError.code=payload?.code;lastError.maxLength=payload?.max_length;lastError.status=response.status;if((response.status>=400&&response.status<500)||payload?.code)throw lastError;}catch(error){lastError=error;if((error?.status>=400&&error?.status<500)||error?.code)break;}if(attempt<attempts-1)await new Promise(resolve=>setTimeout(resolve,180));}throw lastError||Error(lastErrorMessage);}
    let suggestions=[];let suggestionRecords=[];
    fetch('/suggestions.json').then(r=>r.ok?r.json():[]).then(v=>{suggestions=Array.isArray(v)?v:[];suggestionRecords=suggestions.map(text=>({text,normalized:normalizeArabic(text),words:normalizeArabic(text).split(' ')}));}).catch(()=>{});
    const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
    const placeholderPhrases=[["ابحث في مصر","#087f5b"],["اكتشف أخبار مصر","#1769aa"],["ابحث في ورق البردي","#ad7e27"],["اعثر على ما تريد","#8b4a8b"],["دليلك إلى المواقع المصرية","#b45135"]];let placeholderIndex=0;
    function rotatePlaceholders(){placeholderIndex=(placeholderIndex+1)%placeholderPhrases.length;const [text,color]=placeholderPhrases[placeholderIndex];document.querySelectorAll('[data-search-input]').forEach(input=>{if(!input.value){input.placeholder=text;input.style.setProperty('--placeholder-color',color);}});}
    setInterval(rotatePlaceholders,2000);
    const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg>';
    function normalizeArabic(value){return String(value??'').toLocaleLowerCase('ar').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ة/g,'ه').replace(/[^\u0600-\u06FFa-z0-9\s]/gi,' ').replace(/\s+/g,' ').trim();}

    function stripMarkdown(value){return String(value??'').replace(/```[\s\S]*?```/g,' ').replace(/!\[([^\]]*)\]\([^)]+\)/g,'$1').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\]\([^)]*\)/g,' ').replace(/\[[^\]]*$/g,' ').replace(/<[^>]*>/g,' ').replace(/(?:^|\s)#{1,6}\s+/g,' ').replace(/\[\s*#{1,6}\s*/g,' ').replace(/^\s{0,3}>\s?/gm,'').replace(/(?:^|\s)(?:[-*_]\s*){3,}(?=\s|$)/g,' ').replace(/\|?\s*:?-{2,}:?\s*(?=\||$)/g,' ').replace(/\|+/g,' ').replace(/`([^`]+)`/g,'$1').replace(/[\[\]]/g,' ').replace(/[*_~]/g,'').replace(/\s+/g,' ').trim();}

    const SEARCH_HISTORY_KEY='bardy:search-history:v1',SEARCH_COUNT_KEY='bardy:search-counts:v1',SEARCH_TAB_KEY='bardy:last-tab:v1',SEARCH_SCROLL_KEY='bardy:scroll:v1';
    const TAB_SUGGESTIONS={web:['مواقع مصرية مفيدة','خدمات حكومية مصر','أخبار مصر'],images:['معالم مصر','خريطة مصر','صور القاهرة'],videos:['أخبار مصر اليوم','مباريات مصر','وثائقيات مصر'],news:['أخبار مصر اليوم','أخبار الاقتصاد المصري','أخبار الرياضة'],games:['حارس الحارة','نيون رن','بطّيخة'],events:['فعاليات القاهرة','حفلات مصر','معارض مصر']};
    const TAB_SUGGESTION_LABELS={web:'اقتراح عام',images:'صور',videos:'فيديوهات',news:'أخبار',games:'ترفيه',events:'فعاليات'};
    function readLocal(key,fallback){try{const value=JSON.parse(localStorage.getItem(key)||'null');return value??fallback;}catch{return fallback;}}
    function writeLocal(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
    function getLastTab(){return DEFAULT_SEARCH_TYPE;}
    function rememberTab(){try{localStorage.removeItem(SEARCH_TAB_KEY);}catch{}}
    function rememberSearch(query,type){const clean=String(query||'').trim();if(!clean)return;const history=readLocal(SEARCH_HISTORY_KEY,[]).filter(x=>x&&x.query!==clean);history.unshift({query:clean,type:type||DEFAULT_SEARCH_TYPE,at:Date.now()});writeLocal(SEARCH_HISTORY_KEY,history.slice(0,12));const counts=readLocal(SEARCH_COUNT_KEY,{});counts[clean]=(Number(counts[clean])||0)+1;writeLocal(SEARCH_COUNT_KEY,counts);rememberTab(type||DEFAULT_SEARCH_TYPE);}
    function saveScroll(){try{const key=location.pathname+location.search;const positions=readLocal(SEARCH_SCROLL_KEY,{});positions[key]=window.scrollY||0;writeLocal(SEARCH_SCROLL_KEY,positions);}catch{}}
    function restoreScroll(){try{const key=location.pathname+location.search;const positions=readLocal(SEARCH_SCROLL_KEY,{});const y=Number(positions[key]||0);if(y>0)setTimeout(()=>window.scrollTo({top:y,behavior:'instant'}),120);}catch{}}
    window.addEventListener('pagehide',saveScroll);window.addEventListener('beforeunload',saveScroll);
    function levenshtein(a,b){if(a===b)return 0;if(!a)return b.length;if(!b)return a.length;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){const next=[i+1];for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,prev[j+1]+1,prev[j]+(a[i]===b[j]?0:1)));prev=next;}return prev[b.length];}
    function suggestionPool(type){const tabType=type||getLastTab();const counts=readLocal(SEARCH_COUNT_KEY,{});const history=readLocal(SEARCH_HISTORY_KEY,[]).filter(x=>x?.query);const tabItems=(TAB_SUGGESTIONS[tabType]||[]).map(text=>({text,kind:TAB_SUGGESTION_LABELS[tabType]||'اقتراح'}));const popular=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([text])=>({text,kind:'الأكثر بحثًا'}));const base=suggestionRecords.slice(0,18).map(x=>({text:x.text,kind:'شائع'}));return [...history.map(x=>({text:x.query,kind:'بحث سابق'})),...tabItems,...popular,...base];}

    const SEARCH_TYPES={all:'الجميع',web:'الويب',images:'الصور',videos:'الفيديو',news:'الأخبار',games:'الألعاب'};
    const SEARCH_MODES={all:{label:'الجميع',short:'',ico:'▦'},web:{label:'الويب',short:'',ico:'🔎'},videos:{label:'بحث فيديو',short:'فيديو',ico:'▶'},images:{label:'بحث صور',short:'صور',ico:'🖼'},answers:{label:'إجابات AI',short:'AI',ico:'✨'}};
    const TAB_PAGES={all:'/all',web:'/web',answers:'/ai',images:'/images',videos:'/videos',news:'/news',games:'/games',events:'/events'};function tabPagePath(type){return TAB_PAGES[type]||'/results';}
    const DEFAULT_SEARCH_TYPE='all';
    const TAB_ICONS={all:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"></rect><rect x="13" y="3" width="8" height="8" rx="2"></rect><rect x="3" y="13" width="8" height="8" rx="2"></rect><rect x="13" y="13" width="8" height="8" rx="2"></rect></svg>',web:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 5 5"></path></svg>',answers:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"></path><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"></path></svg>',images:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"></rect><circle cx="8.5" cy="9" r="1.5"></circle><path d="m4 17 5-5 3.5 3 2.5-2.5 5 4.5"></path></svg>',videos:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"></rect><path d="m10 9 5 3-5 3V9Z"></path></svg>',news:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v13H7a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2Z"></path><path d="M8 8h9M8 12h9M8 16h5"></path></svg>',games:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="4"></rect><path d="M7 10v4M5 12h4"></path><circle cx="15.5" cy="10.5" r="1"></circle><circle cx="18" cy="13" r="1"></circle></svg>',local:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"></path><circle cx="12" cy="10" r="2.5"></circle></svg>',events:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="2"></rect><path d="M8 3v4M16 3v4M4 10h16M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"></path></svg>'};
    function searchBox(value='',id='homeSearch',type=DEFAULT_SEARCH_TYPE) { const tabs=Object.entries(SEARCH_TYPES).map(([key,label])=>`<span class="search-tab ${key===type?'active':''}" ${key===type?'aria-current="page"':''} data-search-type="${key}" role="tab" tabindex="0" title="${label}" aria-label="${label}"><span class="tab-icon">${TAB_ICONS[key]||''}</span><span class="tab-label">${label}</span></span>`).join(''); const mode=SEARCH_MODES[type]||SEARCH_MODES.all; const modeItems=Object.entries(SEARCH_MODES).map(([k,info])=>`<button type="button" class="search-mode-item ${k===type?'active':''}" data-mode-pick="${k}" role="menuitemradio" aria-checked="${k===type?'true':'false'}"><span class="mode-ico" aria-hidden="true">${info.ico}</span><span>${esc(info.label)}</span></button>`).join(''); return `<div class="search-wrap" data-search-type="${type}"><form class="search-form" data-form="search" aria-label="البحث في بردي"><div class="search-mode-wrap"><button class="search-mode-btn ${mode.short?'has-mode':''}" type="button" data-mode-toggle aria-haspopup="menu" aria-expanded="false" aria-label="اختيار نوع البحث" title="اختيار نوع البحث"><span class="search-mode-plus" aria-hidden="true">+</span><span class="search-mode-pill" data-mode-pill ${mode.short?'':'hidden'}>${esc(mode.short)}</span></button><div class="search-mode-menu" data-mode-menu role="menu" hidden>${modeItems}</div></div><input id="${id}" data-search-input value="${esc(value)}" placeholder="ابحث في مصر" autocomplete="search" maxlength="500" inputmode="search"/><button class="voice-search-button" type="button" data-voice-search aria-label="بدء البحث بالصوت" title="بحث بالصوت" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"></rect><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8"></path></svg></button><button class="search-submit" type="submit" aria-label="تنفيذ البحث" title="بحث"><svg class="search-flag-lens" viewBox="0 0 28 28" aria-hidden="true"><g style="clip-path:circle(7.5px at 12px 12px)"><rect x="4" y="4" width="16" height="5.4" fill="#ce1126"/><rect x="4" y="9.4" width="16" height="5.2" fill="#ffffff"/><rect x="4" y="14.6" width="16" height="5.4" fill="#111111"/><circle cx="12" cy="12" r="1.35" fill="#c09300"/></g><circle cx="12" cy="12" r="7.5" fill="none" stroke="#087f5b" stroke-width="2.2"/><path d="M17.5 17.5L23.5 23.5" stroke="#087f5b" stroke-width="2.8" stroke-linecap="round"/></svg></button></form><p class="voice-search-status" data-voice-status role="status" aria-live="polite" hidden></p><nav class="search-tabs" aria-label="تصنيفات البحث" role="tablist">${tabs}</nav><div class="suggestions" data-suggestions hidden></div></div>`; }
    function home(){document.querySelector('.top').style.display='flex';document.querySelector('footer').style.display='flex';document.getElementById('app').innerHTML=`<section class="home"><div class="home-brand"><img class="logo-image" src="/assets/bardy-logo.webp" alt="بردي"></div>${searchBox()} </section>`;bindSearch();}
    function renderSuggestions(box,input){const q=normalizeArabic(input.value),type=input.closest('.search-wrap')?.dataset.searchType||getLastTab(),pool=suggestionPool(type),seen=new Set(),ranked=[];for(const candidate of pool){const text=String(candidate.text||'').trim(),normalized=normalizeArabic(text);if(!text||seen.has(normalized))continue;seen.add(normalized);let score=0;if(!q){score=candidate.kind==='بحث سابق'?500:candidate.kind==='الأكثر بحثًا'?400:candidate.kind===TAB_SUGGESTION_LABELS[type]?300:200;}else{const exact=normalized===q,phrase=normalized.startsWith(q),word=normalized.split(' ').some(part=>part.startsWith(q)),inside=normalized.includes(q),distance=levenshtein(q,normalized.slice(0,Math.max(q.length,normalized.length)));score=exact?600:phrase?500:word?380:inside?260:(distance<=2?180:0);}if(score>0)ranked.push({text,kind:candidate.kind,score});}const list=ranked.sort((a,b)=>b.score-a.score||a.text.localeCompare(b.text,'ar')).slice(0,7);box.innerHTML=list.map((item,i)=>'<button class="suggestion" type="button" data-index="'+i+'" data-suggest="'+esc(item.text)+'" aria-label="بحث عن '+esc(item.text)+'" aria-selected="false" tabindex="-1">'+icon+'<span>'+esc(item.text)+'</span><small>'+esc(item.kind)+'</small></button>').join('');box.dataset.active='-1';box.hidden=!list.length;box.querySelectorAll('[data-suggest]').forEach(b=>b.addEventListener('mousedown',e=>{e.preventDefault();selectSuggestion(input,box,b);}));}
    function renderPagination(data,type=''){const nav=document.querySelector('.pagination');if(!nav)return;if(type==='events'){nav.hidden=true;nav.innerHTML='';return;}const page=Math.max(1,Number(data.page||1)),pageSize=Math.max(1,Number(data.page_size||data.items?.length||10)),total=Number(data.total_pages||0)||Math.ceil(Number(data.total||0)/pageSize),inferredMore=type!=='images'&&(total>page||page===1&&Number(data.count||data.items?.length||0)>=pageSize),hasMore=Boolean(data.has_more)||inferredMore;if(page<=1&&!hasMore){nav.hidden=true;nav.innerHTML='';return;}nav.hidden=false;nav.innerHTML='<button class="page-btn" type="button" data-page="'+(page-1)+'" '+(page<=1?'disabled':'')+'>‹</button><span class="pagination-brand">'+(total?`${page} / ${total}`:page)+'</span><button class="page-btn" type="button" data-page="'+(page+1)+'" '+(!hasMore?'disabled':'')+'>›</button>';nav.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{const next=Number(b.dataset.page);if(next>0&&(next<page||hasMore)){const params=new URLSearchParams(location.search);params.set('page',String(next));location.href=location.pathname+'?'+params.toString();}}));}
    function renderNewsFilters(data){
      const box=document.getElementById('newsFilters');if(!box)return;
      const params=new URLSearchParams(location.search),category=params.get('category')||'',source=params.get('source')||'';
      const normalizeOptions=(values,kind)=> (Array.isArray(values)?values:[]).map(value=>{
        const id=typeof value==='string'?value.trim():String(kind==='category'?(value?.id||value?.slug||value?.category||value?.name||''):(value?.id||value?.source||'')).trim();
        const name=typeof value==='string'?id:String(kind==='category'?(value?.name||value?.label||value?.title||id):(value?.name||value?.sourceName||value?.source||value?.id||'')).trim();
        return id&&name?{id,name}:null;
      }).filter((item,index,list)=>item&&list.findIndex(other=>other.id===item.id)===index);
      const categories=normalizeOptions(data.categories,'category').sort((a,b)=>a.name.localeCompare(b.name,'ar'));
      const sources=normalizeOptions(data.sources,'source');
      box.innerHTML=`<span class="news-filters-label">تصفية:</span><select class="news-filter" data-news-filter="category" aria-label="تصنيف الخبر"><option value="">كل التصنيفات</option>${categories.map(item=>`<option value="${esc(item.id)}" ${item.id===category?'selected':''}>${esc(item.name)}</option>`).join('')}</select>${sources.length?`<select class="news-filter" data-news-filter="source" aria-label="مصدر الخبر"><option value="">كل المصادر</option>${sources.map(item=>`<option value="${esc(item.id)}" ${item.id===source?'selected':''}>${esc(item.name)}</option>`).join('')}</select>`:''}`;
      box.querySelectorAll('[data-news-filter]').forEach(select=>select.addEventListener('change',()=>{const next=new URLSearchParams(location.search);next.set('page','1');if(select.value)next.set(select.dataset.newsFilter,select.value);else next.delete(select.dataset.newsFilter);location.href=location.pathname+'?'+next.toString();}));
    }
    function selectSuggestion(input,box,button){input.value=button.dataset.suggest;const cur=box.closest('.search-wrap')?.dataset.searchType||DEFAULT_SEARCH_TYPE;const targetType=(cur==='web'||!cur)?DEFAULT_SEARCH_TYPE:cur;rememberSearch(input.value,targetType);box.hidden=true;location.href=tabPagePath(targetType)+'?q='+encodeURIComponent(input.value);}function bindVoiceSearch(form,input){const button=form.querySelector('[data-voice-search]');if(!button||button.dataset.voiceBound==='1')return;button.dataset.voiceBound='1';const status=form.parentElement.querySelector('[data-voice-status]');const setStatus=text=>{if(status){status.textContent=text;status.hidden=!text;}};const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Recognition){button.addEventListener('click',()=>setStatus('البحث الصوتي غير متاح في هذا المتصفح حاليًا.'));return;}const recognition=new Recognition();recognition.lang='ar-EG';recognition.continuous=false;recognition.interimResults=true;let finalTranscript='',active=false,shouldSubmit=false,failed=false;button.addEventListener('click',()=>{if(active){shouldSubmit=true;setStatus('جارٍ إنهاء الاستماع...');try{recognition.stop();}catch{}return;}finalTranscript='';failed=false;shouldSubmit=true;input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));setStatus('جارٍ الاستماع... تحدث الآن.');try{active=true;recognition.start();}catch{active=false;shouldSubmit=false;setStatus('تعذر بدء الاستماع. اسمح باستخدام الميكروفون ثم حاول مرة أخرى.');}});recognition.onstart=()=>{button.classList.add('is-listening');button.setAttribute('aria-pressed','true');button.setAttribute('aria-label','إيقاف الاستماع');button.title='إيقاف الاستماع';};recognition.onresult=event=>{let interim='';for(let i=event.resultIndex;i<event.results.length;i++){const result=event.results[i];if(result.isFinal)finalTranscript+=result[0].transcript;else interim+=result[0].transcript;}input.value=(finalTranscript+' '+interim).replace(/\s+/g,' ').trim();};recognition.onerror=event=>{failed=true;const messages={'not-allowed':'لم يُسمح باستخدام الميكروفون. غيّر إذن الميكروفون من إعدادات المتصفح.','service-not-allowed':'خدمة التعرف على الكلام غير متاحة.','audio-capture':'لم أتمكن من الوصول إلى الميكروفون.','no-speech':'لم أسمع كلامًا واضحًا. حاول مرة أخرى.','network':'تعذر الاتصال بخدمة التعرف على الكلام.','language-not-supported':'التعرف على العربية غير متاح في هذا المتصفح.','aborted':'تم إيقاف الاستماع.'};setStatus(messages[event.error]||'تعذر تحويل الصوت إلى نص. حاول مرة أخرى.');};recognition.onend=()=>{active=false;button.classList.remove('is-listening');button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','بدء البحث بالصوت');button.title='بحث بالصوت';const query=finalTranscript.trim();if(query){input.value=query;input.dispatchEvent(new Event('input',{bubbles:true}));if(shouldSubmit&&!failed){setStatus('تم التعرف على كلامك، جارٍ البحث...');setTimeout(()=>form.requestSubmit(),220);}else if(!failed)setStatus('تم تحويل كلامك إلى نص.');}else if(!failed)setStatus('لم أسمع كلامًا واضحًا. حاول مرة أخرى.');shouldSubmit=false;};}function bindSearch(){document.querySelectorAll('[data-form="search"]').forEach(form=>{if(form.dataset.bound==='1')return;form.dataset.bound='1';const input=form.querySelector('[data-search-input]');const box=form.parentElement.querySelector('[data-suggestions]');bindVoiceSearch(form,input);const modeBtn=form.querySelector('[data-mode-toggle]'),modeMenu=form.querySelector('[data-mode-menu]'),modePill=form.querySelector('[data-mode-pill]');if(modeBtn&&modeMenu){modeBtn.addEventListener('click',e=>{e.stopPropagation();const open=modeMenu.hidden;modeMenu.hidden=!open;modeBtn.setAttribute('aria-expanded',open?'true':'false');});modeMenu.addEventListener('click',e=>{const pick=e.target.closest('[data-mode-pick]');if(!pick)return;const nextType=pick.dataset.modePick,info=SEARCH_MODES[nextType]||SEARCH_MODES.all,wrap=form.closest('.search-wrap');wrap.dataset.searchType=nextType;rememberTab(nextType);if(modePill){modePill.textContent=info.short||'';modePill.hidden=!info.short;modeBtn.classList.toggle('has-mode',Boolean(info.short));}modeMenu.querySelectorAll('[data-mode-pick]').forEach(b=>{const a=b===pick;b.classList.toggle('active',a);b.setAttribute('aria-checked',a?'true':'false');});modeMenu.hidden=true;modeBtn.setAttribute('aria-expanded','false');const q=input.value.trim();if(q)location.href=tabPagePath(nextType)+'?q='+encodeURIComponent(q);else input.focus();});}input.addEventListener('input',()=>renderSuggestions(box,input));input.addEventListener('focus',()=>renderSuggestions(box,input));input.addEventListener('keydown',e=>{const buttons=[...box.querySelectorAll('[data-suggest]')];if(e.key==='Escape'){box.hidden=true;return;}if(!buttons.length||box.hidden)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();let active=Number(box.dataset.active||-1);active=e.key==='ArrowDown'?(active+1)%buttons.length:(active-1+buttons.length)%buttons.length;box.dataset.active=String(active);buttons.forEach((b,i)=>b.setAttribute('aria-selected',String(i===active)));return;}if(e.key==='Enter'){const active=Number(box.dataset.active||-1);if(active>=0&&buttons[active]){e.preventDefault();selectSuggestion(input,box,buttons[active]);}}});input.addEventListener('blur',()=>setTimeout(()=>box.hidden=true,150));form.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();if(q.length>500){input.setCustomValidity('الحد الأقصى للبحث 500 حرف');input.reportValidity();return;}input.setCustomValidity('');if(q){form.dataset.lastQuery=q;rememberSearch(q,form.parentElement.dataset.searchType||DEFAULT_SEARCH_TYPE);const target=tabPagePath(form.parentElement.dataset.searchType||DEFAULT_SEARCH_TYPE)+'?q='+encodeURIComponent(q);if(location.pathname+location.search===target)location.reload();else location.href=target;}});});document.querySelectorAll('.search-tab[data-search-type]').forEach(tab=>{if(tab.dataset.bound==='1')return;tab.dataset.bound='1';const activate=()=>{const wrap=tab.closest('.search-wrap');if(!wrap)return;wrap.dataset.searchType=tab.dataset.searchType;wrap.querySelectorAll('[data-search-type]').forEach(item=>{const active=item===tab;item.classList.toggle('active',active);if(active)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');});const input=wrap.querySelector('[data-search-input]');const q=input?.value.trim()||'';rememberTab(tab.dataset.searchType);if(tab.dataset.searchType==='news'){location.href='/news';}else if(q){const target=tabPagePath(tab.dataset.searchType)+'?q='+encodeURIComponent(q);if(location.pathname+location.search===target)location.reload();else location.href=target;}else if(['all','web','answers','images','videos','news','games','events'].includes(tab.dataset.searchType))location.href=tabPagePath(tab.dataset.searchType);};tab.addEventListener('click',activate);tab.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});});if(!document.body.dataset.outsideSearchBound){document.body.dataset.outsideSearchBound='1';document.addEventListener('mousedown',e=>{if(!e.target.closest('.search-wrap'))document.querySelectorAll('[data-suggestions]').forEach(box=>box.hidden=true);if(!e.target.closest('.search-mode-wrap')){document.querySelectorAll('[data-mode-menu]').forEach(m=>m.hidden=true);document.querySelectorAll('[data-mode-toggle]').forEach(b=>b.setAttribute('aria-expanded','false'));}});}}
    function compactUrl(value){
      try{
        const url=new URL(value);
        const host=url.hostname.replace(/^www\./,'');
        const rawPath=url.pathname.split('/').filter(Boolean)[0]||'';
        let decoded=rawPath;
        try{decoded=decodeURIComponent(rawPath);}catch{}
        const shortPath=decoded.length>30?decoded.slice(0,30)+'…':decoded;
        return shortPath?`${host}/${shortPath}`:host;
      }catch{
        const raw=String(value||'').replace(/^https?:\/\//,'').split(/[/?#]/)[0];
        try{return decodeURIComponent(raw)||'';}catch{return raw||'';}
      }
    }

    function decodeEntities(value){return String(value??'').replace(/&quot;|&#34;|&#x22;/gi,'\"').replace(/&#39;|&#x27;/gi,"'").replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>');}function mediaItem(item,type,query){return {type:item.type||type,title:decodeEntities(item.title||query),url:item.url||item.link||'',description:decodeEntities(item.description||item.snippet||item.summary||item.desc||item.full_description||''),image_url:item.image_url||item.thumbnail||(item.type==='image'?item.url:'')||'',video_url:item.video_url||((item.type==='video'||type==='videos')?item.url:'')||'',source:item.source||'',channel:item.channel||item.channelTitle||item.author||item.source||'',views:item.views??item.view_count??item.viewCount??'',duration:item.duration||'',image_alt:item.image_alt||item.title||query};}
    async function fetchJsonWithRetry(url,options={},attempts=2){const {timeoutMs=12000,signal:providedSignal,...fetchOptions}=options;let lastError;for(let attempt=0;attempt<attempts;attempt++){try{const response=await fetch(url,{...fetchOptions,cache:'default',signal:providedSignal||AbortSignal.timeout(timeoutMs)});let payload=null;try{payload=await response.json();}catch{}if(response.ok)return payload;lastError=Error(payload?.error||`HTTP ${response.status}`);}catch(error){lastError=error;}if(attempt<attempts-1)await new Promise(resolve=>setTimeout(resolve,180));}throw lastError||Error('request failed');}
    async function fetchSearchData(q,page,type){const urlParams=new URLSearchParams(location.search),filters=type==='news'?['category','source'].map(k=>[k,urlParams.get(k)||'']).filter(([,v])=>v):[],filterKey=filters.map(([k,v])=>`${k}:${v}`).join('|'),safeSearch=(window.BardySettings?.isSafeSearch?.()!==false)?'strict':'none',cacheKey=`bardy:v10:result:${type}:${q.trim()}:page:${page}:safe:${safeSearch}:${filterKey}`;let cached=null;try{cached=JSON.parse(sessionStorage.getItem(cacheKey)||'null');}catch{};let data=cached&&Date.now()-cached.savedAt<300000?cached.data:null;if(!data){const endpoint=new URL(`${WORKER}/${encodeURIComponent(type)}`, location.origin);endpoint.searchParams.set('q',q);endpoint.searchParams.set('page',String(page));endpoint.searchParams.set('safesearch',safeSearch);filters.forEach(([k,v])=>endpoint.searchParams.set(k,v));if(type==='news')endpoint.searchParams.set('page_size','30');const timeoutMs=type==='news'?12000:40000;data=await fetchWorkerUrl(endpoint.toString(),{cache:'default',timeoutMs},type==='images'?1:2);if(!data.success){await new Promise(resolve=>setTimeout(resolve,220));data=await fetchWorkerUrl(endpoint.toString(),{cache:'default'},2);}if(!data.success)throw Error(data.error||'search failed');try{sessionStorage.setItem(cacheKey,JSON.stringify({savedAt:Date.now(),data}));}catch{}}return data;}
    function textCard(item,lead=false){const rawTitle=String(item.title||'معلومة بدون عنوان'),title=esc(rawTitle),full=String(item.text||item.description||'لا يوجد وصف متاح.'),limit=500,hasMore=full.length>limit,short=hasMore?full.slice(0,limit).trimEnd()+'…':full,image=item.thumbnail||item.image_url||'',readerButton=hasMore?`<button class="read-more-button" type="button" data-reader-title="${esc(rawTitle)}" data-reader-text="${esc(full)}" data-reader-image="${esc(image)}" data-reader-source="${esc(item.source||'ويكيبيديا')}">${lead?'إكمال القراءة':'قراءة النص كاملًا'}</button>`:'';if(lead)return `<article class="info-lead">${image?`<img referrerpolicy="no-referrer" class="lead-image" src="${esc(image)}" alt="${esc(item.image_alt||item.title||'')}" loading="eager">`:''}<div><h3><a href="${esc(item.url||'#')}" target="_blank" rel="noopener noreferrer">${title}</a></h3><p>${esc(short)}</p>${readerButton}<div class="card-meta">${esc(item.source||'ويكيبيديا')}</div></div></article>`;return `<article class="info-card"><h3><a href="${esc(item.url||'#')}" target="_blank" rel="noopener noreferrer">${title}</a></h3><p>${esc(short)}</p>${readerButton}<div class="card-meta">${esc(item.source||'ويكيبيديا')}</div></article>`;}
    function galleryMarkup(images,title='معرض الصور'){const safeImages=(images||[]).filter(x=>x.image_url||x.url);if(!safeImages.length)return '';const first=safeImages[0],galleryId='gallery-'+Math.random().toString(36).slice(2),serialized=esc(JSON.stringify(safeImages.map(x=>({src:x.image_url||x.url,title:x.title||title,url:x.url||''}))));const thumbs=safeImages.map((item,index)=>`<button class="gallery-thumb ${index===0?'active':''}" type="button" data-gallery-thumb data-index="${index}" aria-label="الصورة ${index+1}"><img referrerpolicy="no-referrer" src="${esc(item.image_url||item.url)}" alt="" loading="lazy"></button>`).join('');return `<section class="result-section"><div class="section-heading"><h2>${esc(title)}</h2></div><div class="media-gallery" data-gallery="${galleryId}" data-gallery-images='${serialized}'><button class="gallery-hero" type="button" data-gallery-open data-index="0"><img referrerpolicy="no-referrer" src="${esc(first.image_url||first.url)}" alt="${esc(first.title||title)}" loading="eager"><span class="gallery-open-label">اضغط للتكبير</span></button><div class="gallery-strip">${thumbs}</div></div></section>`;}
    function imageHost(item){const raw=String(item?.url||item?.source||'');try{return new URL(raw).hostname.replace(/^www\./,'');}catch{return String(item?.source||compactUrl(raw)||'').trim();}}
    function imageGridMarkup(images,title='معرض الصور'){const safeImages=(images||[]).filter(x=>x.image_url||x.url);if(!safeImages.length)return '';const serialized=esc(JSON.stringify(safeImages.map(x=>({src:x.image_url||x.url,title:x.title||title,url:x.url||''}))));const hosts=[...new Set(safeImages.map(imageHost).filter(Boolean))].slice(0,12);const cards=safeImages.map((item,index)=>{const host=imageHost(item);return `<button class="image-grid-card" type="button" data-grid-open data-index="${index}" data-host="${esc(host)}" aria-label="فتح صورة ${esc(item.title||`رقم ${index+1}`)}"><span class="image-grid-media"><img referrerpolicy="no-referrer" src="${esc(item.image_url||item.url)}" alt="${esc(item.title||title)}" loading="lazy" decoding="async" onload="window.bardyImgOrient&&window.bardyImgOrient(this)" onerror="this.onerror=null;(window.bardyImgFail||function(i){i.src='/assets/site-placeholder.svg'})(this)"${index<2?' fetchpriority="high"':''}></span><span class="image-grid-info"><span class="image-grid-title">${esc(item.title||'صورة بدون عنوان')}</span><span class="image-grid-url">${esc(host||'bardy')}</span></span></button>`;}).join('');return `<section class="result-section" data-image-section><div class="image-grid" data-image-grid data-image-grid-images='${serialized}'>${cards}</div></section>`;}
    window.bardyImgOrient=img=>{const card=img.closest('.image-grid-card');if(!card||!img.naturalWidth||!img.naturalHeight)return;const r=img.naturalWidth/img.naturalHeight;card.dataset.orient=r>1.15?'landscape':(r<0.85?'portrait':'square');applyImageFilters(card.closest('[data-image-section]'));};
    function applyImageFilters(sec){if(!sec)return;const activeOrient=sec.querySelector('[data-img-orient].active')?.dataset.imgOrient||'all';const activeHost=sec.querySelector('[data-img-host]')?.value||'all';let shown=0;sec.querySelectorAll('.image-grid-card').forEach(card=>{const okOrient=activeOrient==='all'||card.dataset.orient===activeOrient;const okHost=activeHost==='all'||card.dataset.host===activeHost;const ok=okOrient&&okHost;card.hidden=!ok;if(ok)shown++;});const cnt=sec.querySelector('[data-img-count]');if(cnt)cnt.textContent=`${shown} صورة`;}
    if(!document.body.dataset.imgFilterBound){document.body.dataset.imgFilterBound='1';document.addEventListener('click',e=>{const chip=e.target.closest('[data-img-orient]');if(!chip)return;const sec=chip.closest('[data-image-section]');if(!sec)return;sec.querySelectorAll('[data-img-orient]').forEach(c=>{const on=c===chip;c.classList.toggle('active',on);c.setAttribute('aria-pressed',on?'true':'false');});applyImageFilters(sec);});document.addEventListener('change',e=>{const sel=e.target.closest('[data-img-host]');if(sel)applyImageFilters(sel.closest('[data-image-section]'));});}

    function formatVideoViews(v){
      if(v===null||v===undefined||v==='')return '';
      if(typeof v==='string'&&!/^\d+$/.test(v.trim()))return v.trim();
      const n=Number(v);
      if(!Number.isFinite(n)||n<0)return '';
      if(n>=1000000)return (n/1000000).toFixed(n>=10000000?0:1).replace(/\.0$/,'')+' مليون مشاهدة';
      if(n>=1000)return Math.round(n/1000)+' ألف مشاهدة';
      return n+' مشاهدة';
    }
    function videoMetaLine(item){
      const ch=String(item.channel||item.source||'').trim();
      const vw=formatVideoViews(item.views);
      return [ch,vw].filter(Boolean).join(' · ');
    }
    function youtubeIdFromUrl(raw){
      try{
        const u=new URL(raw);
        const h=u.hostname.replace(/^www\./,'').toLowerCase();
        if(h==='youtu.be')return u.pathname.split('/').filter(Boolean)[0]||'';
        if(h.endsWith('youtube.com')||h.endsWith('youtube-nocookie.com')){
          if(u.searchParams.get('v'))return u.searchParams.get('v');
          const parts=u.pathname.split('/').filter(Boolean);
          if(['embed','shorts','live'].includes(parts[0]))return parts[1]||'';
        }
      }catch{}
      return '';
    }
    function videoCardMarkup(item,index){
      const meta=videoMetaLine(item);
      return `<button class="video-card" type="button" data-video-open="${index}" aria-label="${esc(item.title||'فيديو')}">
        <span class="video-thumb-wrap">
          ${item.image_url?`<img referrerpolicy="no-referrer" class="video-thumb" src="${esc(item.image_url)}" alt="${esc(item.title||'')}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/news-placeholder.svg'">`:'<span class="video-thumb video-thumb-empty">▶</span>'}
          <span class="video-play-badge" aria-hidden="true">▶</span>
          ${item.duration?`<span class="video-duration">${esc(item.duration)}</span>`:''}
        </span>
        <span class="video-card-info">
          <span class="video-card-title">${esc(item.title||'فيديو بدون عنوان')}</span>
          ${meta?`<span class="video-card-meta">${esc(meta)}</span>`:''}
        </span>
      </button>`;
    }
    function videoGridMarkup(items){
      const safe=(items||[]).filter(Boolean);
      if(!safe.length)return '';
      window.__bardyVideoList=safe;
      return `<section class="result-section video-results-section"><div class="video-grid" data-video-grid>${safe.map((item,i)=>videoCardMarkup(item,i)).join('')}</div></section>`;
    }
    function openVideoWatch(index){
      const list=window.__bardyVideoList||[];
      const item=list[index];
      const host=document.getElementById('resultList');
      if(!item||!host)return;
      const pag=document.querySelector('.pagination');
      if(pag)pag.dataset.wasHidden=String(pag.hidden),pag.hidden=true;
      const ytId=youtubeIdFromUrl(item.video_url||item.url||'');
      const playerHtml=ytId
        ? `<iframe class="video-embed-frame" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0" title="${esc(item.title||'مشغل الفيديو')}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`
        : `<div class="video-embed-fallback">${item.image_url?`<img referrerpolicy="no-referrer" src="${esc(item.image_url)}" alt="${esc(item.title||'')}">`:''}<a class="video-external-btn" href="${esc(item.video_url||item.url||'#')}" target="_blank" rel="noopener noreferrer">مشاهدة الفيديو من المصدر ↗</a></div>`;
      const meta=videoMetaLine(item);
      const desc=item.description&&item.description!==item.source?stripMarkdown(item.description):'';
      const others=list.map((v,i)=>({v,i})).filter(x=>x.i!==index);
      const sidebarItems=others.slice(0,10);
      const stripItems=others.slice(10,20).length?others.slice(10,20):others.slice(0,10);
      const gridItems=others.slice(20).length?others.slice(20):others.slice(10,20);
      const sideCard=x=>{const m=videoMetaLine(x.v);return `<button class="video-side-card" type="button" data-video-open="${x.i}"><span class="video-side-thumb">${x.v.image_url?`<img referrerpolicy="no-referrer" src="${esc(x.v.image_url)}" alt="${esc(x.v.title||'')}" loading="lazy" onerror="this.onerror=null;this.src='/assets/news-placeholder.svg'">`:'▶'}${x.v.duration?`<span class="video-duration">${esc(x.v.duration)}</span>`:''}</span><span class="video-side-info"><span class="video-card-title">${esc(x.v.title||'فيديو بدون عنوان')}</span>${m?`<span class="video-card-meta">${esc(m)}</span>`:''}</span></button>`;};
      host.innerHTML=`<section class="video-watch-view">
        <div class="video-watch-topbar"><button class="video-back-btn" type="button" data-video-back>→ العودة للفيديوهات</button></div>
        <div class="video-watch-layout">
          <div class="video-watch-primary">
            <article class="video-watch-card">
              <div class="video-player-box">${playerHtml}</div>
              <div class="video-watch-details">
                <h1 class="video-watch-title">${esc(item.title||'فيديو بدون عنوان')}</h1>
                ${meta?`<div class="video-watch-meta">${esc(meta)}</div>`:''}
                ${desc?`<div class="video-watch-desc-box"><p class="video-watch-desc is-clamped" data-video-desc>${esc(desc)}</p><button class="video-desc-toggle" type="button" data-video-desc-toggle hidden>عرض المزيد</button></div>`:''}
              </div>
            </article>
            ${stripItems.length?`<section class="video-related-section"><h2 class="video-related-heading">فيديوهات مقترحة</h2><div class="video-related-strip">${stripItems.map(x=>videoCardMarkup(x.v,x.i)).join('')}</div></section>`:''}
          </div>
          ${sidebarItems.length?`<aside class="video-watch-sidebar" aria-label="الأكثر صلة"><h2 class="video-related-heading">الأكثر صلة</h2><div class="video-side-list">${sidebarItems.map(sideCard).join('')}</div></aside>`:''}
        </div>
        ${gridItems.length?`<section class="video-related-section"><div class="video-grid">${gridItems.map(x=>videoCardMarkup(x.v,x.i)).join('')}</div></section>`:''}
      </section>`;
      const descEl=host.querySelector('[data-video-desc]');
      const toggleBtn=host.querySelector('[data-video-desc-toggle]');
      if(descEl&&toggleBtn){
        const needsToggle=descEl.scrollHeight>descEl.clientHeight+2||desc.length>150;
        if(needsToggle){
          toggleBtn.hidden=false;
          toggleBtn.addEventListener('click',()=>{
            const clamped=descEl.classList.toggle('is-clamped');
            toggleBtn.textContent=clamped?'عرض المزيد':'عرض أقل';
          });
        }
      }
      host.querySelector('[data-video-back]')?.addEventListener('click',()=>{
        host.innerHTML=videoGridMarkup(list);
        if(pag&&pag.dataset.wasHidden==='false')pag.hidden=false;
        setupVideoInteractions();
        window.scrollTo({top:0,behavior:'smooth'});
      });
      setupVideoInteractions();
      window.scrollTo({top:0,behavior:'smooth'});
    }
    function setupVideoInteractions(){
      document.querySelectorAll('[data-video-open]').forEach(btn=>{
        if(btn.dataset.videoBound==='1')return;
        btn.dataset.videoBound='1';
        btn.addEventListener('click',()=>openVideoWatch(Number(btn.dataset.videoOpen)));
      });
    }
    window.openBardyVideoWatch = openVideoWatch;

    function mediaStack(items,title){if(!items?.length)return '';return `<section class="result-section"><div class="section-heading"><h2>${esc(title)}</h2><span>${items.length} نتائج</span></div><div class="media-stack">${items.map((item,index)=>`<article class="media-card">${item.image_url?`<img referrerpolicy="no-referrer" class="media-thumb" src="${esc(item.image_url)}" alt="${esc(item.title||'')}" loading="lazy" decoding="async"${index<2?' fetchpriority="high"':''}>`:'<div class="media-thumb media-thumb-empty" aria-label="صورة الوسيط غير متاحة"><span>وسيط</span></div>'}<div class="media-copy"><h3><a href="${esc(item.url||item.video_url||'#')}" target="_blank" rel="noopener noreferrer">${esc(item.title||'وسيط بدون عنوان')}</a></h3><p>${esc((item.description&&item.description!==item.source)?stripMarkdown(item.description):'اضغط لفتح المحتوى')}</p>${item.source?`<div class="media-source">${esc(item.source)}</div>`:''}</div></article>`).join('')}</div></section>`;}
    function webStack(items,type){if(!items?.length)return '<div class="empty web-empty"><strong>لم نجد نتائج ويب مطابقة.</strong><span>جرّب كلمة أكثر تحديدًا أو صياغة مختلفة.</span></div>';return `<section class="result-section web-results-section"><div class="web-stack">${items.map(item=>{const host=(()=>{try{return new URL(item.url).hostname.replace(/^www\./,'')}catch{return ''}})(),logo=item.icon_url||item.logo||`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;return `<article class="result"><div class="result-top"><img referrerpolicy="no-referrer" class="result-logo" src="${esc(logo)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='/assets/site-placeholder.svg'"><div class="result-copy"><h2><a href="${esc(item.url||'#')}" target="_blank" rel="noopener noreferrer">${esc(item.title||'نتيجة بدون عنوان')}</a></h2><div class="result-url">${esc(compactUrl(item.url||''))}</div><p>${esc(stripMarkdown(item.description)||'لا يوجد وصف لهذه النتيجة.')}</p><a class="result-open-link" href="${esc(item.url||'#')}" target="_blank" rel="noopener noreferrer">فتح النتيجة ↗</a></div></div></article>`}).join('')}</div></section>`;}
    const NEWS_ARTICLE_STORE_KEY='bardy:news-articles:v1';
    function newsSourceUrl(item){for(const value of [item?.url,item?.link,item?.href,item?.canonical_url,item?.source_url,item?.permalink,item?.original_url]){const raw=String(value||'').trim();if(!raw||raw==='#')continue;try{const url=new URL(raw,location.origin);if(url.protocol==='http:'||url.protocol==='https:')return url.href;}catch{}}return ''; }
    function newsArticleId(item){return String(item?.id||item?.guid||newsSourceUrl(item)||item?.title||'خبر').trim().slice(0,1000)||'خبر';}
    function storeNewsArticles(items){try{const stored=JSON.parse(sessionStorage.getItem(NEWS_ARTICLE_STORE_KEY)||'{}');const articles=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{};for(const item of items){const id=newsArticleId(item);if(!id)continue;delete articles[id];articles[id]={id,title:String(item.title||'خبر بدون عنوان').slice(0,500),text:String(item.full_text||item.fullText||item.text||item.content||item.description||item.summary||'').slice(0,5000),description:String(item.description||item.summary||'').slice(0,5000),category:String(item.category||item.section||'أخبار').slice(0,100),source:String(item.source||item.sourceName||item.publisher||'مصدر الخبر').slice(0,300),sourceName:String(item.sourceName||item.source||item.publisher||'').slice(0,300),publishedAt:String(item.publishedAt||item.published_at||item.date||'').slice(0,100),date:String(item.date||item.publishedAt||item.published_at||'').slice(0,100),image_url:String(item.image_url||item.image||item.thumbnail||'').slice(0,2048),image:String(item.image||item.image_url||item.thumbnail||'').slice(0,2048),image_alt:String(item.image_alt||item.title||'').slice(0,500),url:newsSourceUrl(item).slice(0,3000),link:newsSourceUrl(item).slice(0,3000)};}const currentIds=new Set(items.map(newsArticleId)),storedIds=Object.keys(articles),excess=Math.max(0,storedIds.length-Math.max(80,currentIds.size));for(const oldId of storedIds.filter(id=>!currentIds.has(id)).slice(0,excess))delete articles[oldId];sessionStorage.setItem(NEWS_ARTICLE_STORE_KEY,JSON.stringify(articles));}catch{}}
    function newsArticleHref(item){const clean=(value,limit)=>String(value??'').trim().slice(0,limit);const title=clean(item?.title||'خبر بدون عنوان',150),description=clean(stripMarkdown(item?.description||item?.summary||item?.text||''),180),image=clean(item?.image_url||item?.image||item?.thumbnail||'',600),source=clean(item?.source||item?.sourceName||'',80),url=clean(newsSourceUrl(item),800);const params=new URLSearchParams({id:newsArticleId(item),title,description,image,source,url,back:`${location.pathname}${location.search}`});return `/article?${params.toString()}`;}
    function newsStack(items){if(!items?.length)return '<div class="empty">لم نجد أخبارًا مطابقة. جرّب عبارة أخرى.</div>';storeNewsArticles(items);return `<section class="result-section"><div class="news-stack">${items.map(item=>{const image=item.image_url||item.image||item.thumbnail||'',title=item.title||'خبر بدون عنوان',href=newsArticleHref(item),sourceUrl=newsSourceUrl(item);return `<article class="news-card"><a class="news-card-image-link" href="${esc(href)}" aria-label="قراءة الخبر: ${esc(title)}">${image?`<img referrerpolicy="no-referrer" class="news-card-cover" src="${esc(image)}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/news-placeholder.svg'">`:`<img class="news-card-cover" src="/assets/news-placeholder.svg" alt="صورة خبر مؤقتة" loading="lazy">`}</a><div class="news-card-body"><h3><a href="${esc(href)}">${esc(title)}</a></h3><div class="result-url">${esc(compactUrl(sourceUrl))}</div><p>${esc(stripMarkdown(item.description||item.summary)||'لا يوجد ملخص لهذا الخبر.')}</p><div class="news-card-meta">${esc([item.source||item.sourceName||'مصدر الخبر', String(item.publishedAt||item.date||'').slice(0,10)].filter(Boolean).join(' · '))}</div><a class="news-read-link" href="${esc(href)}">اقرأ الخبر</a></div></article>`}).join('')}</div></section>`;}
    function standardStack(items,type){if(!items?.length)return '<div class="empty">لم نجد نتائج مطابقة. جرّب عبارة أخرى.</div>';return `<section class="result-section"><div class="media-stack">${items.map(item=>`<article class="media-card"><div class="result-logo">${icon}</div><div><h3><a href="${esc(item.url||'#')}" target="_blank" rel="noopener noreferrer">${esc(item.title||'نتيجة بدون عنوان')}</a></h3><div class="result-url">${esc(compactUrl(item.url||''))}</div><p>${esc(stripMarkdown(item.description)||'لا يوجد وصف لهذه النتيجة.')}</p></div></article>`).join('')}</div></section>`;}

    function answerFromData(data){return String(data?.items?.[0]?.text||data?.items?.[0]?.description||data?.answer||'تعذر استخراج إجابة من النموذج.').trim();}
    function answerInlineMd(text,byId){const links=[];const safeHref=u=>{try{const x=new URL(u);return /^https?:$/.test(x.protocol)?x.href:'';}catch{return '';}};const stash=(label,u)=>{const href=safeHref(u);if(!href)return esc(label);let host='';try{host=new URL(href).hostname.replace(/^www\./,'');}catch{}const cleanLabel=String(label||'').trim(),isDomain=/^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(cleanLabel);links.push(`<a class="answer-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer"${isDomain?' dir="ltr"':''}>${esc(cleanLabel||host)}</a>`);return `\u0000${links.length-1}\u0000`;};let src=String(text||'').replace(/(\[((?:[^\[\]]|\[[^\]]*\])+)\]\(\s*<?((?:[^\s()<>]|\([^\s()<>]*\))+)>?(?:\s+["“][^"”]*["”])?\s*\))(?:\s*\[(?:[^\[\]]|\[[^\]]*\])+\]\(\s*<?\3>?\s*\))+/g,'$1').replace(/\[((?:[^\[\]]|\[[^\]]*\])+)\]\(\s*<?((?:[^\s()<>]|\([^\s()<>]*\))+)>?(?:\s+["“][^"”]*["”])?\s*\)/g,(m,label,u)=>stash(label.replace(/\*\*|__|`/g,''),u)).replace(/\[([^\]]+)\]\((?!\s*<?https?:\/\/)[^)]*\)/g,'$1').replace(/(^|[\s(،:])(https?:\/\/[^\s)<>،]+[^\s)<>،.,;:!؟])/g,(m,pre,u)=>pre+stash(u.replace(/^https?:\/\/(www\.)?/i,'').replace(/\/$/,''),u));return esc(src).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>').replace(/\[(\d{1,2})\]/g,(mark,n)=>{const s=byId.get(String(Number(n)));const url=String(s?.url||'');if(!/^https?:\/\//i.test(url))return '';let host='';try{host=new URL(url).hostname.replace(/^www\./,'');}catch{return '';}return `<a class="answer-cite" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.title||host)}">${esc(host)}</a>`;}).replace(/\u0000(\d+)\u0000/g,(m,i)=>links[Number(i)]||'');}
    function answerMarkup(value,sources=[]){const byId=new Map((Array.isArray(sources)?sources:[]).map((s,i)=>[String(s?.id||i+1),s]));const lines=String(value||'').replace(/\r\n?/g,'\n').replace(/\]\s*\n\s*\(/g,'](').replace(/\(\s*\n\s*(https?:)/g,'($1').replace(/\[([^\]\n]{1,200})\n([^\]\n]{1,200})\]\(/g,'[$1 $2](').split('\n');const out=[];let listType='';const closeList=()=>{if(listType){out.push(listType==='ol'?'</ol>':'</ul>');listType='';}};for(const raw of lines){const line=raw.trim();if(!line){closeList();continue;}const hMatch=line.match(/^#{1,4}\s+(.+)$/);if(hMatch){closeList();out.push(`<h3 class="answer-md-h">${answerInlineMd(hMatch[1],byId)}</h3>`);continue;}const ulMatch=line.match(/^[-*•]\s+(.+)$/);if(ulMatch){if(listType!=='ul'){closeList();listType='ul';out.push('<ul class="answer-md-list">');}out.push(`<li>${answerInlineMd(ulMatch[1],byId)}</li>`);continue;}const olMatch=line.match(/^\d+[.)]\s+(.+)$/);if(olMatch){if(listType!=='ol'){closeList();listType='ol';out.push('<ol class="answer-md-list">');}out.push(`<li>${answerInlineMd(olMatch[1],byId)}</li>`);continue;}closeList();out.push(`<p>${answerInlineMd(line,byId)}</p>`);}closeList();return out.join('');}
    function shortSourceTitle(source){const raw=String(source?.title||sourceHost(source?.url)||'مصدر').trim();const words=raw.split(/\s+/).filter(Boolean);return words.slice(0,3).join(' ')+(words.length>3?'…':'');}
    function sourceHost(url){try{return new URL(String(url||'')).hostname.replace(/^www\./,'');}catch{return '';}}
    function answerSourcesMarkup(data){const allSources=Array.isArray(data?.sources)?data.sources:[];if(!allSources.length)return '';const sources=allSources.slice(0,5);const desktopItems=sources.map((source)=>{const host=sourceHost(source.url),iconUrl=host?`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`:'/assets/site-placeholder.svg',label=esc(source.title||host||'مصدر موثوق'),sub=esc(host||'مصدر خارجي');return `<li><img class="answer-source-ico" src="${esc(iconUrl)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='/assets/site-placeholder.svg'"><div>${source.url?`<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${label}</a>`:`<span class="answer-source-title">${label}</span>`}<span>${sub}</span></div></li>`;}).join('');const mobileChips=sources.map(source=>{const host=sourceHost(source.url),iconUrl=host?`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`:'/assets/site-placeholder.svg',shortLabel=esc(shortSourceTitle(source));return source.url?`<a class="answer-source-chip" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer" title="${esc(source.title||shortLabel)}"><img src="${esc(iconUrl)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='/assets/site-placeholder.svg'"><span>${shortLabel}</span></a>`:`<span class="answer-source-chip"><img src="${esc(iconUrl)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='/assets/site-placeholder.svg'"><span>${shortLabel}</span></span>`;}).join('');return `<aside class="answer-sources" aria-label="مصادر الإجابة"><div class="answer-sources-head"><h2>المصادر</h2><span>${sources.length}</span></div><ol class="answer-sources-desktop">${desktopItems}</ol><div class="answer-sources-mobile">${mobileChips}</div></aside>`;}
    function renderAnswerCard(data,q,overview=false){const answer=answerFromData(data),sources=Array.isArray(data?.sources)?data.sources:[],displayAnswer=answer.replace(/\s*\[(\d+)\]/g,(mark,index)=>sources.some((s,i)=>String(s?.id||i+1)===String(Number(index)))?mark:''),uncertain=data?.status==='insufficient_sources'||/لا أستطيع تأكيد|لا يمكن الإجابة|غير متأكد|لا توجد معلومات/.test(answer),kicker=overview?'نظرة سريعة':(uncertain?'تحتاج لمراجعة':'إجابة بالذكاء الاصطناعي'),sourcesHtml=(overview&&!sources.length)?'':answerSourcesMarkup(data),hasSources=Boolean(sourcesHtml);return `<article class="answer-card answer-unified ${hasSources?'has-sources':''} ${uncertain?'answer-card-uncertain':''} ${overview?'web-answer-overview':''}" aria-label="إجابة Bardy AI"><div class="answer-unified-grid"><div class="answer-main-col"><header class="answer-card-head"><div class="answer-card-brand"><span class="answer-card-mark" aria-hidden="true">✦</span><div><span class="answer-card-kicker">${kicker}</span><h2>Bardy AI</h2></div></div>${uncertain?'<span class="answer-card-source">راجع المصادر</span>':''}</header><div class="answer-card-body is-clamped" data-answer-body>${answerMarkup(displayAnswer,sources)}</div><button type="button" class="answer-expand-btn" data-answer-expand hidden>عرض المزيد</button></div>${sourcesHtml}</div></article>`;}
    function syncAnswerExpanders(){requestAnimationFrame(()=>{document.querySelectorAll('[data-answer-body]').forEach(body=>{const btn=body.parentElement?.querySelector('[data-answer-expand]');if(!btn)return;if(body.classList.contains('is-expanded')){btn.hidden=false;return;}btn.hidden=!(body.scrollHeight>body.clientHeight+6);});});}
    if(!document.body.dataset.answerExpandBound){document.body.dataset.answerExpandBound='1';document.addEventListener('click',e=>{const btn=e.target.closest('[data-answer-expand]');if(!btn)return;const body=btn.parentElement?.querySelector('[data-answer-body]');if(!body)return;const expanded=body.classList.toggle('is-expanded');body.classList.toggle('is-clamped',!expanded);btn.textContent=expanded?'عرض أقل':'عرض المزيد';});}
    function answerLoadingCard(q){return `<article class="answer-card answer-card-loading" aria-live="polite"><header class="answer-card-head"><div class="answer-card-brand"><span class="answer-card-mark" aria-hidden="true">✦</span><div><span class="answer-card-kicker">جارٍ تجهيز الإجابة</span><h1>Bardy AI</h1></div></div><span class="answer-card-source">نبحث في المصادر</span></header><div class="answer-card-question"><span>سؤالك</span><strong>${esc(q||'سؤالك')}</strong></div><div class="answer-loading-line">نحلل المصادر ونرتب إجابة واضحة لك…</div><div class="answer-loading-bar"></div></article>`;}
    function imageLoadingCard(){return `<section class="image-loading-card" aria-live="polite"><div class="image-loading-icon">▧</div><h2>جارٍ تحميل الصور</h2><p>نبحث عن صور مناسبة ونجهّزها للعرض والتكبير…</p><div class="answer-loading-bar"></div></section>`;}
    function imageErrorCard(q){return `<section class="image-loading-card image-error-card" role="alert"><div class="image-loading-icon">!</div><h2>تعذر تحميل الصور</h2><p>${esc(q||'حاول البحث بكلمة أخرى')}</p><button class="answer-retry image-retry" type="button">إعادة المحاولة</button></section>`;}
    function webLoadingCard(){return `<section class="web-loading-card" aria-live="polite"><div class="web-loading-icon">⌕</div><h2>جارٍ البحث في الويب</h2><p>نرتّب أفضل النتائج ونجهّز الروابط لك…</p><div class="answer-loading-bar"></div></section>`;}
    const SEARCH_QUERY_MAX=350;
    function queryTooLongCard(q,max=SEARCH_QUERY_MAX){return `<section class="web-loading-card web-error-card" role="alert"><div class="web-loading-icon">!</div><h2>كلمة البحث طويلة</h2><p>اختصر عبارة البحث إلى ${max} حرفًا أو أقل (الحالية ${String(q||'').length} حرفًا) ثم أعد المحاولة.</p></section>`;}
    function webErrorCard(q){return `<section class="web-loading-card web-error-card" role="alert"><div class="web-loading-icon">!</div><h2>تعذر تحميل نتائج الويب</h2><p>${esc(q||'حاول البحث مرة أخرى')}</p><button class="answer-retry web-retry" type="button">إعادة المحاولة</button></section>`;}function genericSearchErrorCard(q){return `<section class="image-loading-card image-error-card" role="alert"><div class="image-loading-icon">!</div><h2>تعذر تحميل النتائج</h2><p>${esc(q||'تحقق من الاتصال ثم حاول مرة أخرى')}</p><button class="answer-retry" type="button">إعادة المحاولة</button></section>`;}
    function answerErrorCard(q){return `<article class="answer-card answer-card-error" role="alert"><header class="answer-card-head"><div><span class="answer-card-kicker">تعذر إكمال البحث</span><h1>Bardy AI</h1></div></header><div class="answer-card-question">${esc(q||'سؤالك')}</div><div class="answer-card-body">حدث خطأ مؤقت أثناء جلب المصادر. نتائج الصور والويب لا تتأثر بهذا الخطأ.</div><button class="answer-retry" type="button">إعادة المحاولة</button></article>`;}
    function webLanding(){return `<section class="web-closed" aria-labelledby="webClosedTitle"><div class="web-closed-mark" aria-hidden="true">✦</div><h1 id="webClosedTitle">قريبًا... اكتمال الرؤية</h1><p>نحن على وشك الانتهاء من تطوير فهرس الويب في بردي. نطمح لتوفير كل الخدمات في مكان واحد، مع تجربة بحث واضحة ومفيدة تناسب المستخدم المصري.</p><p class="web-closed-note">سنقدم نتائج من مواقع تقدم محتوى نظيفًا، قليل الإعلانات قدر الإمكان، ومتاحًا مجانًا بدون اشتراكات، مع الحرص على توفير أفضل خدمة ممكنة.</p><ul class="web-closed-points"><li>محتوى نظيف</li><li>مجاني بدون اشتراكات</li><li>أقل قدر من الإعلانات</li><li>خدمة أفضل للمستخدم</li></ul></section>`;}

    /* ===== الأحداث: عرض هادئ (قائمة بسيطة + اختيار التقويم فقط) ===== */
    const EV_GROUPS={today:'اليوم',month:'خلال 30 يومًا',quarter:'خلال 3 شهور',later:'لاحقًا',var:'مواعيد متغيرة'};
    function evGroupKey(n){if(typeof n!=='number')return 'var';if(n<=0)return 'today';if(n<=30)return 'month';if(n<=90)return 'quarter';return 'later';}
    function evCountdown(item,past){const n=past?item?.days_since:item?.days_until;if(typeof n!=='number')return past?'':'موعد متغير';if(past)return n<=1?'أمس':n===2?'منذ يومين':n<=10?`منذ ${n} أيام`:`منذ ${n} يومًا`;if(n===0)return 'اليوم';if(n===1)return 'غدًا';if(n===2)return 'بعد يومين';if(n<=10)return `بعد ${n} أيام`;return `بعد ${n} يومًا`;}
    function evFmt(ms){try{return new Intl.DateTimeFormat('ar-EG-u-nu-latn',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(ms));}catch{return '';}}
    function evGregorian(item,past){if(!item?.next_date)return '';let t=new Date(item.next_date+'T12:00:00Z').getTime();if(past){if(typeof item.days_until!=='number'||typeof item.days_since!=='number')return '';t-=(item.days_until+item.days_since)*86400000;}return evFmt(t);}
    const EV_CITIES=[
      {name:'القاهرة',lat:30.0444,lng:31.2357},
      {name:'الإسكندرية',lat:31.2001,lng:29.9187},
      {name:'الجيزة',lat:30.0131,lng:31.2089},
      {name:'الزقازيق',lat:30.5877,lng:31.5020},
      {name:'المنصورة',lat:31.0409,lng:31.3785},
      {name:'طنطا',lat:30.7865,lng:31.0004},
      {name:'بورسعيد',lat:31.2653,lng:32.3019},
      {name:'الإسماعيلية',lat:30.5965,lng:32.2715},
      {name:'السويس',lat:29.9668,lng:32.5498},
      {name:'أسيوط',lat:27.1783,lng:31.1859},
      {name:'الأقصر',lat:25.6872,lng:32.6396},
      {name:'أسوان',lat:24.0889,lng:32.8998}
    ];
    function evHasSavedCity(){try{const saved=localStorage.getItem('bardy_ev_city_v1');return Boolean(saved&&EV_CITIES.some(c=>c.name===saved));}catch{return false;}}
    function evGetCity(){try{const saved=localStorage.getItem('bardy_ev_city_v1');if(saved&&EV_CITIES.some(c=>c.name===saved))return saved;}catch{}return 'القاهرة';}
    function evClosestCity(lat,lng){let best=EV_CITIES[0],minD=Infinity;for(const c of EV_CITIES){const d=(c.lat-lat)**2+(c.lng-lng)**2;if(d<minD){minD=d;best=c;}}return best.name;}
    let evGeoTried=false;
    function evDetectCityOnce(root){
      if(evGeoTried||evHasSavedCity())return;
      evGeoTried=true;
      fetch('https://get.geojs.io/v1/ip/geo.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(geo=>{
        if(!geo)return;
        const lat=Number(geo.latitude),lng=Number(geo.longitude);
        const inEgypt=String(geo.country_code||'').toUpperCase()==='EG'||(lat>=22&&lat<=32&&lng>=24&&lng<=37);
        const detected=inEgypt&&Number.isFinite(lat)&&Number.isFinite(lng)?evClosestCity(lat,lng):'القاهرة';
        evSaveCity(detected);
        const sel=root?.querySelector('[data-ev-city]');
        if(sel&&sel.value!==detected){sel.value=detected;sel.dispatchEvent(new Event('change',{bubbles:true}));}
      }).catch(()=>{});
    }
    function evSaveCity(name){try{localStorage.setItem('bardy_ev_city_v1',name);}catch{}}
    function evCairoOffsetHours(date){
      try{
        const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Cairo',timeZoneName:'shortOffset'}).formatToParts(date);
        const tz=parts.find(p=>p.type==='timeZoneName')?.value||'GMT+2';
        const m=tz.match(/GMT([+-]\d+)/);
        return m?Number(m[1]):2;
      }catch{return 2;}
    }
    function calcEgyptPrayerTimes(date,lat,lng){
      const d=new Date(date.getTime());
      const tz=evCairoOffsetHours(d);
      const y=d.getFullYear(),m=d.getMonth()+1,day=d.getDate();
      let yy=y,mm=m;if(mm<=2){yy-=1;mm+=12;}
      const A=Math.floor(yy/100),B=2-A+Math.floor(A/4);
      const jd=Math.floor(365.25*(yy+4716))+Math.floor(30.6001*(mm+1))+day+B-1524.5;
      const D=jd-2451545.0;
      const rad=Math.PI/180,deg=180/Math.PI;
      const g=(357.529+0.98560028*D)%360;
      const q=(280.459+0.98564736*D)%360;
      const L=(q+1.915*Math.sin(g*rad)+0.020*Math.sin(2*g*rad))%360;
      const e=23.439-0.00000036*D;
      const RA=Math.atan2(Math.cos(e*rad)*Math.sin(L*rad),Math.cos(L*rad))*deg/15;
      const eqt=(q/15)-((RA%24+24)%24);
      const eqtFix=eqt>12?eqt-24:eqt<-12?eqt+24:eqt;
      const decl=Math.asin(Math.sin(e*rad)*Math.sin(L*rad))*deg;
      const noon=12+tz-lng/15-eqtFix;
      const hourAngle=angle=>{
        const cosH=(Math.sin(angle*rad)-Math.sin(lat*rad)*Math.sin(decl*rad))/(Math.cos(lat*rad)*Math.cos(decl*rad));
        if(cosH>1||cosH<-1)return 0;
        return Math.acos(cosH)*deg/15;
      };
      const asrAngle=Math.atan(1/(1+Math.tan(Math.abs(lat-decl)*rad)))*deg;
      const times=[
        {key:'fajr',name:'الفجر',h:noon-hourAngle(-19.5)},
        {key:'sunrise',name:'الشروق',h:noon-hourAngle(-0.833)},
        {key:'dhuhr',name:'الظهر',h:noon+1/60},
        {key:'asr',name:'العصر',h:noon+hourAngle(asrAngle)},
        {key:'maghrib',name:'المغرب',h:noon+hourAngle(-0.833)},
        {key:'isha',name:'العشاء',h:noon+hourAngle(-17.5)}
      ];
      return times.map(t=>{
        const totalMin=Math.round(((t.h%24)+24)%24*60);
        const hh=Math.floor(totalMin/60)%24,mm2=totalMin%60;
        const h12=hh%12||12,ampm=hh>=12?'م':'ص';
        return {...t,minutes:totalMin,label:`${h12}:${String(mm2).padStart(2,'0')} ${ampm}`};
      });
    }
    function evParseTimeStr(raw,key){
      const s=String(raw||'').trim();
      const m=s.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM|ص|م)?/i);
      if(!m)return null;
      let hh=Number(m[1]),mm=Number(m[2]);
      const mer=(m[3]||'').toUpperCase();
      if((mer==='PM'||mer==='م')&&hh<12)hh+=12;
      else if((mer==='AM'||mer==='ص')&&hh===12)hh=0;
      else if(!mer&&['asr','maghrib','isha'].includes(key)&&hh<12)hh+=12;
      else if(!mer&&key==='dhuhr'&&hh<10)hh+=12;
      const h12=hh%12||12,ampm=hh>=12?'م':'ص';
      return {minutes:hh*60+mm,label:`${h12}:${String(mm).padStart(2,'0')} ${ampm}`};
    }
    function evPrayerBlock(cityName,apiData=null){
      const city=EV_CITIES.find(c=>c.name===cityName)||EV_CITIES[0];
      const now=new Date();
      const cairoNow=new Date(now.toLocaleString('en-US',{timeZone:'Africa/Cairo'}));
      const nowMin=cairoNow.getHours()*60+cairoNow.getMinutes();
      let list=calcEgyptPrayerTimes(cairoNow,city.lat,city.lng);
      let isOfficial=false;
      if(apiData?.success&&apiData?.timings){
        const keys=[['fajr','الفجر'],['sunrise','الشروق'],['dhuhr','الظهر'],['asr','العصر'],['maghrib','المغرب'],['isha','العشاء']];
        const parsed=keys.map(([k,name],idx)=>{const p=evParseTimeStr(apiData.timings[k],k);return p?{key:k,name,...p}:list[idx];});
        if(parsed.filter(Boolean).length===6){list=parsed;isOfficial=true;}
      }
      let next=list.find(p=>p.minutes>nowMin);
      let diffMin=next?next.minutes-nowMin:(24*60-nowMin+list[0].minutes);
      if(!next)next=list[0];
      const dh=Math.floor(diffMin/60),dm=diffMin%60;
      const rem=dh>0?`بعد ${dh} س و ${dm} د`:`بعد ${dm} دقيقة`;
      const srcNote=isOfficial?' · أوقاف مصر':'';
      return `<section class="ev-prayer-card" data-ev-prayer aria-label="مواقيت الصلاة">
        <div class="ev-prayer-head">
          <div><span class="ev-card-kicker">مواقيت الصلاة اليوم · ${esc(city.name)}${srcNote}</span><h2>الصلاة القادمة: ${esc(next.name)} (${esc(rem)})</h2></div>
          <span class="ev-prayer-next-time">${esc(next.label)}</span>
        </div>
        <div class="ev-prayer-grid">${list.map(p=>`<div class="ev-prayer-item${p.key===next.key?' is-next':''}"><span>${esc(p.name)}</span><strong>${esc(p.label)}</strong></div>`).join('')}</div>
      </section>`;
    }
    function evHijri(ms){try{return new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(ms));}catch{return '';}}
    function eventCard(item,past){const title=item?.title||'مناسبة بدون عنوان',dateText=String(item?.date||'موعد غير محدد'),desc=String(item?.description||'').trim(),cal=item?.calendar||'',n=past?item?.days_since:item?.days_until,pill=evCountdown(item,past),cls=past?'':n===0?'is-today':(typeof n==='number'&&n<=7)?'is-soon':'',dm=dateText.match(/^([0-9\u0660-\u0669]{1,2})\s+(.+)$/),dateBlock=dm?`<strong>${esc(dm[1])}</strong><em>${esc(dm[2])}</em>`:`<strong class="is-text">${esc(dateText)}</strong>`,sub=[evGregorian(item,past),cal?cal+(item?.approx?' (تقريبي)':''):''].filter(Boolean).join(' · '),searchText=normalizeArabic(`${title} ${desc} ${dateText} ${cal}`);
      return `<article class="event-card${past?' is-past':''}" data-cal="${esc(cal)}" data-ev-text="${esc(searchText)}"><div class="event-date">${dateBlock}</div><div class="event-copy"><div class="event-head"><h3>${esc(title)}</h3>${pill?`<span class="event-pill ${cls}">${esc(pill)}</span>`:''}</div>${sub?`<div class="event-greg">${esc(sub)}</div>`:''}${desc?`<p class="event-desc">${esc(desc)}</p>${desc.length>110?'<button class="event-more" type="button" aria-expanded="false">المزيد</button>':''}`:''}</div></article>`;}
    function evPulseWeatherHtml(weatherData,cityName){
      const cur=weatherData?.current||weatherData?.weather||weatherData||{};
      const temp=cur.temp_c??cur.temp??cur.temperature;
      const cond=cur.condition||cur.description||cur.text||'';
      if(temp===undefined||temp===null)return `<a class="ev-pulse-card" href="/tools/weather.html"><span class="ev-pulse-kicker">حالة الطقس · ${esc(cityName)}</span><strong>متابعة الطقس اليوم</strong><small>اعرف درجات الحرارة والتوقعات ←</small></a>`;
      return `<a class="ev-pulse-card" href="/tools/weather.html"><span class="ev-pulse-kicker">الطقس الآن · ${esc(cur.city||cityName)}</span><strong>${esc(String(Math.round(Number(temp))))}°م</strong><small>${esc(cond||'تفاصيل الطقس بالساعة ←')}</small></a>`;
    }
    function evPulseCurrHtml(){
      const saved=window.BardyPrices.read();
      const usdSell=saved.fx?.USD;
      const g21Price=saved.gold?.g21?window.BardyPrices.money(saved.gold.g21,0):'';
      if(!usdSell&&!g21Price)return `<a class="ev-pulse-card" href="/tools/currencies.html"><span class="ev-pulse-kicker">العملات والذهب</span><strong>أسعار الصرف اليوم</strong><small>بيانات البنك المركزي المصري ←</small></a>`;
      const mainLine=usdSell?`الدولار ${Number(usdSell).toFixed(2)} ج.م`:`ذهب 21: ${g21Price} ج.م`;
      const subLine=g21Price&&usdSell?`عيار 21 تقديري: ${g21Price} ج.م`:'الدولار من البنك المركزي ←';
      return `<a class="ev-pulse-card" href="/tools/currencies.html"><span class="ev-pulse-kicker">العملات والذهب</span><strong>${esc(mainLine)}</strong><small>${esc(subLine)}</small></a>`;
    }
    function eventsStack(data,q='',extra={}){
      const upcoming=Array.isArray(data?.upcoming)?data.upcoming:[],past=Array.isArray(data?.past)?data.past:[];
      const cityName=extra.city||evGetCity();
      const todayMs=data?.today?new Date(data.today+'T12:00:00Z').getTime():Date.now();
      const todayLabel=evFmt(todayMs),hijriLabel=evHijri(todayMs);
      const dateLine=[todayLabel?`اليوم: ${todayLabel}`:'',hijriLabel?`${hijriLabel}`:''].filter(Boolean).join(' · ');
      const cityOpts=EV_CITIES.map(c=>`<option value="${esc(c.name)}"${c.name===cityName?' selected':''}>${esc(c.name)}</option>`).join('');
      const nearest=upcoming.filter(x=>typeof x?.days_until==='number'&&x.days_until>=0).sort((a,b)=>a.days_until-b.days_until)[0]||upcoming[0];
      const nearestPulse=nearest?`<div class="ev-pulse-card is-holiday"><span class="ev-pulse-kicker">أقرب مناسبة قادمة</span><strong>${esc(nearest.title||'')}</strong><small>${esc(evCountdown(nearest,false)||'')} · ${esc(nearest.date||'')}</small></div>`:`<div class="ev-pulse-card is-holiday"><span class="ev-pulse-kicker">المناسبات المصرية</span><strong>تقويم الإجازات</strong><small>تابع المناسبات الرسمية والدينية</small></div>`;
      const pulseStrip=`<div class="ev-pulse-grid">${evPulseWeatherHtml(extra.weatherData,cityName)}${evPulseCurrHtml(extra.currData)}${nearestPulse}</div>`;
      const prayerHtml=evPrayerBlock(cityName,extra.prayerData);
      const newsItems=(Array.isArray(extra.newsData?.items)?extra.newsData.items:(Array.isArray(extra.newsData?.results)?extra.newsData.results:[])).slice(0,5);
      const newsHtml=newsItems.length?`<section class="ev-news-card" aria-labelledby="evNewsTitle"><div class="ev-news-head"><h2 id="evNewsTitle">أبرز أحداث وأخبار اليوم في مصر</h2><a href="/news">كل الأخبار ←</a></div><div class="ev-news-list">${newsItems.map(n=>{const rawU=String(n.url||n.link||'');const u=/^https?:\/\//i.test(rawU)?rawU:'';const src=n.source||sourceHost(u);const t=n.published_at||n.date||'';return `<a class="ev-news-item" href="${esc(u||'/news')}"${u?' target="_blank" rel="noopener noreferrer"':''}><h3>${esc(n.title||'')}</h3><span>${[src,t].filter(Boolean).map(esc).join(' · ')}</span></a>`;}).join('')}</div></section>`:'';
      const cals=[...new Set([...upcoming,...past].map(x=>x?.calendar).filter(Boolean))],order=['ميلادية','هجرية','قبطية'],calList=order.filter(c=>cals.includes(c)),groups={};
      for(const it of upcoming)(groups[evGroupKey(it?.days_until)]??=[]).push(it);
      const groupHtml=Object.keys(EV_GROUPS).filter(k=>groups[k]?.length).map(k=>`<section class="ev-group" data-ev-section><h2>${EV_GROUPS[k]}</h2>${groups[k].map(i=>eventCard(i,false)).join('')}</section>`).join('');
      const seg=calList.length>1?`<div class="ev-seg" role="group" aria-label="التقويم"><button type="button" data-ev-cal="all" aria-pressed="true">الكل</button>${calList.map(c=>`<button type="button" data-ev-cal="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}</div>`:'';
      const filterBar=`<div class="ev-toolbar">${seg}<div class="ev-filter-wrap"><input class="ev-filter-input" type="search" data-ev-filter value="${esc(q||'')}" placeholder="ابحث في المناسبات والإجازات..." aria-label="بحث في المناسبات" /></div></div>`;
      const pastHtml=past.length?`<details class="ev-past" data-ev-section><summary>مناسبات فاتت مؤخرًا</summary>${past.map(i=>eventCard(i,true)).join('')}</details>`:'';
      const calBody=(upcoming.length||past.length)?`<section class="ev-cal-section" aria-labelledby="evCalTitle"><div class="ev-cal-head"><h2 id="evCalTitle">تقويم الإجازات والمناسبات</h2></div>${filterBar}<div data-ev-body>${groupHtml}${pastHtml}</div><div class="ev-empty" data-ev-empty hidden><p>لا توجد مناسبات مطابقة للبحث أو التقويم المحدد.</p><button type="button" class="ev-reset-btn" data-ev-reset>عرض كل المناسبات</button></div></section>`:'';
      return `<div class="events-stack events-ui" data-events-ui data-cal="all" data-filter="${esc(normalizeArabic(q||''))}"><section class="ev-panel" aria-labelledby="eventsCurrentTitle"><div class="ev-head ev-head-row"><div><h1 id="eventsCurrentTitle">اليوم في مصر والأحداث</h1>${dateLine?`<p class="ev-sub">${esc(dateLine)}</p>`:''}</div><label class="ev-city-pick"><span>المحافظة</span><select data-ev-city aria-label="اختر المحافظة">${cityOpts}</select></label></div>${pulseStrip}${prayerHtml}${newsHtml}${calBody}</section></div>`;
    }
    function evApply(root){if(!root)return;const cal=root.dataset.cal||'all',term=normalizeArabic(root.dataset.filter||'');let shown=0;root.querySelectorAll('.event-card').forEach(c=>{const okCal=cal==='all'||c.dataset.cal===cal,okTerm=!term||(c.dataset.evText||'').includes(term),ok=okCal&&okTerm;c.hidden=!ok;if(ok)shown++;});root.querySelectorAll('[data-ev-section]').forEach(sec=>{sec.hidden=!sec.querySelector('.event-card:not([hidden])');});const empty=root.querySelector('[data-ev-empty]');if(empty)empty.hidden=shown>0;}
    document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ev-cal]');if(b){const root=b.closest('[data-events-ui]');if(!root)return;root.dataset.cal=b.dataset.evCal;b.parentElement.querySelectorAll('[data-ev-cal]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));evApply(root);return;}const rst=e.target.closest?.('[data-ev-reset]');if(rst){const root=rst.closest('[data-events-ui]');if(!root)return;root.dataset.cal='all';root.dataset.filter='';const inp=root.querySelector('[data-ev-filter]');if(inp)inp.value='';root.querySelectorAll('[data-ev-cal]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.evCal==='all')));evApply(root);return;}const more=e.target.closest?.('.event-more');if(more){const open=more.closest('.event-card').classList.toggle('open');more.textContent=open?'أقل':'المزيد';more.setAttribute('aria-expanded',String(open));}});
    document.addEventListener('input',e=>{const inp=e.target.closest?.('[data-ev-filter]');if(!inp)return;const root=inp.closest('[data-events-ui]');if(!root)return;root.dataset.filter=normalizeArabic(inp.value);evApply(root);});
    document.addEventListener('change',e=>{const sel=e.target.closest?.('[data-ev-city]');if(!sel)return;const city=sel.value;evSaveCity(city);const root=sel.closest('[data-events-ui]');const prayerEl=root?.querySelector('[data-ev-prayer]');if(prayerEl){const wrap=document.createElement('div');wrap.innerHTML=evPrayerBlock(city);if(wrap.firstElementChild)prayerEl.replaceWith(wrap.firstElementChild);}const cObj=EV_CITIES.find(x=>x.name===city)||EV_CITIES[0];fetchWorkerUrl(`/api/worker/app/prayer?city=${encodeURIComponent(city)}&lat=${cObj.lat}&lng=${cObj.lng}`,{timeoutMs:6000},0).then(p=>{const curEl=root?.querySelector('[data-ev-prayer]');if(curEl&&p?.success){const w2=document.createElement('div');w2.innerHTML=evPrayerBlock(city,p);if(w2.firstElementChild)curEl.replaceWith(w2.firstElementChild);}}).catch(()=>{});window.BardyPrices.weather(city).then(w=>{const card=root?.querySelector('.ev-pulse-grid > a[href="/tools/weather.html"]');if(card&&w){const wrap=document.createElement('div');wrap.innerHTML=evPulseWeatherHtml(w,city);if(wrap.firstElementChild)card.replaceWith(wrap.firstElementChild);}}).catch(()=>{});});
    function eventsSkeleton(){return `<div class="events-skeleton" aria-live="polite" aria-busy="true"><span class="sr-only">جارٍ تحميل المناسبات</span><div class="sk sk-panel"></div></div>`;}
    function eventsErrorCard(){return `<section class="image-loading-card image-error-card" role="alert"><div class="image-loading-icon">!</div><h2>تعذر تحميل المناسبات</h2><p>تحقق من الاتصال ثم حاول مرة أخرى.</p><button class="answer-retry" type="button">إعادة المحاولة</button></section>`;}


    function detectSmartTool(query){
      const raw=String(query||'').trim(),norm=normalizeArabic(raw);
      if(!norm)return null;
      if(/(ذهب|دهب|عيار)/.test(norm))return 'gold';
      if(/(دولار|يورو|ريال|درهم|عملات|عمله|صرف|usd|eur|sar|gbp)/.test(norm))return 'currencies';
      if(/(طقس|الجو|حاله الجو|درجه الحراره|حراره|ارصاد|مطر)/.test(norm))return 'weather';
      if(/(وقت صلاه|وقت الصلاه|موعد صلاه|موعد الصلاه|مواقيت الصلاه|مواعيد الصلاه|مواقيت صلاه|اذان|صلاه الفجر|صلاه الظهر|صلاه العصر|صلاه المغرب|صلاه العشاء)/.test(norm))return 'prayer';
      if(/^[0-9+\-*/().%\s]+$/.test(raw)&&/[+\-*/%]/.test(raw))return 'calc';
      if(/(حاسبه|احسب)/.test(norm))return 'calc';
      if(/(مباريات|مباراه|ماتشات|ماتش|موعد مباراه|مواعيد المباريات|الدوري المصري|الاهلي|الزمالك|منتخب مصر|كوره|كورة)/.test(norm))return 'matches';
      return null;
    }
    function safeCalcEval(expr){
      const raw=String(expr||'').replace(/[^0-9+\-*/().%\s]/g,'').trim();
      if(!raw||!/[0-9]/.test(raw))return null;
      try{
        let s=raw.replace(/(\d+(?:\.\d+)?)\s*([+\-])\s*(\d+(?:\.\d+)?)%/g,(_,a,op,b)=>`${a}${op}(${a}*${b}/100)`);
        s=s.replace(/(\d+(?:\.\d+)?)%/g,'($1/100)').replace(/\s+/g,'');
        let pos=0;
        const parseExpr=()=>{let v=parseTerm();while(pos<s.length&&(s[pos]==='+'||s[pos]==='-')){const op=s[pos++],r=parseTerm();v=op==='+'?v+r:v-r;}return v;};
        const parseTerm=()=>{let v=parseFactor();while(pos<s.length&&(s[pos]==='*'||s[pos]==='/')){const op=s[pos++],r=parseFactor();if(op==='/'){if(r===0)return null;v=v/r;}else v=v*r;}return v;};
        const parseFactor=()=>{if(s[pos]==='+'){pos++;return parseFactor();}if(s[pos]==='-'){pos++;return -parseFactor();}if(s[pos]==='('){pos++;const v=parseExpr();if(s[pos]!==')')return NaN;pos++;return v;}const st=pos;let dot=false;while(pos<s.length&&((s[pos]>='0'&&s[pos]<='9')||(s[pos]==='.'&&!dot))){if(s[pos]==='.')dot=true;pos++;}if(pos===st||(pos===st+1&&s[st]==='.'))return NaN;return Number(s.slice(st,pos));};
        const val=parseExpr();
        return (pos===s.length&&val!==null&&Number.isFinite(val))?Number(val.toFixed(6)):null;
      }catch{return null;}
    }
    function fetchSmartMatches(){
      const sdbBase='https://www.thesportsdb.com/api/v1/json/123/';
      const leagueId='4829';
      const arMap={'al ahly':'الأهلي','al ahly sc':'الأهلي','zamalek':'الزمالك','zamalek sc':'الزمالك','pyramids':'بيراميدز','pyramids fc':'بيراميدز','al masry':'المصري','al masry sc':'المصري','ceramica cleopatra':'سيراميكا كليوباترا','enppi':'إنبي','ismaily':'الإسماعيلي','al ittihad alexandria':'الاتحاد السكندري','al ittihad':'الاتحاد السكندري','smouha':'سموحة','pharco':'فاركو','zed':'زد','zed fc':'زد','bank al ahly':'البنك الأهلي','national bank of egypt':'البنك الأهلي','modern sport':'مودرن سبورت','modern future':'مودرن سبورت','el gouna':'الجونة','tala\'ea el gaish':'طلائع الجيش','talaea el gaish':'طلائع الجيش','ghazl el mahalla':'غزل المحلة','petrojet':'بتروجت','haras el hodood':'حرس الحدود','al mokawloon':'المقاولون العرب','arab contractors':'المقاولون العرب','el dakhleya':'الداخلية','baladiyat el mahalla':'بلدية المحلة','wadi degla':'وادي دجلة','kahraba ismailia':'كهرباء الإسماعيلية'};
      const arName=n=>{const s=String(n||'').trim();if(!s)return 'فريق';if(/[\u0600-\u06FF]/.test(s))return s;const k=s.toLowerCase().replace(/-/g,' ');if(k.includes('mokawloon'))return 'المقاولون العرب';if(k.includes('abou qir'))return 'أبو قير للأسمدة';if(k.includes('asyut petroleum'))return 'بترول أسيوط';if(k==='el qanah')return 'القناة';if(k.includes('hodoud'))return 'حرس الحدود';return arMap[k]||Object.entries(arMap).find(([en])=>k.includes(en))?.[1]||s;};
      let badges={};
      try{const b=JSON.parse(localStorage.getItem('matchat:badges_v1')||'null');if(b?.v&&typeof b.v==='object')badges=b.v;}catch{}
      const findBadge=(en,direct)=>{if(direct)return direct;const k=String(en||'').toLowerCase().replace(/[^a-z0-9]/g,'');return badges[k]||badges[en]||'';};
      const dayTag=ms=>{
        if(!ms)return '';
        try{
          const fmt=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo'}).format(d);
          const td=fmt(new Date()),md=fmt(new Date(ms));
          if(md===td)return 'اليوم';
          const tm=fmt(new Date(Date.now()+86400000));
          if(md===tm)return 'غدًا';
          return new Date(ms).toLocaleDateString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',day:'numeric',month:'short'});
        }catch{return '';}
      };
      const fmtT=ms=>{
        if(!ms)return '';
        try{return new Date(ms).toLocaleTimeString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',hour:'numeric',minute:'2-digit'});}catch{return '';}
      };
      const parseSdb=ev=>{
        if(!ev||!ev.strHomeTeam||!ev.strAwayTeam)return null;
        const ts=ev.strTimestamp?new Date(ev.strTimestamp.endsWith('Z')?ev.strTimestamp:ev.strTimestamp+'Z'):(ev.dateEvent?new Date(ev.dateEvent+'T'+(ev.strTime||'18:00:00')+'Z'):null);
        const ms=ts&&!isNaN(ts.getTime())?ts.getTime():0;
        const hasScore=ev.intHomeScore!==null&&ev.intHomeScore!==''&&ev.intHomeScore!==undefined&&ev.intAwayScore!==null&&ev.intAwayScore!==''&&ev.intAwayScore!==undefined;
        const st=String(ev.strStatus||'').toLowerCase();
        const isLive=/^(1h|2h|ht|et|p|live|in play|bt)/.test(st);
        const isPost=hasScore||/^(ft|aet|pen|finished|match finished)/.test(st);
        const state=isLive?'in':isPost?'post':'pre';
        return {
          ms,
          home:arName(ev.strHomeTeam),
          away:arName(ev.strAwayTeam),
          homeBadge:findBadge(ev.strHomeTeam,ev.strHomeTeamBadge||''),
          awayBadge:findBadge(ev.strAwayTeam,ev.strAwayTeamBadge||''),
          homeScore:hasScore?ev.intHomeScore:'',
          awayScore:hasScore?ev.intAwayScore:'',
          state,
          timeStr:fmtT(ms),
          dayStr:dayTag(ms),
          label:state==='in'?'مباشر':state==='post'?'انتهت':dayTag(ms),
          comp:'الدوري المصري',
          id:ev.idEvent||'',
          round:Number(ev.intRound)||0,
          venue:({'Cairo International Stadium':'استاد القاهرة الدولي','30 June Stadium':'استاد 30 يونيو','Petrosport Stadium':'استاد بتروسبورت','Al Salam Stadium':'استاد السلام','Suez Stadium':'استاد السويس','Alexandria Stadium':'استاد الإسكندرية','Borg El Arab Stadium':'استاد برج العرب','Khaled Bichara Stadium':'استاد خالد بشارة'})[ev.strVenue]||ev.strVenue||''
        };
      };
      const pickTop=list=>{
        const now=Date.now();
        const clean=list.filter(Boolean);
        const live=clean.filter(m=>m.state==='in');
        const next=clean.filter(m=>m.state==='pre'&&m.ms>=now-7200000).sort((a,b)=>a.ms-b.ms);
        const past=clean.filter(m=>m.state==='post').sort((a,b)=>b.ms-a.ms);
        return [...live,...next.slice(0,Math.max(0,4-live.length)),...past.slice(0,3)];
      };
      const getJson=path=>fetch(sdbBase+path,{signal:AbortSignal.timeout(7000)}).then(r=>r.ok?r.json():null).catch(()=>null);
      return Promise.all([
        getJson('eventsnextleague.php?id='+leagueId),
        getJson('eventspastleague.php?id='+leagueId)
      ]).then(async([nx,ps])=>{
        const base=[...(Array.isArray(nx?.events)?nx.events:[]),...(Array.isArray(ps?.events)?ps.events:[])];
        const rounds=[...new Set(base.filter(e=>e.intRound&&e.strSeason).map(e=>'eventsround.php?id='+leagueId+'&r='+e.intRound+'&s='+e.strSeason))];
        const more=await Promise.all(rounds.map(getJson));
        const byId=new Map();
        [...base,...more.flatMap(x=>Array.isArray(x?.events)?x.events:[])].forEach(e=>byId.set(e.idEvent||e.strEvent+e.dateEvent,e));
        const raw=[...byId.values()];
        const parsed=pickTop(raw.map(parseSdb));
        if(parsed.length)return parsed;
        try{
          const cached=JSON.parse(localStorage.getItem('matchat_card:sdb_near')||'null');
          if(Array.isArray(cached?.v)&&cached.v.length){
            return pickTop(cached.v.map(m=>{
              const ms=Number(m.start||0);
              const state=m.status==='live'?'in':(m.status==='finished'||m.status==='ft')?'post':'pre';
              return {ms,home:m.home?.ar||arName(m.home?.en),away:m.away?.ar||arName(m.away?.en),homeBadge:findBadge(m.home?.en||'',m.home?.badge||''),awayBadge:findBadge(m.away?.en||'',m.away?.badge||''),homeScore:m.homeScore??'',awayScore:m.awayScore??'',state,timeStr:fmtT(ms),dayStr:dayTag(ms),label:state==='in'?'مباشر':state==='post'?'انتهت':dayTag(ms),comp:m.compName||'الدوري المصري'};
            }));
          }
        }catch{}
        return [];
      }).catch(()=>[]);
    }
    function buildLocalEgyptEvents(){
      const now=new Date();
      const cairoStr=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo'}).format(now);
      const todayMs=new Date(cairoStr+'T12:00:00Z').getTime();
      const year=Number(cairoStr.slice(0,4));
      const dayMs=86400000;
      const defs=[
        {title:'عيد الميلاد المجيد',m:1,d:7,cal:'قبطية',desc:'إجازة رسمية في مصر احتفالًا بعيد الميلاد المجيد وفق التقويم القبطي.'},
        {title:'ثورة 25 يناير وعيد الشرطة',m:1,d:25,cal:'ميلادية',desc:'ذكرى ثورة 25 يناير والاحتفال بعيد الشرطة المصرية، إجازة رسمية للقطاعين العام والخاص.'},
        {title:'عيد تحرير سيناء',m:4,d:25,cal:'ميلادية',desc:'ذكرى استرداد شبه جزيرة سيناء عام 1982، إجازة رسمية في مصر.'},
        {title:'عيد العمال',m:5,d:1,cal:'ميلادية',desc:'احتفالية سنوية وتقدير لجهود العمال في مصر، وتُعد إجازة رسمية.'},
        {title:'ثورة 30 يونيو',m:6,d:30,cal:'ميلادية',desc:'إجازة رسمية بمناسبة ذكرى ثورة 30 يونيو.'},
        {title:'ثورة 23 يوليو',m:7,d:23,cal:'ميلادية',desc:'الذكرى الوطنية لثورة 23 يوليو 1952، إجازة رسمية في جميع أنحاء مصر.'},
        {title:'عيد القوات المسلحة (نصر أكتوبر)',m:10,d:6,cal:'ميلادية',desc:'ذكرى انتصارات حرب أكتوبر المجيدة عام 1973، إجازة رسمية في مصر.'},
      ];
      const hf=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric',timeZone:'UTC'});
      const hijri=[[1,1,'رأس السنة الهجرية'],[10,1,'يوم عاشوراء'],[12,3,'المولد النبوي الشريف'],[1,7,'أول رجب'],[27,7,'ذكرى الإسراء والمعراج'],[1,8,'أول شعبان'],[15,8,'ليلة النصف من شعبان'],[1,9,'أول رمضان'],[27,9,'ليلة القدر'],[1,10,'عيد الفطر المبارك'],[9,12,'وقفة عرفات'],[10,12,'عيد الأضحى المبارك']];
      for(let i=-45;i<=355;i++){
        const d=new Date(todayMs+i*dayMs),p=Object.fromEntries(hf.formatToParts(d).map(x=>[x.type,Number(x.value)]));
        const h=hijri.find(x=>x[0]===p.day&&x[1]===p.month);
        if(h)defs.push({title:h[2],at:d.getTime(),cal:'هجرية',approx:true,desc:'الموعد حسابي حسب تقويم أم القرى، وقد يختلف يومًا حسب رؤية الهلال.'});
      }
      const easter=y=>{const a=y%4,b=y%7,c=y%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7,m=Math.floor((d+e+114)/31),day=(d+e+114)%31+1;return Date.UTC(y,m-1,day+13,12);};
      for(const y of [year,year+1]){const at=easter(y)+dayMs,n=Math.round((at-todayMs)/dayMs);if(n>=-45&&n<=355)defs.push({title:'شم النسيم',at,cal:'قبطية',desc:'عيد الربيع المصري، ويوافق اليوم التالي لعيد القيامة المجيد.'});}
      const months=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
      const items=defs.map(e=>{
        let targetMs=e.at??Date.UTC(year,e.m-1,e.d,12,0,0);
        let diff=Math.round((targetMs-todayMs)/dayMs);
        if(diff<-45&&!e.at){
          targetMs=Date.UTC(year+1,e.m-1,e.d,12,0,0);
          diff=Math.round((targetMs-todayMs)/dayMs);
        }
        return {
          title:e.title,
          date:`${new Date(targetMs).getUTCDate()} ${months[new Date(targetMs).getUTCMonth()]}`,
          gregorian_date:new Date(targetMs).toISOString().slice(0,10),
          calendar:e.cal,
          approx:Boolean(e.approx),
          description:e.desc,
          days_until:diff>=0?diff:null,
          days_since:diff<0?Math.abs(diff):null
        };
      });
      return {
        success:true,
        today:cairoStr,
        upcoming:items.filter(x=>x.days_until!==null).sort((a,b)=>a.days_until-b.days_until),
        past:items.filter(x=>x.days_since!==null).sort((a,b)=>a.days_since-b.days_since)
      };
    }
    function renderSmartToolCard(tool,data,q){
      if(tool==='prayer'){
        const matchedCity=(EV_CITIES.find(c=>normalizeArabic(q).includes(normalizeArabic(c.name)))||{}).name||evGetCity();
        const opts=EV_CITIES.map(c=>`<option value="${esc(c.name)}"${c.name===matchedCity?' selected':''}>${esc(c.name)}</option>`).join('');
        return `<section class="smart-tool-card" data-smart-tool="prayer">
          <div class="smart-tool-head">
            <div class="smart-tool-title"><span>🕌</span><strong>مواقيت الصلاة</strong></div>
            <label class="ev-city-pick smart-prayer-city"><select data-smart-prayer-city aria-label="اختر المحافظة">${opts}</select></label>
            <a class="smart-tool-more" href="/events">اليوم في مصر ←</a>
          </div>
          ${evPrayerBlock(matchedCity,data)}
        </section>`;
      }
      if(tool==='gold'){
        const g=window.BardyPrices.read().gold;
        if(!g?.g21)return '';
        const tile=(label,v,main)=>`<div class="sc-tile${main?' is-main':''}"><span>${label}</span><b>${esc(window.BardyPrices.money(v,0))}</b><small>${label.startsWith('عيار')?'ج.م للجرام':'ج.م'}</small></div>`;
        return `<section class="smart-tool-card sc-card is-gold" data-smart-tool="gold">
          <div class="smart-tool-head"><div class="smart-tool-title"><strong>أسعار الذهب</strong></div><a class="smart-tool-more" href="/tools/currencies">كل الأسعار ←</a></div>
          <div class="sc-tiles">${tile('عيار 24',g.g24)}${tile('عيار 21',g.g21,true)}${tile('عيار 18',g.g18)}${tile('الجنيه الذهب',g.g21*8)}</div>
          <div class="sc-note">سعر تقديري من السعر العالمي، بدون مصنعية · ${esc(window.BardyPrices.time(g.at))}</div>
        </section>`;
      }
      if(tool==='currencies'){
        const saved=window.BardyPrices.read();
        const round=n=>n?Number(n.toFixed(2)):0;
        const usd=round(saved.fx?.USD),eur=round(saved.fx?.EUR),sar=round(saved.fx?.SAR);
                if(!usd)return '';
        const map={USD:usd};if(eur)map.EUR=eur;if(sar)map.SAR=sar;
        let defaultCur=/يورو|eur/i.test(q)?'EUR':/ريال|sar/i.test(q)?'SAR':'USD';
        if(!map[defaultCur])defaultCur='USD';
        const rate=map[defaultCur];
        const tile=(label,v)=>v?`<div class="sc-tile"><span>${label}</span><b>${esc(v.toFixed(2))}</b><small>ج.م</small></div>`:'';
        return `<section class="smart-tool-card sc-card" data-smart-tool="currencies">
          <div class="smart-tool-head"><div class="smart-tool-title"><strong>أسعار العملات</strong></div><a class="smart-tool-more" href="/tools/currencies">كل الأسعار ←</a></div>
          <div class="sc-tiles">${tile('الدولار الأمريكي',usd)}${tile('اليورو',eur)}${tile('الريال السعودي',sar)}</div>
          <div class="smart-converter" data-rates='${esc(JSON.stringify(map))}'>
            <input class="smart-conv-input" type="number" step="any" min="0" value="1" data-conv-foreign aria-label="المبلغ بالعملة الأجنبية">
            <select class="smart-conv-select" data-conv-currency aria-label="اختر العملة">
              <option value="USD" ${defaultCur==='USD'?'selected':''}>دولار (USD)</option>
              ${map.EUR?`<option value="EUR" ${defaultCur==='EUR'?'selected':''}>يورو (EUR)</option>`:''}
              ${map.SAR?`<option value="SAR" ${defaultCur==='SAR'?'selected':''}>ريال (SAR)</option>`:''}
            </select>
            <span class="smart-conv-eq">=</span>
            <input class="smart-conv-input" type="number" step="any" min="0" value="${esc(rate.toFixed(2))}" data-conv-egp aria-label="المبلغ بالجنيه المصري">
            <span class="smart-conv-unit">ج.م</span>
          </div>
          <div class="sc-note">${esc(window.BardyPrices.time(saved.fx?.at))}</div>
        </section>`;
      }
      if(tool==='weather'){
        const w=data||{};
        if(w.temp==null)return '';
        const info=[w.humidity!=null?['الرطوبة',w.humidity+'%']:null,w.wind!=null?['الرياح',w.wind+' كم/س']:null,w.max!=null?['العظمى',w.max+'°']:null,w.min!=null?['الصغرى',w.min+'°']:null].filter(Boolean);
        const days=(w.days||[]).map(d=>`<div class="sc-tile"><span>${esc(d.name)}</span><b>${esc(d.max)}° / ${esc(d.min)}°</b></div>`).join('');
        return `<section class="smart-tool-card sc-card is-weather" data-smart-tool="weather">
          <div class="smart-tool-head"><div class="smart-tool-title"><strong>الطقس في ${esc(w.city||'القاهرة')}</strong></div><a class="smart-tool-more" href="/tools/weather">التفاصيل ←</a></div>
          <div class="sc-now"><b>${esc(Math.round(w.temp))}°</b><span>${esc(w.condition||'')}</span></div>
          <div class="sc-tiles">${info.map(([k,v])=>`<div class="sc-tile"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
          ${days?`<div class="sc-note">الأيام الجاية</div><div class="sc-tiles">${days}</div>`:''}
        </section>`;
      }
      if(tool==='calc'){
        const val=safeCalcEval(q);
        return `<section class="smart-tool-card" data-smart-tool="calc">
          <div class="smart-tool-head">
            <div class="smart-tool-title"><span>🧮</span><strong>الحاسبة السريعة</strong></div>
            <a class="smart-tool-more" href="/tools/calc">فتح الحاسبة ←</a>
          </div>
          <div class="smart-calc-row">
            <span class="smart-calc-expr">${esc(q)}</span>
            <strong class="smart-calc-res">${val!==null?`= ${esc(val)}`:'اضغط لفتح الحاسبة العلمية'}</strong>
          </div>
        </section>`;
      }
      if(tool==='matches'){
        const list=Array.isArray(data)?data:[];
        const liveCount=list.filter(m=>m.state==='in').length;
        const crest=(name,src)=>{
          const ch=String(name||'ف').trim().slice(0,1);
          const pal=['#087f5b','#b8862b','#1769aa','#9c36b5','#c92a2a','#2b8a3e'];
          const bg=pal[(ch.charCodeAt(0)||0)%pal.length];
          const fb=`<span class="sm-crest" style="background:${bg}">${esc(ch)}</span>`;
          if(!src)return fb;
          return `<span class="sm-crest is-img"><img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="sm-crest" style="display:none;background:${bg}">${esc(ch)}</span></span>`;
        };
        const fullDay=ms=>ms?new Date(ms).toLocaleDateString('ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',weekday:'long',day:'numeric',month:'long'}):'';
        const row=m=>{
          const isLive=m.state==='in';
          const scored=m.homeScore!==''&&m.awayScore!=='';
          const mid=isLive||(m.state==='post'&&scored)
            ? `<strong class="sm-score">${esc(m.homeScore)} - ${esc(m.awayScore)}</strong><small>${isLive?'مباشر':'انتهت'}</small>`
            : `<strong>${esc(m.timeStr||'—')}</strong><small>${esc(m.dayStr||m.label||'')}</small>`;
          const meta=[fullDay(m.ms),m.round?'الأسبوع '+m.round:'',m.venue].filter(Boolean).join(' · ');
          return `<a class="sm-row${isLive?' is-live':''}" href="/tools/matches">
            <div class="sm-side is-home"><span class="sm-name">${esc(m.home)}</span>${crest(m.home,m.homeBadge)}</div>
            <div class="sm-mid">${mid}</div>
            <div class="sm-side is-away">${crest(m.away,m.awayBadge)}<span class="sm-name">${esc(m.away)}</span></div>
            <div class="sm-meta">${esc(meta)}</div>
          </a>`;
        };
        const group=(title,items)=>items.length?`<h3 class="sm-group">${title}</h3><div class="sm-list">${items.map(row).join('')}</div>`:'';
        const body=list.length
          ? group('المباريات القادمة',list.filter(m=>m.state!=='post'))+group('مباريات سابقة',list.filter(m=>m.state==='post'))
          : `<div class="sm-empty">لا توجد مباريات متاحة حاليًا من الدوري المصري.</div>`;
        return `<section class="smart-tool-card is-matches-card" data-smart-tool="matches">
          <div class="sm-head">
            <span class="sm-badge">⚽ الدوري المصري</span>
            ${liveCount>0?`<span class="sm-live-pill">${liveCount} مباشر</span>`:''}
          </div>
          ${body}
          <div class="sm-foot">
            
            <a class="sm-cta" href="/tools/matches">كل الماتشات</a>
          </div>
        </section>`;
      }
      return '';
    }
    function bindSmartToolCard(root){
      const pSel=root?.querySelector('[data-smart-prayer-city]');
      if(pSel){
        pSel.addEventListener('change',()=>{
          const city=pSel.value;
          evSaveCity(city);
          const cur=root.querySelector('[data-ev-prayer]');
          if(cur){const w=document.createElement('div');w.innerHTML=evPrayerBlock(city);if(w.firstElementChild)cur.replaceWith(w.firstElementChild);}
          const cObj=EV_CITIES.find(x=>x.name===city)||EV_CITIES[0];
          fetchWorkerUrl(`/api/worker/app/prayer?city=${encodeURIComponent(city)}&lat=${cObj.lat}&lng=${cObj.lng}`,{timeoutMs:6000},0).then(pd=>{
            const cur2=root.querySelector('[data-ev-prayer]');
            if(cur2&&pd?.success){const w2=document.createElement('div');w2.innerHTML=evPrayerBlock(city,pd);if(w2.firstElementChild)cur2.replaceWith(w2.firstElementChild);}
          }).catch(()=>{});
        });
        if(!evHasSavedCity()){
          fetch('https://get.geojs.io/v1/ip/geo.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(geo=>{
            if(!geo)return;
            const lat=Number(geo.latitude),lng=Number(geo.longitude);
            const inEg=String(geo.country_code||'').toUpperCase()==='EG'||(lat>=22&&lat<=32&&lng>=24&&lng<=37);
            if(inEg&&Number.isFinite(lat)&&Number.isFinite(lng)){
              const det=evClosestCity(lat,lng);
              evSaveCity(det);
              if(pSel.value!==det){pSel.value=det;pSel.dispatchEvent(new Event('change',{bubbles:true}));}
            }
          }).catch(()=>{});
        }
      }
      const conv=root.querySelector('.smart-converter');
      if(!conv)return;
      const rates=JSON.parse(conv.dataset.rates||'{}');
      const fIn=conv.querySelector('[data-conv-foreign]');
      const eIn=conv.querySelector('[data-conv-egp]');
      const sel=conv.querySelector('[data-conv-currency]');
      const getRate=()=>Number(rates[sel.value])||1;
      fIn.addEventListener('input',()=>{const v=Number(fIn.value);eIn.value=Number.isFinite(v)?(v*getRate()).toFixed(2):'';});
      eIn.addEventListener('input',()=>{const v=Number(eIn.value);fIn.value=Number.isFinite(v)?(v/getRate()).toFixed(2):'';});
      sel.addEventListener('change',()=>{const v=Number(fIn.value);eIn.value=Number.isFinite(v)?(v*getRate()).toFixed(2):'';});
    }

    function allStack(items,q){
      if(!items?.length)return '<div class="empty web-empty"><strong>لم نجد نتائج مطابقة.</strong><span>جرّب كلمة أكثر تحديدًا أو صياغة مختلفة.</span></div>';
      /* Keep the media blocks the API chose (images / videos / news), in the API's order. */
      const rawGroups=[];
      for(const raw of items){
        const t=String(raw?.type||'web').toLowerCase();
        const kind=(t==='image'||t==='images')?'images':(t==='video'||t==='videos')?'videos':(t==='news')?'news':'web';
        const last=rawGroups[rawGroups.length-1];
        if(last&&last.kind===kind)last.items.push(raw);
        else rawGroups.push({kind,items:[raw]});
      }
      /* A media block with more than MEDIA_BLOCK_MAX items is split into several even blocks; 6 or fewer stay as they are. */
      const MEDIA_BLOCK_MAX=6;
      const groups=rawGroups.flatMap(g=>{
        if(g.kind==='web'||g.items.length<=MEDIA_BLOCK_MAX)return [g];
        const parts=Math.ceil(g.items.length/MEDIA_BLOCK_MAX),size=Math.ceil(g.items.length/parts),out=[];
        for(let i=0;i<g.items.length;i+=size)out.push({kind:g.kind,items:g.items.slice(i,i+size)});
        return out;
      });
      const chunk=(arr,n)=>{const out=[];for(let i=0;i<arr.length;i+=n)out.push(arr.slice(i,i+n));return out;};
      const allImgs=[];
      const allVids=[];
      const webBlock=list=>list.map(item=>{
        const host=(()=>{try{return new URL(item.url).hostname.replace(/^www\./,'')}catch{return ''}})(),logo=item.icon_url||item.logo||`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
        return `<article class="result"><div class="result-top"><img referrerpolicy="no-referrer" class="result-logo" src="${esc(logo)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='/assets/site-placeholder.svg'"><div class="result-copy"><h2><a href="${esc(item.url||'#')}" target="_blank" rel="noopener noreferrer">${esc(item.title||'نتيجة بدون عنوان')}</a></h2><div class="result-url">${esc(compactUrl(item.url||''))}</div><p>${esc(stripMarkdown(item.description)||'لا يوجد وصف لهذه النتيجة.')}</p></div></div></article>`;
      }).join('');
      const imagesBlock=list=>{
        const mapped=list.map(x=>mediaItem(x,'images',q)).filter(x=>x.image_url||x.url);
        if(!mapped.length)return '';
        const startIdx=allImgs.length;
        mapped.forEach(m=>allImgs.push({src:m.image_url||m.url,title:m.title||q,url:m.url||''}));
        const cards=mapped.map((item,i)=>`<button class="image-grid-card all-strip-img-card" type="button" data-all-img-open="${startIdx+i}" aria-label="${esc(item.title||'صورة')}"><span class="image-grid-media"><img referrerpolicy="no-referrer" src="${esc(item.image_url||item.url)}" alt="${esc(item.title||'')}" loading="lazy" onerror="this.onerror=null;this.src='/assets/site-placeholder.svg'"></span><span class="image-grid-info"><span class="image-grid-title">${esc(item.title||'صورة')}</span>${item.url?`<span class="image-grid-url">${esc(compactUrl(item.url))}</span>`:''}</span></button>`).join('');
        return `<section class="all-block"><div class="all-block-head"><span>صور</span><a href="/images?q=${encodeURIComponent(q)}">المزيد ←</a></div><div class="all-h-strip">${cards}</div></section>`;
      };
      const videosBlock=list=>{
        const mapped=list.map(x=>mediaItem(x,'videos',q));
        if(!mapped.length)return '';
        const startIdx=allVids.length;
        mapped.forEach(m=>allVids.push(m));
        const cards=mapped.map((item,i)=>videoCardMarkup(item,startIdx+i)).join('');
        return `<section class="all-block"><div class="all-block-head"><span>فيديوهات</span><a href="/videos?q=${encodeURIComponent(q)}">المزيد ←</a></div><div class="all-h-strip all-v-strip">${cards}</div></section>`;
      };
      const newsBlock=list=>{
        storeNewsArticles(list);
        const cards=list.map(item=>{
          const href=newsArticleHref(item),img=item.image_url||item.image||item.thumbnail||'/assets/news-placeholder.svg',src=item.source||item.sourceName||'مصدر الخبر',dt=String(item.publishedAt||item.date||'').slice(0,10);
          return `<a class="all-news-item" href="${esc(href)}"><img referrerpolicy="no-referrer" src="${esc(img)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='/assets/news-placeholder.svg'"><div class="all-news-copy"><h3>${esc(item.title||'خبر')}</h3><div class="all-news-meta">${esc([src,dt].filter(Boolean).join(' · '))}</div></div></a>`;
        }).join('');
        return `<section class="all-block"><div class="all-block-head"><span>أخبار</span><a href="/news?q=${encodeURIComponent(q)}">المزيد ←</a></div><div class="all-news-list">${cards}</div></section>`;
      };
      const renderMedia=g=>g.kind==='images'?imagesBlock(g.items):g.kind==='videos'?videosBlock(g.items):newsBlock(g.items);
      const webAll=groups.filter(g=>g.kind==='web').flatMap(g=>g.items);
      const mediaGroups=groups.filter(g=>g.kind!=='web');
      const parts=[];
      if(!mediaGroups.length||webAll.length<4){
        /* Few web results (or no media): just follow the API order. */
        groups.forEach(g=>parts.push(g.kind==='web'?webBlock(g.items):renderMedia(g)));
      }else{
        /* Many web results: don't show them as one long block. Split them evenly around the media blocks.
           A media block the API put first stays first, unless it is the only one (then it goes between the halves). */
        const lead=(groups[0].kind!=='web'&&mediaGroups.length>1)?[groups[0]]:[];
        const rest=mediaGroups.slice(lead.length);
        lead.forEach(g=>parts.push(renderMedia(g)));
        if(!rest.length)parts.push(webBlock(webAll));
        else{
          const size=Math.ceil(webAll.length/(rest.length+1));
          const segs=chunk(webAll,size);
          segs.forEach((seg,i)=>{parts.push(webBlock(seg));if(rest[i])parts.push(renderMedia(rest[i]));});
          rest.slice(segs.length).forEach(g=>parts.push(renderMedia(g)));
        }
      }
      const blocks=parts.filter(Boolean).join('');
      window.__bardyAllImages=allImgs;
      window.__bardyVideoList=allVids;
      return `<section class="result-section all-results-col"><div class="all-stack">${blocks}</div></section>`;
    }

    function renderResults(data,type,q,infoData=null){const items=data.items||data.results||[];if(type==='info'){const infoItems=items.filter(x=>x.type==='info'||!x.type),images=items.filter(x=>x.type==='image'||x.image_url||x.thumbnail).map(x=>mediaItem(x,'images',q)),videos=items.filter(x=>x.type==='video'||x.video_url).map(x=>mediaItem(x,'videos',q)),primary=infoItems[0],second=infoItems.slice(1,2),laterInfo=infoItems.slice(2);return `<div class="results-shell">${primary?`<section class="result-section">${textCard(primary,true)}</section>`:''}${second.length?`<section class="result-section"><div class="section-heading"><h2>معلومة أخرى</h2></div><div class="text-results">${second.map(x=>textCard(x)).join('')}</div></section>`:''}${images.length?galleryMarkup(images,'صور مرتبطة بالمعلومة'):''}${laterInfo.length?`<section class="result-section"><div class="section-heading"><h2>معلومات إضافية</h2></div><div class="text-results">${laterInfo.map(x=>textCard(x)).join('')}</div></section>`:''}${videos.length?mediaStack(videos,'فيديوهات مرتبطة'):''}${!primary&&!images.length&&!videos.length?'<div class="empty">لم نجد معلومات أو وسائط مطابقة.</div>':''}</div>`;}if(type==='images')return imageGridMarkup(items.map(x=>mediaItem(x,'images',q)),'معرض الصور')||standardStack(items,type);if(type==='videos')return videoGridMarkup(items.map(x=>mediaItem(x,'videos',q)))||standardStack(items,type);if(type==='news')return newsStack(items);if(type==='events')return eventsStack(data,q,infoData||{});if(type==='all')return allStack(items,q);if(type==='web')return webStack(items,type);if(type==='answers'){const answer=data?.success?renderAnswerCard(data,q):answerErrorCard(q);const enc=encodeURIComponent(q||''),supporting=data?.success&&q?`<nav class="ai-continue" aria-label="تابع البحث"><span>تابع البحث عن «${esc(q)}»</span><a href="/all?q=${enc}">الجميع</a><a href="/web?q=${enc}">الويب</a><a href="/images?q=${enc}">الصور</a><a href="/videos?q=${enc}">الفيديو</a><a href="/news?q=${enc}">الأخبار</a></nav>`:'';return `<div class="ai-results-stack">${answer}${supporting}</div>`;}return standardStack(items,type);}
    function setupReaderInteractions(){document.querySelectorAll('[data-reader-text]').forEach(button=>button.addEventListener('click',()=>{let modal=document.getElementById('readerModal');if(!modal){modal=document.createElement('div');modal.id='readerModal';modal.className='reader-modal';modal.innerHTML='<div class="reader-panel" role="dialog" aria-modal="true" aria-labelledby="readerTitle"><button class="reader-close" type="button" aria-label="إغلاق">×</button><div class="reader-content"></div></div>';document.body.appendChild(modal);modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('.reader-close'))modal.classList.remove('open');});modal.querySelector('.reader-close').addEventListener('click',()=>modal.classList.remove('open'));}const image=button.dataset.readerImage,title=button.dataset.readerTitle||'معلومة',text=button.dataset.readerText||'',source=button.dataset.readerSource||'';modal.querySelector('.reader-content').innerHTML=`${image?`<img referrerpolicy="no-referrer" src="${esc(image)}" alt="${esc(title)}">`:''}<h2 id="readerTitle">${esc(title)}</h2><p>${esc(text)}</p>${source?`<div class="card-meta">${esc(source)}</div>`:''}`;modal.classList.add('open');document.body.style.overflow='hidden';modal.addEventListener('click',()=>{if(!modal.classList.contains('open'))document.body.style.overflow='';},{once:true});}));}
    function setupMediaInteractions(){document.querySelectorAll('[data-all-img-open]').forEach(btn=>{if(btn.dataset.allImgBound==='1')return;btn.dataset.allImgBound='1';btn.addEventListener('click',()=>openLightbox(window.__bardyAllImages||[],Number(btn.dataset.allImgOpen)));});document.querySelectorAll('[data-gallery]').forEach(gallery=>{const images=JSON.parse(gallery.dataset.galleryImages||'[]'),hero=gallery.querySelector('[data-gallery-open]'),img=hero?.querySelector('img');gallery.querySelectorAll('[data-gallery-thumb]').forEach(thumb=>thumb.addEventListener('click',()=>{const index=Number(thumb.dataset.index),item=images[index];if(!item)return;img.src=item.src;img.alt=item.title||'';gallery.querySelectorAll('[data-gallery-thumb]').forEach(x=>x.classList.toggle('active',x===thumb));hero.dataset.index=String(index);}));hero?.addEventListener('click',()=>openLightbox(images,Number(hero.dataset.index||0)));});document.querySelectorAll('[data-image-grid]').forEach(grid=>{const images=JSON.parse(grid.dataset.imageGridImages||'[]');grid.querySelectorAll('[data-grid-open]').forEach(card=>card.addEventListener('click',()=>openLightbox(images,Number(card.dataset.index||0))));});}
    function openLightbox(images,index){let box=document.getElementById('mediaLightbox');if(!box){box=document.createElement('div');box.id='mediaLightbox';box.className='lightbox';box.innerHTML='<div class="lightbox-panel" role="dialog" aria-modal="true"><button class="lightbox-close" type="button" aria-label="إغلاق">×</button><button class="lightbox-nav lightbox-prev" type="button" aria-label="الصورة السابقة">›</button><button class="lightbox-nav lightbox-next" type="button" aria-label="الصورة التالية">‹</button><img class="lightbox-image" alt=""><div class="lightbox-caption"></div></div>';document.body.appendChild(box);box.addEventListener('click',e=>{if(e.target===box||e.target.closest('.lightbox-close'))box.classList.remove('open');});box.querySelector('.lightbox-prev').addEventListener('click',()=>show(-1));box.querySelector('.lightbox-next').addEventListener('click',()=>show(1));}box._images=images;box._index=index;box.classList.add('open');show(0);function show(delta){box._index=(box._index+delta+box._images.length)%box._images.length;const item=box._images[box._index];box.querySelector('.lightbox-image').src=item.src;box.querySelector('.lightbox-image').alt=item.title||'';box.querySelector('.lightbox-caption').textContent=item.title||'';}}

    async function runSearch(q,page=1,type=DEFAULT_SEARCH_TYPE){document.body.dataset.view='results';document.querySelector('.top').style.display='none';document.querySelector('footer').style.display='none';document.getElementById('app').innerHTML=`<section class="results-page"><header class="results-header"><button class="mobile-menu-button" type="button" data-menu-open aria-label="فتح قائمة بردي" aria-expanded="false">☰</button><a href="/" class="top-brand" id="resultsHome"><img class="logo-image" src="/assets/bardy-logo.webp" alt="بردي"></a><div class="results-hero-logo"><img src="/assets/bardy-logo.webp" alt="بردي"></div>${searchBox(q,'resultsSearch',type)}<img class="flag-logo" src="/assets/flag-search-logo.webp" alt="علم مصر وعدسة البحث"></header><main class="results-main"><p class="query-suggestion" id="querySuggestion" hidden></p><div class="news-filters" id="newsFilters" ${type==='news'?'':'hidden'}></div><section class="result-list" id="resultList"></section><nav class="pagination" aria-label="صفحات النتائج" hidden></nav></main></section>`;document.getElementById('resultsHome').addEventListener('click',e=>{e.preventDefault();window.location.href='/';});bindSearch();document.querySelector('.search-tab.active')?.scrollIntoView({block:'nearest',inline:'center'});if(type==='games'){location.replace('/games');return;}if((type==='web'||type==='all')&&!String(q||'').trim()){const daily=['سعر الدولار اليوم في مصر','أسعار الذهب اليوم في مصر','أخبار مصر اليوم','حالة الطقس في القاهرة','مواعيد مباريات اليوم','أهم المعالم السياحية في مصر'];const targetBase=type==='web'?'/web':'/all';const heading=type==='web'?'ابدأ البحث في الويب':'ابدأ البحث في بردي';const chips=daily.map(t=>`<a class="web-quick-chip" href="${targetBase}?q=${encodeURIComponent(t)}">${esc(t)}</a>`).join('');document.getElementById('resultList').innerHTML=`<div class="empty web-empty web-daily-card"><strong>${heading}</strong><span>اختر من عمليات البحث اليومية السريعة أو اكتب ما تبحث عنه في الأعلى:</span><div class="web-quick-chips">${chips}</div></div>`;restoreScroll();return;}if(type==='answers'&&!String(q||'').trim()){document.getElementById('resultList').innerHTML='<div class="empty web-empty web-daily-card"><strong>أهلًا 👋</strong><span>اكتب سؤالك في الأعلى وبردي AI يرد عليك.</span></div>';restoreScroll();return;}try{const defaultQuery=['answers','info','images','videos'].includes(type)&&!q?'مصر':q;const loadingList=document.getElementById('resultList');if((type==='all'||type==='web'||type==='images')&&String(q||'').length>SEARCH_QUERY_MAX){loadingList.innerHTML=queryTooLongCard(q,SEARCH_QUERY_MAX);restoreScroll();return;}if(type==='answers')loadingList.innerHTML=answerLoadingCard(defaultQuery);if(type==='web')loadingList.innerHTML=webLoadingCard();if(type==='images')loadingList.innerHTML=imageLoadingCard();if(type==='events')loadingList.innerHTML=eventsSkeleton();let data=null,infoData=null,webAnswerPromise=null,smartTool=null,smartToolPromise=null;if(type==='events'){const evCity=evGetCity();const evCObj=EV_CITIES.find(x=>x.name===evCity)||EV_CITIES[0];const [wRes,cRes,nRes,pRes]=await Promise.allSettled([window.BardyPrices.weather(evCity),window.BardyPrices.refresh(),fetchSearchData('أخبار مصر اليوم',1,'news'),fetchWorkerUrl(`/api/worker/app/prayer?city=${encodeURIComponent(evCity)}&lat=${evCObj.lat}&lng=${evCObj.lng}`,{timeoutMs:6000},0)]);data=buildLocalEgyptEvents();infoData={city:evCity,weatherData:wRes.status==='fulfilled'?wRes.value:null,currData:cRes.status==='fulfilled'?cRes.value:null,newsData:nRes.status==='fulfilled'?nRes.value:null,prayerData:pRes.status==='fulfilled'?pRes.value:null};}else if(type==='answers'){const answerResult=await Promise.allSettled([fetchSearchData(defaultQuery,page,'answers')]).then(r=>r[0]);data=answerResult.status==='fulfilled'?answerResult.value:null;}else{smartTool=(type==='all'&&page===1)?detectSmartTool(defaultQuery):null;if(smartTool==='currencies'||smartTool==='gold')smartToolPromise=window.BardyPrices.refresh();else if(smartTool==='weather')smartToolPromise=window.BardyPrices.weather((EV_CITIES.find(c=>defaultQuery.includes(c.name))||EV_CITIES[0]).name);else if(smartTool==='prayer'){const pCity=(EV_CITIES.find(c=>normalizeArabic(defaultQuery).includes(normalizeArabic(c.name)))||{}).name||evGetCity();const pObj=EV_CITIES.find(c=>c.name===pCity)||EV_CITIES[0];smartToolPromise=fetchWorkerUrl(`/api/worker/app/prayer?city=${encodeURIComponent(pCity)}&lat=${pObj.lat}&lng=${pObj.lng}`,{timeoutMs:6000},0).catch(()=>null);}else if(smartTool==='calc')smartToolPromise=Promise.resolve({});else if(smartTool==='matches')smartToolPromise=fetchSmartMatches();else if(type==='all'&&page===1&&defaultQuery.trim())webAnswerPromise=fetchSearchData(defaultQuery,1,'answers').catch(err=>{console.error('[Bardy AI] Service unavailable:',err?.status||'network_error',err?.message||err);return null;});data=await fetchSearchData(defaultQuery,page,type);}if(!data?.success)throw Error(data?.error||'search failed');if(type==='news')renderNewsFilters(data);const suggestion=document.getElementById('querySuggestion');if(suggestion&&data.suggestion&&data.rewrittenQuery&&data.rewrittenQuery!==q){suggestion.hidden=false;suggestion.innerHTML='<span>'+esc(data.suggestion)+'</span> <button type="button" class="use-suggestion" data-use-rewrite>استخدم الاقتراح</button>';suggestion.querySelector('[data-use-rewrite]').addEventListener('click',()=>{location.href=tabPagePath(type)+'?q='+encodeURIComponent(data.rewrittenQuery);});}const status=document.getElementById('resultStatus');if(status)status.textContent='';const list=document.getElementById('resultList');renderPagination(data,type);list.innerHTML=renderResults(data,type,defaultQuery,infoData);if(type==='all'&&page===1&&!smartTool&&webAnswerPromise&&!data?.ai){const pending=document.createElement('div');pending.className='web-ai-overview-slot';pending.dataset.aiPending='true';pending.innerHTML=answerLoadingCard(defaultQuery);list.insertBefore(pending,list.firstChild);}if(type==='events'){const evRoot=list.querySelector('[data-events-ui]');evApply(evRoot);evDetectCityOnce(evRoot);}if(type==='all'&&page===1){if(smartTool&&smartToolPromise){smartToolPromise.then(toolData=>{if(!toolData&&smartTool!=='calc'&&smartTool!=='prayer'&&smartTool!=='matches')return;const htmlCard=renderSmartToolCard(smartTool,toolData,defaultQuery);if(!htmlCard)return;const slot=document.createElement('div');slot.className='web-ai-overview-slot';slot.innerHTML=htmlCard;list.insertBefore(slot,list.firstChild);bindSmartToolCard(slot);});}else{const inlineAi=data?.ai&&(data.ai.answer||data.ai.items?.[0]?.text)?{success:true,...data.ai}:null;if(inlineAi){const overview=document.createElement('div');overview.className='web-ai-overview-slot';overview.innerHTML=renderAnswerCard(inlineAi,defaultQuery,true);list.insertBefore(overview,list.firstChild);syncAnswerExpanders();}else if(webAnswerPromise){const timeout=new Promise(resolve=>setTimeout(()=>{console.warn('[Bardy AI] Timed out');resolve(null);},15000));Promise.race([webAnswerPromise,timeout]).then(answerData=>{const text=answerData?.items?.[0]?.text||answerData?.items?.[0]?.description||answerData?.answer;const pending=list.querySelector('[data-ai-pending]');if(!answerData?.success||!text){if(answerData&&!answerData.success)console.error('[Bardy AI] Error response:',answerData?.status||answerData?.code||403,answerData?.error||'unavailable');pending?.remove();return;}const overview=document.createElement('div');overview.className='web-ai-overview-slot';overview.innerHTML=renderAnswerCard(answerData,defaultQuery,true);if(pending)pending.replaceWith(overview);else list.insertBefore(overview,list.firstChild);syncAnswerExpanders();}).catch(err=>{list.querySelector('[data-ai-pending]')?.remove();console.error('[Bardy AI] Failed:',err?.status||'unknown',err);});}}}setupReaderInteractions();setupMediaInteractions();setupVideoInteractions();syncAnswerExpanders();restoreScroll();}catch(e){const status=document.getElementById('resultStatus');if(status)status.textContent='تعذر تنفيذ البحث';const list=document.getElementById('resultList');list.innerHTML=e?.code==='query_too_long'?queryTooLongCard(q,e.maxLength||SEARCH_QUERY_MAX):type==='answers'?answerErrorCard(q):type==='web'?webErrorCard(q):type==='images'?imageErrorCard(q):type==='events'?eventsErrorCard():genericSearchErrorCard(q);if(['all','answers','web','images','events','videos','news'].includes(type))list.querySelector('.answer-retry')?.addEventListener('click',()=>runSearch(q,page,type));console.error(e);}}
    const drawer=document.querySelector('[data-mobile-drawer]'),backdrop=document.querySelector('[data-menu-backdrop]');function closeMenu(){if(!drawer)return;drawer.classList.remove('open');backdrop.classList.remove('open');drawer.setAttribute('aria-hidden','true');document.querySelectorAll('[data-menu-open]').forEach(b=>b.setAttribute('aria-expanded','false'));}function openMenu(){if(!drawer)return;drawer.classList.add('open');backdrop.classList.add('open');drawer.setAttribute('aria-hidden','false');document.querySelectorAll('[data-menu-open]').forEach(b=>b.setAttribute('aria-expanded','true'));}document.addEventListener('click',e=>{if(e.target.closest('[data-menu-open]'))openMenu();else if(e.target.closest('[data-menu-close]')||e.target.closest('[data-menu-backdrop]'))closeMenu();});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});document.querySelectorAll('.top-brand').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();location.href='/';}));const initialParams=new URLSearchParams(location.search);const pageType=document.body.dataset.tabType||initialParams.get('type')||DEFAULT_SEARCH_TYPE;const initial=initialParams.get('q')||'';const isTabPage=Boolean(document.body.dataset.tabType);if(isTabPage||initial||['all','web','answers','images','videos','news','games','events'].includes(pageType))runSearch(initial,Number(initialParams.get('page')||1),pageType==='info'?'web':pageType);else home();
