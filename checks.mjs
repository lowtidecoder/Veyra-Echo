import { MessageFlags, SlashCommandBuilder } from 'discord.js'

export const checks = new SlashCommandBuilder().setName('checks')
  .setDescription('Privately view your Veyra README check results. Sends your Discord IDs to Veyra.')

export function checksHandler(env, request = fetch) {
  const users = new Set((env.VEYRA_ECHO_SENDERS || '').split(',').map(s=>s.trim()).filter(s=>/^\d{17,20}$/.test(s)))
  const next = new Map()
  return async i => {
    const sender = i.user.id
    const flags = MessageFlags.Ephemeral
    const allowedMentions = {parse:[]}
    const origin = env.VEYRA_AI_ORIGIN || ''
    const secret = env.VEYRA_ECHO_SECRET || ''
    if (!i.guildId || i.guildId !== env.DISCORD_GUILD_ID || !users.has(sender) ||
        !/^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(origin) || !/^[A-Za-z0-9_-]{43,128}$/.test(secret))
      return i.reply({flags,allowedMentions,content:'Checks are unavailable for this account.'})
    if (next.get(sender) > Date.now()) return i.reply({flags,allowedMentions,content:'Wait ten seconds before refreshing.'})
    next.set(sender,Date.now()+10000)
    await i.deferReply({flags})
    let content = 'Checks are unavailable. Verify the account mapping and try again later.'
    try {
      const response = await request(origin+'/api/echo/checks',{
        method:'GET',redirect:'error',signal:AbortSignal.timeout(8000),
        headers:{Authorization:'Bearer '+secret,'x-echo-sender':sender,'x-echo-guild':i.guildId}
      })
      if (response.ok) {
        const {checks} = await response.json()
        if (!Array.isArray(checks) || checks.length>3) throw Error()
        const rows = checks.map(({repo,paused,latest,at})=>{
          if (!/^[a-z0-9-]{1,39}\/[a-z0-9_.-]{1,100}$/i.test(repo) || !/^[a-z ]{1,32}$/i.test(latest)) throw Error()
          return '**'+repo+'** · '+(paused?'Paused · ':'')+latest+(Number.isSafeInteger(at)?' <t:'+Math.floor(at/1000)+':R>':'')
        })
        content = rows.join('\n') || 'No scheduled README checks. Add one in Veyra Agent settings.'
      }
    } catch { /* Never include upstream errors or tokens in replies. */ }
    return i.editReply({content,allowedMentions})
  }
}
