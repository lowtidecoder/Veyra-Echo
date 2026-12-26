import {MessageFlags,SlashCommandBuilder} from 'discord.js'

const topics=Object.freeze({
  'open-ticket':'Opening a Cerberus ticket',
  'ticket-privacy':'Cerberus ticket privacy',
  'no-api-key':'Using Veyra without an API key',
  'self-host':'Self-hosting with Docker',
  'veyra-echo':'About Veyra Echo',
  'bug-report':'Reporting a Veyra AI bug',
})
const docs='https://github.com/Veyra-AI-Studio/Veyra-AI'
const ticketCommands='https://github.com/Cerberus-Bots/Cerberus-Tickets#commands'
const ticketPrivacy='https://github.com/Cerberus-Bots/Cerberus-Tickets#privacy-and-transcripts'
const ticketDocs=new Map([
  ['https://cerberustickets.wispbyte.app/#commands',ticketCommands],
  ['https://cerberustickets.wispbyte.app/#privacy',ticketPrivacy],
  [ticketCommands,ticketCommands],
  [ticketPrivacy,ticketPrivacy],
])
export const supportCommand=new SlashCommandBuilder()
  .setName('support').setDescription('Look up a published Veyra FAQ topic without sending your messages.')
  .addStringOption(o=>o.setName('topic').setDescription('A public FAQ topic').setRequired(true)
    .addChoices(...Object.entries(topics).map(([value,name])=>({name,value}))))

const safe=content=>({content,allowedMentions:{parse:[]}})
const direct=content=>({...safe(content),flags:MessageFlags.Ephemeral})
const markdownEscape=value=>Array.from(value,c=>'_*~|>['.includes(c)||c.charCodeAt(0)===96||c.charCodeAt(0)===92?String.fromCharCode(92)+c:c).join('')

function format(result){
  if(typeof result?.answer!=='string' || !result.answer.trim())throw Error('Unexpected support answer')
  const text=markdownEscape(result.answer.trim()).slice(0,1430)
  const links=[...new Set((Array.isArray(result.sources)?result.sources:[]).slice(0,2).flatMap(source=>{
    try{
      if(typeof source!=='string')return []
      if(ticketDocs.has(source))return ['<'+ticketDocs.get(source)+'>']
      const url=new URL(source)
      const projectDoc=url.host==='github.com'&&/^\/(?:lowtidecoder|veyra-ai-studio)\/(?:veyra-ai|veyra-echo)(?:\/|$)/i.test(url.pathname)
      if(projectDoc)url.pathname=url.pathname.replace(/^\/lowtidecoder\//i,'/Veyra-AI-Studio/')
      if(url.protocol!=='https:'||url.username||url.password||!projectDoc||url.href.length>210||/[<>]/.test(url.href))return []
      return ['<'+url.href+'>']
    }catch{return []}
  }))]
  return text+'\n\nPublic documentation: '+(links.length?links.join(' · '):'<'+docs+'>')
}

export function supportHandler(env,loadSdk=()=>import('@lowtidecoder/veyra-support')){
  const cooldown=new Map()
  let busy=0, clientPromise
  return async i=>{
    const topic=i.options.getString('topic',true)
    if(!Object.hasOwn(topics,topic))return i.reply(direct('Choose one of the listed support topics.'))
    const origin=env.VEYRA_SUPPORT_ORIGIN?.trim()
    if(!origin)return i.reply(direct('FAQ lookup is not configured. See the public docs: <'+docs+'>'))
    const now=Date.now()
    for(const [user,expires] of cooldown)if(expires<=now)cooldown.delete(user)
    if(busy>=3||cooldown.size>=1000||cooldown.has(i.user.id))
      return i.reply(direct('Please wait a few seconds before another support lookup.'))
    busy++
    cooldown.set(i.user.id,now+15000)
    try{
      await i.deferReply({flags:MessageFlags.Ephemeral})
      clientPromise??=loadSdk().then(sdk=>sdk.createSupportClient({origin,timeoutMs:5000}))
      let client
      try{client=await clientPromise}catch(e){clientPromise=null;throw e}
      // Exactly one curated topic; never send member IDs or supplied text.
      const result=await client.lookup(topic)
      await i.editReply(safe(result===null?'No published answer for this topic. See the public docs: <'+docs+'>':format(result)))
    }catch{
      if(i.deferred)await i.editReply(safe('The FAQ service is unavailable. See the public docs: <'+docs+'>'))
    }finally{busy--}
  }
}
