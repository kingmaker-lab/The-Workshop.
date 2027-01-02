import {createServer} from 'node:http'
import {Readable} from 'node:stream'
import worker from '../dist/worker.mjs'
const port=Number(process.env.PORT||4174)
const origin='http://127.0.0.1:'+port
createServer(async(req,res)=>{
  const response=await worker.fetch(new Request(origin+req.url,{method:req.method}))
  res.writeHead(response.status,Object.fromEntries(response.headers))
  if(response.body)Readable.fromWeb(response.body).pipe(res)
  else res.end()
}).listen(port,'127.0.0.1',()=>console.log(origin))
