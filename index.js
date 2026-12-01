'use strict';
const http = require('node:http');
const bedrock = require('bedrock-protocol');
const port = Number(process.env.PORT || 10000);
const host = (process.env.MC_HOST || '').trim();
const mcPort = Number(process.env.MC_PORT || 19132);
const username = (process.env.BOT_NAME || 'BedrockHelper').trim();
const offline = process.env.MC_OFFLINE === 'true';
let enableBot = process.env.ENABLE_BOT === 'true';
let version = process.env.MC_VERSION || '1.21.90';
const reconnectDelay = 30000;
let client = null, timer = null, connected = false, connecting = false, lastError = '', lastConnected = null;
const started = new Date().toISOString();
const events=[];
function record(message){events.push({time:new Date().toISOString(),message});if(events.length>50)events.shift();}
record('Servicio iniciado');
function status() { return {service:'bedrock-companion', started, hostConfigured:Boolean(host), minecraftPort:mcPort, botEnabled:enableBot, version, connected, connecting, lastConnected, lastError:lastError?'Consultar registros privados de Render':'', events, hostingNote:'This app does not keep Aternos servers online and does not simulate activity.'}; }
const server = http.createServer((req,res)=>{
 if(req.url === '/control' && req.method === 'POST'){
 const password=process.env.PANEL_PASSWORD;
 const supplied=String(req.headers.authorization||'');
 const expected='Bearer '+password;
 const crypto=require('node:crypto');
 if(!password || Buffer.byteLength(supplied)!==Buffer.byteLength(expected) || !crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(expected))){res.writeHead(401);return res.end('Acceso denegado');}
 const action=req.headers['x-action'];
 if(!['start','stop','restart','version'].includes(action)){res.writeHead(400);return res.end('Acción inválida');}
 if(action==='version'){const v=String(req.headers['x-version']||'');if(!/^\d{1,2}\.\d{1,3}(\.\d{1,3})?$/.test(v)){res.writeHead(400);return res.end('Versión inválida');}version=v;}
 if(action==='stop'||action==='restart'||action==='version'){enableBot=false;if(timer){clearTimeout(timer);timer=null;}const old=client;client=null;connected=false;connecting=false;try{old?.disconnect?.();}catch{}}
 if(action!=='stop'){enableBot=true;connect();}
 record('Control autorizado: '+action);res.writeHead(200);return res.end('OK');
 }
 if(req.url === '/') {
 res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
 return res.end(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bedrock Control</title><style>body{background:#101820;color:#edf4f8;font:16px system-ui;margin:0;padding:24px}main{max-width:760px;margin:auto}section{background:#1b2935;padding:20px;border-radius:14px;margin:14px 0}h1{font-size:28px}small{color:#aabac7}strong{font-size:24px}a{color:#8ad6ff}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><main><small>MINECRAFT BEDROCK · MONITOR</small><h1>Panel de control</h1><section><small>Estado del bot</small><p><strong id="state">Consultando...</strong></p><div id="target"></div></section><section><small>Última conexión</small><p id="last">—</p><small>Tiempo conectado</small><p id="uptime">—</p><small>Jugadores online</small><p>No disponible</p></section><section><h2>Controles</h2><input id="pw" type="password" placeholder="Contraseña del panel"><p><button onclick="control('start')">Iniciar</button> <button onclick="control('stop')">Detener</button> <button onclick="control('restart')">Reconectar</button></p><input id="ver" placeholder="Versión del protocolo"><button onclick="control('version')">Cambiar versión</button><p id="result"></p></section><section><h2>Actividad</h2><pre id="events">Cargando...</pre></section><section><a href="https://dashboard.render.com/web/srv-dc7e9pe7bikc73c8hlng">Administrar servicio en Render</a><p><small>Controles protegidos por PANEL_PASSWORD. Los cambios temporales se pierden al reiniciar Render. No garantiza disponibilidad 24/7.</small></p></section></main><script>async function control(action){try{const r=await fetch('/control',{method:'POST',headers:{authorization:'Bearer '+document.getElementById('pw').value,'x-action':action,'x-version':document.getElementById('ver').value}});document.getElementById('result').textContent=await r.text();refresh();}catch{document.getElementById('result').textContent='Error de red';}}async function refresh(){try{const r=await fetch('/status',{cache:'no-store'});const d=await r.json();document.getElementById('state').textContent=d.connected?'Conectado':d.connecting?'Conectando / autenticación':d.botEnabled?'Desconectado':'Desactivado';document.getElementById('target').textContent='Puerto Minecraft: '+d.minecraftPort+' · Versión: '+d.version;document.getElementById('last').textContent=d.lastConnected||'Sin conexión confirmada';document.getElementById('uptime').textContent=d.connected&&d.lastConnected?Math.floor((Date.now()-Date.parse(d.lastConnected))/1000)+' segundos':'—';document.getElementById('events').textContent=(d.events||[]).map(e=>e.time+' · '+e.message).join('\\n')||'Sin eventos';}catch{document.getElementById('state').textContent='Servicio no disponible';}}refresh();setInterval(refresh,5000);</script></html>`);
 }
 if(req.url === '/health' || req.url === '/status') {
  res.writeHead(200, {'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
  return res.end(JSON.stringify(status(),null,2));
 }
 res.writeHead(404);res.end('Not found');
});
server.listen(port,'0.0.0.0',()=>console.log('HTTP status server listening on '+port));
function scheduleReconnect() {
 if(!enableBot || !host || timer) return;
 timer=setTimeout(()=>{timer=null;connect();},reconnectDelay);
}
function connect() {
 if(!enableBot || !host || connecting || connected) return;
 connecting=true;lastError='';record('Intento de conexión');
 try {
  const options = {host,port:mcPort,username,offline,version};
  client = bedrock.createClient(options);
  const active=client;
  client.on('join',()=>{if(client!==active)return;connecting=false;connected=true;lastConnected=new Date().toISOString();record('Conexión confirmada');console.log('Bot connected to a permitted Bedrock server');});
  client.on('error',err=>{if(client!==active)return;lastError=String(err?.message||err);record('Error de conexión; consultar registros privados de Render');console.error('Connection error:',lastError);});
  client.on('close',()=>{if(client!==active)return;connecting=false;connected=false;client=null;record('Conexión cerrada');console.log('Connection closed');scheduleReconnect();});
 } catch(err) { connecting=false;connected=false;lastError=String(err?.message||err);console.error(lastError);scheduleReconnect(); }
}
if(!host) console.log('Set MC_HOST and MC_PORT in Render to configure the destination.');
if(!enableBot) console.log('Bot connection disabled. Set ENABLE_BOT=true only for servers that permit automated clients.');
if(enableBot && host) connect();
function shutdown(){if(timer)clearTimeout(timer);try{client?.disconnect?.();}catch{}server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),1000).unref();}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
