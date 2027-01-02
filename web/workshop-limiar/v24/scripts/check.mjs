import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'
import {gunzipSync} from 'node:zlib'
import original from '../src/original.mjs'
import worker from '../dist/worker.mjs'

const req=(path='/',method='GET',service=worker)=>service.fetch(new Request('https://workshop-limiar.wolfpackworkshop.workers.dev'+path,{method}))
const html=await(await req()).text()
const hrefs=s=>[...s.matchAll(/\bhref="([^"]+)"/g)].map(m=>m[1])
const ids=s=>[...s.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
const plain=s=>s.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').replace(/ +\./g,'.').trim()

for(const path of ['/','/hades']){
  test('Preserva destinos, referências e seções '+path,async()=>{
    const old=await(await req(path,'GET',original)).text(),current=await(await req(path)).text()
    const links=hrefs(current),targets=ids(current)
    assert.equal(targets.length,new Set(targets).size)
    for(const href of hrefs(old))assert.ok(links.includes(href),href)
    for(const id of ids(old))if(id!=='portal')assert.ok(targets.includes(id),'#'+id)
    for(const href of links)if(href.startsWith('#'))assert.ok(targets.includes(href.slice(1)),href)
    const research=old.slice(old.indexOf(path==='/'?'<section class="section" id="manifesto"':'<main'),old.indexOf('</main>'))
    const text=plain(current)
    for(const [,fragment] of research.replace(/<svg[\s\S]*?<\/svg>/g,'').matchAll(/>([^<>]+)</g)){
      const value=fragment.trim().replace(/\s+/g,' ')
      if(value && !/^\d+ \/ (A fronteira|O horizonte)$/.test(value) && !value.startsWith('Consulta em '))assert.ok(text.includes(value),value)
    }
  })
}
test('Bancada, oito protocolos, oito destinos e quatro resultados',async()=>{
  assert.equal(html,await(await req('/index.html')).text())
  assert.equal((html.match(/class="entry color/g)||[]).length,8)
  assert.equal((html.match(/<details /g)||[]).length,7)
  for(const txt of ['4 GB','2 núcleos','128 GB NVMe','3,66 GiB','960 execuções','157 KiB','O piloto não comprova conformidade fiscal','HÉLIOS','9.600 eventos','12 duplicações','inconclusivo','inconclusiva'])assert.ok(plain(html).includes(txt),txt)
  assert.ok(!html.includes('<strong>8 GB</strong>'))
  assert.equal((html.split('class="reports"')[1].split('</section>')[0].match(/<article>/g)||[]).length,4)
  assert.ok(html.includes('id="helios"')&&html.includes('id="helios-2027"'))
})
test('GET, HEAD, métodos inválidos, cache, CSP e rotas desconhecidas',async()=>{
  for(const path of ['/','/index.html','/hades','/hades/','/hades/medidas.json','/hades/atlas.json','/app.js?v=2','/scene.js?v=2']){
    const [get,head]=await Promise.all([req(path),req(path,'HEAD')])
    assert.equal(get.status,200)
    assert.equal(head.status,200)
    assert.equal(get.headers.get('content-type'),head.headers.get('content-type'))
    assert.equal(await head.text(),'')
    assert.equal((await req(path,'POST')).status,405)
    const policy=get.headers.get('content-security-policy')
    for(const directive of ["default-src 'none'","script-src 'self'","img-src 'self'","frame-ancestors 'none'"])assert.ok(policy.includes(directive))
    assert.ok(!policy.includes('https://'))
    if(['/hades','/hades/','/hades/atlas.json'].includes(path))assert.equal(get.headers.get('cache-control'),'no-store')
  }
  for(const path of ['/inexistente','/hades/index','/constructor','/../__proto__'])assert.equal((await req(path)).status,404)
})
test('HADES preserva as respostas JSON e os painéis sem cache',async()=>{
  for(const path of ['/hades/medidas.json','/hades/atlas.json']){
    const current=await(await req(path)).json(),previous=await(await req(path,'GET',original)).json()
    delete current.utc;delete previous.utc
    assert.deepEqual(current,previous)
  }
  const data=await (await req('/hades/')).text()
  for(const id of ['atlas','validacao','medidas','evidencias','estudos','metodo','limites'])assert.ok(ids(data).includes(id),id)
  const tail='const sources ='
  const logic=path=>readFileSync(path,'utf8').split(tail).at(-1).split('export default')[0]
  assert.equal(logic('src/original.mjs'),logic('dist/worker.mjs'))
})
test('Arquivos locais versionados, integridade e tipos MIME',async()=>{
  const scripts=[...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1])
  const assets=new Set([...scripts,...hrefs(html).filter(s=>s.startsWith('/')&&/\.(svg|css|webp)$/.test(s))])
  for(const path of assets){
    const get=await req(path),type=path.split('.').at(-1)
    assert.equal(get.status,200)
    assert.ok(get.headers.get('cache-control').includes('immutable'))
    const bytes=Buffer.from(await get.arrayBuffer())
    assert.ok(bytes.length)
    assert.ok(path.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)),path)
    assert.equal(await (await req(path,'HEAD')).text(),'')
    if(type==='webp'){
      assert.equal(bytes.subarray(8,12).toString(),'WEBP')
      assert.equal(get.headers.get('content-type'),'image/webp')
      assert.ok(bytes.equals(readFileSync('assets/'+path.substring(1).split('-')[0]+'.webp')))
    }else if(type==='css'){
      const css=bytes.toString()
      assert.ok(css.includes('prefers-reduced-motion'))
      assert.ok(css.includes('max-width:760px'))
      for(const [,s] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g))assets.add(s)
    }else if(type==='js')new Script(bytes.toString())
  }
  assert.equal(assets.size,5)
})
test('Prévia independente com scripts e duas imagens incorporadas',()=>{
  const preview=readFileSync('dist/Limiar-2027.html','utf8')
  assert.doesNotMatch(preview,/<script [^>]*src=|<link rel="stylesheet"|href="\//)
  assert.equal((preview.match(/data:image\/webp;base64/g)||[]).length,2)
  new Script(preview.slice(preview.indexOf('<script>')+8,preview.lastIndexOf('</script>')))
  const s=preview.replace(/data:image\/webp;base64,[a-zA-Z0-9+/=]+/g,'').replace('</body>',()=>'<script>'+readFileSync('scripts/ui-check.js','utf8')+'</script></body>')
  writeFileSync('dist/check.html',s)
})
test('Pacote do Worker corresponde ao módulo testado',()=>{
  assert.ok(gunzipSync(readFileSync('dist/worker.gz')).equals(readFileSync('dist/worker.mjs')))
})
