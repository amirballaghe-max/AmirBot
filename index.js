'use strict';
const http = require('node:http');
const bedrock = require('bedrock-protocol');
const port = Number(process.env.PORT || 10000);
const host = (process.env.MC_HOST || '').trim();
const mcPort = Number(process.env.MC_PORT || 19132);
const username = (process.env.BOT_NAME || 'BedrockHelper').trim();
const offline = process.env.MC_OFFLINE === 'true';
const enableBot = process.env.ENABLE_BOT === 'true';
const reconnectDelay = 30000;
let client = null, timer = null, connected = false, connecting = false, lastError = '', lastConnected = null;
const started = new Date().toISOString();
function status() { return {service:'bedrock-companion', started, hostConfigured:Boolean(host), minecraftPort:mcPort, botEnabled:enableBot, connected, connecting, lastConnected, lastError, hostingNote:'This app does not keep Aternos servers online and does not simulate activity.'}; }
const server = http.createServer((req,res)=>{
 if(req.url === '/health' || req.url === '/status' || req.url === '/') {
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
 connecting=true;lastError='';
 try {
  const options = {host,port:mcPort,username,offline};
  client = bedrock.createClient(options);
  client.on('join',()=>{connecting=false;connected=true;lastConnected=new Date().toISOString();console.log('Bot connected to a permitted Bedrock server');});
  client.on('error',err=>{lastError=String(err?.message||err);console.error('Connection error:',lastError);});
  client.on('close',()=>{connecting=false;connected=false;client=null;console.log('Connection closed');scheduleReconnect();});
 } catch(err) { connecting=false;connected=false;lastError=String(err?.message||err);console.error(lastError);scheduleReconnect(); }
}
if(!host) console.log('Set MC_HOST and MC_PORT in Render to configure the destination.');
if(!enableBot) console.log('Bot connection disabled. Set ENABLE_BOT=true only for servers that permit automated clients.');
if(enableBot && host) connect();
function shutdown(){if(timer)clearTimeout(timer);try{client?.disconnect?.();}catch{}server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),1000).unref();}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
