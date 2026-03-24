'use strict';

/* ─────────────────────────────
   MOBILE DETECTION
   ───────────────────────────── */
function isMobileView(){
  return window.innerWidth <= 768;
}

/* ─────────────────────────────
   GLOBAL STATE
   ───────────────────────────── */
const STATE = {
  phase        : 'intro',
  introReady   : false,
  menuIndex    : 0,
  credits      : 3,
  navLocked    : false,
  activeSection: null,
  projects     : [],
  career       : [],
  projectTab   : 'security',
  careerTab    : 'security',
};

const MENU_TARGETS = ['about','projects','career','contacts'];
const NAV_THROTTLE = 110;
const MAX_CREDITS  = 99;
const PROJECT_TABS = ['security','development','networks'];
const IMAGE_EXT_RE = /\.(png|jpg|jpeg|gif|webp|svg|avif)$/i;

const PROJECT_ASSET_CACHE = {
  queue  : [],
  seen   : new Set(),
  timerId: null,
};

/* ─────────────────────────────
   PROJECTS — DYNAMIC RENDER
   ───────────────────────────── */
function normalizeProjectTab(tab){
  const normalized=String(tab||'').trim().toLowerCase();
  return PROJECT_TABS.includes(normalized) ? normalized : 'security';
}

function getProjectIconSvg(icon){
  const icons={
    monitor:`<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" fill="none">
      <rect x="4" y="4" width="24" height="18" fill="none" stroke="#fff" stroke-width="2"/>
      <rect x="7" y="7" width="18" height="12" fill="#fff" opacity=".15"/>
      <line x1="7" y1="9" x2="25" y2="9" stroke="#fff" stroke-width="1" opacity=".4"/>
      <line x1="7" y1="11" x2="25" y2="11" stroke="#fff" stroke-width="1" opacity=".4"/>
      <line x1="7" y1="13" x2="25" y2="13" stroke="#fff" stroke-width="1" opacity=".4"/>
      <line x1="7" y1="15" x2="25" y2="15" stroke="#fff" stroke-width="1" opacity=".4"/>
      <rect x="14" y="22" width="4" height="4" fill="#fff"/>
      <rect x="10" y="26" width="12" height="2" fill="#fff"/>
      <rect x="10" y="10" width="2" height="3" fill="#fff"/>
    </svg>`,
    circuit:`<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" fill="#fff">
      <rect x="3" y="14" width="4" height="4"/>
      <rect x="14" y="3" width="4" height="4"/>
      <rect x="25" y="14" width="4" height="4"/>
      <rect x="14" y="25" width="4" height="4"/>
      <rect x="13" y="13" width="6" height="6" fill="none" stroke="#fff" stroke-width="1.5"/>
      <rect x="7" y="15" width="7" height="2"/>
      <rect x="15" y="7" width="2" height="7"/>
      <rect x="18" y="15" width="7" height="2"/>
      <rect x="15" y="18" width="2" height="7"/>
      <rect x="6" y="6" width="3" height="3" opacity=".4"/>
      <rect x="23" y="6" width="3" height="3" opacity=".4"/>
      <rect x="6" y="23" width="3" height="3" opacity=".4"/>
      <rect x="23" y="23" width="3" height="3" opacity=".4"/>
    </svg>`,
    palette:`<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" fill="#fff">
      <rect x="4" y="4" width="16" height="14" fill="none" stroke="#fff" stroke-width="2"/>
      <rect x="6" y="6" width="3" height="3" opacity=".9"/>
      <rect x="10" y="6" width="3" height="3" opacity=".4"/>
      <rect x="14" y="6" width="3" height="3" opacity=".6"/>
      <rect x="6" y="10" width="3" height="3" opacity=".5"/>
      <rect x="10" y="10" width="3" height="3" opacity=".9"/>
      <rect x="14" y="10" width="3" height="3" opacity=".3"/>
      <rect x="6" y="14" width="3" height="3" opacity=".7"/>
      <rect x="20" y="6" width="3" height="14" fill="none" stroke="#fff" stroke-width="1.5"/>
      <rect x="21" y="20" width="1" height="8" opacity=".8"/>
      <rect x="4" y="22" width="4" height="4"/>
      <rect x="10" y="22" width="4" height="4" opacity=".6"/>
      <rect x="16" y="22" width="4" height="4" opacity=".35"/>
    </svg>`,
    coin:`<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" fill="#fff">
      <rect x="8" y="4" width="16" height="2"/>
      <rect x="4" y="8" width="2" height="16"/>
      <rect x="8" y="26" width="16" height="2"/>
      <rect x="26" y="8" width="2" height="16"/>
      <rect x="6" y="6" width="2" height="2"/>
      <rect x="24" y="6" width="2" height="2"/>
      <rect x="6" y="24" width="2" height="2"/>
      <rect x="24" y="24" width="2" height="2"/>
      <rect x="8" y="6" width="16" height="20" opacity=".12"/>
      <rect x="13" y="10" width="2" height="2"/>
      <rect x="17" y="10" width="2" height="2"/>
      <rect x="14" y="12" width="4" height="2"/>
      <rect x="11" y="14" width="10" height="1" opacity=".5"/>
      <rect x="15" y="13" width="2" height="8"/>
      <rect x="11" y="16" width="10" height="1" opacity=".5"/>
    </svg>`,
  };
  return icons[icon] || icons.monitor;
}

function escapeHtml(text){
  return String(text).replace(/[&<>"']/g,ch=>({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[ch]));
}

function formatProjectCount(visible,total){
  return `// ${String(visible).padStart(2,'0')} / ${String(total).padStart(2,'0')} ENTRIES`;
}

function normalizeProjectYear(year){
  const parsed=Number.parseInt(String(year||''),10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function renderProjectLink(url,label){
  const safeLabel=escapeHtml(label);
  const raw=String(url||'').trim();
  if(!raw){
    return `<span class="project-link disabled" aria-disabled="true">${safeLabel}</span>`;
  }

  return `<a class="project-link" href="${escapeHtml(raw)}" target="_blank" rel="noopener noreferrer">${safeLabel}</a>`;
}

function setProjectTabsState(activeTab){
  document.querySelectorAll('[data-project-tab]').forEach(btn=>{
    const selected=btn.dataset.projectTab===activeTab;
    btn.classList.toggle('selected',selected);
    btn.setAttribute('aria-selected',selected?'true':'false');
  });
}

function applyProjectTabFilter(tab){
  const grid=document.getElementById('project-grid');
  const countTag=document.getElementById('projects-count-tag');
  if(!grid||!countTag) return;

  const activeTab=normalizeProjectTab(tab);
  STATE.projectTab=activeTab;
  setProjectTabsState(activeTab);

  const cards=Array.from(grid.querySelectorAll('.project-card'));
  const total=cards.length;
  let visible=0;

  cards.forEach(card=>{
    const shouldHide=card.dataset.projectTab!==activeTab;
    card.classList.toggle('hidden',shouldHide);
    if(!shouldHide) visible++;
  });

  countTag.textContent=formatProjectCount(visible,total);
}

function renderProjectCard(project){
  const desc=escapeHtml(project.description||'').replace(/\n/g,'<br>');
  const tags=(Array.isArray(project.tags)?project.tags:[])
    .map(tag=>`<span class="card-tag">${escapeHtml(tag)}</span>`)
    .join('');
  const hasImage=String(project.image||'').trim().length>0;
  const imageMarkup=hasImage
    ? `<img src="${escapeHtml(project.image)}" alt="${escapeHtml(project.title||'Project image')}" loading="lazy">`
    : getProjectIconSvg(project.icon);
  const links=[
    renderProjectLink(project.githubLink,'GITHUB'),
    renderProjectLink(project.demoLink,'DEMO'),
  ].join('');

  return `
    <div class="project-card" data-project-tab="${escapeHtml(project.tab)}">
      <div class="card-left">
        <div class="card-meta">
          <div class="card-title">${escapeHtml(project.title||'')}</div>
          <div class="card-desc">${desc}</div>
          <div class="card-tags">${tags}</div>
          <div class="card-links">${links}</div>
        </div>
        <div class="card-year">${escapeHtml(project.year||'')} // ${escapeHtml(project.state||'')}</div>
      </div>
      <div class="card-image">${imageMarkup}</div>
    </div>
  `;
}

function renderProjects(projects){
  const grid=document.getElementById('project-grid');
  const countTag=document.getElementById('projects-count-tag');
  if(!grid||!countTag) return;

  grid.innerHTML=projects.map(renderProjectCard).join('');
  applyProjectTabFilter(STATE.projectTab);
}

function collectAssetUrlsFromProject(project){
  const candidates=[];

  // Known top-level URL fields.
  ['image','thumbnail','preview','file','demo','repo','link','githubLink','demoLink'].forEach(key=>{
    if(typeof project[key]==='string'&&project[key].trim()) candidates.push(project[key].trim());
  });

  // Future-proof fields for upcoming project assets.
  ['assets','files','images','links'].forEach(key=>{
    const value=project[key];
    if(!Array.isArray(value)) return;
    value.forEach(item=>{
      if(typeof item==='string'&&item.trim()){
        candidates.push(item.trim());
        return;
      }
      if(item&&typeof item.url==='string'&&item.url.trim()) candidates.push(item.url.trim());
    });
  });

  return candidates;
}

function enqueueProjectAssets(projects){
  projects.forEach(project=>{
    collectAssetUrlsFromProject(project).forEach(rawUrl=>{
      let normalized;
      try{
        normalized=new URL(rawUrl,window.location.href).href;
      }catch(_err){
        return;
      }

      if(PROJECT_ASSET_CACHE.seen.has(normalized)) return;
      PROJECT_ASSET_CACHE.seen.add(normalized);
      PROJECT_ASSET_CACHE.queue.push(normalized);
    });
  });
}

function preloadNextProjectAsset(){
  const nextUrl=PROJECT_ASSET_CACHE.queue.shift();
  if(!nextUrl) return;

  if(IMAGE_EXT_RE.test(nextUrl)){
    const img=new Image();
    img.decoding='async';
    img.src=nextUrl;
    return;
  }

  fetch(nextUrl,{cache:'force-cache'}).catch(()=>{});
}

function startProjectAssetPreloader(){
  if(PROJECT_ASSET_CACHE.timerId) return;

  // Keep draining in small slices so intro animation stays smooth.
  PROJECT_ASSET_CACHE.timerId=window.setInterval(()=>{
    for(let i=0;i<2;i++) preloadNextProjectAsset();

    if(PROJECT_ASSET_CACHE.queue.length===0){
      window.clearInterval(PROJECT_ASSET_CACHE.timerId);
      PROJECT_ASSET_CACHE.timerId=null;
    }
  },120);
}

function bindProjectTabs(){
  document.querySelectorAll('[data-project-tab]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const nextTab=normalizeProjectTab(btn.dataset.projectTab);
      applyProjectTabFilter(nextTab);
      SFX.nav();
    });
  });
}

/* ─────────────────────────────
   CAREER — TAB SWITCHER
   ───────────────────────────── */
function normalizeCareerTab(tab){
  const normalized=String(tab||'').trim().toLowerCase();
  return PROJECT_TABS.includes(normalized) ? normalized : 'security';
}

function setCareerTabsState(activeTab){
  document.querySelectorAll('[data-career-tab]').forEach(btn=>{
    const selected=btn.dataset.careerTab===activeTab;
    btn.classList.toggle('selected',selected);
    btn.setAttribute('aria-selected',selected?'true':'false');
  });
}

function applyCareerTabFilter(tab){
  const activeTab=normalizeCareerTab(tab);
  STATE.careerTab=activeTab;
  setCareerTabsState(activeTab);

  document.querySelectorAll('[data-career-panel]').forEach(panel=>{
    panel.classList.toggle('hidden',panel.dataset.careerPanel!==activeTab);
  });
}

function bindCareerTabs(){
  document.querySelectorAll('[data-career-tab]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const nextTab=normalizeCareerTab(btn.dataset.careerTab);
      applyCareerTabFilter(nextTab);
      SFX.nav();
    });
  });
}

function normalizeCareerEntries(rawCareer){
  const normalizeGallery=(images,fallbackImage='')=>{
    const source=Array.isArray(images)?images:[];
    const normalized=source
      .map(img=>String(img||'').trim())
      .filter(Boolean)
      .slice(0,4);

    if(normalized.length===0&&fallbackImage) normalized.push(fallbackImage);
    while(normalized.length<4) normalized.push('');
    return normalized;
  };

  const normalizeComponent=(component,index)=>{
    const kind=String(component?.kind||component?.type||'event').toLowerCase();
    const title=String(component?.title||`${kind.toUpperCase()} ${String(index+1).padStart(2,'0')}`);
    const description=String(component?.description||'Description coming soon.');
    const mainImage=String(component?.mainImage||component?.image||'');
    const images=normalizeGallery(component?.images, mainImage);

    return {
      kind,
      title,
      description,
      mainImage,
      images,
    };
  };

  const legacyToComponents=(entry)=>{
    const items=[];

    if(entry.certificate){
      items.push(normalizeComponent({
        kind:'certificate',
        title:entry.certificate.title,
        description:entry.certificate.description,
        mainImage:entry.certificate.image,
        images:entry.certificate.images,
      },0));
    }

    if(Array.isArray(entry.events)){
      entry.events.forEach((event,index)=>{
        items.push(normalizeComponent({
          kind:'event',
          title:event?.title||`EVENT ${String(index+1).padStart(2,'0')}`,
          description:event?.description||'Competition and event highlights.',
          mainImage:event?.mainImage||event?.image||'',
          images:event?.images,
        },index+1));
      });
    }

    return items;
  };

  return rawCareer.map(entry=>({
    ...entry,
    tab:normalizeCareerTab(entry.tab),
    intro:String(entry.intro||''),
    links:Array.isArray(entry.links)
      ? entry.links
        .map(link=>{
          if(typeof link==='string') return {label:link,url:link};
          return {
            label:String(link?.label||link?.url||''),
            url:String(link?.url||''),
          };
        })
        .filter(link=>link.url.trim())
      : [],
    components:Array.isArray(entry.components)
      ? entry.components.map((component,index)=>normalizeComponent(component,index))
      : legacyToComponents(entry),
  }));
}

function renderCareerLinks(links){
  if(!Array.isArray(links)||links.length===0) return '';

  const html=links.map(link=>`
    <a class="career-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label||link.url)}</a>
  `).join('');

  return `<div class="career-links">${html}</div>`;
}

function renderImageOrLabel(url,label,alt,labelClass){
  const safeLabel=escapeHtml(label||'');
  const safeAlt=escapeHtml(alt||safeLabel||'image');
  const raw=String(url||'').trim();
  if(!raw) return `<span class="${labelClass}">${safeLabel}</span>`;
  return `<img src="${escapeHtml(raw)}" alt="${safeAlt}" loading="lazy">`;
}

function renderCareerPanel(entry){
  const panelClass=entry.tab===STATE.careerTab?'career-panel':'career-panel hidden';
  const components=(entry.components||[]).map(component=>{
    const isCertificate=component.kind==='certificate';
    const kindLabel=component.kind==='certificate'?'CERTIFICATE':'EVENT';
    const mainImage=renderImageOrLabel(
      component.mainImage,
      'MAIN IMAGE',
      `${component.title} main image`,
      'cert-image-label'
    );

    const shots=(component.images||[]).slice(0,4).map((imageUrl,index)=>`
      <div class="event-shot">${renderImageOrLabel(imageUrl,`IMG ${String(index+1).padStart(2,'0')}`,`${component.title} gallery image ${index+1}`,'event-shot-label')}</div>
    `).join('');

    const gallery=isCertificate ? '' : `
      <div class="event-gallery" aria-label="${escapeHtml(component.title)} gallery images">
        ${shots}
      </div>
    `;

    return `
      <section class="career-item">
        <p class="career-item-kind">${escapeHtml(kindLabel)}</p>
        <div class="cert-card">
          <div class="cert-content">
            <h3 class="cert-title">${escapeHtml(component.title)}</h3>
            <p class="cert-desc">${escapeHtml(component.description)}</p>
          </div>
          <div class="cert-image" aria-hidden="true">${mainImage}</div>
        </div>
        ${gallery}
      </section>
    `;
  }).join('');

  return `
    <article class="${panelClass}" data-career-panel="${escapeHtml(entry.tab)}">
      <p class="career-intro">${escapeHtml(entry.intro)}</p>
      ${renderCareerLinks(entry.links)}
      ${components}
    </article>
  `;
}

function renderCareer(careerEntries){
  const container=document.getElementById('career-panels');
  if(!container) return;
  container.innerHTML=careerEntries.map(renderCareerPanel).join('');
  applyCareerTabFilter(STATE.careerTab);
}

function renderCareerLoadError(){
  const container=document.getElementById('career-panels');
  if(!container) return;
  container.innerHTML='\n    <article class="career-panel" data-career-panel="security">\n      <p class="career-intro">Could not load career.json. Please check file format.</p>\n    </article>\n  ';
}

function enqueueCareerAssets(careerEntries){
  const urls=[];
  careerEntries.forEach(entry=>{
    (entry.components||[]).forEach(component=>{
      if(component.mainImage) urls.push(component.mainImage);
      (component.images||[]).forEach(image=>{ if(image) urls.push(image); });
    });
  });

  urls.forEach(rawUrl=>{
    let normalized;
    try{
      normalized=new URL(rawUrl,window.location.href).href;
    }catch(_err){
      return;
    }
    if(PROJECT_ASSET_CACHE.seen.has(normalized)) return;
    PROJECT_ASSET_CACHE.seen.add(normalized);
    PROJECT_ASSET_CACHE.queue.push(normalized);
  });
}

async function loadCareer(){
  const container=document.getElementById('career-panels');
  if(!container) return [];

  try{
    const res=await fetch('./career.json',{cache:'no-store'});
    if(!res.ok) throw new Error('Failed to load career.json');
    const rawCareer=await res.json();
    if(!Array.isArray(rawCareer)) throw new Error('career.json must be an array');

    const careerEntries=normalizeCareerEntries(rawCareer);
    STATE.career=careerEntries;
    renderCareer(careerEntries);
    enqueueCareerAssets(careerEntries);
    startProjectAssetPreloader();
    return careerEntries;
  }catch(_err){
    renderCareerLoadError();
    return [];
  }
}

function normalizeProjects(rawProjects){
  return rawProjects
    .map(project=>({
      ...project,
      tab:normalizeProjectTab(project.tab),
      githubLink:String(project.githubLink||''),
      demoLink:String(project.demoLink||''),
      image:String(project.image||''),
      year:normalizeProjectYear(project.year),
    }))
    .sort((a,b)=>{
      if(b.year!==a.year) return b.year-a.year;
      return String(a.title||'').localeCompare(String(b.title||''));
    });
}

function renderProjectsLoadError(){
  const grid=document.getElementById('project-grid');
  const countTag=document.getElementById('projects-count-tag');
  if(!grid||!countTag) return;

  countTag.textContent='// 00 / 00 ENTRIES';
  grid.innerHTML='\n    <div class="project-card">\n      <div class="card-left">\n        <div class="card-meta">\n          <div class="card-title">PROJECT DATA ERROR</div>\n          <div class="card-desc">Could not load projects.json.</div>\n          <div class="card-tags"><span class="card-tag">CHECK FILE</span></div>\n        </div>\n        <div class="card-year">0000 // OFFLINE</div>\n      </div>\n      <div class="card-image">'+getProjectIconSvg('monitor')+'</div>\n    </div>\n  ';
}

async function loadProjects(){
  const grid=document.getElementById('project-grid');
  if(!grid) return [];

  try{
    const res=await fetch('./projects.json',{cache:'no-store'});
    if(!res.ok) throw new Error('Failed to load projects.json');
    const rawProjects=await res.json();
    if(!Array.isArray(rawProjects)) throw new Error('projects.json must be an array');

    const projects=normalizeProjects(rawProjects);
    STATE.projects=projects;
    renderProjects(projects);
    enqueueProjectAssets(projects);
    startProjectAssetPreloader();
    return projects;
  }catch(_err){
    renderProjectsLoadError();
    return [];
  }
}

/* ─────────────────────────────
   TIMING UTILS
   ───────────────────────────── */
const wait = ms => new Promise(r => setTimeout(r, ms));

function easeInOut(t){ return t<.5?2*t*t:-1+(4-2*t)*t; }
function animateProp(dur,fn){
  return new Promise(resolve=>{
    const t0=performance.now();
    (function tick(now){
      const t=Math.min((now-t0)/dur,1);
      fn(easeInOut(t),t);
      t<1?requestAnimationFrame(tick):resolve();
    })(t0);
  });
}

/* ─────────────────────────────
   WEB AUDIO BEEPS
   ───────────────────────────── */
let _actx;
function getACtx(){
  if(!_actx) _actx=new(window.AudioContext||window.webkitAudioContext)();
  return _actx;
}
function beep(freq=440,dur=.05,vol=.14,type='square'){
  try{
    const c=getACtx(),o=c.createOscillator(),g=c.createGain();
    o.connect(g);g.connect(c.destination);
    o.type=type;o.frequency.setValueAtTime(freq,c.currentTime);
    g.gain.setValueAtTime(vol,c.currentTime);
    g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+dur);
    o.start();o.stop(c.currentTime+dur);
  }catch(e){}
}
const SFX={
  nav   :()=>beep(200,.04,.1,'square'),
  select:()=>beep(880,.07,.14,'square'),
  coin  :()=>{beep(523,.06,.16,'square');setTimeout(()=>beep(784,.1,.16,'square'),70);},
  back  :()=>beep(160,.05,.1,'square'),
  start :()=>{beep(440,.04,.13,'square');setTimeout(()=>beep(660,.07,.13,'square'),65);},
};

/* ─────────────────────────────
   STARFIELD
   ───────────────────────────── */
const sfCanvas=document.getElementById('starfield');
const sfCtx   =sfCanvas.getContext('2d');
let stars=[],sfRaf;

function buildStars(){
  sfCanvas.width =window.innerWidth;
  sfCanvas.height=window.innerHeight;
  stars=[];
  const n=Math.floor(sfCanvas.width*sfCanvas.height/3600);
  for(let i=0;i<n;i++) stars.push({
    x    :Math.random()*sfCanvas.width,
    y    :Math.random()*sfCanvas.height,
    size :Math.random()<.75?1:2,
    speed:.003+Math.random()*.018,
    phase:Math.random()*Math.PI*2,
  });
}
function drawStars(t){
  sfCtx.clearRect(0,0,sfCanvas.width,sfCanvas.height);
  for(const s of stars){
    const b=.25+.75*Math.abs(Math.sin(s.phase+t*s.speed));
    const v=Math.round(b*255);
    sfCtx.fillStyle=`rgb(${v},${v},${v})`;
    sfCtx.fillRect(Math.round(s.x),Math.round(s.y),s.size,s.size);
  }
}
function startStarfield(){
  if(sfRaf) return;
  let t=0;
  (function loop(){drawStars(++t);sfRaf=requestAnimationFrame(loop);})();
}

/* ─────────────────────────────
   BLINKER (intro anim)
   ───────────────────────────── */
const Blinker={
  els:new Set(),timer:null,vis:true,
  add(el){this.els.add(el);},
  start(){
    this.timer=setInterval(()=>{
      this.vis=!this.vis;const c=this.vis?'#fff':'#000';
      this.els.forEach(el=>el.style.color=c);
    },260);
  },
  stop(){
    clearInterval(this.timer);
    this.els.forEach(el=>el.style.color='#fff');
    this.els.clear();
  },
};

/* ─────────────────────────────
   JITTER (intro anim)
   ───────────────────────────── */
const Jitter={
  els:new Set(),timer:null,
  add(el){this.els.add(el);},
  start(){
    this.timer=setInterval(()=>{
      const ox=Math.random()<.5?0:(Math.random()<.5?1:-1);
      const oy=Math.random()<.7?0:(Math.random()<.5?1:-1);
      this.els.forEach(el=>el.style.textShadow=(ox||oy)?`${ox}px ${oy}px 0 #fff`:'none');
    },90);
  },
  stop(){
    clearInterval(this.timer);
    this.els.forEach(el=>el.style.textShadow='none');
    this.els.clear();
  },
};

/* ─────────────────────────────
   SEG FACTORY
   ───────────────────────────── */
function makeSeg(text,fz){
  const el=document.createElement('div');
  el.className='seg';el.textContent=text;
  el.style.fontSize=fz+'px';
  document.getElementById('stage').appendChild(el);
  return el;
}
function measureSeg(el){
  const s=el.style,o=s.opacity,vi=s.visibility,l=s.left,t=s.top;
  s.opacity='0';s.visibility='hidden';s.left='-9999px';s.top='-9999px';
  const w=el.offsetWidth,h=el.offsetHeight;
  s.opacity=o;s.visibility=vi;s.left=l;s.top=t;
  return{w,h};
}
function placeByLeftEdge(el,lx,cy){
  el.style.left=lx+'px';
  el.style.top=(cy-el.offsetHeight/2)+'px';
}

/* ─────────────────────────────
   CREDITS SYSTEM  (desktop only)
   ───────────────────────────── */
function updateCredits(delta=0){
  STATE.credits=Math.max(0,Math.min(MAX_CREDITS, STATE.credits+delta));
  renderCredits();
  checkGameOver();
}
function renderCredits(){
  document.getElementById('credits-display').textContent=
    `CREDITS ${String(STATE.credits).padStart(2,'0')}`;
}
function checkGameOver(){
  const ic=document.getElementById('insert-coin');
  if(STATE.credits<=0){
    ic.classList.add('active');
    STATE.navLocked=true;
  }else{
    ic.classList.remove('active');
    if(STATE.phase==='menu') STATE.navLocked=false;
  }
}

/* ─────────────────────────────
   MENU SELECTION
   ───────────────────────────── */
function updateSelection(idx){
  document.querySelectorAll('.menu-item').forEach((el,i)=>{
    el.classList.toggle('selected',i===idx);
  });
  STATE.menuIndex=idx;
}

/* ─────────────────────────────
   SECTION SHOW / HIDE
   ───────────────────────────── */
function showSection(id){
  document.querySelectorAll('.section-panel').forEach(p=>p.classList.remove('active'));
  const target=document.getElementById('section-'+id);
  if(!target) return;

  document.getElementById('menu-screen').classList.remove('active');
  document.getElementById('nav-legend').style.display='none';
  if(!isMobileView()) document.getElementById('vline').style.opacity='0';
  document.getElementById('sections-container').classList.add('active');
  target.classList.add('active');

  STATE.activeSection=id;
  STATE.phase='section';
}
function hideSection(){
  document.querySelectorAll('.section-panel').forEach(p=>p.classList.remove('active'));
  document.getElementById('sections-container').classList.remove('active');
  STATE.activeSection=null;

  document.getElementById('menu-screen').classList.add('active');
  if(!isMobileView()){
    document.getElementById('nav-legend').style.display='block';
    document.getElementById('vline').style.opacity='1';
  }
  STATE.phase='menu';
}

function openSelected(){
  if(!isMobileView() && STATE.credits<=0){ beep(110,.1,.2,'sawtooth'); return; }
  SFX.select();
  if(!isMobileView()) updateCredits(-1);
  showSection(MENU_TARGETS[STATE.menuIndex]);
}

/* ─────────────────────────────
   NAV THROTTLE
   ───────────────────────────── */
function lockNav(){
  STATE.navLocked=true;
  setTimeout(()=>{ if(STATE.credits>0||isMobileView()) STATE.navLocked=false; },NAV_THROTTLE);
}

/* ─────────────────────────────
   INTRO → MENU TRANSITION
   ───────────────────────────── */
async function triggerStart(){
  if(!STATE.introReady||STATE.phase!=='intro') return;
  STATE.phase='transitioning';
  SFX.start();

  // Flash sequence
  const flash=document.getElementById('boot-flash');
  for(let i=0;i<5;i++){
    flash.style.opacity=(i%2===0)?'0.85':'0';
    await wait(70);
  }
  flash.style.opacity='0';

  document.getElementById('press-start').style.display='none';
  document.getElementById('intro-subtitle').style.opacity='0';

  const titleEl=document.getElementById('intro-title');
  titleEl.classList.remove('jitter','blink');
  titleEl.style.animation='none';
  titleEl.style.transform='none';

  const rect=titleEl.getBoundingClientRect();
  const introScr=document.getElementById('intro-screen');

  titleEl.style.position='fixed';
  titleEl.style.left=rect.left+'px';
  titleEl.style.top=rect.top+'px';
  titleEl.style.fontSize=rect.height+'px';
  titleEl.style.margin='0';
  titleEl.style.transition='none';

  await wait(16);

  titleEl.style.transition=[
    'font-size .52s cubic-bezier(.77,0,.18,1)',
    'top .52s cubic-bezier(.77,0,.18,1)',
    'left .52s cubic-bezier(.77,0,.18,1)',
    'letter-spacing .42s ease',
    'opacity .28s ease',
  ].join(',');

  titleEl.classList.add('corner-mode');
  titleEl.style.fontSize='0.6rem';
  titleEl.style.letterSpacing='.22em';
  titleEl.style.top='2.2%';
  titleEl.style.left='auto';
  titleEl.style.right='2%';
  titleEl.style.opacity='0';

  await wait(300);
  document.getElementById('corner-logo').style.opacity='1';

  introScr.style.transition='opacity .3s step-end';
  introScr.style.opacity='0';
  introScr.style.pointerEvents='none';
  await wait(380);

  document.getElementById('vline').style.opacity='1';
  const menuScr=document.getElementById('menu-screen');
  menuScr.classList.add('active');
  menuScr.style.opacity='0';
  menuScr.style.transition='opacity .22s step-end';
  await wait(30);
  menuScr.style.opacity='1';
  document.getElementById('nav-legend').style.display='block';

  updateSelection(0);
  STATE.phase='menu';
}

/* ─────────────────────────────
   INTRO ANIMATION PHASES
   ───────────────────────────── */
const CFG={
  bootDelay:220,convergeDur:800,
  holdAfterMeet:450,flipStepDur:55,holdFlipped:320,
  swapDur:480,flipBackDur:55,holdAfterFlip:400,
};

async function phase1_boot(){
  const flash=document.getElementById('boot-flash');
  flash.style.transition='opacity 80ms step-end';
  flash.style.opacity='.15';
  await wait(80); flash.style.opacity='0';
  await wait(CFG.bootDelay);
}

async function phase2_converge(segF,segP){
  const W=window.innerWidth,H=window.innerHeight;
  const{w:fW}=measureSeg(segF),{w:pW}=measureSeg(segP);
  const cx=W/2,finalY=H*.30,baseLeft=cx-(fW+pW)/2;
  const fFL=baseLeft,pFL=baseLeft+fW;
  const fSL=W*.04,pSL=W*.96-pW,startY=H*.50;

  placeByLeftEdge(segF,fSL,startY);
  placeByLeftEdge(segP,pSL,startY);
  segF.style.opacity=segP.style.opacity='1';
  Blinker.add(segF);Blinker.add(segP);Blinker.start();
  Jitter.add(segF);Jitter.add(segP);Jitter.start();

  await animateProp(CFG.convergeDur,e=>{
    const fy=startY+(finalY-startY)*e;
    placeByLeftEdge(segF,fSL+(fFL-fSL)*e,fy);
    placeByLeftEdge(segP,pSL+(pFL-pSL)*e,fy);
  });
  placeByLeftEdge(segF,fFL,finalY);
  placeByLeftEdge(segP,pFL,finalY);
  return{fFinalLeft:fFL,pFinalLeft:pFL,fW,pW};
}

async function phase3_flip(segF,segP){
  for(const s of[1,.6,.2,-.2,-.6,-1]){
    segF.style.transform=segP.style.transform=`scaleY(${s})`;
    await wait(CFG.flipStepDur);
  }
  await wait(CFG.holdFlipped);
}

async function phase4_swap(segF,segP,{fFinalLeft:fFL,pFinalLeft:pFL}){
  await animateProp(CFG.swapDur,e=>{
    segF.style.left=(fFL+(pFL-fFL)*e)+'px';
    segP.style.left=(pFL+(fFL-pFL)*e)+'px';
  });
  segF.style.left=pFL+'px';segP.style.left=fFL+'px';
  await wait(200);
}

async function phase4b_flipBack(segF,segP){
  for(const s of[-1,-.6,-.2,.2,.6,1]){
    segF.style.transform=segP.style.transform=`scaleY(${s})`;
    await wait(CFG.flipBackDur);
  }
  await wait(CFG.holdAfterFlip);
}

async function revealFinal(){
  Blinker.stop();Jitter.stop();
  const stage=document.getElementById('stage');
  stage.style.transition='opacity .25s step-end';
  stage.style.opacity='0';
  await wait(300);

  buildStars();startStarfield();
  document.getElementById('starfield').style.opacity='1';
  await wait(150);
  document.getElementById('hline-top').style.opacity='1';
  document.getElementById('hline-bottom').style.opacity='1';

  const introScr=document.getElementById('intro-screen');
  introScr.style.transition='opacity .4s step-end';
  introScr.style.opacity='1';
  introScr.classList.add('visible');

  await wait(300);
  document.getElementById('credits-group').style.opacity='1';
  document.getElementById('bottom-left').style.opacity='1';
  document.getElementById('boot-header').style.opacity='1';

  STATE.introReady=true;
}

async function runIntro(){
  await document.fonts.ready;
  const fz=Math.min(window.innerWidth*.055,80);
  await phase1_boot();
  const segF=makeSeg('folio',fz);
  const segP=makeSeg('port',fz);
  await wait(30);
  const layout=await phase2_converge(segF,segP);
  await wait(CFG.holdAfterMeet);
  await phase3_flip(segF,segP);
  await phase4_swap(segF,segP,layout);
  await phase4b_flipBack(segF,segP);
  await revealFinal();
}

/* ─────────────────────────────
   MOBILE INIT  (skip intro)
   ───────────────────────────── */
async function initMobile(){
  await document.fonts.ready;

  buildStars();startStarfield();

  // Show structural chrome immediately
  document.getElementById('hline-top').style.opacity='1';
  document.getElementById('hline-bottom').style.opacity='1';
  document.getElementById('corner-logo').style.opacity='1';
  document.getElementById('boot-header').style.opacity='.4';

  // Show menu
  const menuScr=document.getElementById('menu-screen');
  menuScr.classList.add('active');
  updateSelection(0);
  STATE.phase='menu';
}

/* ─────────────────────────────
   KEYBOARD HANDLER
   ───────────────────────────── */
document.addEventListener('keydown',e=>{

  // INSERT COIN — key X (desktop only)
  if(!isMobileView() && e.key.toLowerCase()==='x'){
    SFX.coin();
    updateCredits(+1);
    // Flash the credits group
    const el=document.getElementById('credits-group');
    el.style.opacity='.3';
    setTimeout(()=>el.style.opacity='1',130);
    return;
  }

  // INTRO
  if(STATE.phase==='intro'){
    if(STATE.introReady) triggerStart();
    return;
  }

  // SECTION: back
  if(STATE.phase==='section'){
    if(e.key==='Escape'||e.key==='Backspace'){
      e.preventDefault();
      SFX.back();
      hideSection();
    }
    return;
  }

  // MENU NAVIGATION
  if(STATE.phase!=='menu'||STATE.navLocked) return;

  if(e.key==='ArrowUp'){
    e.preventDefault();
    SFX.nav();
    if(!isMobileView()) updateCredits(-1);
    updateSelection((STATE.menuIndex-1+MENU_TARGETS.length)%MENU_TARGETS.length);
    lockNav();
    return;
  }
  if(e.key==='ArrowDown'){
    e.preventDefault();
    SFX.nav();
    if(!isMobileView()) updateCredits(-1);
    updateSelection((STATE.menuIndex+1)%MENU_TARGETS.length);
    lockNav();
    return;
  }
  if(e.key==='Enter'||e.key===' '){
    e.preventDefault();
    openSelected();
  }
});

/* ─────────────────────────────
   MOUSE — menu items
   ───────────────────────────── */
document.querySelectorAll('.menu-item').forEach(el=>{
  el.addEventListener('mouseenter',()=>{
    if(STATE.phase!=='menu'||STATE.navLocked) return;
    const idx=parseInt(el.dataset.index);
    if(idx!==STATE.menuIndex){
      SFX.nav();
      if(!isMobileView()) updateCredits(-1);
      updateSelection(idx);
      lockNav();
    }
  });
  el.addEventListener('click',()=>{
    if(STATE.phase!=='menu') return;
    updateSelection(parseInt(el.dataset.index));
    openSelected();
  });
});

/* ─────────────────────────────
   BACK BUTTONS
   ───────────────────────────── */
document.querySelectorAll('[data-back]').forEach(btn=>{
  btn.addEventListener('click',()=>{ SFX.back(); hideSection(); });
});

/* ─────────────────────────────
   RESIZE
   ───────────────────────────── */
window.addEventListener('resize',()=>{ if(sfRaf){ buildStars(); } });

/* ─────────────────────────────
   BOOT
   ───────────────────────────── */
window.addEventListener('load', async ()=>{
  bindProjectTabs();
  bindCareerTabs();
  applyCareerTabFilter(STATE.careerTab);

  // Start project data + asset preloading immediately while intro animates.
  const projectsLoadPromise=loadProjects();
  const careerLoadPromise=loadCareer();

  isMobileView() ? initMobile() : runIntro();

  // Keep loading pipeline alive independently from UI flow.
  await Promise.all([projectsLoadPromise,careerLoadPromise]);
});