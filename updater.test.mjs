import test from 'node:test'
import assert from 'node:assert/strict'
import {newer,updater} from './updater.mjs'
test('stable numeric versions only',()=>{
  assert.ok(newer('v1.10.0','1.9.9'))
  for(const tag of ['v1.0.0','v0.9.0','v2.0.0-beta','main']) assert.ok(!newer(tag,'1.0.0'))
})
test('only the reviewed release can trigger a single pinned deployment',async()=>{
  let count=0,sha='a'.repeat(40)
  const tag='v99.0.0'
  const request=async(url,options)=>{
    if(options.method==='POST'){
      assert.equal(url.searchParams.get('ref'),sha)
      assert.equal(options.redirect,'error')
      count++
    }
    return Response.json({tag_name:tag,sha})
  }
  const service=updater({RENDER_DEPLOY_HOOK_URL:'https://api.render.com/deploy/srv-demo?key=test'},request)
  const first=await service.check()
  assert.equal(count,0)
  sha='b'.repeat(40)
  assert.equal(await service.apply(tag,first.sha),false)
  assert.equal(await updater({},request).apply(tag,sha),false)
  assert.ok(await service.apply(tag,sha))
  assert.equal(await service.apply(tag,sha),false)
  assert.equal(count,1)
})

test('checks the canonical organization repository without following redirects',async()=>{
  const sha='c'.repeat(40)
  const urls=[]
  const request=async(url,options)=>{
    urls.push(url)
    assert.equal(options.redirect,'error')
    if(url==='https://api.github.com/repos/Veyra-AI-Studio/Veyra-Echo/releases/latest')
      return Response.json({tag_name:'v99.0.0'})
    if(url==='https://api.github.com/repos/Veyra-AI-Studio/Veyra-Echo/commits/v99.0.0')
      return Response.json({sha})
    return new Response(null,{status:301,headers:{Location:'https://api.github.com/repositories/1501711564/releases/latest'}})
  }
  assert.deepEqual(await updater({},request).check(),{
    tag:'v99.0.0',sha,url:'https://github.com/Veyra-AI-Studio/Veyra-Echo/releases/tag/v99.0.0',enabled:false,submitted:false,
  })
  assert.equal(urls.length,2)
})

test('stable updates compare correctly when installed Echo is a prerelease',()=>{
  for(const current of ['1.2.0-beta.1','1.2.0-rc.2+build.7']){
    assert.equal(newer('v1.2.0',current),true)
    assert.equal(newer('v1.2.1',current),true)
    assert.equal(newer('v1.1.99',current),false)
    assert.equal(newer('v1.2.1-beta.1',current),false)
  }
  assert.equal(newer('v1.2.0','1.2.0+rebuild.2'),false)
  assert.equal(newer('v1.2.1','1.2.0+rebuild.2'),true)
  for(const current of ['unknown','1.2','1.2.x','1.2.0-','1.2.0-beta..1','1.2.0-beta.01']){
    assert.equal(newer('v99.0.0',current),false)
  }
  assert.equal(newer('v01.2.0','1.0.0'),false)
})
