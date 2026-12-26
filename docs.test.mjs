import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('installation and policy links use the transferred repository and live Pages site',()=>{
  const paths=['README.md','docs/index.html','docs/echo-terms.html','docs/echo-privacy.html','docs/billing.html']
  for(const path of paths){
    const file=readFileSync(new URL(path,import.meta.url),'utf8')
    assert.doesNotMatch(file,/lowtidecoder\.github\.io\/Veyra-(?:AI|Echo)/i,path)
    assert.doesNotMatch(file,/github\.com\/lowtidecoder\/Veyra-Echo(?:[\/#"'\s]|$)/i,path)
    assert.ok(file.includes('https://github.com/Veyra-AI-Studio/Veyra-Echo'),path)
  }
  const canonical='https://veyra-ai-studio.github.io/Veyra-Echo/'
  for(const name of ['echo-terms.html','echo-privacy.html','billing.html']){
    const file=readFileSync(new URL('docs/'+name,import.meta.url),'utf8')
    assert.ok(file.includes('rel="canonical" href="'+canonical+name+'"'),name)
    assert.ok(file.includes('content="'+canonical+'veyra-echo.png"'),name)
  }
})
