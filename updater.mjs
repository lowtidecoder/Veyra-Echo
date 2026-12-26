// Server only. Never pass the hook to a browser or a Discord interaction.
import {readFileSync} from 'node:fs'
const repo = 'Veyra-AI-Studio/Veyra-Echo'
export const installed = JSON.parse(readFileSync(new URL('./package.json',import.meta.url))).version
export const page = 'https://github.com/'+repo+'/releases'
const api = 'https://api.github.com/repos/'+repo

// Only stable, canonical numeric tags are eligible for deployment. The
// installed build may itself be a prerelease or carry build metadata.
const core = '(0|[1-9]\\d{0,5})'
const stableTag = new RegExp('^v'+core+'\\.'+core+'\\.'+core+'$')
const installedVersion = new RegExp('^'+core+'\\.'+core+'\\.'+core+
  '(?:-([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$')
export function newer(tag, current=installed) {
  if(typeof tag!=='string'||typeof current!=='string') return false
  const next=stableTag.exec(tag), old=installedVersion.exec(current)
  if(!next || !old || next[0]!==tag || old[0]!==current) return false
  if(old[4]?.split('.').some(id=>/^0\d+$/.test(id))) return false
  for(let i=1;i<=3;i++) {
    const difference=Number(next[i])-Number(old[i])
    if(difference!==0) return difference>0
  }
  return Boolean(old[4]) // A stable release outranks its same-core prerelease.
}

export function updater(env=process.env, request=fetch) {
  let cache, pending, applying=false, submitted='', retryAfter=0
  const raw=env.RENDER_DEPLOY_HOOK_URL
  const enabled=!!raw && /^https:\/\/api\.render\.com\/deploy\/srv-[a-zA-Z0-9-]+\?key=[a-zA-Z0-9_-]+$/.test(raw)
  async function github(path) {
    const res=await request(api+path,{redirect:'error',signal:AbortSignal.timeout(10000)})
    if(!res.ok) throw Error('GitHub unavailable')
    return res.json()
  }
  async function scan(){
    const release=await github('/releases/latest')
    const tag=release.tag_name
    if(release.draft || release.prerelease || !newer(tag)) return null
    const {sha}=await github('/commits/'+tag)
    if(!/^[a-f0-9]{40}$/.test(sha)) throw Error('Invalid release')
    return {tag,sha,url:page+'/tag/'+tag,enabled,submitted:submitted===sha}
  }
  async function check(force=false){
    if(!force && cache && Date.now()<cache.until) return cache.value
    if(!pending) pending=scan().then(value=>{
      cache={value,until:Date.now()+600000}
      return value
    }).finally(()=>{pending=undefined})
    return pending
  }
  async function apply(tag,sha){
    if(!enabled || applying || submitted===sha || Date.now()<retryAfter) return false
    applying=true
    try {
      const latest=await check(true)
      if(!latest || latest.tag!==tag || latest.sha!==sha) return false
      const url=new URL(raw)
      url.searchParams.set('ref',sha)
      retryAfter=Date.now()+60000
      const res=await request(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000)})
      if(!res.ok) throw Error('Deployment rejected')
      submitted=sha
      cache=undefined
      return true
    } finally { applying=false }
  }
  return {check,apply}
}
