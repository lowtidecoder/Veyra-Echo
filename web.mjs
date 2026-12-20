import {createServer} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {extname} from 'node:path'
import {startBot} from './bot.mjs'

const types={'.css':'text/css','.js':'text/javascript','.html':'text/html; charset=utf-8','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain'}
const root=new URL('./docs/',import.meta.url)
const files=new Map()
for(const name of readdirSync(root)){
  const type=types[extname(name)]
  if(type) files.set('/'+name,{type,body:readFileSync(new URL(name,root))})
}
files.set('/',files.get('/index.html'))
createServer((req,res)=>{
  const file=files.get(req.url.split('?')[0])
  if(!file || !['GET','HEAD'].includes(req.method)){
    res.writeHead(404).end()
    return
  }
  res.writeHead(200,{'Content-Type':file.type,'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'})
  res.end(req.method==='HEAD'?undefined:file.body)
}).listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Echo website ready'))

if(['DISCORD_TOKEN','DISCORD_GUILD_ID','GROQ_API_KEY'].every(key=>process.env[key]?.trim())){
  await startBot()
}else console.log('Website only. Discord bot requires DISCORD_TOKEN, DISCORD_GUILD_ID and GROQ_API_KEY.')
