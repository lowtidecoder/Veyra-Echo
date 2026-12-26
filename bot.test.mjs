import test from 'node:test'
import assert from 'node:assert/strict'
import {command,handler} from './bot.mjs'
test('guild scope, private coding reply, length and cooldown',async()=>{
  assert.equal(command.toJSON().name,'echo')
  let result,body,flags
  const run=handler({DISCORD_GUILD_ID:'1'},async (_,opts)=>{
    body=JSON.parse(opts.body)
    return {ok:true,json:async()=>({choices:[{message:{content:'x'.repeat(3000)}}]})}
  })
  const i={isChatInputCommand:()=>true,commandName:'echo',user:{id:'u'},options:{getBoolean:()=>true,getString:()=>'test'},
    deferReply:async o=>flags=o.flags,editReply:async o=>result=o,reply:async o=>result=o}
  await run(i)
  assert.equal(body,undefined)
  i.guildId='1'
  await run(i)
  assert.equal(flags,64)
  assert.match(body.messages[0].content,/code/)
  assert.ok(result.content.length<=2000)
  assert.deepEqual(result.allowedMentions.parse,[])
  await run(i)
  assert.match(result.content,/seconds/)
})
test('privacy works without transmitting prompts',async()=>{
  let reply
  const run=handler({DISCORD_GUILD_ID:'1'},()=>assert.fail())
  await run({isChatInputCommand:()=>true,commandName:'privacy',guildId:'1',reply:o=>reply=o})
  assert.equal(reply.flags,64)
  assert.ok(reply.content.includes('https://veyra-ai-studio.github.io/Veyra-Echo/echo-privacy.html'))
  assert.ok(reply.content.includes('https://veyra-ai-studio.github.io/Veyra-Echo/echo-terms.html'))
})

import {commands} from './bot.mjs'
test('register nine distinct commands',()=>{
  assert.equal(new Set(commands.map(c=>c.toJSON().name)).size,9)
})
for(const name of ['translate','summarize','rewrite','help']) test(name+' is private',async()=>{
  let body, flags, result
  const run=handler({DISCORD_GUILD_ID:'1'},async (_,opts)=>{
    body=JSON.parse(opts.body)
    return {ok:true,json:async()=>({choices:[{message:{content:'done'}}]})}
  })
  await run({guildId:'1',user:{id:'u'},commandName:name,isChatInputCommand:()=>true,
    options:{getString:k=>k==='language'?'French':'Hello'},
    deferReply:o=>flags=o.flags,editReply:o=>result=o,reply:o=>flags=o.flags})
  assert.equal(flags,64)
  if(name==='help') return assert.equal(body,undefined)
  assert.equal(result.content,'done')
  assert.match(body.messages[1].content,/Hello/)
  if(name==='translate') assert.match(body.messages[1].content,/French/)
})

import {updateHandler} from './discord-updates.mjs'
test('other members cannot approve even with a button ID',async()=>{
  const handle=updateHandler({UPDATE_OWNER_ID:'owner',DISCORD_GUILD_ID:'1'},{apply:()=>assert.fail()})
  let reply
  await handle({user:{id:'other'},guildId:'1',isButton:()=>true,customId:'release:v5.0.0:abc',reply:x=>reply=x})
  assert.equal(reply.flags,64)
})

test('checks require an allowlisted sender and guild, use fixed HTTPS and reply privately',async()=>{
  const id='234567890123456789',guildId='123456789012345678'
  let calls=0,reply,flags
  const run=handler({DISCORD_GUILD_ID:guildId,VEYRA_ECHO_SENDERS:id,VEYRA_AI_ORIGIN:'https://example.org',VEYRA_ECHO_SECRET:'x'.repeat(43)},async(url,options)=>{
    calls++
    assert.equal(url,'https://example.org/api/echo/checks')
    assert.equal(options.headers['x-echo-sender'],id)
    assert.equal(options.headers['x-echo-guild'],guildId)
    assert.equal(options.redirect,'error')
    return Response.json({checks:[{repo:'example/docs',latest:'Changed',at:1700000000000}]})
  })
  const input={isChatInputCommand:()=>true,commandName:'checks',guildId,user:{id},
    reply:o=>reply=o,deferReply:o=>flags=o.flags,editReply:o=>reply=o}
  await run({...input,guildId:'wrong'})
  await run({...input,user:{id:'wrong'}})
  assert.equal(calls,0)
  assert.equal(reply.flags,64)
  await run(input)
  assert.equal(flags,64)
  assert.match(reply.content,/example\/docs.*Changed/)
  assert.deepEqual(reply.allowedMentions.parse,[])
  await run(input)
  assert.equal(calls,1)
})
