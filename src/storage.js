// Local-first storage (localStorage MVP). SQLite migration path documented in README.
// Keys are device-local. Export/import = full JSON backup.

const K = {
  providers:'north.providers.v2',
  activeProviderId:'north.activeProviderId.v2',
  profile:'north.profile.v2',
  conversations:'north.conversations.v2',
  activeConvId:'north.activeConvId.v2',
  progress:'north.progress.v2',
  settings:'north.settings.v2',
  roadmaps:'north.roadmaps.v2',
};

// NORTH rename dari Ridge: pindahkan data lama satu kali, jangan hapus legacy
// (backup supaya pengguna tetap bisa pulih dari key lama bila perlu).
const LEGACY = {
  providers:'ridge.providers.v2',
  activeProviderId:'ridge.activeProviderId.v2',
  profile:'ridge.profile.v2',
  conversations:'ridge.conversations.v2',
  activeConvId:'ridge.activeConvId.v2',
  progress:'ridge.progress.v2',
  settings:'ridge.settings.v2',
  roadmaps:'ridge.roadmaps.v2',
};
function migrateLegacy(){
  try{
    Object.entries(K).forEach(([name,key])=>{
      if(localStorage.getItem(key)==null){
        const old=localStorage.getItem(LEGACY[name]);
        if(old!=null) localStorage.setItem(key, old);
      }
    });
  }catch(e){ console.warn('migrasi storage NORTH gagal sebagian', e) }
}
migrateLegacy();

function read(key, fallback){
  try{ const v=localStorage.getItem(key); return v==null?structuredCloneSafe(fallback):JSON.parse(v); }catch{ return structuredCloneSafe(fallback) }
}
function write(key, val){ try{ localStorage.setItem(key, JSON.stringify(val)) }catch(e){ console.warn('storage full?', e) } }
function structuredCloneSafe(v){ try{ return JSON.parse(JSON.stringify(v)) }catch{ return v } }

export const store = {
  getProviders(){ return read(K.providers, []) },
  setProviders(v){ write(K.providers, v) },
  getActiveProviderId(){ return read(K.activeProviderId, null) },
  setActiveProviderId(v){ write(K.activeProviderId, v) },
  getActiveProvider(){
    const ps=this.getProviders(); const id=this.getActiveProviderId();
    return ps.find(p=>p.id===id) || ps[0] || null;
  },
  getProfile(){ return read(K.profile, null) },
  setProfile(v){ write(K.profile, v) },
  getConversations(){ return read(K.conversations, []) },
  setConversations(v){ write(K.conversations, v) },
  getActiveConvId(){ return read(K.activeConvId, null) },
  setActiveConvId(v){ write(K.activeConvId, v) },
  getProgress(){ return read(K.progress, defaultProgress()) },
  setProgress(v){ write(K.progress, v) },
  getSettings(){ return {searchEnabled:true, streamEnabled:true, autoContinue:true, ...read(K.settings, {})} },
  setSettings(v){ write(K.settings, v) },
  getRoadmaps(){ return read(K.roadmaps, {}) },
  setRoadmaps(v){ write(K.roadmaps, v) },
  exportAll(){
    const out={};
    Object.values(K).forEach(k=>{ try{ out[k]=JSON.parse(localStorage.getItem(k)||'null') }catch{ out[k]=null } });
    out.exportedAt=new Date().toISOString(); out.app='NORTH'; out.version=2;
    return out;
  },
  importAll(obj){
    if(!obj || typeof obj!=='object') throw new Error('File backup tidak valid.');
    // Terima backup NORTH (key baru) maupun backup Ridge lama (key lama).
    Object.entries(K).forEach(([name,key])=>{
      if(obj[key]!==undefined) localStorage.setItem(key, JSON.stringify(obj[key]));
      else if(obj[LEGACY[name]]!==undefined) localStorage.setItem(key, JSON.stringify(obj[LEGACY[name]]));
    });
  },
  wipeAll(){
    Object.values(K).forEach(k=>localStorage.removeItem(k));
    Object.values(LEGACY).forEach(k=>localStorage.removeItem(k));
  },
};

export function defaultProgress(){
  return { xp:0, streakDays:0, lastStudyDate:null, totalStudyMinutes:0, quizTotal:0, quizCorrect:0, topics:{}, mistakes:[], badges:[], saved:[], dailyGoalMinutes:60 };
}

export function touchStudy(progress, dateStr){
  const p={...progress};
  if(p.lastStudyDate!==dateStr){
    const y=new Date(dateStr+'T00:00:00'); y.setDate(y.getDate()-1);
    const ys=y.toISOString().slice(0,10);
    p.streakDays = (p.lastStudyDate===ys) ? (p.streakDays||0)+1 : 1;
    p.lastStudyDate=dateStr;
  }
  return p;
}
