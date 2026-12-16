(() => {
  'use strict';

  const $ = (q, scope = document) => scope.querySelector(q);
  const $$ = (q, scope = document) => [...scope.querySelectorAll(q)];
  const html = document.documentElement;
  const zh = html.lang === 'zh-CN';
  const say = (en, cn) => zh ? cn : en;
  const {works, aliases, tiers} = JSON.parse($('#catalog').textContent);
  const base = document.body.dataset.base;
  const bySlug = new Map(works.map(work => [work.slug, work]));
  const viewer = $('#viewer');
  const search = $('#index');
  const query = $('#query');
  const results = $('#results');
  const zoom = $('#art');
  const menu = $('.menu');
  const cards = $$('.work');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const behavior = () => motion.matches ? 'instant' : 'smooth';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);
  const icon = id => '<svg aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  const external = (url, label) => '<a rel="noopener noreferrer" target="_blank" href="' +
    esc(url) + '">' + esc(label) + icon('out') + '</a>';
  const count = (n, name, unit) => say(n + ' ' + name + (n === 1 ? '' : 's'), n + ' ' + unit);
  const sep = '<span class="sep" aria-hidden="true">·</span>';
  const years = (w,runs=w.runs) => {
    const start = runs[0].year, end = runs.at(-1).year;
    return start === end ? start : start + '–' + end;
  };
  const normalize = t => String(t).normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s×☆]/gu, '');
  const people = new Map();
  const lookup = new Map();
  const titleLang = title => /[\u3040-\u9fff]/.test(title) ? 'zh-CN' : 'en';
  const formatTitle = title => esc(title).replace(/(×|:)(?=[A-Za-z])/g,'$1<wbr>');
  // Only explicitly documented alternate credits share a filmography.
  // Display the original name on each production, including past pen names.
  const namesByPerson = new Map();
  for (const group of aliases.groups) {
    for (const name of group.names) namesByPerson.set(name,group);
  }
  // Two creators can share an exact credit spelling. Keep a stable profile
  // key in the index in that case, while displaying the name as credited.
  const personKey = (name,run) => {
    const id=run?.identities?.[name];
    return id ? name+'~'+id : namesByPerson.get(name)?.names[0] || name;
  };
  const displayName = key => key.replace(/~\d+$/,'');
  const enhancedName = name => (namesByPerson.get(name)?.names || [name])
    .map(n=>n+' '+(aliases.terms[n] || '')).join(' ');
  for (const w of works) {
    const names = new Set(w.runs.flatMap(r => Object.values(r.credits).flat().map(n=>personKey(n,r))));
    for (const name of names) {
      if (!people.has(name)) people.set(name, []);
      people.get(name).push(w);
    }
    const title = normalize([w.title,w.native,...w.aliases].join(' '));
    const runs = w.runs.map(r => normalize([r.year,r.label,r.labelZh,
      ...Object.values(r.credits).flat().map(enhancedName)].join(' ')));
    lookup.set(w.slug,{title,runs});
  }

  const ambient = $('.ambient');
  function sunlight(enabled) {
    html.classList.toggle('still', !enabled);
    ambient.setAttribute('aria-pressed', String(enabled));
    ambient.title = enabled ? say('Pause sunlight','暂停光影') : say('Resume sunlight','恢复光影');
  }
  try { sunlight(localStorage.getItem('anime.daylight') !== 'off'); } catch { sunlight(true); }
  ambient.addEventListener('click', () => {
    const enabled = html.classList.contains('still');
    sunlight(enabled);
    try { localStorage.setItem('anime.daylight', enabled ? 'on' : 'off'); } catch {}
  });
  function header() {
    html.classList.toggle('scrolled', window.scrollY > 42);
  }
  window.addEventListener('scroll',header,{passive:true});
  header();
  document.addEventListener('click', e => {
    if (!e.target.closest('.menu summary')) menu.open = false;
  });
  menu.addEventListener('focusout', e => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
  });

  // Native lazy loading alone may preload a long horizontal rail. Request the
  // visible art plus its immediate neighbours, keeping a no-script fallback.
  function revealCover(link) {
    if (!link) return;
    const frame = $('.print',link);
    if (!frame || $('img',frame)) return;
    const w = bySlug.get(link.dataset.slug);
    const img = new Image(w.width,w.height);
    img.alt = '';
    img.decoding = 'async';
    img.className = 'developing';
    img.addEventListener('load',()=>img.classList.remove('developing'),{once:true});
    img.src = base+'/covers/'+w.slug+'.webp';
    frame.replaceChildren(img);
  }
  const covers = 'IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const link = entry.target;
      covers.unobserve(link);
      revealCover(link);
      revealCover(link.nextElementSibling);
      revealCover(link.previousElementSibling);
    }
  },{rootMargin:'135px 0px'}) : null;

  // Native scrolling on touch and trackpads. Mouse dragging is optional.
  function setupShelf(chapter) {
    const rail = $('.rail',chapter);
    const expand = $('.view-all',chapter);
    const prev = $('.prev',chapter), next = $('.next',chapter);
    const thumb = $('.track i',chapter);
    const items = $$('.work',rail);
    for (const item of items) {
      if (covers) covers.observe(item);
      else revealCover(item);
    }
    rail.addEventListener('focusin',e=>revealCover(e.target.closest('.work')));
    let drag, current = 0, suppressClick = false;
    const columns = () => parseInt(getComputedStyle(rail).getPropertyValue('--count'),10);
    const stride = () => items.length > 1 ? items[1].getBoundingClientRect().left - items[0].getBoundingClientRect().left : 1;
    function progress() {
      const remaining = rail.scrollWidth - rail.clientWidth;
      const fraction = Math.min(1,columns() / items.length);
      const ratio = Math.max(0,Math.min(1,rail.scrollLeft/Math.max(1,remaining)));
      prev.hidden = next.hidden = thumb.parentElement.hidden = items.length <= columns();
      prev.disabled = rail.scrollLeft < 2;
      next.disabled = rail.scrollLeft >= remaining - 2;
      thumb.style.width = (fraction * 100) + '%';
      thumb.style.left = (100 * ratio * (1-fraction)) + '%';
    }
    rail.addEventListener('scroll',progress,{passive:true});
    if ('ResizeObserver' in window) new ResizeObserver(progress).observe(rail);
    else window.addEventListener('resize',progress);
    rail.addEventListener('dragstart',e=>e.preventDefault());
    function page(direction) {
      if (items.length <= columns()) return;
      const pos = Math.round(rail.scrollLeft / stride());
      const stop = Math.min(items.length-columns(),Math.max(0,pos+direction*columns()));
      items.slice(stop,stop+columns()).forEach(revealCover);
      rail.scrollTo({left:stride()*stop,behavior:behavior()});
    }
    next.addEventListener('click', () => page(1));
    prev.addEventListener('click', () => page(-1));
    expand.addEventListener('click', () => {
      const open = !chapter.classList.contains('expanded');
      if (open) current = Math.round(rail.scrollLeft / stride());
      chapter.classList.toggle('expanded',open);
      expand.setAttribute('aria-expanded',String(open));
      $('span',expand).textContent = open ? say('Show less','收起') : say('View all','查看全部');
      $('use',expand).setAttribute('href',open ? '#i-fold' : '#i-grid');
      if (!open) rail.scrollLeft = current * stride();
      else rail.scrollLeft = 0;
      progress();
    });
    rail.addEventListener('pointerdown', e => {
      suppressClick = false;
      if (e.pointerType!=='mouse' || e.button!==0 || chapter.classList.contains('expanded')) return;
      drag = {x:e.clientX, start:rail.scrollLeft, pointer:e.pointerId, moved:false};
    });
    rail.addEventListener('pointermove', e => {
      if (!drag || drag.pointer!==e.pointerId || !e.buttons) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx)>6 && !drag.moved) {
        drag.moved = true;
        rail.setPointerCapture(e.pointerId);
        rail.classList.add('dragging');
      }
      if(drag.moved) rail.scrollLeft = drag.start - dx;
    });
    const endDrag = () => {
      if (drag?.moved) {
        const stop = Math.round(rail.scrollLeft / stride());
        rail.classList.remove('dragging');
        suppressClick = true;
        rail.scrollTo({left:stop*stride(),behavior:behavior()});
      }
      drag = null;
    };
    rail.addEventListener('pointerup',endDrag);
    rail.addEventListener('pointercancel',endDrag);
    rail.addEventListener('pointerleave',e=>{ if(!e.buttons || !drag?.moved) endDrag(); });
    rail.addEventListener('lostpointercapture',endDrag);
    rail.addEventListener('click',e => {
      if (suppressClick && e.detail) {e.preventDefault(); e.stopPropagation();}
      suppressClick = false;
    },true);
    rail.addEventListener('keydown', e => {
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
      e.preventDefault();
      const i = items.indexOf(e.target.closest('.work'));
      const step = e.key==='Home' ? 0 : e.key==='End' ? items.length-1 : i+(e.key==='ArrowLeft'?-1:1);
      items[step]?.focus();
    });
    progress();
  }

  // Crew lists use the names in the original credits. A name can connect several titles.
  const labels = {
    chief:['Chief director','总监督'],director:['Director','监督'],seriesDirector:['Series director','系列监督'],
    series:['Series composition','系列构成'],
    writing:['Screenplay','编剧'],music:['Music','作曲'],studio:['Animation','动画制作'],
    producer:['Producer','制片人'],chiefProducer:['Chief producer','总制片人'],
    planningProducer:['Planning producer','企划制片人'],
    animationProducer:['Animation producer','动画制片人'],musicProducer:['Music producer','音乐制作人'],
    associateProducer:['Associate producer','协力制片人'],productionSupervision:['Production supervision','制作统筹'],
    directingSupport:['Directing support','监督协力'],
    musicUnit:['Music team','音乐团队'],executiveDirector:['Executive director','执行导演'],
    assistantDirector:['Assistant director','副导演'],
    otherScript:['Writing (Bangumi)','编剧（Bangumi）'],storyboard:['Storyboard','分镜'],original:['Original work','原作'],
    concept:['Original concept','原案'],characters:['Original character design','角色原案'],
    design:['Character design','角色设计'],chiefAnimation:['Chief animation director','总作画监督'],
    actionDirection:['Action director','动作监督'],cgDirector:['CG director','CG 监督'],
    art:['Art direction','美术监督'],
    color:['Color design','色彩设计'],photography:['Cinematography','摄影监督'],
    conceptArt:['Concept art','概念美术'],modeling:['3D modeling','三维建模'],
    compositing:['Compositing director','合成监督'],photographySupervisor:['Camera supervision','摄影监修'],
    editing:['Editing','剪辑'],sound:['Sound direction','音响监督'],voiceDirection:['Voice direction','配音导演']
  };
  function profiles(key) {
    const id=key.match(/~(\d+)$/)?.[1] || aliases.profiles?.[key];
    const urls=[];
    const direct=aliases.websites?.[key];
    if (direct) urls.push([direct,say('Official profile','官方资料')]);
    if (id) urls.push(['https://bgm.tv/person/'+id,say('Bangumi profile','Bangumi 资料')]);
    const group=namesByPerson.get(key);
    if (group && !urls.some(([url])=>url===group.source)) {
      urls.push([group.source,say('Also credited as ','其他署名 · ')+group.names.slice(1).join(' / ')]);
    }
    return urls;
  }
  function nameTag(name,spotlight) {
    const key = personKey(name,currentWork.runs[currentRun]);
    const n = people.get(key).length;
    const text = esc(name);
    const style = key === personKey(spotlight) ? 'name current-person' : 'name';
    const solo=n===1;
    if ((solo && !profiles(key).length) || (key===artist && search.open)) {
      return '<span class="'+style+'">' + text + '</span>';
    }
    const clue = solo ? say('Profile and credits','查看资料与署名') :
      say('See all ' + n + ' titles','查看参与的 ' + n + ' 部作品');
    return '<button class="'+style+(solo?' solo':'')+'" data-credit="' + esc(key) +
      '" title="' + clue + '" aria-haspopup="dialog">' + text + '</button>';
  }
  function creditRow(credits,key,spotlight,matched=false) {
    const names = credits[key];
    if (!names?.length) return '';
    let label = matched ? say('Series composition & screenplay','系列构成与编剧') : say(...labels[key]);
    if (key==='design' && credits.executiveDirector) label=say('Design','设计');
    if (key==='writing' && credits.otherScript) label=say('Writing (Bilibili)','编剧（哔哩哔哩）');
    if (!zh && names.length>1 && /(?:director|producer)$/i.test(label)) label+='s';
    const lang=currentWork.language || (names.every(n=>titleLang(n)==='en')?'en':'ja');
    return '<div class="credit"><dt>' + label + '</dt><dd class="' + key + '" lang="'+lang+'">' +
      names.map(name=>nameTag(name,spotlight)).join('') + '</dd></div>';
  }
  function runName(w,run) {
    let name = (zh && run.labelZh) || run.label || say('Season ' + run.season, '第 ' + run.season + ' 季');
    if (run.part && !run.label) name += say(' · Part ' + run.part, ' · 第 ' + run.part + ' 部分');
    if (w.format==='editions') name += run.season===1 ? say(' broadcast',' 初播') : say(' additions',' 新作');
    return name;
  }
  function metadata(w) {
    const max = Math.max(...w.runs.map(r=>r.season));
    const episodes = w.runs.reduce((sum,r)=>sum+r.episodes,0);
    const summary = [years(w)];
    if (w.format==='film') summary.push(say('Film','剧场版'));
    else {
      if (w.format==='ova') summary.push('OVA');
      if (w.format==='web') summary.push(say('Web series','网络动画'));
      if (max>1) {
        if (w.format==='parts') summary.push(count(w.parts||max,'part','部'));
        else if (w.format==='series') summary.push(say(max + ' series',max + ' 部'));
        else if (w.format!=='editions') summary.push(count(max,'season','季'));
      }
      summary.push(count(episodes,'episode','集'));
    }
    return summary.map((value,i) => '<span>' + (i?sep:'') + value + '</span>').join('');
  }

  let currentWork, currentRun = 0, returnFocus, resultSet = [], artist = '';
  let creatorMode = false, visiblePeople = 40;
  const languages = $$('.language-switch');
  const otherEdition = languages[0].getAttribute('href').split('#')[0];
  const switchLanguage = hash => languages.forEach(a => a.setAttribute('href',otherEdition + hash));
  const workPath = (w,run=0) => '#title/' + w.slug + (run ? '/'+(run+1) : '');
  function setRun(i) {
    const w = currentWork;
    currentRun = w.runs[i] ? i : 0;
    const run = w.runs[currentRun];
    const c = run.credits;
    const principal = ['studio','chief','director','seriesDirector','executiveDirector','series','writing','otherScript','music','musicUnit'];
    principal.push(c.producer ? 'producer' : c.planningProducer ? 'planningProducer' : 'animationProducer');
    // Keep the credit that brought the reader here in view, even for a supporting role.
    const spotlight = matchedPerson(w,run);
    const selected = spotlight ? jobs(run,spotlight) : [];
    const visible = [...new Set([...selected,...principal])];
    const more = Object.keys(labels).filter(k=>c[k]&&!visible.includes(k));
    const open = $('.more',viewer)?.open;
    const runMeta = (release) => (w.format==='editions' ? '' : release.year+' · ') +
      count(release.episodes,'episode','集');
    const pick = w.runs.length < 2 ? '' :
      '<label class="release-pick"><span aria-hidden="true" class="release-readout"><span>' +
      esc(runName(w,run)) + '</span><span>' + runMeta(run) + '</span></span>' +
      '<select aria-label="' + say('Credits by season','按季查看主创') + '">' +
      w.runs.map((release,j) => {
        const text = [runName(w,release),runMeta(release)];
        return '<option value="'+j+'"'+ (j===currentRun?' selected':'') +'>'+esc(text.join('  ·  '))+'</option>';
      }).join('') + '</select>' + icon('down') + '</label>';
    const sameWriters = c.series && c.series.length===c.writing?.length && c.series.every(n=>c.writing.includes(n));
    const list = keys => keys.map(k=>{
      if(sameWriters && k==='writing') return '';
      return creditRow(c,k,spotlight,sameWriters && k==='series');
    }).join('');
    const source = 'https://bgm.tv/subject/' + run.source;
    const note = w.note ? '<p class="release-note">'+esc(say(...w.note))+'</p>' : '';
    const rights = w.copyright ? '<p class="rights" lang="'+(w.language||'ja')+'">'+esc(w.copyright)+'</p>' : '';
    $('#crew').innerHTML = note + pick +
      '<dl class="credits">' + list(visible) + '</dl>' +
      (more.length ? '<details class="more"'+(open?' open':'')+'><summary>' +
        say('More credits','更多主创') + '</summary><dl>' + list(more) + '</dl></details>' : '') +
      '<div class="source-links">' +
      (run.staffPage && run.staffPage!==w.official ? external(run.staffPage,say('Staff credits','署名来源')) : '') +
      external(source,say('Credits on Bangumi','资料 · Bangumi')) +
      (run.supplement ? external(run.supplement,say('Additional credits','补充署名')) : '') +
      (run.editingSource ? external(run.editingSource,say('Editing credits','剪辑资料')) : '') +
      external(w.artwork,say('Artwork source','图片出处')) + '</div>' + rights;
    $('.spoken-title').textContent = w.title + (w.runs.length>1 ? ' · ' + runName(w,run) : '');
    switchLanguage(workPath(w,currentRun));
  }
  function render(w, index) {
    currentWork = w;
    const originalLang=w.language || (titleLang(w.native)==='en' ? 'en' : 'ja');
    const native = normalize(w.title) !== normalize(w.native) ?
      '<p class="native" lang="'+originalLang+'">' + esc(w.native) + '</p>' : '';
    const src = base + '/art/' + w.slug + '.webp';
    const title = esc(w.title);
    $('#detail').innerHTML =
      '<figure><button class="poster" aria-label="'+say('View full poster','查看大图')+'">' +
      '<img src="'+src+'" width="'+w.width+'" height="'+w.height+'" alt="'+title+'">' + icon('zoom') +
      '</button></figure><div class="information"><div class="intro">' +
      '<h2 id="work-title" lang="'+titleLang(w.title)+'">'+formatTitle(w.title)+'</h2>' + native +
      '<p class="summary">' + metadata(w) + '</p><div class="official">' +
      external(w.official,say('Official site','官方网站')) + '</div></div><div id="crew"></div></div>';
    $('.current-tier').textContent = tiers[w.tier-1];
    $('.current-tier').hidden = search.open;
    $('.return').hidden = !search.open;
    $('.return span').textContent = say('Results','搜索结果');
    setRun(index);
    viewer.scrollTop = 0;
    const only = search.open ? resultSet.length<2 : works.filter(x=>x.tier===w.tier).length < 2;
    $('.previous-work').hidden = $('.next-work').hidden = only;
    if (!viewer.open) viewer.showModal();
  }
  $('#detail').addEventListener('change',e => {
    if (!e.target.matches('select')) return;
    setRun(Number(e.target.value));
    writePath(workPath(currentWork,currentRun),true);
    $('.release-pick select').focus({preventScroll:true});
  });
  $('#detail').addEventListener('click',e => {
    const credit=e.target.closest('[data-credit]');
    if (credit) {
      const name=credit.dataset.credit;
      openIndex({term:name,person:name});
    }
    if(e.target.closest('.poster')) {
      const picture = $('img',zoom);
      picture.src = $('.poster img',viewer).src;
      picture.alt = currentWork.title;
      zoom.showModal();
    }
  });
  function nextWork(change) {
    const choices = search.open ? resultSet : works.filter(w=>w.tier===currentWork.tier);
    const i = choices.indexOf(currentWork);
    const next = choices[(i+change+choices.length)%choices.length];
    if (!next) return;
    render(next,matchedRun(next));
    writePath(workPath(next,currentRun),true);
  }
  $('.previous-work').addEventListener('click',()=>nextWork(-1));
  $('.next-work').addEventListener('click',()=>nextWork(1));

  // Index each credit once per title, even when the same team returns for a new season.
  const creatorList = [];
  const roleSelect = $('#role-select');
  const titlePlaceholder = query.placeholder;
  const roleGroups = {
    all:[say('All roles','全部职务'),Object.keys(labels)],
    director:[say('Direction','监督'),['director','chief','seriesDirector','executiveDirector','assistantDirector','directingSupport']],
    writing:[say('Writing','编剧与系列构成'),['writing','series','otherScript']],
    music:[say('Music','作曲'),['music','musicUnit']],
    producer:[say('Production','制片'),['producer','chiefProducer','planningProducer','animationProducer','musicProducer','associateProducer','productionSupervision']],
    studio:[say('Animation studios','动画制作'),['studio']],
    original:[say('Original work','原作与原案'),['original','concept','characters']],
    design:[say('Character design','角色设计'),['design']],
    animation:[say('Animation and CG','作画与 CG'),['chiefAnimation','actionDirection','cgDirector','modeling']],
    visual:[say('Art, color and camera','美术、色彩与摄影'),['art','color','photography','storyboard','conceptArt','compositing','photographySupervisor']],
    editing:[say('Editing','剪辑'),['editing']],
    sound:[say('Sound and voice direction','音响与配音监督'),['sound','voiceDirection']]
  };
  for (const [value,[label]] of Object.entries(roleGroups)) roleSelect.add(new Option(label,value));
  const roleKeys = () => roleGroups[roleSelect.value][1];
  const jobs = (run,name,keys=roleKeys()) => keys.filter(key=>
    run.credits[key]?.some(n=>personKey(n,run)===personKey(name)));
  const creditRoles = (w,name,keys) => new Set(w.runs.flatMap(r=>jobs(r,name,keys)));
  const describe = keys => [...keys].map(role=>say(...labels[role])).join(' / ');
  const searchTerms = () => query.value.trim().split(/\s+/).map(normalize).filter(Boolean);
  const termsMatch = (terms,text) => terms.every(t=>text.includes(t));
  const status = $('.index-info [role=status]');
  function creatorMatches() {
    if (!creatorList.length) {
      for (const [name,titles] of people) {
        const roles = titles.map(w=>creditRoles(w,name,roleGroups.all[1]));
        creatorList.push({name, norm:normalize(enhancedName(displayName(name))), titles, roles});
      }
    }
    const terms=searchTerms(), keys=roleKeys();
    const entries=[];
    for(const entry of creatorList) {
      if(!termsMatch(terms,entry.norm)) continue;
      const roles=new Set();
      const titles=entry.titles.filter((w,i)=>{
        let include=false;
        for(const role of entry.roles[i]) if(keys.includes(role)) {roles.add(role); include=true;}
        return include;
      });
      if(titles.length) entries.push({name:entry.name,titles,roles});
    }
    return entries.sort((a,b)=>b.titles.length-a.titles.length);
  }
  function personRow({name,titles,roles}) {
    const also = namesByPerson.get(name)?.names.slice(1) || [];
    const showRole = roleKeys().length>1 && !(roleSelect.value==='music' && roles.has('music'));
    const line = [...also,showRole ? describe(roles) : ''].filter(Boolean).join(' · ');
    const detail = line ? '<span class="byline">'+esc(line)+'</span>' : '';
    const examples=titles.slice(0,3).map(w=>'<img loading="lazy" alt="" src="'+base+'/covers/'+w.slug+'.webp">');
    return '<button class="result creator" data-person="'+esc(name)+'"><span><span class="work-name" lang="ja">'+
      esc(displayName(name))+'</span>'+detail+'</span><span class="examples">'+
      examples.join('')+'</span><span class="count">'+count(titles.length,'title','部')+'</span>'+icon('next')+'</button>';
  }
  function matchedPerson(w,run) {
    if (!search.open) return '';
    if (artist) return jobs(run,artist).length ? artist : '';
    const {title}=lookup.get(w.slug);
    const terms=searchTerms().filter(t=>!title.includes(t) && t!==String(run.year));
    if (!terms.length) return '';
    const match=Object.values(run.credits).flat().find(name=>termsMatch(terms,normalize(enhancedName(name))));
    return match && run.identities?.[match] ? personKey(match,run) : (match || '');
  }
  // A year and a creator must match the same release. A change of team
  // between seasons should never attribute the new staff to the earlier one.
  function matchingRuns(w,terms) {
    if (artist) return w.runs.filter(r=>jobs(r,artist).length);
    const {title,runs}=lookup.get(w.slug);
    const creditTerms=terms.filter(t=>!title.includes(t));
    return creditTerms.length ? w.runs.filter((_,i)=>termsMatch(creditTerms,runs[i])) : w.runs;
  }
  const foundRuns=new Map();
  function matchedRun(w) {
    if (!search.open) return 0;
    return Math.max(0,w.runs.indexOf(foundRuns.get(w)?.[0]));
  }
  function titleRow(w) {
    const i=matchedRun(w);
    const name=matchedPerson(w,w.runs[i]);
    const credited = artist && namesByPerson.has(artist) ?
      Object.values(w.runs[i].credits).flat().find(n=>personKey(n,w.runs[i])===artist) : name;
    const task=name ? jobs(w.runs[i],name) : [];
    const detail=name ? (credited===artist ? '' : displayName(credited)+' · ')+describe(task) : tiers[w.tier-1];
    return '<a class="result" data-slug="'+w.slug+'" href="'+workPath(w,i)+'">' +
      '<img src="'+base+'/covers/'+w.slug+'.webp" loading="lazy" alt=""><div><span class="work-name" lang="'+
      titleLang(w.title)+'">'+formatTitle(w.title)+'</span><span class="byline">'+years(w,foundRuns.get(w))+sep+esc(detail)+
      '</span></div>'+icon('next')+'</a>';
  }
  function refreshSearch(top=0) {
    query.placeholder=creatorMode?say('Creator or studio','主创姓名或制作公司'):titlePlaceholder;
    $('.titles-mode').setAttribute('aria-pressed',String(!creatorMode));
    $('.people-mode').setAttribute('aria-pressed',String(creatorMode));
    $('.role-filter').hidden=!creatorMode;
    $('.clear').hidden=!query.value;
    if(creatorMode) {
      const entries=creatorMatches();
      status.textContent=count(entries.length,'credit','条署名');
      resultSet=[];
      results.innerHTML=entries.slice(0,visiblePeople).map(personRow).join('') +
        (entries.length>visiblePeople?'<button class="load-more">'+say('Show more','加载更多')+'</button>':'');
    } else {
      const terms=searchTerms();
      foundRuns.clear();
      for (const w of artist ? people.get(artist) : works) {
        const matches=matchingRuns(w,terms);
        if (matches.length) foundRuns.set(w,matches);
      }
      resultSet=[...foundRuns.keys()];
      status.textContent=count(resultSet.length,'title','部作品');
      const links=artist ? profiles(artist) : [];
      const profile=links.length ? '<div class="other-names">'+
        links.map(([url,label])=>external(url,label)).join('')+'</div>' : '';
      results.innerHTML=profile+resultSet.map(titleRow).join('');
    }
    if(!results.childElementCount) results.innerHTML='<p class="no-match">' +
      (creatorMode?say('No matches. Try another name or role.','没有找到相关主创。试试其他名字或职务。') :
      say('No matches. Try another title, name or year.','没有找到相关作品。试试其他片名、人名或年份。'))+'</p>';
    results.scrollTop=top;
  }
  function changeSearch(mode) {
    if(!mode || !creatorMode) roleSelect.value='all';
    creatorMode=mode;
    artist='';
    visiblePeople=40;
    refreshSearch();
    writePath(indexPath(),true);
  }
  $('.people-mode').addEventListener('click',()=>{
    if(creatorMode) return;
    if (artist) query.value='';
    changeSearch(true);
  });
  $('.titles-mode').addEventListener('click',()=>{if (creatorMode) changeSearch(false);});
  roleSelect.addEventListener('change',()=>changeSearch(true));
  query.addEventListener('input',()=>changeSearch(creatorMode));
  query.addEventListener('keydown',e=>{
    const first=$('.result',results);
    if ((e.key==='Enter'||e.key==='ArrowDown') && !e.isComposing && first) {
      e.preventDefault();
      if (e.key==='ArrowDown') first.focus();
      else first.click();
    }
  });
  $('.clear').addEventListener('click',()=>{query.value='';changeSearch(creatorMode);query.focus();});
  results.addEventListener('keydown',e=>{
    if (!['ArrowUp','ArrowDown'].includes(e.key) || !e.target.matches('.result,.load-more')) return;
    e.preventDefault();
    if (e.key==='ArrowDown') e.target.nextElementSibling?.focus();
    else if (e.target.previousElementSibling?.matches('.result')) e.target.previousElementSibling.focus();
    else query.focus();
  });
  results.addEventListener('click',e=>{
    const item=e.target.closest('.creator');
    if (item) {
      const name=item.dataset.person;
      openIndex({term:name,person:name,role:roleSelect.value});
    } else if(e.target.closest('.load-more')) {
      const start=visiblePeople;
      visiblePeople+=40;
      refreshSearch(results.scrollTop);
      results.children[start]?.focus({preventScroll:true});
    } else useLink(e);
  });

  // A shared URL identifies a work and its edition, or a name in the credits.
  // Free-text queries and scroll positions stay in the current tab's history.
  const indexPath = () => {
    const role=roleSelect.value==='all'?'':'/'+roleSelect.value;
    if(creatorMode) return '#creators'+role;
    return artist?'#creator/'+encodeURIComponent(artist)+role:'#search';
  };
  const indexState = () => ({
    term:query.value,person:artist,mode:creatorMode,role:roleSelect.value,
    limit:visiblePeople,top:results.scrollTop
  });
  function indexNavigation() {
    const back = (history.state?.animeDepth || 0) > 1 || Boolean(history.state?.parentDialog);
    $('.back-index').hidden=!back;
    $('.search-box>svg').style.display=back?'none':'';
  }
  function writePath(hash,replace=false) {
    const method = replace ? 'replaceState' : 'pushState';
    const depth = (history.state?.animeDepth || 0) + (replace ? 0 : 1);
    const parentDialog=replace ? history.state?.parentDialog :
      /^#(title|search|creators?)(\/|$)/.test(location.hash);
    const state = {animeDepth:depth,parentDialog,index:search.open?indexState():null};
    history[method](state,'',hash || location.href.split('#')[0]);
    switchLanguage(hash);
    if(search.open && !viewer.open) indexNavigation();
  }
  function openIndex({term='',person='',mode=false,role='all',top=0,limit=40}={},write=true) {
    const sameDialog=search.open && !viewer.open;
    if (!viewer.open && !search.open) returnFocus=document.activeElement;
    if (write && sameDialog) writePath(indexPath(),true);
    if (viewer.open) viewer.close();
    if (!search.open) search.showModal();
    artist=people.has(personKey(person))?personKey(person):'';
    query.value=displayName(artist)||term;
    creatorMode=mode;
    roleSelect.value=Object.hasOwn(roleGroups,role)?role:'all';
    visiblePeople=limit;
    refreshSearch(top);
    if (artist || mode) {
      $('.close',search).focus({preventScroll:true});
    } else {
      query.focus({preventScroll:true});
      query.select();
    }
    if (write) writePath(indexPath());
    else indexNavigation();
  }
  function openWork(w,index=0,write=true) {
    if (!viewer.open && !search.open) returnFocus=document.activeElement;
    if(search.open && write) writePath(indexPath(),true);
    render(w,index);
    if (write) writePath(workPath(w,currentRun));
  }
  function useLink(e) {
    const link=e.target.closest('[data-slug]');
    if(!link||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.button!==0) return;
    const w=bySlug.get(link.dataset.slug);
    if (w) {e.preventDefault();openWork(w,matchedRun(w));}
  }
  function restoreIndex(saved) {
    const same=search.open && query.value===saved.term && artist===saved.person &&
      creatorMode===saved.mode && roleSelect.value===saved.role;
    if(!same) openIndex(saved,false);
    else if(saved.top!=null) results.scrollTop=saved.top;
  }
  let closingStack=false;
  function route() {
    // A shared URL (or a language change) can start with a dialog already open.
    // Close returns to the gallery. Back still retraces individual views.
    if (closingStack && /^#(title|search|creators?)(\/|$)/.test(location.hash)) {
      history.replaceState(null,'',location.href.split('#')[0]);
    }
    closingStack=false;
    const [name,slug,run]=location.hash.slice(1).split('/');
    const state=history.state || {};
    if(zoom.open) zoom.close();
    switchLanguage(location.hash);
    if (name==='title' && bySlug.has(slug)) {
      if (state.index) restoreIndex(state.index);
      else if (search.open) search.close();
      openWork(bySlug.get(slug),Math.max(0,Number(run||1)-1),false);
      return;
    }
    if(viewer.open) viewer.close();
    if (['search','creators','creator'].includes(name)) {
      let person='';
      if(name==='creator') {
        try {person=decodeURIComponent(slug||'');} catch {}
      }
      restoreIndex(state.index || {term:person,person,mode:name==='creators',role:person?run:slug});
      indexNavigation();
      return;
    }
    if(search.open) search.close();
    if(returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
    returnFocus=null;
  }
  function dismiss(all=false) {
    if(zoom.open) {zoom.close();return;}
    const depth=history.state?.animeDepth || 0;
    if(depth>0) {
      closingStack=all;
      history.go(all?-depth:-1);
    }
    else if (!all && viewer.open && search.open) {
      // A language switch can restore results under a work without adding
      // synthetic entries to the browser's Back stack.
      viewer.close();
      writePath(indexPath(),true);
    } else {
      history.replaceState(null,'',location.href.split('#')[0]);
      route();
    }
  }
  for (const d of [viewer,search,zoom]) {
    d.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
    $('.close',d).addEventListener('click',()=>dismiss(true));
    d.addEventListener('click',e=>{if(e.target===d) dismiss(true);});
  }
  $('.return').addEventListener('click',()=>dismiss());
  $('.back-index').addEventListener('click',()=>dismiss());
  $('img',zoom).addEventListener('click',()=>dismiss());
  $('.find').addEventListener('click',()=>openIndex());
  for(const link of $$('.people-link')) link.addEventListener('click',()=>{
    const popover=menu.open;
    menu.open=false;
    if (popover) $('summary',menu).focus();
    openIndex({mode:true});
  });
  viewer.addEventListener('keydown',e=>{
    if(zoom.open||e.target.matches('select,option')||e.altKey||e.ctrlKey||e.metaKey) return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
      e.preventDefault();
      nextWork(e.key==='ArrowLeft'?-1:1);
    }
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && menu.open) {
      menu.open=false; $('summary',menu).focus(); return;
    }
    if (zoom.open || e.target.matches('input,select,textarea') || e.isComposing) return;
    if(e.key==='/'||((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')) {
      e.preventDefault();
      if (viewer.open || search.open) return;
      menu.open=false;
      openIndex();
    }
  });
  for(const link of cards) {
    const title=$('.work-name',link);
    title.lang=titleLang(title.textContent);
    if (title.lang==='en') title.innerHTML=formatTitle(title.textContent);
    const work=bySlug.get(link.dataset.slug);
    const music=work.runs[0].credits.music;
    if (work.tier===1 && music?.length===1) {
      const line=$('.byline',link);
      const label=say('Music','作曲')+' · '+music[0];
      line.innerHTML='<span class="year-studio">'+line.innerHTML+'</span><span class="composer">'+
        esc(label)+'</span>';
      link.setAttribute('aria-label',title.textContent+' '+$('.year-studio',link).textContent.replace('·',' · '));
      link.setAttribute('aria-description',label);
    }
    link.draggable=false;
    link.setAttribute('aria-haspopup','dialog');
  }
  // Keep the reading position, expanded tiers and filters on a language change.
  // Hand them to the next page in this tab only. No query is added to the URL.
  const transferKey='anime.language';
  const shelves=$$('.chapter:not(.chapter-1)');
  for (const link of languages) link.addEventListener('click',e=>{
    if (e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
    if (!search.open && !viewer.open) {
      const active = shelves.filter(s=>s.getBoundingClientRect().top<innerHeight*.52).at(-1);
      link.setAttribute('href',otherEdition+(active?'#'+active.id:''));
    }
    const state={
      target:link.href, time:Date.now(), top:window.scrollY,
      index:search.open ? indexState() : null,
      detail:viewer.open ? {top:viewer.scrollTop,more:Boolean($('.more',viewer)?.open)} : null,
      rails:shelves.map(s=>s.classList.contains('expanded') ? 'all' : $('.rail',s).scrollLeft)
    };
    try { sessionStorage.setItem(transferKey,JSON.stringify(state)); } catch {}
  });
  function receiveEdition() {
    let saved;
    try {
      saved=JSON.parse(sessionStorage.getItem(transferKey));
      sessionStorage.removeItem(transferKey);
    } catch { return; }
    if (!saved || saved.target!==location.href || Date.now()-saved.time>30000) return;
    if (saved.index) history.replaceState({index:saved.index},'');
    shelves.forEach((s,i)=>{
      if (saved.rails[i]==='all') $('.view-all',s).click();
      else $('.rail',s).scrollLeft=saved.rails[i]||0;
    });
    const restore=()=>window.scrollTo({top:saved.top,behavior:'instant'});
    restore();
    window.addEventListener('pageshow',()=>{
      restore();
      if (saved.detail && viewer.open) {
        const extra=$('.more',viewer);
        if (extra) extra.open=saved.detail.more;
        viewer.scrollTop=saved.detail.top;
      }
    },{once:true});
  }
  $('article').addEventListener('click',useLink);
  html.classList.add('js');
  shelves.forEach(setupShelf);
  receiveEdition();
  window.addEventListener('popstate',route);
  window.addEventListener('pageshow',header);
  window.addEventListener('hashchange',()=>switchLanguage(location.hash));
  route();
})();
