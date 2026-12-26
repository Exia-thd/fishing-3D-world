import p from 'puppeteer-core';
const [url,out,wait='window.done']=process.argv.slice(2);
const b=await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--use-angle=d3d11','--ignore-gpu-blocklist'],defaultViewport:{width:1480,height:900}});
const g=await b.newPage();g.on('console',m=>console.log(m.text()));g.on('pageerror',e=>console.log('ERR',e.message));await g.goto(url);await g.waitForFunction(wait,{timeout:45000});await g.screenshot({path:out});await b.close();
