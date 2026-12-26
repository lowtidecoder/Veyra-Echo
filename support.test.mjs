import test from 'node:test'
import assert from 'node:assert/strict'
import {commands,handler} from './bot.mjs'

function input(overrides={}){
  const replies=[]
  const i={
    isChatInputCommand:()=>true,commandName:'support',guildId:'guild',user:{id:'never-send-user-id'},
    options:{getString:name=>{assert.equal(name,'topic');return 'self-host'}},
    async deferReply(o){assert.equal(o.flags,64);this.deferred=true},
    async reply(o){assert.equal(o.flags,64);replies.push(o)},
    async editReply(o){replies.push(o)}, ...overrides,
  }
  return {i,replies}
}
test('support is a fixed-choice slash command, never a free-text input',()=>{
  const definition=commands.find(c=>c.name==='support').toJSON()
  assert.equal(definition.options.length,1)
  assert.deepEqual(definition.options[0].choices.map(x=>x.value),['open-ticket','ticket-privacy','no-api-key','self-host','veyra-echo','bug-report'])
})
test('support uses the SDK with only a preset topic and replies privately without unsafe links',async()=>{
  const f=input()
  let loaded=0
  const run=handler({DISCORD_GUILD_ID:'guild',VEYRA_SUPPORT_ORIGIN:'https://support.example'},()=>assert.fail('Groq must not be called'),async()=>{
    loaded++
    return {createSupportClient(opts){
      assert.deepEqual(opts,{origin:'https://support.example',timeoutMs:5000})
      return {lookup(...args){
        assert.deepEqual(args,['self-host'])
        return {answer:'Use Docker. @everyone',sources:['http://example.org','https://github.com/lowtidecoder/Veyra-AI#run-with-docker','https://not-veyra.example/fake']}
      }}
    }}
  })
  await run(f.i)
  assert.equal(loaded,1)
  assert.match(f.replies[0].content,/Use Docker/)
  assert.ok(!f.replies[0].content.includes('not-veyra.example'))
  assert.ok(!f.replies[0].content.includes('http://'))
  assert.match(f.replies[0].content,/github.com\/Veyra-AI-Studio\/Veyra-AI/)
  assert.ok(!f.replies[0].content.includes('github.com/lowtidecoder'))
  assert.deepEqual(f.replies[0].allowedMentions,{parse:[]})
})
test('support needs configuration, rejects unknown topics, and ignores other guilds',async()=>{
  const off=handler({DISCORD_GUILD_ID:'guild'},()=>assert.fail(),()=>assert.fail('SDK must not load when disabled'))
  const f=input();await off(f.i);assert.match(f.replies[0].content,/not configured/)
  const other=input({guildId:'another'});await off(other.i);assert.equal(other.replies.length,0)
  const invalid=input({options:{getString:()=> 'private free-text ticket'}});await off(invalid.i)
  assert.match(invalid.replies[0].content,/listed support topics/)
})
test('SDK no-match and failure gracefully direct to docs; AI command stays on Groq',async()=>{
  let loads=0,groq=0
  const run=handler({DISCORD_GUILD_ID:'guild',VEYRA_SUPPORT_ORIGIN:'https://support.example'},async(url,req)=>{
    assert.match(url,/^https:\/\/api.groq.com\//)
    assert.equal(JSON.parse(req.body).messages[1].content,'a private prompt')
    groq++;return {ok:true,json:async()=>({choices:[{message:{content:'private reply'}}]})}
  },async()=>{
    loads++
    let count=0
    return {createSupportClient:()=>({lookup:async topic=>{assert.equal(topic,'self-host');if(count++)throw Error('timeout');return null}})}
  })
  const a=input();await run(a.i);assert.match(a.replies[0].content,/No published answer/)
  const b=input({user:{id:'b'}});await run(b.i);assert.match(b.replies[0].content,/FAQ service is unavailable/)
  const c=input({commandName:'echo',options:{getString:()=> 'a private prompt',getBoolean:()=>false}})
  await run(c.i)
  assert.equal(loads,1);assert.equal(groq,1)
  assert.equal(c.replies[0].content,'private reply')
})

test('the pinned SDK sends only its curated question over the support transport and formats the sourced answer',async()=>{
  const {createSupportClient,SUPPORT_TOPICS}=await import('@lowtidecoder/veyra-support')
  const f=input()
  let fetched=0
  const origin='https://support.example.com'
  const run=handler({DISCORD_GUILD_ID:'guild',VEYRA_SUPPORT_ORIGIN:origin},()=>assert.fail('Groq must not be called'),async()=>({
    createSupportClient(opts){
      return createSupportClient({...opts,fetch:async(url,req)=>{
        fetched++
        assert.equal(String(url),origin+'/v1/lookup')
        const question=SUPPORT_TOPICS['self-host'].question
        assert.deepEqual(JSON.parse(req.body),{question})
        assert.equal(req.credentials,'omit')
        assert.equal(req.redirect,'error')
        return new Response(JSON.stringify({version:'1',matched:true,id:'self-host',question,answer:'Use Docker.',sources:[{title:'Guide',url:'https://github.com/lowtidecoder/Veyra-AI#run-with-docker'}]}),{headers:{'Content-Type':'application/json'}})
      }})
    },
  }))
  await run(f.i)
  assert.equal(fetched,1)
  assert.match(f.replies[0].content,/Use Docker/)
  assert.match(f.replies[0].content,/run-with-docker/)
})

test('support accepts only exact canonical repositories, preserving the selected docs fragment',async()=>{
  const f=input()
  const run=handler({DISCORD_GUILD_ID:'guild',VEYRA_SUPPORT_ORIGIN:'https://support.example'},()=>assert.fail(),async()=>({
    createSupportClient:()=>({lookup:async()=>({
      answer:'Published documentation.',
      sources:['https://github.com/Veyra-AI-Studio/Veyra-Echo#readme','https://github.com/Veyra-AI-Studio/Veyra-Echo-malicious'],
    })}),
  }))
  await run(f.i)
  assert.match(f.replies[0].content,/Veyra-AI-Studio\/Veyra-Echo#readme/)
  assert.ok(!f.replies[0].content.includes('Veyra-Echo-malicious'))
})

const ticketCommands='https://github.com/Cerberus-Bots/Cerberus-Tickets#commands'
const ticketPrivacy='https://github.com/Cerberus-Bots/Cerberus-Tickets#privacy-and-transcripts'
const oldTicketCommands='https://cerberustickets.wispbyte.app/#commands'
const oldTicketPrivacy='https://cerberustickets.wispbyte.app/#privacy'
test('support renders canonical Tickets links from an updated SDK and normalizes exact legacy aliases',async()=>{
  const cases=[
    {sources:[ticketCommands,ticketPrivacy],expected:[ticketCommands,ticketPrivacy]},
    {sources:[oldTicketCommands,oldTicketPrivacy],expected:[ticketCommands,ticketPrivacy]},
    {sources:[oldTicketCommands,ticketCommands],expected:[ticketCommands]},
  ]
  for(const {sources,expected} of cases){
    const f=input()
    const run=handler({DISCORD_GUILD_ID:'guild',VEYRA_SUPPORT_ORIGIN:'https://support.example'},()=>assert.fail(),async()=>({
      createSupportClient:()=>({lookup:async()=>({answer:'Published ticket documentation.',sources})}),
    }))
    await run(f.i)
    assert.equal(f.replies[0].content,'Published ticket documentation.\n\nPublic documentation: '+expected.map(url=>'<'+url+'>').join(' · '))
    assert.deepEqual(f.replies[0].allowedMentions,{parse:[]})
  }
})
test('Tickets source allowlist rejects lookalikes, arbitrary paths, fragments, queries and credentials',async()=>{
  const cases=[
    'https://github.com/Cerberus-Bots/Cerberus-Tickets-malicious#commands',
    'https://github.com/Cerberus-Bots/Cerberus-Tickets/issues/1#commands',
    'https://github.com/Cerberus-Bots/Cerberus-Tickets?redirect=evil#commands',
    'https://github.com/Cerberus-Bots/Cerberus-Tickets#not-a-known-topic',
    'https://user@github.com/Cerberus-Bots/Cerberus-Tickets#commands',
    'https://github.com.evil.example/Cerberus-Bots/Cerberus-Tickets#commands',
    'http://github.com/Cerberus-Bots/Cerberus-Tickets#commands',
    'https://cerberustickets.wispbyte.app/#not-a-known-topic',
    'https://cerberustickets.wispbyte.app/?redirect=evil#commands',
  ]
  for(const source of cases){
    const f=input()
    const run=handler({DISCORD_GUILD_ID:'guild',VEYRA_SUPPORT_ORIGIN:'https://support.example'},()=>assert.fail(),async()=>({
      createSupportClient:()=>({lookup:async()=>({answer:'Published ticket documentation.',sources:[source]})}),
    }))
    await run(f.i)
    assert.equal(f.replies[0].content,'Published ticket documentation.\n\nPublic documentation: <https://github.com/Veyra-AI-Studio/Veyra-AI>',source)
  }
})
test('the pinned SDK still maps the two legacy FAQ sources to working canonical Tickets documentation',async()=>{
  const {createSupportClient,SUPPORT_TOPICS}=await import('@lowtidecoder/veyra-support')
  for(const [topic,legacy,canonical] of [['open-ticket',oldTicketCommands,ticketCommands],['ticket-privacy',oldTicketPrivacy,ticketPrivacy]]){
    const f=input({options:{getString:()=>topic}})
    const origin='https://support.example.com'
    let fetched=0
    const run=handler({DISCORD_GUILD_ID:'guild',VEYRA_SUPPORT_ORIGIN:origin},()=>assert.fail(),async()=>({
      createSupportClient(opts){
        return createSupportClient({...opts,fetch:async(url,req)=>{
          fetched++
          assert.equal(String(url),origin+'/v1/lookup')
          const question=SUPPORT_TOPICS[topic].question
          assert.deepEqual(JSON.parse(req.body),{question})
          assert.equal(req.credentials,'omit')
          assert.equal(req.redirect,'error')
          return new Response(JSON.stringify({version:'1',matched:true,id:topic,question,answer:'Published ticket documentation.',sources:[{title:'Guide',url:legacy}]}),{headers:{'Content-Type':'application/json'}})
        }})
      }
    }))
    await run(f.i)
    assert.equal(fetched,1)
    assert.match(f.replies[0].content,/Published ticket documentation/)
    assert.ok(f.replies[0].content.includes('<'+canonical+'>'))
    assert.ok(!f.replies[0].content.includes('wispbyte.app'))
    assert.deepEqual(f.replies[0].allowedMentions,{parse:[]})
  }
})
