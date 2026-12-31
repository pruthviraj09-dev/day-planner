'use client'
import { EmptyScene } from './PlannerScenes'
import { useMemo, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { add, clock, fmt, span, today } from '@/lib/time'
import { blocks, day, habits, holidays, later, leaves, prefs, setUI, stored } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { allSpends, running, money, next } from '@/lib/money'
import { buys } from '@/lib/buy'
import { holdings } from '@/lib/invest'
import { trips } from '@/lib/trips'
import { reps, rhythm } from '@/lib/repeat'
import { steps, taskKey } from '@/lib/tasks'
import { Sym } from './Sym'

const categories = ['All','Pages','Tasks','Schedule','Notes','Habits','Calendar','Money'] as const
type Category = typeof categories[number]
type Result = { id: string; title: string; detail: string; kind: Exclude<Category,'All'>; href: string; keywords?: string; action?: () => void }
const when = (k: string) => fmt(k, { day: 'numeric', month: 'short', year: 'numeric' })
const dateWords = (k: string) => [k, fmt(k, { weekday:'long', day:'numeric', month:'long', year:'numeric' }), k === today() ? 'today' : k === add(today(),1) ? 'tomorrow' : k === add(today(),-1) ? 'yesterday' : ''].join(' ')
const anchor = (page: string, id: string) => ({ searchAnchor: { page, id } })
const taskWords = (t: string, id: string) => steps(t,id).map(s => s.t).join(' ')
function index(): Result[] {
  const r: Result[] = [
    {id:'page:today',title:'Today',kind:'Pages',detail:'Daily dashboard',href:'/',action:()=>setUI({sel:today(),open:null,ask:null})},
    ...['Tasks','Calendar','Habits','Money','Stats','Settings'].map((title): Result => ({id:'page:'+title,title,kind:'Pages',detail:'Open page',href:'/'+title.toLowerCase()})),
    ...([['s-look','Appearance and privacy','theme dark light amoled density motion'],['s-work','Work week','working days'],['s-hol','Holidays','company holiday'],['s-you','Energy and reminders','notifications alarm'],['s-day','Your usual day','routine schedule'],['s-acc','Account and backup','sync restore export']] as const).map(([id,title,keywords]): Result => ({id:'setting:'+id,title,keywords,kind:'Pages',detail:'Settings',href:'/settings',action:()=>setUI(anchor('/settings',id))}))
  ]
  const saved = new Set(stored()), t = today()
  const keys = [...new Set([...Array.from({length:60},(_,i)=>add(t,i)), ...saved])].sort((a,b)=>Math.abs(+new Date(a)-+new Date(t))-Math.abs(+new Date(b)-+new Date(t)))
  for (const k of keys) {
    const d = day(k), keywords = dateWords(k)
    r.push({id:'date:'+k,title:fmt(k,{weekday:'long',day:'numeric',month:'long',year:'numeric'}),kind:'Calendar',detail:k===t?'Today':k===add(t,1)?'Tomorrow':'Open date',keywords,href:'/calendar',action:()=>setUI({calendarTarget:k})})
    for (const b of blocks(k)) if (b.n || /^[ph]/.test(b.id) || k === t || saved.has(k)) r.push({id:k+':'+b.id,title:b.t,kind:'Schedule',detail:when(k)+' · '+clock(b.a)+(b.d?' · Done':b.x?' · Missed':''),keywords:keywords+' '+taskWords(b.t,taskKey(b,k)),href:'/',action:()=>setUI({sel:k,open:b.id,ask:null})})
    for (const o of d.did ?? []) r.push({id:'did:'+k+':'+o.id,title:o.t,kind:'Tasks',detail:when(k)+' · Completed · '+span(o.m),keywords:keywords+' '+taskWords(o.t,o.taskId??o.id),href:'/',action:()=>setUI({sel:k,open:null,ask:null,...anchor('/','did-'+k+'-'+o.id)})})
    for (const [field,title] of [['note',d.note],['memory',d.memory],['priority',d.big]] as const) if (title) r.push({id:k+field,title,kind:'Notes',detail:when(k)+' · '+field,keywords,href:'/',action:()=>setUI({sel:k,open:null,ask:null,...anchor('/','day-notes')})})
  }
  for (const task of later()) r.push({id:'task:'+task.id,title:task.t,kind:'Tasks',detail:'Waiting · '+span(task.m),keywords:[task.text,task.timing?.k,taskWords(task.t,task.taskId??task.id)].filter(Boolean).join(' '),href:'/tasks',action:()=>setUI({searchTask:task.id})})
  for (const task of reps()) r.push({id:'repeat:'+task.id,title:task.t,kind:'Tasks',detail:'Repeating · '+rhythm(task),keywords:taskWords(task.t,'p'+task.id),href:'/tasks',action:()=>setUI(anchor('/tasks','repeat-'+task.id))})
  for (const h of habits()) r.push({id:'habit:'+h.id,title:h.t,kind:'Habits',detail:'Habit · '+span(h.m),href:'/habits',action:()=>setUI(anchor('/habits','habit-'+h.id))})
  for (const [k,title] of Object.entries(holidays())) r.push({id:'holiday:'+k,title,kind:'Calendar',detail:when(k)+' · Holiday',keywords:dateWords(k),href:'/calendar',action:()=>setUI({calendarTarget:k})})
  for (const k of Object.keys(leaves())) r.push({id:'leave:'+k,title:'Your leave',kind:'Calendar',detail:when(k),keywords:dateWords(k),href:'/calendar',action:()=>setUI({calendarTarget:k})})
  if (!prefs().privateMoney) {
    for (const s of allSpends()) r.push({id:'spend:'+s.id,title:s.t,kind:'Money',detail:when(s.k)+' · '+money(s.p),keywords:dateWords(s.k),href:'/money',action:()=>setUI({moneyTab:'spend',fix:{kind:'spend',id:s.id}})})
    for (const b of [...running(false),...running(true)]) r.push({id:'bill:'+b.id,title:b.t,kind:'Money',detail:(b.sub?'Subscription':'Bill')+' · '+when(next(b)!.k),href:'/money',action:()=>setUI({moneyTab:'bills',moneyTarget:'bill-'+b.id})})
    for (const b of buys()) r.push({id:'buy:'+b.id,title:b.t,kind:'Money',detail:'Shopping · '+b.m,href:'/money',action:()=>setUI({moneyTab:'bills',fix:{kind:'buy',id:b.id}})})
    for (const h of holdings()) r.push({id:'holding:'+h.id,title:h.t,kind:'Money',detail:'Investment',href:'/money',action:()=>setUI({moneyTab:'invest',moneyTarget:'hold-'+h.id})})
    for (const trip of trips()) r.push({id:'trip:'+trip.id,title:trip.t,kind:'Money',detail:'Trip or festival · '+when(trip.from),href:'/money',action:()=>setUI({moneyTab:'invest',moneyTarget:'trip-'+trip.id})})
  }
  return r
}
const normal = (s: string) => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
/** Exact/prefix title matches beat metadata matches, retaining date order for equal scores. */
function score(r: Result, query: string, words: string[]) {
  const title = normal(r.title), context = normal([r.title,r.detail,r.kind,r.keywords??''].join(' '))
  if (!words.every(x=>context.includes(x))) return -1
  if (!words.length) return 0
  if (r.id.startsWith('date:') && normal(r.detail) === query) return 115
  return (title===query?100: title.startsWith(query)?70:title.includes(query)?45:0) + (r.kind !== 'Schedule' ? 5 : 0) + words.reduce((sum,x)=>sum+(title.includes(x)?12:0),0)
}
export function UniversalSearch({ close }: { close: () => void }) {
  const edition = useStore(), router = useRouter(), path = usePathname()
  const [q,setQ] = useState(''),[kind,setKind] = useState<Category>('All'),[active,setActive] = useState(0),[limit,setLimit] = useState(40)
  const currentDate = today(), all = useMemo(()=>index(),[edition,currentDate]), query = normal(q), terms = query.split(/\s+/).filter(Boolean), actualKind = prefs().privateMoney && kind==='Money'?'All':kind
  const matches = useMemo(()=>all.filter(x=>(actualKind==='All'||actualKind===x.kind)&&(terms.length||actualKind!=='All'||x.kind==='Pages')).map(r=>({r,score:score(r,query,terms)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score).map(x=>x.r),[all,actualKind,query])
  const results = matches.slice(0,limit), selected = Math.min(active,results.length-1)
  const reset = () => {setActive(0);setLimit(40);document.getElementById('planner-search-results')?.scrollTo(0,0)}
  const choose = (r: Result) => {
    close()
    // Clear transient targets from earlier search results before setting the new one.
    setUI({searchAnchor:null,searchTask:null,calendarTarget:null,moneyTarget:null,moneyTab:null})
    r.action?.()
    if(path!==r.href) router.push(r.href,{scroll:r.kind==='Pages' && !r.id.startsWith('setting:')})
    else if(!r.action || r.id==='page:today') window.scrollTo(0,0)
  }
  return <div className="universal-search">
    <div className="search-input"><Sym n="find" /><label htmlFor="planner-search" className="sr-only">Search your planner</label>
      <input id="planner-search" type="search" role="combobox" aria-expanded={true} aria-autocomplete="list" aria-controls="planner-search-results" aria-activedescendant={results[selected]?'search-result-'+selected:undefined} placeholder="Search tasks, dates, notes, pages…" value={q} onChange={e=>{setQ(e.target.value);reset()}} onKeyDown={e=>{
        if(e.nativeEvent.isComposing)return
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!results.length)return;const n=(Math.max(0,selected)+(e.key==='ArrowDown'?1:-1)+results.length)%results.length;setActive(n);document.getElementById('search-result-'+n)?.scrollIntoView({block:'nearest'})}
        if(e.key==='Enter'&&results[selected]){e.preventDefault();choose(results[selected])}
      }} />
      {q&&<button className="quiet" aria-label="Clear search" onClick={()=>{setQ('');reset();document.getElementById('planner-search')?.focus()}}><Sym n="x" /></button>}
    </div>
    <div className="row lens search-filters" role="group" aria-label="Search category">{categories.filter(k=>k!=='Money'||!prefs().privateMoney).map(k=><button key={k} aria-pressed={actualKind===k} onClick={()=>{setKind(k);reset()}}>{k}</button>)}</div>
    <p className="soft small gapt" role="status">{matches.length?`${matches.length} ${matches.length===1?'result':'results'}`:'No matching items'}</p>
    <ul id="planner-search-results" className="search-results" role="listbox" aria-label="Search results">{results.map((r,i)=><li key={r.id} role="presentation"><button role="option" tabIndex={-1} aria-selected={i===selected} id={'search-result-'+i} data-active={i===selected} onMouseMove={()=>setActive(i)} onFocus={()=>setActive(i)} onClick={()=>choose(r)}><b>{r.title}</b><span className="soft">{r.kind} · {r.detail}</span></button></li>)}</ul>
    {!results.length&&<EmptyScene pose="detective">Try a different word, date or category.</EmptyScene>}
    {matches.length>limit&&<button className="quiet gapt" onClick={()=>setLimit(n=>n+40)}>Show more results ({matches.length-limit} remaining)</button>}
  </div>
}
