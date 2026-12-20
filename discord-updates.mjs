import {MessageFlags,SlashCommandBuilder} from 'discord.js'
import {installed,page} from './updater.mjs'

export const updateCommand=new SlashCommandBuilder().setName('update')
  .setDescription('Check GitHub releases and review an update (deployment owner only)')
export function updateHandler(env,service){
  return async i=>{
    const button=i.isButton?.() && i.customId.startsWith('release:')
    if(!button && !(i.isChatInputCommand() && i.commandName==='update')) return false
    if(!env.UPDATE_OWNER_ID || i.user.id!==env.UPDATE_OWNER_ID || i.guildId!==env.DISCORD_GUILD_ID){
      await i.reply({content:'Only the configured deployment owner can review updates.',flags:MessageFlags.Ephemeral})
      return true
    }
    if(button) await i.deferUpdate()
    else await i.deferReply({flags:MessageFlags.Ephemeral})
    try {
      if(button){
        const [,tag,sha]=i.customId.split(':')
        const ok=tag!=='later' && await service.apply(tag,sha)
        await i.editReply({content:tag==='later'?'Update postponed. Use /update when ready.':ok?
          'Render accepted the deployment. Check its logs before assuming the update succeeded.':
          'No new deployment requested. Check /update again.',components:[]})
      } else {
        const next=await service.check()
        const buttons=next?.enabled && !next.submitted ? [{type:1,components:[
          {type:2,style:1,label:'Deploy '+next.tag,custom_id:'release:'+next.tag+':'+next.sha},
          {type:2,style:2,label:'Later',custom_id:'release:later'}
        ]}]:[]
        await i.editReply({content:next?'Echo v'+installed+' → ['+next.tag+']('+next.url+')\n'+
          (next.submitted?'Deployment already requested.':next.enabled?'Deploy this release and restart the worker?':'Manual update only. Configure a Render deploy hook to enable deployment.'):
          'Echo v'+installed+' is current. [Releases]('+page+')',components:buttons})
      }
    } catch {
      await i.editReply({content:'Could not confirm the update. Check GitHub and Render before retrying.',components:[]})
    }
    return true
  }
}

export function watch(client,env,service){
  if(!env.UPDATE_OWNER_ID) return
  let notified=''
  async function poll(){
    try {
      const next=await service.check()
      if(!next || next.sha===notified || next.submitted) return
      const owner=await client.users.fetch(env.UPDATE_OWNER_ID)
      await owner.send('Veyra Echo '+next.tag+' is available. Review '+next.url+' and run /update in your server to decide whether to deploy it.')
      notified=next.sha
    } catch { console.warn('Echo update check or owner DM failed. Try /update.') }
  }
  poll()
  setInterval(poll,3600000).unref()
}
