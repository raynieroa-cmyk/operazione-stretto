const $=id=>document.getElementById(id);
let fade;
const say=s=>{const e=$('info');e.textContent=s;e.style.opacity=1;clearTimeout(fade);fade=setTimeout(()=>e.style.opacity=0,4500)};
addEventListener('error',e=>say('Errore: '+e.message));

// coordinate del mondo: gradi, con la longitudine corretta
const X=lon=>lon*.914, Y=lat=>-lat;
const P=(lon,lat)=>({x:X(lon),y:Y(lat)});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function inPoly(p,r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)c=!c}return c}
const ringArea=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p.x*q.y-q.x*p.y},0))/2;

// Comuni di Taiwan (TopoJSON)
function decodeTowns(t){
  const s=t.transform?t.transform.scale:[1,1],o=t.transform?t.transform.translate:[0,0];
  const arcs=t.arcs.map(a=>{let x=0,y=0;return a.map(([dx,dy])=>{if(t.transform){x+=dx;y+=dy}else{x=dx;y=dy}return P(x*s[0]+o[0],y*s[1]+o[1])})});
  const key=Object.keys(t.objects).find(k=>/town/i.test(k))||Object.keys(t.objects)[0];
  const towns=t.objects[key].geometries.filter(g=>g.arcs).map(g=>{
    const polys=g.type==='Polygon'?[g.arcs]:g.arcs,ids=new Set(),rings=[];
    for(const p of polys)for(const r of p){
      const pts=[];
      for(const i of r){const j=i<0?~i:i;ids.add(j);pts.push(...(i<0?[...arcs[j]].reverse():arcs[j]))}
      rings.push(pts);
    }
    const q=g.properties||{};
    const uses=[];for(const p of polys)for(const r of p)for(const i of r)uses.push(i<0?~i:i);
    return {rings,ids,uses,name:(q.TOWNENG||q.TOWNNAME||'Distretto').replace(/ (District|Township|City)$/,''),county:q.COUNTYNAME||''};
  });
  return {towns,arcs};
}
// Unisce i comuni più piccoli con un vicino della stessa contea
function merge(towns,target){
  const area=t=>t.rings.reduce((s,r)=>s+ringArea(r),0);
  let list=towns.map(t=>({...t,area:area(t),biggest:area(t)}));
  const stuck=new Set();
  while(list.length>target){
    let a=null;for(const t of list)if(!stuck.has(t)&&(!a||t.area<a.area))a=t;
    if(!a)break;
    let b=null;for(const t of list)if(t!==a&&t.county===a.county&&[...a.ids].some(i=>t.ids.has(i))&&(!b||t.area<b.area))b=t;
    if(!b){stuck.add(a);continue}
    if(a.biggest>b.biggest){b.name=a.name;b.biggest=a.biggest}
    b.area+=a.area;b.rings.push(...a.rings);b.uses.push(...a.uses);a.ids.forEach(i=>b.ids.add(i));
    list.splice(list.indexOf(a),1);
  }
  return list;
}

// Porti e spiagge: gli unici punti in cui si sbarca
const PORTS=[['Tamsui',121.43,25.17],['Keelung',121.75,25.14],['Taoyuan',121.12,25.07],['Hsinchu',120.93,24.83],['Taichung',120.52,24.28],
['Budai',120.15,23.38],['Anping',120.15,23.0],['Kaohsiung',120.28,22.6],['Fangliao',120.59,22.37],['Su’ao',121.86,24.59],['Hualien',121.63,23.98],
['Taitung',121.17,22.75],['Penghu',119.58,23.57],['Kinmen',118.37,24.44],['Matsu',119.95,26.16]];
const CNPORTS=[['Xiamen',118.15,24.42],['Quanzhou',118.75,24.75],['Fuzhou',119.62,25.98],['Pingtan',119.78,25.48],['Dongshan',117.5,23.7],['Shantou',116.8,23.33]];
const COAST=[[115.8,22.75],[116.5,22.95],[116.8,23.35],[117.15,23.58],[117.5,23.7],[117.55,23.95],[117.9,24.15],[118.12,24.42],[118.3,24.6],[118.6,24.6],[118.75,24.75],[119.0,24.9],[118.95,25.2],[119.2,25.2],[119.6,25.38],[119.75,25.48],[119.65,25.7],[119.62,25.98],[119.4,26.1],[119.7,26.3],[119.9,26.45],[120.1,26.65],[120.0,26.9],[120.4,27.2],[120.4,27.7],[115.8,27.7]].map(c=>P(...c));
const CHINA=[['Xiamen',118.08,24.66],['Zhangzhou',117.65,24.5],['Quanzhou',118.6,24.92],['Putian',119.0,25.4],['Fuzhou',119.28,26.06],['Ningde',119.52,26.66],['Longyan',117.02,25.08],['Sanming',117.62,26.26],['Shantou',116.75,23.45],['Chaozhou',116.65,23.75],['Zhangpu',117.62,24.12],['Dongshan',117.43,23.75],['Anxi',118.18,25.06],['Yongchun',118.3,25.35],['Fuqing',119.38,25.68],['Pingtan',119.7,25.52],['Lianjiang',119.52,26.2],['Xiapu',119.95,26.88],['Minqing',118.86,26.22],['Yongtai',118.93,25.86],['Dehua',118.24,25.65],['Nanjing',117.36,24.62],['Hua’an',117.54,25.0],['Youxi',118.19,26.17],['Zhangping',117.42,25.35],['Yongding',116.73,24.72],['Meizhou',116.12,24.3],['Jieyang',116.37,23.55],['Nanping',118.18,26.64],['Fuan',119.65,27.09],['Gutian',118.74,26.58],['Datian',117.85,25.69]];
const MOUNT=[[121.55,24.65],[121.38,24.05],[121.25,23.4],[121.0,22.75],[120.85,22.35],[120.7,22.75],[120.75,23.3],[120.88,23.9],[121.08,24.4],[121.35,24.7]].map(c=>P(...c));
const CITIES=['Taipei','Xiamen','Fuzhou','Quanzhou'];

// Cella di Voronoi ritagliata sulla costa
function cell(k,seeds){
  let poly=COAST;const a=seeds[k];
  for(let j=0;j<seeds.length;j++){
    if(j===k)continue;const b=seeds[j],nx=b.x-a.x,ny=b.y-a.y,m=nx*(a.x+b.x)/2+ny*(a.y+b.y)/2,out=[];
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],dp=nx*p.x+ny*p.y-m,dq=nx*q.x+ny*q.y-m;
      if(dp<=0)out.push(p);
      if((dp<=0)!==(dq<=0)){const t=dp/(dp-dq);out.push({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t})}
    }
    poly=out;
  }
  return poly;
}

const TYPES={
  fant:{label:'Fanteria',kind:'terra',hp:100,atk:6,range:.1,speed:.08,cost:[100,30,5]},
  carri:{label:'Corazzati',kind:'terra',hp:150,atk:9,range:.1,speed:.1,cost:[220,20,30]},
  nave:{label:'Flotta',kind:'mare',hp:130,atk:7,range:.32,speed:.18,cost:[300,15,40]},
  caccia:{label:'Caccia',kind:'aria',hp:80,atk:7,range:.18,speed:1,cost:[250,5,45]},
  costa:{label:'Missili costieri',kind:'terra',hp:60,atk:5,range:.75,speed:.04,cost:[180,10,10]},
  aa:{label:'Contraerea',kind:'terra',hp:60,atk:7,range:.45,speed:.04,cost:[160,10,10]}
};

// ---------- disegni delle unità ----------
function sprite(type,side){
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  const main=side==='r'?'#d9483b':'#3d7fd6',light=side==='r'?'#ff8a78':'#86bbff',dark='#17222b';
  const box=(x,y,w,h,f,r=4)=>{g.fillStyle=f;g.strokeStyle=dark;g.lineWidth=3;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();g.stroke()};
  const poly=(pts,f)=>{g.fillStyle=f;g.strokeStyle=dark;g.lineWidth=3;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();g.stroke()};
  const dot=(x,y,r,f)=>{g.fillStyle=f;g.strokeStyle=dark;g.lineWidth=3;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke()};
  g.translate(64,64);g.shadowColor='#0009';g.shadowOffsetY=6;g.shadowBlur=4;
  if(type==='carri'){box(-44,-32,88,18,dark);box(-44,14,88,18,dark);box(-40,-22,80,44,main,8);box(0,-5,58,10,light,2);dot(-6,0,19,light)}
  else if(type==='fant')for(const [x,y] of [[-24,-20],[22,-6],[-12,24]]){box(x-2,y+3,34,6,dark,2);dot(x,y,15,main);dot(x,y,8,light)}
  else if(type==='nave'){poly([[-54,-18],[30,-18],[58,0],[30,18],[-54,18]],main);box(-22,-10,36,20,light);box(-12,-5,12,10,dark,2);dot(28,0,7,light);dot(-40,0,7,light)}
  else if(type==='caccia'){poly([[56,0],[14,-9],[-8,-48],[-22,-48],[-14,-9],[-36,-8],[-46,-24],[-54,-24],[-50,0],[-54,24],[-46,24],[-36,8],[-14,9],[-22,48],[-8,48],[14,9]],main);dot(18,0,6,light)}
  else{box(-46,-24,80,48,dark,8);box(-40,-18,68,36,main,6);box(28,-14,22,28,light,5);for(const y of type==='costa'?[-11,7]:[-15,-3,9])box(-34,y,52,type==='costa'?10:7,light,3)}
  return c;
}

async function start(){
  const r=await fetch('https://cdn.jsdelivr.net/npm/taiwan-atlas/towns-10t.json');
  if(!r.ok)throw new Error('Confini dei comuni non scaricati. Ricarica.');
  const {towns,arcs}=decodeTowns(await r.json());

  // ---------- province e rete di strade e rotte ----------
  const prov=[],nodes=[];
  const node=(p,type,pv,name)=>{nodes.push({id:nodes.length,x:p.x,y:p.y,type,prov:pv,name,e:[]});return nodes.length-1};
  const link=(a,b,sea)=>{if(a===b||nodes[a].e.some(e=>e.to===b))return;const d=dist(nodes[a],nodes[b]);nodes[a].e.push({to:b,d,sea});nodes[b].e.push({to:a,d,sea})};
  const path=rings=>{const p=new Path2D();for(const r of rings){r.forEach((q,i)=>i?p.lineTo(q.x,q.y):p.moveTo(q.x,q.y));p.closePath()}return p};
  function inner(ring){ // punto interno all'anello più grande
    const c={x:ring.reduce((s,p)=>s+p.x,0)/ring.length,y:ring.reduce((s,p)=>s+p.y,0)/ring.length};
    if(inPoly(c,ring))return c;
    for(const p of ring){const q={x:p.x*.7+c.x*.3,y:p.y*.7+c.y*.3};if(inPoly(q,ring))return q}
    return ring[0];
  }
  const groups=merge(towns,150);
  for(const t of groups){
    const count={};for(const i of t.uses)count[i]=(count[i]||0)+1;
    const border=new Path2D();for(const i in count)if(count[i]===1)arcs[i].forEach((q,k)=>k?border.lineTo(q.x,q.y):border.moveTo(q.x,q.y));
    const big=[...t.rings].sort((a,b)=>ringArea(b)-ringArea(a))[0],c=inner(big);
    prov.push({name:t.name,own:'b',tw:true,rings:t.rings,fill:path(t.rings),border,x:c.x,y:c.y,ids:t.ids,mount:inPoly(c,MOUNT),hold:0});
  }
  const ti=P(121.55,25.05);
  const inside=(p,pv)=>pv.rings.some(r=>inPoly(p,r));
  let taipei=prov.findIndex(p=>inside(ti,p));if(taipei<0)taipei=0;prov[taipei].name='Taipei';
  const first=prov.length,seeds=CHINA.map(c=>P(c[1],c[2]));
  CHINA.forEach(([name],k)=>{const r=cell(k,seeds);if(r.length<3)return;const p=path([r]);prov.push({name,own:'r',tw:false,rings:[r],fill:p,border:p,x:seeds[k].x,y:seeds[k].y,mount:false,hold:0,seed:k})});
  prov.forEach((p,i)=>p.node=node(p,'land',i,p.name));
  for(let i=0;i<first;i++)for(let j=i+1;j<first;j++)if([...prov[i].ids].some(a=>prov[j].ids.has(a)))link(prov[i].node,prov[j].node,false);
  for(let i=first;i<prov.length;i++)for(let j=i+1;j<prov.length;j++){ // grafo di Gabriel
    const a=prov[i],b=prov[j],m={x:(a.x+b.x)/2,y:(a.y+b.y)/2},h=dist(a,b)/2;
    if(h<.55&&!prov.some((c,k)=>k>=first&&k!==i&&k!==j&&dist(c,m)<h*.95))link(a.node,b.node,false);
  }
  const boxes=prov.map(p=>{const q=p.rings.flat();return[Math.min(...q.map(v=>v.x)),Math.max(...q.map(v=>v.x)),Math.min(...q.map(v=>v.y)),Math.max(...q.map(v=>v.y))]});
  const isLand=p=>prov.some((pv,i)=>{const b=boxes[i];return p.x>=b[0]&&p.x<=b[1]&&p.y>=b[2]&&p.y<=b[3]&&inside(p,pv)});
  const clear=(a,b,skip)=>{const d=dist(a,b),n=Math.ceil(d/.04);for(let i=1;i<n;i++){if(d*i/n<skip)continue;if(isLand({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}))return false}return true};
  const sea=[];
  for(let row=0,lat=21.5;lat<=26.7;lat+=.42,row++)for(let lon=117.2+(row%2)*.25;lon<=122.8;lon+=.5){
    const p=P(lon,lat);if(isLand(p))continue;
    if([[.08,0],[-.08,0],[0,.08],[0,-.08]].some(([x,y])=>isLand({x:p.x+x,y:p.y+y})))continue;
    sea.push(node(p,'sea',-1));
  }
  for(const a of sea)for(const b of sea)if(a<b&&dist(nodes[a],nodes[b])<.7&&clear(nodes[a],nodes[b],0))link(a,b,true);
  function port(list,tw){
    return list.map(([name,lon,lat])=>{
      const p=P(lon,lat);
      const pool=prov.map((v,i)=>i).filter(i=>prov[i].tw===tw);
      let pv=pool.find(i=>inside(p,prov[i]));
      if(pv===undefined)pv=pool.sort((a,b)=>Math.min(...prov[a].rings.flat().map(q=>dist(q,p)))-Math.min(...prov[b].rings.flat().map(q=>dist(q,p))))[0];
      const id=node(p,'port',pv,name);link(id,prov[pv].node,false);
      const near=[...sea].sort((a,b)=>dist(nodes[a],p)-dist(nodes[b],p));
      let ok=near.filter(s=>dist(nodes[s],p)<1&&clear(p,nodes[s],.13)).slice(0,3);if(!ok.length)ok=near.slice(0,1);
      ok.forEach(s=>link(id,s,true));
      prov[pv].port=true;return id;
    });
  }
  const twPorts=port(PORTS,true),cnPorts=port(CNPORTS,false);

  // Percorso più breve sulla rete. 'anf' usa strade e rotte, passando solo dai porti.
  const usable=(kind,e)=>kind==='anf'||(kind==='mare'?e.sea:!e.sea);
  function route(kind,from,to){
    const d={[from]:0},prev={},seen=new Set();
    for(;;){
      let c=-1,best=1e9;for(const k in d)if(!seen.has(+k)&&d[k]<best){best=d[k];c=+k}
      if(c<0)return null;if(c===to)break;seen.add(c);
      for(const e of nodes[c].e){if(!usable(kind,e))continue;const q=best+e.d*(!e.sea&&nodes[e.to].prov>=0&&prov[nodes[e.to].prov].mount?2:1);if(!(q>=d[e.to])){d[e.to]=q;prev[e.to]=c}}
    }
    const list=[];for(let c=to;c!==from;c=prev[c])list.unshift(c);
    return {list,len:d[to]};
  }
  const valid=(kind,n)=>nodes[n].e.some(e=>usable(kind,e));
  function nearNode(kind,p){let best=-1,d=1e9;for(const n of nodes){const q=dist(n,p);if(q<d&&valid(kind,n.id)){d=q;best=n.id}}return best}

  const mode=await new Promise(ok=>{
    const o=$('start');o.style.display='flex';
    $('mSand').onclick=()=>{o.style.display='none';ok('sandbox')};
    $('mCamp').onclick=()=>{o.style.display='none';ok('campagna')};
  });
  const god=mode==='sandbox';
  const opt={combat:!god,ai:!god};

  // ---------- stato ----------
  let units=[],seq=0,sel=null,info=null,place=null,placeSide='r',run=god,speed=1,hours=0,aim=false,shot=null,missiles=12,ended=false,takenAt=0,support=false;
  const res={r:[900,120,200],b:[500,80,120]},lost={r:0,b:0},log=[];
  const note=s=>{log.push('Giorno '+(1+(hours/24|0))+': '+s);say(s)};
  const SYM={r:'Cina',b:'Taiwan'};
  function spawn(type,side,p){
    const t=TYPES[type],kind=side==='r'&&t.kind==='terra'?'anf':t.kind;
    const n=kind==='aria'?-1:nearNode(kind==='anf'?'terra':kind,p),q=n<0?p:nodes[n];
    const u={id:++seq,type,side,kind,name:t.label+' '+seq,x:q.x,y:q.y,node:n,home:{x:q.x,y:q.y},hp:t.hp,path:[],ashore:0,supplied:true,fight:false,head:side==='r'?0:Math.PI};
    units.push(u);return u;
  }
  function remove(u){units=units.filter(v=>v!==u);if(sel===u){sel=null;show()}lost[u.side]++;note((u.side==='r'?'Perduta: ':'Distrutta: ')+u.name)}
  function order(u,p,quiet){
    if(u.kind==='aria'){u.path=[{x:p.x,y:p.y}]}
    else{
      const to=nearNode(u.kind,p);
      const ends=[u.node];if(u.path.length)ends.push(u.path[0]);
      let best=null;
      for(const s of ends){const r=route(u.kind,s,to);if(!r)continue;const len=r.len+dist(u,nodes[s]);if(!best||len<best.len)best={len,list:[s,...r.list],s}}
      if(!best){if(!quiet)say(u.name+': nessuna strada o rotta fin lì.');return false}
      if(u.path.length&&best.list[1]===u.path[0]&&best.s===u.node)best.list.shift();
      else if(dist(u,nodes[best.list[0]])<.001){u.node=best.list.shift()}
      u.path=best.list;
    }
    if(!quiet)say(u.name+' in movimento.'+(run?'':' Premi Avvia.'));
    return true;
  }
  for(const [t,lon,lat] of [['fant',118.15,24.42],['fant',118.6,24.92],['fant',119.0,25.4],['fant',119.62,25.98],['carri',118.75,24.75],['carri',119.28,26.06],['nave',119.9,25.4],['nave',119.2,24.4],['nave',118.5,23.8],['caccia',118.1,25.3],['caccia',119.0,25.9],['aa',118.08,24.66]])spawn(t,'r',P(lon,lat));
  for(const [t,lon,lat] of [['fant',121.52,25.07],['fant',121.2,24.95],['fant',120.97,24.8],['fant',120.6,23.95],['fant',120.25,23.05],['fant',120.4,22.65],['fant',121.6,23.98],['carri',121.25,24.93],['carri',120.68,24.16],['costa',121.0,24.85],['costa',120.45,23.9],['costa',120.3,22.9],['aa',121.5,25.02],['aa',120.35,22.7],['nave',119.9,22.3],['nave',122.2,25.3],['caccia',121.2,24.9],['caccia',120.4,23.0]])spawn(t,'b',P(lon,lat));

  // ---------- simulazione ----------
  const atSea=u=>u.kind==='anf'&&u.path.length>0&&nodes[u.node]&&edge(u)?.sea;
  const edge=u=>typeof u.path[0]==='number'?nodes[u.node].e.find(e=>e.to===u.path[0]):null;
  const onSea=u=>u.kind==='anf'&&(atSea(u)||nodes[u.node]?.type==='sea');
  const provOf=u=>{if(u.kind==='aria'||onSea(u))return -1;let n=nodes[u.node];if(u.path.length&&dist(u,nodes[u.path[0]])<dist(u,n))n=nodes[u.path[0]];return n.prov};
  function supply(){
    const ok=new Set(),queue=[];
    for(const id of twPorts){const p=nodes[id].prov;if(prov[p].own==='r'&&!ok.has(p)&&!units.some(u=>u.side==='b'&&u.kind==='mare'&&dist(u,nodes[id])<.3)){ok.add(p);queue.push(p)}}
    while(queue.length){const p=queue.pop();for(const e of nodes[prov[p].node].e){const q=nodes[e.to].prov;if(!e.sea&&q>=0&&prov[q].own==='r'&&!ok.has(q)){ok.add(q);queue.push(q)}}}
    for(const u of units){
      u.supplied=true;const p=provOf(u);
      if(u.side!=='r'||u.kind!=='anf'||p<0||!prov[p].tw)continue;
      u.supplied=ok.has(p)||nodes[prov[p].node].e.some(e=>ok.has(nodes[e.to].prov));
    }
  }
  function damage(a,d,h){
    const t=TYPES[a.type],ground=v=>v.kind==='terra'||v.kind==='anf';
    if(onSea(a))return 0;
    let m=1;
    if(a.type==='costa')m=d.kind==='mare'||onSea(d)?1:0;
    else if(a.type==='aa')m=d.kind==='aria'?1:0;
    else if(a.type==='nave')m=d.kind==='aria'?.5:ground(d)&&!onSea(d)?.25:1;
    else if(a.type==='caccia')m=d.kind==='aria'?1.2:.7;
    else if(d.kind==='aria')m=.15;
    else if(d.kind==='mare')m=0;
    if(a.ashore>0)m*=.6;if(!a.supplied)m*=.5;
    let def=1;
    if(onSea(d))def=.7;
    else if(ground(d)){const p=provOf(d);if(p>=0&&prov[p].mount)def*=1.5;if(p>=0&&CITIES.includes(prov[p].name))def*=1.4;if(d.ashore>0)def*=.65}
    return t.atk*m*h*.6/def;
  }
  function move(u,h,slow){
    const t=TYPES[u.type];let left=t.speed*h*slow*(onSea(u)?1.5:1);
    while(left>0&&u.path.length){
      const air=u.kind==='aria',e=air?null:edge(u),p=air?u.path[0]:nodes[u.path[0]];
      const mount=!air&&e&&!e.sea&&p.prov>=0&&prov[p.prov].mount?.5:1;
      const d=dist(u,p),reach=left*mount;
      if(d>.0001)u.head=Math.atan2(p.y-u.y,p.x-u.x);
      if(d<=reach){
        u.x=p.x;u.y=p.y;left-=d/mount;
        const from=air?null:nodes[u.node];
        const next=u.path.shift();if(!air){u.node=next;
          if(u.kind==='anf'&&from.type==='sea'&&p.type==='port'&&p.prov>=0&&prov[p.prov].tw){u.ashore=12;note(u.name+' sbarca a '+p.name+'!')}}
      }else{u.x+=(p.x-u.x)/d*reach;u.y+=(p.y-u.y)/d*reach;left=0}
    }
  }
  function step(h){
    hours+=h;if(god)units.forEach(u=>u.supplied=true);else supply();
    const hits=new Map();
    for(const u of units){
      const t=TYPES[u.type];
      let target=null,best=1e9;
      if(opt.combat)for(const v of units){if(v.side===u.side)continue;const d=dist(u,v);if(d<t.range&&d<best&&damage(u,v,1)>0){best=d;target=v}}
      u.fight=!!target;if(target)hits.set(target,(hits.get(target)||0)+damage(u,target,h));
      move(u,h,target&&(u.kind==='terra'||u.kind==='anf')&&!onSea(u)?.3:1);
      u.ashore=Math.max(0,u.ashore-h);
      if(!u.supplied)hits.set(u,(hits.get(u)||0)+.5*h);
    }
    for(const [u,d] of hits){u.hp-=d;if(u.hp<=0)remove(u)}
    const here=new Map();
    for(const u of units){if(u.kind!=='terra'&&u.kind!=='anf')continue;const p=provOf(u);if(p>=0)here.set(p,(here.get(p)||'')+u.side)}
    for(const [i,s] of here){
      const p=prov[i];if((s.includes('r')&&s.includes('b'))||s[0]===p.own){p.hold=0;continue}
      p.hold+=h;if(p.hold>3){p.own=s[0];p.hold=0;say(SYM[p.own]+' conquista '+p.name+'.');if(p.port||i===taipei)note(SYM[p.own]+' conquista '+p.name)}
    }
    for(const side of ['r','b']){
      const n=prov.filter(p=>p.own===side).length;
      res[side][0]+=h*(side==='r'?5:2)+h*n*.015;res[side][1]+=h*n*.004;res[side][2]+=h*(side==='r'?1:.5);
    }
    if(shot){shot.t-=h;if(shot.t<=0){
      if(Math.random()<.3)note('Missile intercettato dalla contraerea.');
      else{for(const u of [...units])if(dist(u,shot)<.13){u.hp-=55;if(u.hp<=0)remove(u)}note('Missile a segno.')}
      shot=null;
    }}
    if(opt.ai)enemy(h);
    if(god)return;
    if(prov[taipei].own==='r'){takenAt||=hours;if(hours-takenAt>48)finish(lost.r>12?'Vittoria di Pirro':'Vittoria','Taipei è in mano tua da due giorni.')}else takenAt=0;
    if(!units.some(u=>u.side==='r'&&u.kind==='anf')&&res.r[0]<100)finish('Sconfitta','Non hai più truppe né fondi.');
    if(hours>24*45)finish('Sconfitta','Dopo 45 giorni, sanzioni e crisi interna ti costringono a fermarti.');
  }
  let think=0,build=0;
  function enemy(h){
    think+=h;build+=h;
    if(!support&&hours>24*8){support=true;for(const [t,lon] of [['nave',122.3],['nave',122.6],['caccia',122.4],['caccia',122.6]])spawn(t,'b',P(lon,24.2));note('Gli Stati Uniti intervengono a fianco di Taiwan.')}
    if(build>36){build=0;const t=['fant','carri','costa','caccia'][Math.random()*4|0];if(prov[taipei].own==='b'&&pay('b',t))spawn(t,'b',P(121.52,25.05))}
    if(think<4)return;think=0;
    const invaders=units.filter(v=>v.side==='r');let moves=0;
    for(const u of units){
      if(u.side!=='b'||u.fight||u.type==='aa'||u.type==='costa'||moves>=5)continue;
      const ground=u.kind==='terra';
      const targets=invaders.filter(v=>ground?v.kind==='anf'&&dist(v,u)<1&&v.x>X(119.9):v.kind!=='terra'&&v.x>X(119.3)&&(u.kind!=='mare'||v.kind!=='aria'));
      if(!targets.length){if(u.kind==='aria'&&!u.path.length&&dist(u,u.home)>.05)order(u,u.home,true);continue}
      const v=targets.sort((a,b)=>dist(a,u)-dist(b,u))[0];
      let goal=v;
      if(ground&&onSea(v))goal=nodes[[...twPorts].sort((a,b)=>dist(nodes[a],v)-dist(nodes[b],v))[0]];
      order(u,goal,true);moves++;
    }
  }
  function finish(title,why){
    if(ended)return;ended=true;run=false;
    const p=$('panel');p.style.display='block';$('card').style.display='none';
    p.innerHTML=`<h2>${title}</h2><p>${why}</p><p>Unità perse: tue ${lost.r}, nemiche ${lost.b}. Durata: ${1+(hours/24|0)} giorni.</p><p>${log.slice(-25).join('<br>')}</p><button id="again">Nuova partita</button>`;
    $('again').onclick=()=>location.reload();
  }
  function pay(side,type){
    const c=TYPES[type].cost;if(res[side].some((v,i)=>v<c[i]))return false;
    c.forEach((v,i)=>res[side][i]-=v);return true;
  }

  // ---------- mappa ----------
  const cv=$('map'),g=cv.getContext('2d'),cam={x:0,y:0,s:100},vel={x:0,y:0};
  let W=0,H=0,dpr=1;
  function size(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr}
  function home(){cam.x=X(119.9);cam.y=Y(24.2);cam.s=Math.min(W/3.6,(H-180)/4);vel.x=vel.y=0}
  size();home();addEventListener('resize',size);$('top2').onclick=home;
  const S=p=>({x:(p.x-cam.x)*cam.s+W/2,y:(p.y-cam.y)*cam.s+H/2});
  const inv=(x,y)=>({x:(x-W/2)/cam.s+cam.x,y:(y-H/2)/cam.s+cam.y});
  function pattern(draw,n){const c=document.createElement('canvas');c.width=c.height=n;draw(c.getContext('2d'),n);return g.createPattern(c,'repeat')}
  const rnd=(i,n)=>((Math.sin(i*91.7)*43758.5)%1+1)%1*n;
  const trees=pattern((c,n)=>{for(let i=0;i<70;i++){c.fillStyle=i%3?'#00000030':'#ffffff18';c.beginPath();c.arc(rnd(i,n),rnd(i+99,n),1.5+rnd(i+7,2),0,7);c.fill()}},96);
  const waves=pattern((c,n)=>{c.strokeStyle='#ffffff22';c.lineWidth=1.5;for(let i=0;i<14;i++){const x=rnd(i,n),y=rnd(i+33,n);c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+5,y-3,x+10,y);c.stroke()}},128);
  const COL={r:['#7d2f2b','#94403a'],b:['#24557a','#2d668f']};
  const sprites={};for(const t in TYPES)for(const s of ['r','b'])sprites[t+s]=sprite(t,s);
  const allLand=new Path2D();prov.forEach(p=>allLand.addPath(p.fill));
  const world=()=>g.setTransform(dpr*cam.s,0,0,dpr*cam.s,dpr*(W/2-cam.x*cam.s),dpr*(H/2-cam.y*cam.s));
  const screen=()=>g.setTransform(dpr,0,0,dpr,0,0);
  function text(s,x,y,size,color='#fff'){g.font=`700 ${size}px system-ui`;g.textAlign='center';g.lineWidth=3;g.strokeStyle='#000b';g.strokeText(s,x,y);g.fillStyle=color;g.fillText(s,x,y)}
  function draw(){
    screen();g.fillStyle='#3d7f99';g.fillRect(0,0,W,H);g.fillStyle=waves;g.fillRect(0,0,W,H);
    const s=cam.s,line=px=>g.lineWidth=px/s;
    world();g.lineJoin=g.lineCap='round';
    g.strokeStyle='#a9e0ec55';line(12);g.stroke(allLand);
    g.save();g.translate(3/s,5/s);g.fillStyle='#0006';g.fill(allLand);g.restore();
    for(const p of prov){g.fillStyle=COL[p.own][p.mount?0:1];g.fill(p.fill);g.strokeStyle=g.fillStyle;line(.8);g.stroke(p.fill)}
    screen();g.save();world();g.clip(allLand);screen();g.fillStyle=trees;g.fillRect(0,0,W,H);g.restore();
    world();g.strokeStyle=s>200?'#e8f4f099':'#e8f4f055';line(s>200?1.2:.7);for(const p of prov)g.stroke(p.border);
    // rotte e strade
    for(const isSea of [true,false]){
      g.beginPath();for(const n of nodes)for(const e of n.e)if(e.to>n.id&&e.sea===isSea){g.moveTo(n.x,n.y);g.lineTo(nodes[e.to].x,nodes[e.to].y)}
      g.strokeStyle=isSea?'#ffffff44':s>220?'#e6d29ecc':'#e6d29e30';line(isSea?1:1.4);g.stroke();
    }
    screen();
    const on=p=>p.x>-40&&p.x<W+40&&p.y>-40&&p.y<H+40;
    for(const n of nodes){
      const p=S(n);if(!on(p))continue;
      if(n.type==='port'){g.fillStyle='#0b1d2a';g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.arc(p.x,p.y,7,0,7);g.fill();g.stroke();text('⚓\ufe0e',p.x,p.y+4,10)}
      else if(n.type==='sea'){g.fillStyle='#fff9';g.beginPath();g.arc(p.x,p.y,2,0,7);g.fill()}
      else if(s>150){g.fillStyle=n.prov===taipei?'#ffd45c':'#f2ead2';g.beginPath();g.arc(p.x,p.y,n.prov===taipei?6:2.8,0,7);g.fill()}
    }
    const used=[];
    for(let i=0;i<prov.length;i++){
      const p=prov[i],q=S(p),main=i===taipei||CITIES.includes(p.name);
      if(!main&&s<300)continue;if(!on(q)||used.some(u=>Math.abs(u.x-q.x)<70&&Math.abs(u.y-q.y)<16))continue;used.push(q);
      text(p.name,q.x,q.y+(main?22:16),main?14:11,i===taipei?'#ffd45c':'#fff');
    }
    if(sel){
      const p=S(sel),r=TYPES[sel.type].range*s;
      g.fillStyle='#ffffff18';g.strokeStyle='#ffffffaa';g.lineWidth=1.5;g.beginPath();g.arc(p.x,p.y,r,0,7);g.fill();g.stroke();
      if(sel.path.length){
        g.strokeStyle='#ffd45c';g.lineWidth=3;g.setLineDash([9,6]);g.beginPath();g.moveTo(p.x,p.y);
        for(const n of sel.path){const q=S(typeof n==='number'?nodes[n]:n);g.lineTo(q.x,q.y)}
        g.stroke();g.setLineDash([]);
        const last=sel.path[sel.path.length-1],q=S(typeof last==='number'?nodes[last]:last);g.beginPath();g.arc(q.x,q.y,9,0,7);g.stroke();
      }
    }
    // unità
    const z=Math.max(30,Math.min(72,s*.17)),shown=[];
    for(const u of units){
      const p=S(u);const grp=shown.find(o=>o.u.side===u.side&&dist(o.p,p)<z*.55);
      if(grp){grp.n++;if(u===sel)grp.u=u;continue}
      shown.push({u,p,n:1});
    }
    for(const {u,p,n} of shown){
      if(!on(p))continue;
      if(u===sel){g.strokeStyle='#ffd45c';g.lineWidth=3;g.beginPath();g.arc(p.x,p.y,z*.55,0,7);g.stroke()}
      const type=onSea(u)?'nave':u.type;
      g.save();g.translate(p.x,p.y);g.rotate(u.head);if(Math.cos(u.head)<0)g.scale(1,-1);g.drawImage(sprites[type+u.side],-z/2,-z/2,z,z);g.restore();
      const fx=p.x-13,fy=p.y-z*.55-12;
      g.fillStyle=u.side==='r'?'#c7362b':'#2c6fc4';g.fillRect(fx,fy,26,14);g.strokeStyle='#fff';g.lineWidth=1;g.strokeRect(fx,fy,26,14);
      text(n>1?'×'+n:u.supplied?(onSea(u)?'⇄':'1'):'!',p.x,fy+11,11);
      g.fillStyle='#000a';g.fillRect(fx,fy+15,26,4);g.fillStyle=u.fight?'#ffb020':'#6be06b';g.fillRect(fx,fy+15,26*Math.max(0,u.hp/TYPES[u.type].hp),4);
      if(u.fight){g.fillStyle=`rgba(255,${150+Math.random()*90|0},40,.85)`;g.beginPath();g.arc(p.x+(Math.random()-.5)*z,p.y+(Math.random()-.5)*z,2+Math.random()*4,0,7);g.fill()}
    }
    if(shot){
      const k=1-shot.t/shot.total,a=P(118.3,25),p=S({x:a.x+(shot.x-a.x)*k,y:a.y+(shot.y-a.y)*k}),t=S(shot);
      g.strokeStyle='#ff5a3c';g.lineWidth=2;g.beginPath();g.arc(t.x,t.y,.13*s,0,7);g.stroke();
      if(k>.34){g.fillStyle='#ffc14d';g.beginPath();g.arc(p.x,p.y-Math.sin(k*Math.PI)*80,5,0,7);g.fill()}
    }
  }

  // ---------- interfaccia ----------
  const panel=$('panel'),card=$('card');
  const icons={};for(const k in sprites)icons[k]=sprites[k].toDataURL();
  const head=t=>`<div class="head"><span>${t}</span><button class="x" data-a="close">✕</button></div>`;
  const wire=(box,actions)=>box.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>actions[b.dataset.a](b.dataset.v));
  const hide=()=>panel.style.display='none';
  function show(){ // scheda dell'unità o della provincia scelta
    if(ended)return;
    if(place){
      card.style.display='block';
      card.innerHTML=`<div class="head"><span>Tocca la mappa: ${TYPES[place].label} ${placeSide==='r'?'rossa':'blu'}</span></div><div class="row"><button data-a="done">Fine</button></div>`;
      return wire(card,{done:()=>{place=null;show()}});
    }
    if(sel){
      const u=sel,t=TYPES[u.type],hp=Math.ceil(u.hp);
      card.style.display='block';
      card.innerHTML=head(`${u.name} · ${SYM[u.side]} · ${hp}/${t.hp}${u.supplied?'':' · senza rifornimenti'}`)+`<div class="hpbar"><i style="width:${hp/t.hp*100}%"></i></div>`+
        (u.side==='r'||god?`<div class="row"><button data-a="stop">Ferma</button><button data-a="back">Ritira</button>${god?'<button class="red" data-a="del">Elimina</button>':''}</div>`:'');
      return wire(card,{close:()=>{sel=null;show()},
        stop:()=>{if(u.kind==='aria')u.path=[];else if(u.path.length)u.path.length=1;say(u.name+(u.kind==='aria'?' si ferma.':' si ferma al prossimo punto.'))},
        back:()=>order(u,u.home),
        del:()=>{units=units.filter(v=>v!==u);sel=null;show()}});
    }
    if(info){
      const p=info;
      card.style.display='block';
      card.innerHTML=head(`${p.name} · ${SYM[p.own]}`)+`<div>${[p.port&&'Porto',p.mount?'Montagna':'Pianura'].filter(Boolean).join(' · ')}</div>`+
        (god?`<div class="row" style="margin-top:8px"><button data-a="flip">Passa a ${p.own==='r'?'Taiwan':'Cina'}</button></div>`:'');
      return wire(card,{close:()=>{info=null;show()},flip:()=>{p.own=p.own==='r'?'b':'r';show()}});
    }
    card.style.display='none';
  }
  $('play').onclick=()=>{if(ended)return;run=!run;$('play').textContent=run?'❚❚':'▶︎';say(run?'Il tempo scorre.':'In pausa: puoi dare ordini.')};
  $('play').textContent=run?'❚❚':'▶︎';
  $('spd').onclick=e=>{speed=speed===8?1:speed*2;e.target.textContent=speed+'x'};
  function units_panel(){
    panel.style.display='block';card.style.display='none';
    const side=god?placeSide:'r';
    panel.innerHTML=head(god?'Crea unità':'Recluta')+
      (god?`<div class="row"><button class="${side==='r'?'red':''}" data-a="side" data-v="r">Rossi</button><button class="${side==='b'?'blu':''}" data-a="side" data-v="b">Blu</button></div>`:'')+
      '<div class="grid">'+Object.entries(TYPES).map(([k,t])=>`<button data-a="pick" data-v="${k}"><img src="${icons[k+side]}" alt="">${t.label}${god?'':'<br>'+t.cost.join(' / ')}</button>`).join('')+'</div>'+
      (god?'':'<small>Costo: fondi / uomini / carburante. Le unità partono da Xiamen.</small>');
    wire(panel,{close:()=>{hide();show()},side:v=>{placeSide=v;units_panel()},pick:k=>{
      hide();
      if(god){place=k;sel=null;info=null;return show()}
      if(!pay('r',k))return say('Risorse insufficienti.');
      spawn(k,'r',P(118.15,24.42));say(TYPES[k].label+' pronta a Xiamen.');show();
    }});
  }
  $('rec').onclick=()=>{if(ended)return;if(panel.style.display==='block'){hide();return show()}place=null;units_panel()};
  $('mis').onclick=()=>{
    if(shot&&shot.t>shot.total-2){shot=null;if(!god)missiles++;return say('Lancio annullato.')}
    if(shot)return say('Il missile è ormai in volo.');
    if(!missiles)return say('Missili esauriti.');
    place=null;show();aim=!aim;say(aim?'Tocca il bersaglio del missile.':'Mira annullata.');
  };
  $('menu').onclick=()=>{
    if(panel.style.display==='block'){hide();return show()}
    panel.style.display='block';card.style.display='none';
    panel.innerHTML=head('Menu')+
      (god?`<button class="wide" data-a="combat">Combattimenti: ${opt.combat?'sì':'no'}</button><button class="wide" data-a="ai">Nemico automatico: ${opt.ai?'sì':'no'}</button><button class="wide" data-a="clear">Svuota la mappa</button>`:'')+
      '<button class="wide" data-a="restart">Cambia modalità</button>'+
      '<small>Le truppe seguono le strade, le navi le rotte. Si sbarca solo nei porti ⚓. Confini: Ministero dell’Interno di Taiwan, tramite taiwan-atlas. Costa cinese approssimata.</small>';
    wire(panel,{close:()=>{hide();show()},
      combat:()=>{opt.combat=!opt.combat;hide();say('Combattimenti '+(opt.combat?'attivi.':'spenti.'));show()},
      ai:()=>{opt.ai=!opt.ai;hide();say('Nemico automatico '+(opt.ai?'attivo.':'spento.'));show()},
      clear:()=>{units=[];sel=null;shot=null;hide();show()},
      restart:()=>location.reload()});
  };

  function tap(x,y){
    if(ended)return;
    const w=inv(x,y);
    if(place){
      const t=TYPES[place],land=prov.some(v=>inside(w,v));
      if(t.kind==='terra'&&!land)return say('Questa unità va piazzata a terra.');
      if(t.kind==='mare'&&land)return say('La flotta va piazzata in mare.');
      spawn(place,placeSide,w);return;
    }
    if(aim){aim=false;if(!god)missiles--;shot={x:w.x,y:w.y,t:6,total:6};return say('Missile in preparazione: tocca di nuovo Missile per annullare.'+(run?'':' Premi Avvia.'))}
    const near=units.filter(u=>{const p=S(u);return Math.hypot(p.x-x,p.y-y)<28});
    const mine=near.filter(u=>god||u.side==='r');
    if(mine.length&&!(sel&&near.some(u=>u.side!==sel.side))){sel=mine[(mine.indexOf(sel)+1)%mine.length];info=null;hide();show();if(mine.length>1)say('Ritocca per cambiare unità.');return}
    if(sel&&(god||sel.side==='r')){
      if(sel.kind!=='aria'&&dist(nodes[nearNode(sel.kind,w)],w)*cam.s>60){sel=null;return show()}
      return order(sel,w);
    }
    if(near.length){sel=near[0];info=null;return show()}
    sel=null;info=prov.find(v=>inside(w,v))||null;hide();show();
  }
  const pts=new Map();let moved=0,last=0;
  const clamp=()=>{cam.x=Math.max(X(116),Math.min(X(123),cam.x));cam.y=Math.max(Y(27),Math.min(Y(21.4),cam.y))};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);if(!pts.size)moved=0;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});vel.x=vel.y=0});
  cv.addEventListener('pointermove',e=>{
    const p=pts.get(e.pointerId);if(!p)return;const n={x:e.clientX,y:e.clientY};
    if(pts.size===1){
      moved+=dist(p,n);
      if(moved>8){const dx=(n.x-p.x)*1.6/cam.s,dy=(n.y-p.y)*1.6/cam.s;cam.x-=dx;cam.y-=dy;vel.x=dx;vel.y=dy;last=performance.now()}
    }else{
      moved=99;const o=[...pts].find(a=>a[0]!==e.pointerId)[1];
      const m0={x:(p.x+o.x)/2,y:(p.y+o.y)/2},m1={x:(n.x+o.x)/2,y:(n.y+o.y)/2},w=inv(m0.x,m0.y);
      cam.s=Math.max(60,Math.min(1400,cam.s*dist(n,o)/(dist(p,o)||1)));
      cam.x=w.x-(m1.x-W/2)/cam.s;cam.y=w.y-(m1.y-H/2)/cam.s;
    }
    pts.set(e.pointerId,n);clamp();
  });
  const up=e=>{if(!pts.delete(e.pointerId))return;if(performance.now()-last>60)vel.x=vel.y=0;if(!pts.size&&moved<=8&&e.type==='pointerup')tap(e.clientX,e.clientY)};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  say(god?'Versione 6, sandbox. Premi ➕ per creare unità, oppure tocca un’unità e poi un punto.':'Versione 6, campagna. Premi ▶︎ quando sei pronto.');

  let prevT=0,slow=1;
  function frame(now){
    const dt=Math.min(.1,(now-prevT)/1000||0);prevT=now;
    if(run)for(let i=0;i<speed;i++)step(dt*.5);
    if(!pts.size){cam.x-=vel.x;cam.y-=vel.y;vel.x*=.92;vel.y*=.92;clamp()}
    draw();
    if((slow+=dt)>.2){
      slow=0;
      const clock=`G${1+(hours/24|0)} ${String(hours%24|0).padStart(2,'0')}:00`;
      $('res').innerHTML=(god?['SANDBOX','💰 ∞','👤 ∞','⛽ ∞']:['💰 '+(res.r[0]|0),'👤 '+(res.r[1]|0),'⛽ '+(res.r[2]|0)]).concat(clock).map(v=>`<span>${v}</span>`).join('');
      $('misn').textContent=shot?(shot.t>shot.total-2?'Annulla':'In volo'):god?'Missile':`Missile (${missiles})`;$('mis').className=aim||shot?'on':'';
      if(sel&&card.style.display==='block'){const i=card.querySelector('.hpbar i');if(i)i.style.width=sel.hp/TYPES[sel.type].hp*100+'%'}
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if(location.hostname==='game')window.__g={opt,units:()=>units,prov,nodes,route,twPorts,order,step,P,S,state:()=>({hours,lost,res,ended,log,taipei})};
}
start().catch(e=>say('Errore: '+e.message));
