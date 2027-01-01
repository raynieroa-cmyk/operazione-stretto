import * as THREE from 'three';
import {MapControls} from 'three/addons/controls/MapControls.js';

const $=id=>document.getElementById(id);
const say=s=>$('info').textContent=s;
addEventListener('error',e=>say('Errore: '+e.message));

// ---------- dati geografici ----------
const X0=211,Y0=108,N=5,SIZE=5,EXAG=5,W=1280,G=320;
const METERS=156543*Math.cos(24*Math.PI/180)*256;
const lonToPx=lon=>((lon+180)/360*256-X0)/N*W;
const latToPx=lat=>{const r=lat*Math.PI/180;return((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*256-Y0)/N*W};
const toXZ=(lon,lat)=>({x:(lonToPx(lon)/W-.5)*SIZE,z:(latToPx(lat)/W-.5)*SIZE});
const pixOf=p=>Math.max(0,Math.min(W-1,(p.z/SIZE+.5)*W|0))*W+Math.max(0,Math.min(W-1,(p.x/SIZE+.5)*W|0));

function loadImg(url){return new Promise((ok,no)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>ok(i);i.onerror=()=>no(new Error('Tassello non scaricato. Ricarica la pagina.'));i.src=url})}
async function mosaic(url){
  const c=document.createElement('canvas');c.width=c.height=W;const g=c.getContext('2d',{willReadFrequently:true}),jobs=[];
  for(let x=0;x<N;x++)for(let y=0;y<N;y++)jobs.push(loadImg(url(8,X0+x,Y0+y)).then(i=>g.drawImage(i,x*256,y*256)));
  await Promise.all(jobs);return c;
}

// Comuni di Taiwan (TopoJSON)
function decodeTowns(t){
  const s=t.transform?t.transform.scale:[1,1],o=t.transform?t.transform.translate:[0,0];
  const arcs=t.arcs.map(a=>{let x=0,y=0;return a.map(([dx,dy])=>{if(t.transform){x+=dx;y+=dy}else{x=dx;y=dy}return[x*s[0]+o[0],y*s[1]+o[1]]})});
  const key=Object.keys(t.objects).find(k=>/town/i.test(k))||Object.keys(t.objects)[0];
  return t.objects[key].geometries.filter(g=>g.arcs).map(g=>{
    const polys=g.type==='Polygon'?[g.arcs]:g.arcs,ids=new Set(),rings=[];
    for(const p of polys)for(const r of p){
      const pts=[];
      for(const i of r){const j=i<0?~i:i;ids.add(j);const a=i<0?[...arcs[j]].reverse():arcs[j];pts.push(...a)}
      rings.push(pts);
    }
    const q=g.properties||{};
    return {rings,ids,name:q.TOWNENG||q.TOWNNAME||'Distretto',county:q.COUNTYNAME||''};
  });
}
function fill(ring,id,map){ // riempimento a righe
  const p=ring.map(([lon,lat])=>[lonToPx(lon),latToPx(lat)]);
  let lo=W,hi=0;for(const q of p){lo=Math.min(lo,q[1]);hi=Math.max(hi,q[1])}
  for(let y=Math.max(0,lo|0);y<=Math.min(W-1,hi|0);y++){
    const xs=[];
    for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j],c=y+.5;if((a[1]>c)!==(b[1]>c))xs.push(a[0]+(c-a[1])/(b[1]-a[1])*(b[0]-a[0]))}
    xs.sort((a,b)=>a-b);
    for(let k=0;k+1<xs.length;k+=2)for(let x=Math.max(0,Math.round(xs[k]));x<Math.min(W,Math.round(xs[k+1]));x++)map[y*W+x]=id;
  }
}
// Unisce i comuni più piccoli con un vicino della stessa contea
function merge(towns,target){
  const area=t=>t.rings.reduce((s,r)=>s+Math.abs(r.reduce((a,p,i)=>{const q=r[(i+1)%r.length];return a+p[0]*q[1]-q[0]*p[1]},0))/2,0);
  let list=towns.map(t=>({...t,area:area(t),biggest:area(t)}));
  const stuck=new Set();
  while(list.length>target){
    let a=null;for(const t of list)if(!stuck.has(t)&&(!a||t.area<a.area))a=t;
    if(!a)break;
    let b=null;for(const t of list)if(t!==a&&t.county===a.county&&[...a.ids].some(i=>t.ids.has(i))&&(!b||t.area<b.area))b=t;
    if(!b){stuck.add(a);continue}
    if(a.biggest>b.biggest){b.name=a.name;b.biggest=a.biggest}
    b.area+=a.area;b.rings.push(...a.rings);a.ids.forEach(i=>b.ids.add(i));
    list.splice(list.indexOf(a),1);
  }
  return list;
}

// Punti in cui si può sbarcare
const BEACHES=[['Tamsui',121.43,25.17],['Keelung',121.74,25.14],['Taoyuan',121.1,25.07],['Hsinchu',120.92,24.82],['Taichung',120.52,24.28],
['Budai',120.15,23.38],['Tainan',120.15,23.0],['Kaohsiung',120.29,22.6],['Fangliao',120.59,22.36],['Su’ao',121.86,24.6],['Hualien',121.63,23.98],
['Penghu',119.57,23.57],['Kinmen',118.35,24.44],['Matsu',119.95,26.16]].map(([name,lon,lat])=>({name,...toXZ(lon,lat)}));
const CITIES=[['Taipei',121.55,25.05],['Taichung',120.68,24.15],['Kaohsiung',120.32,22.63],['Tainan',120.2,22.99],['Hsinchu',120.97,24.8],['Hualien',121.6,23.98],['Xiamen',118.09,24.55],['Fuzhou',119.3,26.07],['Quanzhou',118.6,24.9]];
const CHINA=[['Xiamen',118.05,24.62],['Zhangzhou',117.65,24.5],['Quanzhou',118.6,24.92],['Putian',119.0,25.43],['Fuzhou',119.28,26.06],['Ningde',119.52,26.66],['Longyan',117.02,25.08],['Sanming',117.62,26.26],['Shantou',116.75,23.4],['Chaozhou',116.65,23.68],['Zhangpu',117.62,24.12],['Dongshan',117.43,23.72],['Anxi',118.18,25.06],['Yongchun',118.3,25.33],['Fuqing',119.38,25.72],['Pingtan',119.78,25.5],['Lianjiang',119.54,26.2],['Xiapu',120.0,26.88],['Minqing',118.86,26.22],['Yongtai',118.93,25.87],['Dehua',118.24,25.5],['Nanjing',117.36,24.51],['Hua’an',117.54,25.0],['Youxi',118.19,26.17],['Zhangping',117.42,25.29],['Yongding',116.73,24.72],['Meizhou',116.12,24.3],['Jieyang',116.37,23.55],['Nanping',118.18,26.64],['Fuan',119.65,27.09],['Gutian',118.74,26.58],['Datian',117.85,25.69]];

// ---------- tipi di unità ----------
const TYPES={
  fant:{label:'Fanteria',kind:'terra',hp:100,atk:6,range:.075,speed:.06,cost:[100,30,5]},
  carri:{label:'Corazzati',kind:'terra',hp:150,atk:9,range:.075,speed:.07,cost:[220,20,30]},
  nave:{label:'Flotta',kind:'mare',hp:130,atk:7,range:.25,speed:.13,cost:[300,15,40]},
  caccia:{label:'Caccia',kind:'aria',hp:80,atk:7,range:.13,speed:.8,cost:[250,5,45]},
  costa:{label:'Missili costieri',kind:'terra',hp:60,atk:5,range:.6,speed:.03,cost:[180,10,10]},
  aa:{label:'Contraerea',kind:'terra',hp:60,atk:7,range:.35,speed:.03,cost:[160,10,10]}
};

async function start(){
  const [dem,sat,topo]=await Promise.all([
    mosaic((z,x,y)=>`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`),
    mosaic((z,x,y)=>`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`),
    fetch('https://cdn.jsdelivr.net/npm/taiwan-atlas/towns-10t.json').then(r=>{if(!r.ok)throw new Error('Confini dei comuni non scaricati. Ricarica.');return r.json()})
  ]);
  const px=dem.getContext('2d').getImageData(0,0,W,W).data,H=new Float32Array(W*W);
  for(let i=0;i<W*W;i++)H[i]=px[i*4]*256+px[i*4+1]+px[i*4+2]/256-32768;

  // ---------- province ----------
  const reg=new Int16Array(W*W).fill(-1),prov=[];
  merge(decodeTowns(topo),150).forEach(t=>{const id=prov.length;prov.push({name:t.name,own:'b',tw:true});t.rings.forEach(r=>fill(r,id,reg))});
  // colma le fessure lungo la costa
  for(let pass=0;pass<2;pass++){
    const old=reg.slice();
    for(let i=W;i<W*W-W;i++)if(old[i]<0&&H[i]>0.5){const n=[old[i-1],old[i+1],old[i-W],old[i+W]].find(v=>v>=0);if(n!==undefined)reg[i]=n}
  }
  const first=prov.length,seeds=CHINA.map(([name,lon,lat])=>{prov.push({name,own:'r',tw:false});return[lonToPx(lon),latToPx(lat)]});
  for(let i=0;i<W*W;i++)if(reg[i]<0&&H[i]>0.5){
    const x=i%W,y=i/W|0;if(x>lonToPx(120.25)||(x>lonToPx(119.9)&&y>latToPx(25.4)))continue;
    let best=0,d=1e12;for(let k=0;k<seeds.length;k++){const q=(seeds[k][0]-x)**2+(seeds[k][1]-y)**2;if(q<d){d=q;best=k}}
    reg[i]=first+best;
  }
  prov.forEach(p=>Object.assign(p,{sx:0,sy:0,n:0,hold:0}));
  for(let i=0;i<W*W;i++){const p=prov[reg[i]];if(p){p.sx+=i%W;p.sy+=i/W|0;p.n++}}
  for(const p of prov){p.x=p.n?(p.sx/p.n/W-.5)*SIZE:99;p.z=p.n?(p.sy/p.n/W-.5)*SIZE:99;p.beach=false}
  const isLand=i=>H[i]>0.5||reg[i]>=0;
  for(const b of BEACHES){ // provincia di sbarco: la più vicina con terra
    let best=-1,d=1e9;const c=pixOf(b);
    for(let y=-14;y<=14;y++)for(let x=-14;x<=14;x++){const i=c+y*W+x,q=x*x+y*y;if(reg[i]>=0&&prov[reg[i]].tw&&q<d){d=q;best=reg[i]}}
    b.prov=best;if(best>=0)prov[best].beach=true;
  }
  const taipei=reg[pixOf(toXZ(121.55,25.05))];
  if(prov[taipei])prov[taipei].name='Taipei';

  // ---------- scena ----------
  function blur(src,r){
    const a=new Float32Array(W*W),b=new Float32Array(W*W);
    for(const [from,to,step,line] of [[src,a,1,W],[a,b,W,1]])for(let l=0;l<W;l++){
      let sum=0;const at=k=>Math.max(0,from[l*line+Math.max(0,Math.min(W-1,k))*step]);
      for(let k=-r;k<=r;k++)sum+=at(k);
      for(let k=0;k<W;k++){to[l*line+k*step]=sum/(2*r+1);sum+=at(k+r+1)-at(k-r)}
    }
    return b;
  }
  const soft=blur(H,3);
  const heightAt=p=>soft[pixOf(p)]/METERS*EXAG;
  const canvas=(w)=>{const c=document.createElement('canvas');c.width=c.height=w;return c};
  const map=canvas(W),mg=map.getContext('2d');
  {
    const si=sat.getContext('2d').getImageData(0,0,W,W);
    for(let i=0;i<W*W;i++)if(!isLand(i))si.data.set([23,50,80,255],i*4);
    mg.putImageData(si,0,0);sat.width=dem.width=0;
  }
  const FADE=90,fade=(x,y)=>Math.max(0,Math.min(1,Math.min(x,y,W-1-x,W-1-y)/FADE));
  const al=canvas(256),ag=al.getContext('2d'),ai=ag.createImageData(256,256);
  for(let i=0;i<65536;i++){const v=255*fade((i%256)*5,(i/256|0)*5);ai.data.set([v,v,v,255],i*4)}
  ag.putImageData(ai,0,0);

  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
  document.body.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x0d1d2e);
  const camera=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.03,60);
  const geo=new THREE.PlaneGeometry(SIZE,SIZE,320,320);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,heightAt({x:pos.getX(i),z:pos.getZ(i)}));
  geo.computeVertexNormals();
  const tex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
  const terrain=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:tex(map),alphaMap:new THREE.CanvasTexture(al),transparent:true}));
  scene.add(terrain,new THREE.AmbientLight(0xffffff,1.5));
  const sun=new THREE.DirectionalLight(0xfff1dd,2);sun.position.set(-3,2,-1);scene.add(sun);

  const over=canvas(W),og=over.getContext('2d'),img=og.createImageData(W,W),overTex=tex(over);
  const mini=$('mini'),mn=mini.getContext('2d'),miniBase=canvas(192);
  function paint(){
    const d=img.data;
    for(let i=0;i<W*W;i++){
      const r=reg[i];if(r<0){d[i*4+3]=0;continue}
      const edge=(i%W<W-1&&reg[i+1]!==r)||(i<W*(W-1)&&reg[i+W]!==r);
      const red=prov[r].own==='r';
      d[i*4]=edge?235:red?216:44;d[i*4+1]=edge?235:red?60:112;d[i*4+2]=edge?235:red?52:220;
      d[i*4+3]=(edge?190:150)*fade(i%W,i/W|0);
    }
    og.putImageData(img,0,0);overTex.needsUpdate=true;
    const b=miniBase.getContext('2d');b.drawImage(map,0,0,192,192);b.drawImage(over,0,0,192,192);
  }
  paint();
  const overMat=new THREE.MeshBasicMaterial({map:overTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const overMesh=new THREE.Mesh(geo,overMat);overMesh.renderOrder=1;scene.add(overMesh);

  // ---------- percorsi ----------
  const land=new Uint8Array(G*G),tw=new Uint8Array(G*G),gate=new Uint8Array(G*G);
  const cellOf=p=>Math.max(0,Math.min(G-1,(p.z/SIZE+.5)*G|0))*G+Math.max(0,Math.min(G-1,(p.x/SIZE+.5)*G|0));
  const posOf=c=>({x:((c%G+.5)/G-.5)*SIZE,z:(((c/G|0)+.5)/G-.5)*SIZE});
  for(let c=0;c<G*G;c++){
    const i=pixOf(posOf(c));land[c]=isLand(i)?1:0;tw[c]=reg[i]>=0&&prov[reg[i]].tw?1:0;
    if(tw[c]&&BEACHES.some(b=>Math.hypot(b.x-posOf(c).x,b.z-posOf(c).z)<.07))gate[c]=1;
  }
  const can=(kind,c)=>kind==='aria'||kind==='anf'||(kind==='terra'?land[c]===1:land[c]===0);
  const passable=(kind,a,b)=>can(kind,b)&&(kind!=='anf'||land[a]===land[b]||((!tw[a]||gate[a])&&(!tw[b]||gate[b])));
  function nearest(kind,c){
    if(can(kind,c))return c;
    const cx=c%G,cy=c/G|0;
    for(let r=1;r<40;r++){
      let best=-1,d=1e9;
      for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++){
        if(x<0||y<0||x>=G||y>=G||!can(kind,y*G+x))continue;
        const q=(x-cx)**2+(y-cy)**2;if(q<d){d=q;best=y*G+x}
      }
      if(best>=0)return best;
    }
    return -1;
  }
  function route(kind,from,to){
    const done=new Uint8Array(G*G),cost=new Float64Array(G*G).fill(1e9),prev=new Int32Array(G*G).fill(-1),heap=[[0,from]];cost[from]=0;
    const h=c=>Math.hypot(c%G-to%G,(c/G|0)-(to/G|0));
    const push=n=>{heap.push(n);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=n[0])break;heap[i]=heap[p];i=p}heap[i]=n};
    const pop=()=>{const t=heap[0],n=heap.pop();if(heap.length){let i=0;for(;;){let k=2*i+1;if(k>=heap.length)break;if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++;if(heap[k][0]>=n[0])break;heap[i]=heap[k];i=k}heap[i]=n}return t};
    while(heap.length){
      const c=pop()[1];if(c===to)break;
      if(done[c])continue;done[c]=1;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const x=c%G+dx,y=(c/G|0)+dy;if((!dx&&!dy)||x<0||y<0||x>=G||y>=G)continue;
        const n=y*G+x;if(done[n]||!passable(kind,c,n))continue;
        const q=cost[c]+Math.hypot(dx,dy)*(kind==='anf'&&!land[n]?1.2:1);
        if(q<cost[n]){cost[n]=q;prev[n]=c;push([q+h(n),n])}
      }
    }
    if(from!==to&&prev[to]<0)return null;
    const path=[];for(let c=to;c!==from;c=prev[c])path.unshift(posOf(c));
    return path;
  }

  // ---------- modelli 3D ----------
  const mats={r:new THREE.MeshLambertMaterial({color:0xff4a3d}),b:new THREE.MeshLambertMaterial({color:0x3f8cff}),d:new THREE.MeshLambertMaterial({color:0x1c2126})};
  const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(.5,.5,1,10),cone=new THREE.ConeGeometry(.5,1,8);
  function model(type,side){
    const g=new THREE.Group();
    const add=(geom,m,s,p,rz=0,rx=0)=>{const o=new THREE.Mesh(geom,m);o.scale.set(...s);o.position.set(...p);o.rotation.set(rx,0,rz);g.add(o)};
    const c=mats[side],d=mats.d;
    if(type==='carri'){add(box,d,[1.5,.25,.9],[0,.13,0]);add(box,c,[1.3,.28,.7],[0,.38,0]);add(cyl,c,[.55,.25,.55],[-.05,.63,0]);add(cyl,d,[.1,.9,.1],[.55,.64,0],Math.PI/2)}
    else if(type==='fant')for(const [x,z] of [[-.4,-.25],[.4,-.1],[0,.4]]){add(cyl,c,[.3,.6,.3],[x,.3,z]);add(box,d,[.24,.24,.24],[x,.75,z]);add(box,d,[.55,.07,.07],[x+.15,.45,z+.17])}
    else if(type==='nave'){add(box,c,[1.5,.3,.5],[0,.15,0]);add(cone,c,[.5,.45,.3],[.97,.15,0],-Math.PI/2);add(box,d,[.5,.35,.32],[-.15,.47,0]);add(cyl,d,[.07,.5,.07],[-.15,.85,0])}
    else if(type==='caccia'){add(cyl,c,[.25,1.5,.25],[0,.3,0],Math.PI/2);add(cone,c,[.25,.35,.25],[.92,.3,0],-Math.PI/2);add(box,c,[.45,.06,1.5],[-.1,.3,0]);add(box,c,[.25,.06,.7],[-.65,.3,0]);add(box,d,[.25,.4,.06],[-.65,.5,0])}
    else {add(box,d,[1.1,.25,.7],[0,.13,0]);add(box,c,[.5,.3,.6],[-.3,.4,0]);const n=type==='costa'?[-.15,.15]:[-.2,0,.2];for(const z of n)add(cyl,c,[.16,.9,.16],[.25,.6,z],type==='costa'?-1.1:-.4)}
    return g;
  }

  // ---------- stato ----------
  let units=[],seq=0,sel=null,run=false,speed=1,hours=0,aim=false,shot=null,missiles=12,ended=false,takenAt=0,support=false,showReg=true;
  const res={r:[900,120,200],b:[500,80,120]},lost={r:0,b:0},log=[];
  const note=s=>{log.push('Giorno '+(1+(hours/24|0))+': '+s);say(s)};
  const SYM={r:'Cina',b:'Taiwan'};
  function spawn(type,side,p,name){
    const t=TYPES[type],kind=side==='r'&&t.kind==='terra'?'anf':t.kind;
    const c=nearest(kind,cellOf(p));const q=posOf(c);
    const u={id:++seq,type,side,kind,name:name||t.label+' '+seq,x:q.x,z:q.z,home:q,hp:t.hp,path:[],ashore:0,supplied:true,fight:false,mesh:model(type,side)};
    const bar=document.createElement('div');bar.className='hp';bar.innerHTML='<i></i><b></b>';document.body.appendChild(bar);u.bar=bar;
    scene.add(u.mesh);units.push(u);return u;
  }
  function remove(u){
    units=units.filter(v=>v!==u);scene.remove(u.mesh);u.bar.remove();if(sel===u)sel=null;
    lost[u.side]++;note((u.side==='r'?'Perduta: ':'Distrutta: ')+u.name);
  }
  for(const [t,lon,lat] of [['fant',118.25,24.75],['fant',118.75,25.08],['fant',119.1,25.4],['fant',119.35,25.75],['carri',118.55,24.95],['carri',119.25,26.0],['nave',119.9,25.45],['nave',119.2,24.4],['nave',118.6,23.9],['caccia',118.1,25.3],['caccia',119.0,25.9],['aa',118.2,24.8]])spawn(t,'r',toXZ(lon,lat));
  for(const [t,lon,lat] of [['fant',121.52,25.07],['fant',121.15,25.0],['fant',120.95,24.75],['fant',120.6,23.95],['fant',120.3,23.1],['fant',120.4,22.65],['fant',121.6,23.95],['carri',121.25,24.93],['carri',120.65,24.2],['costa',121.0,24.9],['costa',120.45,23.9],['costa',120.3,22.9],['aa',121.5,25.02],['aa',120.35,22.7],['nave',120.1,22.5],['nave',121.9,25.1],['caccia',121.2,24.9],['caccia',120.4,23.0]])spawn(t,'b',toXZ(lon,lat));

  const line=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xffd45c,depthTest:false,transparent:true}));
  line.renderOrder=3;line.frustumCulled=false;scene.add(line);
  const ring=new THREE.Mesh(new THREE.RingGeometry(1.05,1.35,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffd45c,side:2,depthTest:false,transparent:true}));
  ring.renderOrder=3;scene.add(ring);
  const rocket=new THREE.Mesh(new THREE.SphereGeometry(.02,8,8),new THREE.MeshBasicMaterial({color:0xffc14d}));rocket.visible=false;scene.add(rocket);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const Y=(u)=>heightAt(u)+(u.kind==='aria'?.16:.004);
  function drawLine(){
    const pts=sel&&sel.path.length?[sel,...sel.path].map(p=>new THREE.Vector3(p.x,heightAt(p)+(sel.kind==='aria'?.16:.03),p.z)):[];
    line.geometry.dispose();line.geometry=new THREE.BufferGeometry().setFromPoints(pts);
  }
  function order(u,p,quiet){
    const to=nearest(u.kind,cellOf(p));
    const path=to<0?null:u.kind==='aria'?[posOf(to)]:route(u.kind,cellOf(u),to);
    if(!path){if(!quiet)say(u.name+': non c’è un percorso fin lì.');return}
    u.path=path;if(u===sel)drawLine();
    if(!quiet)say(u.name+' in movimento.'+(run?'':' Premi Avvia.'));
  }

  // ---------- simulazione ----------
  function supply(){
    const ports=BEACHES.filter(b=>b.prov>=0&&prov[b.prov].own==='r'&&!units.some(u=>u.side==='b'&&u.kind==='mare'&&dist(u,b)<.25));
    for(const u of units){
      u.supplied=true;
      if(u.side!=='r'||u.kind!=='anf'||!tw[cellOf(u)])continue;
      u.supplied=ports.some(b=>dist(b,u)<.55);
    }
  }
  function damage(a,d,h){
    const t=TYPES[a.type],ground=v=>v.kind==='terra'||v.kind==='anf';
    const atSea=v=>v.kind==='anf'&&!land[cellOf(v)];
    if(atSea(a))return 0;
    let m=1;
    if(a.type==='costa')m=d.kind==='mare'||atSea(d)?1:0;
    else if(a.type==='aa')m=d.kind==='aria'?1:0;
    else if(a.type==='nave')m=d.kind==='aria'?.5:ground(d)&&!atSea(d)?.25:1;
    else if(a.type==='caccia')m=d.kind==='aria'?1.2:.7;
    else if(d.kind==='aria')m=.15;
    else if(d.kind==='mare')m=0;
    if(a.ashore>0)m*=.6;if(!a.supplied)m*=.5;
    let def=1;
    if(atSea(d))def=.7;
    else if(ground(d)){if(H[pixOf(d)]>600)def*=1.5;if(CITIES.some(c=>dist(toXZ(c[1],c[2]),d)<.07))def*=1.4;if(d.ashore>0)def*=.65}
    return t.atk*m*h*.6/def;
  }
  function step(h){
    hours+=h;supply();
    const hits=new Map();
    for(const u of units){
      const t=TYPES[u.type];
      let target=null,best=1e9;
      for(const v of units){if(v.side===u.side)continue;const d=dist(u,v);if(d<t.range&&d<best&&damage(u,v,1)>0){best=d;target=v}}
      u.fight=!!target;if(target)hits.set(target,(hits.get(target)||0)+damage(u,target,h));
      // movimento
      const wasSea=u.kind==='anf'&&!land[cellOf(u)];
      let left=t.speed*h*(wasSea?1.5:1)*(target&&(u.kind==='terra'||u.kind==='anf')?.3:1);
      while(left>0&&u.path.length){
        const p=u.path[0],d=dist(u,p);
        u.mesh.rotation.y=Math.atan2(-(p.z-u.z),p.x-u.x);
        if(d<=left){u.x=p.x;u.z=p.z;u.path.shift();left-=d}else{u.x+=(p.x-u.x)/d*left;u.z+=(p.z-u.z)/d*left;left=0}
      }
      if(wasSea&&tw[cellOf(u)]){u.ashore=12;note(u.name+' è sbarcata!')}
      u.ashore=Math.max(0,u.ashore-h);
      if(!u.supplied)hits.set(u,(hits.get(u)||0)+.5*h);
    }
    for(const [u,d] of hits){u.hp-=d;if(u.hp<=0)remove(u)}
    // conquista delle province
    let changed=false;const here=new Map();
    for(const u of units){if(u.kind!=='terra'&&u.kind!=='anf')continue;const r=reg[pixOf(u)];if(r<0)continue;here.set(r,(here.get(r)||'')+u.side)}
    for(const [r,s] of here){
      const p=prov[r];if(s.includes('r')&&s.includes('b')){p.hold=0;continue}
      if(s[0]===p.own){p.hold=0;continue}
      p.hold+=h;if(p.hold>3){p.own=s[0];p.hold=0;changed=true;say(SYM[p.own]+' conquista '+p.name+'.');if(p.beach||r===taipei)note(SYM[p.own]+' conquista '+p.name)}
    }
    if(changed)paint();
    // economia
    for(const side of ['r','b']){
      const n=prov.filter(p=>p.own===side&&p.n).length;
      res[side][0]+=h*(side==='r'?5:2)+h*n*.015;res[side][1]+=h*n*.004;res[side][2]+=h*(side==='r'?1:.5);
    }
    // missile
    if(shot){shot.t-=h;if(shot.t<=0){
      if(Math.random()<.3)note('Missile intercettato dalla contraerea.');
      else{for(const u of [...units])if(dist(u,shot)<.1){u.hp-=55;if(u.hp<=0)remove(u)}note('Missile a segno.')}
      shot=null;
    }}
    enemy(h);
    // fine partita
    if(prov[taipei].own==='r'){takenAt||=hours;if(hours-takenAt>48)finish(lost.r>12?'Vittoria di Pirro':'Vittoria','Taipei è in mano tua da due giorni.')}else takenAt=0;
    if(!units.some(u=>u.side==='r'&&u.kind==='anf')&&res.r[0]<100)finish('Sconfitta','Non hai più truppe né fondi.');
    if(hours>24*45)finish('Sconfitta','Dopo 45 giorni, sanzioni e crisi interna ti costringono a fermarti.');
  }
  let think=0,build=0;
  function enemy(h){
    think+=h;build+=h;
    if(!support&&hours>24*8){support=true;for(const [t,lon] of [['nave',122.3],['nave',122.5],['caccia',122.4],['caccia',122.6]])spawn(t,'b',toXZ(lon,24.2));note('Gli Stati Uniti intervengono a fianco di Taiwan.')}
    if(build>36){build=0;const t=['fant','carri','costa','caccia'][Math.random()*4|0];if(pay('b',t)&&prov[taipei].own==='b')spawn(t,'b',toXZ(121.4,24.98))}
    if(think<4)return;think=0;
    const invaders=units.filter(v=>v.side==='r');
    let moves=0;
    for(const u of units){
      if(u.side!=='b'||u.fight||u.type==='aa'||u.type==='costa'||moves>=5)continue;
      const ground=u.kind==='terra';
      const targets=invaders.filter(v=>ground?v.kind==='anf'&&dist(v,u)<.9&&v.x>-.4:v.kind!=='terra'&&v.x>.0&&(u.kind!=='mare'||v.kind!=='aria'));
      if(!targets.length){if(u.kind==='aria'&&!u.path.length&&dist(u,u.home)>.05)order(u,u.home,true);continue}
      const v=targets.sort((a,b)=>dist(a,u)-dist(b,u))[0];
      let goal=v;
      if(ground&&!land[cellOf(v)]){const b=[...BEACHES].sort((a,b)=>dist(a,v)-dist(b,v))[0];goal=b}
      order(u,goal,true);moves++;
    }
  }
  function finish(title,why){
    if(ended)return;ended=true;run=false;
    const p=$('panel');p.style.display='block';
    p.innerHTML=`<h2>${title}</h2><p>${why}</p><p>Unità perse: tue ${lost.r}, nemiche ${lost.b}. Durata: ${1+(hours/24|0)} giorni.</p><p>${log.slice(-25).join('<br>')}</p><button id="again">Nuova partita</button>`;
    $('again').onclick=()=>location.reload();
  }
  function pay(side,type){
    const c=TYPES[type].cost;if(res[side].some((v,i)=>v<c[i]))return false;
    c.forEach((v,i)=>res[side][i]-=v);return true;
  }

  // ---------- comandi ----------
  const panel=$('panel'),hide=()=>panel.style.display='none';
  $('play').onclick=e=>{if(ended)return;run=!run;e.target.textContent=run?'Pausa':'Avvia';say(run?'Operazioni in corso.':'In pausa: puoi dare ordini.')};
  $('spd').onclick=e=>{speed=speed===8?1:speed*2;e.target.textContent=speed+'x'};
  const need=()=>say('Prima tocca una tua unità.');
  $('halt').onclick=()=>{if(!sel)return need();sel.path=[];drawLine();say(sel.name+' si ferma.')};
  $('back').onclick=()=>{if(!sel)return need();order(sel,sel.home)};
  $('mis').onclick=()=>{
    if(shot&&shot.t>0&&shot.t>shot.total-2){shot=null;missiles++;return say('Lancio annullato.')}
    if(shot)return say('Il missile è ormai in volo.');
    if(!missiles)return say('Missili esauriti.');
    aim=!aim;say(aim?'Tocca il bersaglio del missile.':'Mira annullata.');
  };
  $('rec').onclick=()=>{
    if(panel.style.display==='block'&&!ended)return hide();
    if(ended)return;
    panel.style.display='block';
    panel.innerHTML='<b>Recluta (fondi, uomini, carburante)</b>'+Object.entries(TYPES).map(([k,t])=>`<button data-t="${k}">${t.label}: ${t.cost.join(' / ')}</button>`).join('')+'<button data-t="">Chiudi</button>';
    panel.querySelectorAll('button').forEach(b=>b.onclick=()=>{
      const t=b.dataset.t;hide();if(!t)return;
      if(!pay('r',t))return say('Risorse insufficienti.');
      spawn(t,'r',toXZ(118.4,24.9));say(TYPES[t].label+' pronta nel porto di partenza.');
    });
  };
  $('menu').onclick=()=>{
    if(ended){panel.style.display=panel.style.display==='block'?'none':'block';return}
    if(panel.style.display==='block')return hide();
    panel.style.display='block';
    panel.innerHTML='<b>Menu</b><p>Sbarchi solo nei punti ⚓. Tieni Taipei per 2 giorni e vinci. Le truppe lontane da un punto di sbarco conquistato restano senza rifornimenti.</p><button id="mReg">Colori province sì/no</button><button id="mQuit">Abbandona</button><button id="mClose">Chiudi</button><small>Immagini: Sentinel-2 cloudless 2016 di EOX (dati Copernicus modificati), CC BY 4.0. Rilievi: Terrain Tiles su AWS. Confini: Ministero dell’Interno di Taiwan, tramite taiwan-atlas.</small>';
    $('mReg').onclick=()=>{showReg=!showReg;hide()};$('mClose').onclick=hide;
    $('mQuit').onclick=()=>finish('Ritirata','Hai abbandonato la campagna.');
  };

  const controls=new MapControls(camera,renderer.domElement);
  Object.assign(controls,{enableDamping:true,dampingFactor:.09,panSpeed:2.8,zoomSpeed:1.6,minDistance:.25,maxDistance:9,maxPolarAngle:1.15});
  const center=toXZ(120,24.2);
  function topView(){controls.target.set(center.x,0,center.z);camera.position.set(center.x,5.6,center.z+1.6);controls.update()}
  topView();$('top2').onclick=topView;
  function jump(e){
    const b=mini.getBoundingClientRect(),x=((e.clientX-b.left)/b.width-.5)*SIZE,z=((e.clientY-b.top)/b.height-.5)*SIZE;
    camera.position.x+=x-controls.target.x;camera.position.z+=z-controls.target.z;controls.target.x=x;controls.target.z=z;
  }
  mini.addEventListener('pointerdown',e=>{mini.setPointerCapture(e.pointerId);jump(e)});
  mini.addEventListener('pointermove',e=>{if(mini.hasPointerCapture(e.pointerId))jump(e)});

  const label=(text,p)=>{const e=document.createElement('div');e.className='lbl';e.textContent=text;document.body.appendChild(e);return{e,x:p.x,z:p.z}};
  const cities=CITIES.map(c=>label(c[0],toXZ(c[1],c[2]))),ports=BEACHES.map(b=>label('⚓',b)),names=prov.filter(p=>p.n).map(p=>label(p.name,p));

  const v=new THREE.Vector3(),screen=(x,y,z)=>{v.set(x,y,z).project(camera);return{x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight,ok:v.z<1}};
  const fingers=new Set(),el=renderer.domElement,ray=new THREE.Raycaster();let down=null;
  el.addEventListener('pointerdown',e=>{fingers.add(e.pointerId);down=fingers.size===1?{x:e.clientX,y:e.clientY}:null});
  el.addEventListener('pointercancel',e=>{fingers.delete(e.pointerId);down=null});
  el.addEventListener('pointerup',e=>{
    fingers.delete(e.pointerId);
    if(!down||ended||Math.hypot(e.clientX-down.x,e.clientY-down.y)>8)return;
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:-e.clientY/innerHeight*2+1},camera);
    const hit=ray.intersectObject(terrain)[0];
    if(aim){if(hit){aim=false;missiles--;shot={x:hit.point.x,z:hit.point.z,t:6,total:6};say('Missile in preparazione: tocca di nuovo Missile per annullare.'+(run?'':' Premi Avvia.'))}return}
    const near=units.filter(u=>{const s=screen(u.x,Y(u),u.z);return s.ok&&Math.hypot(s.x-e.clientX,s.y-e.clientY)<26});
    const mine=near.filter(u=>u.side==='r');
    if(mine.length){sel=mine[(mine.indexOf(sel)+1)%mine.length];drawLine();return say(sel.name+', forza '+Math.ceil(sel.hp)+(sel.supplied?'':', SENZA RIFORNIMENTI')+(mine.length>1?' (ritocca per cambiare)':'')+'. Tocca la destinazione.')}
    if(!hit)return;
    if(near.length&&!sel)return say('Nemico: '+near[0].name+', forza '+Math.ceil(near[0].hp));
    if(sel)return order(sel,hit.point);
    const r=reg[pixOf(hit.point)];
    say(r<0?'Mare':prov[r].name+' ('+SYM[prov[r].own]+')'+(prov[r].beach?', punto di sbarco':''));
  });
  addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
  say('Versione 4. Tocca un’unità rossa, poi la destinazione. Si sbarca solo nei punti ⚓.');

  const clock=new THREE.Clock();let slow=0;
  function frame(){
    const dt=Math.min(.1,clock.getDelta());
    if(run)step(dt*speed*.5);
    controls.update();
    const far=camera.position.distanceTo(controls.target);
    overMesh.visible=showReg;overMat.opacity=THREE.MathUtils.clamp((far-.4)/2.5,.45,1);
    const size=THREE.MathUtils.clamp(far*.017,.008,.11),shown=[];
    for(const u of units){
      u.mesh.position.set(u.x,Y(u),u.z);u.mesh.scale.setScalar(size);
      const s=screen(u.x,Y(u)+size*1.2,u.z);
      const g=shown.find(o=>o.u.side===u.side&&Math.hypot(o.s.x-s.x,o.s.y-s.y)<22);
      if(g){g.n++;u.bar.style.display='none';continue}
      shown.push({u,s,n:1});
    }
    for(const {u,s,n} of shown){
      const b=u.bar;b.style.display=s.ok?'':'none';b.style.left=s.x+'px';b.style.top=s.y+'px';
      b.firstChild.style.width=Math.max(0,u.hp/TYPES[u.type].hp*100)+'%';
      b.firstChild.style.background=u.fight?'#ffb020':u.side==='r'?'#ff5a4e':'#5aa0ff';
      b.lastChild.textContent=(n>1?'×'+n:'')+(u.supplied?'':'!');
    }
    ring.visible=!!sel;if(sel){ring.position.set(sel.x,Y(sel)+.003,sel.z);ring.scale.setScalar(size)}
    rocket.visible=!!shot;
    if(shot){const a=toXZ(118.3,25),k=1-shot.t/shot.total;rocket.position.set(a.x+(shot.x-a.x)*k,.05+Math.sin(k*Math.PI)*.6,a.z+(shot.z-a.z)*k)}
    const taken=[];
    const place=(l,show,dy=0)=>{
      const s=show?screen(l.x,heightAt(l)+.02,l.z):null;
      if(!s||!s.ok||s.x<0||s.x>innerWidth||s.y<0||s.y>innerHeight)return l.e.style.display='none';
      if(!dy&&taken.some(t=>Math.abs(t.x-s.x)<60&&Math.abs(t.y-s.y)<14))return l.e.style.display='none';
      taken.push(s);l.e.style.display='';l.e.style.left=s.x+'px';l.e.style.top=s.y+dy+'px';
    };
    ports.forEach(l=>place(l,far<4.5,1));cities.forEach(l=>place(l,far>=1.6,12));names.forEach(l=>place(l,far<1.6&&dist(l,controls.target)<1));
    if((slow+=dt)>.2){
      slow=0;if(sel&&run)drawLine();
      $('res').textContent=`G${1+(hours/24|0)} ${String(hours%24|0).padStart(2,'0')}:00 · Fondi ${res.r[0]|0} · Uomini ${res.r[1]|0} · Carburante ${res.r[2]|0}`;
      $('mis').textContent=shot?(shot.t>shot.total-2?'Annulla':'In volo'):`Missile (${missiles})`;$('mis').className=aim||shot?'on':'';
      mn.drawImage(miniBase,0,0);
      for(const u of units){mn.fillStyle=u.side==='r'?'#ffd0cc':'#cfe2ff';mn.fillRect((u.x/SIZE+.5)*192-2,(u.z/SIZE+.5)*192-2,4,4)}
      mn.strokeStyle='#ffd45c';mn.lineWidth=3;mn.strokeRect((controls.target.x/SIZE+.5)*192-10,(controls.target.z/SIZE+.5)*192-10,20,20);
    }
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(frame);
  if(location.hostname==='game')window.__g={units:()=>units,prov,BEACHES,order,step,toXZ,screen,Y,state:()=>({hours,lost,res,ended,log,taipei})};
}
start().catch(e=>say('Errore: '+e.message));
