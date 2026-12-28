// test helpers, loaded by hand in the browser console
window.click=id=>document.getElementById(id).click();GG.save.open=8;
{const s=document.createElement('canvas');s.id='sheet';s.width=1624;s.height=750;s.style.cssText='position:fixed;left:0;top:0;width:812px;height:375px;z-index:99';document.body.append(s);window.g2=s.getContext('2d');}
window.begin=i=>{const m=GG.s.mode;if(m==='race'||m==='count')click('bPause');if(GG.s.mode==='pause')click('bQuit');else if(GG.s.mode==='done')click('bNext');GG.save.course=(i+1)%8;click('bBack');click('course'+i);click('bGo');click('bRide');GG.auto(true);GG.sim(4);};
window.snap=k=>{GG.render();GG.sim(1/60);GG.render();const w=1624/3,h=375;g2.drawImage(document.getElementById('c'),(k%3)*w,(k/3|0)*h,w,h);};
window.to=d=>{let n=0;while(GG.s.me.d<d&&n++<9000&&GG.s.mode==='race')GG.sim(1/30);};
window.sheet=(i,wants)=>{begin(i);g2.fillRect(0,0,1624,750);const log=[];wants.forEach(([t,off],k)=>{const s=GG.s,f=typeof t==='number'?{a:t,t:'d'}:s.R.feats.find(f=>f.t===t&&f.a+off>s.me.d+5);if(!f){log.push(t+' none');return}to(f.a+off);snap(k);const m=GG.s.me;log.push(f.t+' d'+Math.round(m.d)+(m.crash>0?' CRASH':'')+(m.trick?' '+m.trick.T.name:''));});return log.join(' | ');};
