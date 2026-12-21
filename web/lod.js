/* lod.js: lighter index lists for the meshes, made in the browser from the meshes themselves.
   A man is 13,000 triangles close up and 100 pixels tall in most fights: most of those triangles are smaller than a pixel. Each list here
   drops points whose removal moves the surface less than a given distance (edge collapse with error quadrics; a point only ever
   slides onto a neighbour, so all vertices, weights, materials and face coordinates stay those of the mesh). paint.js draws the
   lightest list whose error is under half a pixel, so the picture is the same and nothing pops.
   Runs in a worker after the meshes are loaded: until a list is ready the full mesh is drawn. */
const Lod=(()=>{
/* P: vertex bytes (28 a vertex, paint.js layout), I: indices, s: size of the position box, E: errors in metres, growing.
   Returns one index list per error */
function simplify(V,I,s,E){
  const n=V.byteLength/28,i16=new Int16Array(V.buffer,V.byteOffset,n*14),i8=new Int8Array(V.buffer,V.byteOffset,n*28),k=s/32767;
  const P=new Float64Array(n*3),N=new Float32Array(n*3);for(let i=0;i<n;i++)for(let c=0;c<3;c++){P[i*3+c]=i16[i*14+c]*k;N[i*3+c]=i8[i*28+8+c]/127}
  let T=Uint32Array.from(I),nt=T.length/3;const Q=new Float64Array(n*10),W=new Float64Array(n),lock=new Uint8Array(n);
  /* a plane per triangle, weighted by its area, summed at its three points */
  for(let t=0;t<nt;t++){const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
    let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=Math.hypot(x,y,z);if(l<1e-12)continue;x/=l;y/=l;z/=l;const d=-(x*P[a]+y*P[a+1]+z*P[a+2]),w=l*.5;
    for(let j=0;j<3;j++){const v=T[t*3+j],o=v*10;Q[o]+=w*x*x;Q[o+1]+=w*x*y;Q[o+2]+=w*x*z;Q[o+3]+=w*x*d;Q[o+4]+=w*y*y;Q[o+5]+=w*y*z;Q[o+6]+=w*y*d;Q[o+7]+=w*z*z;Q[o+8]+=w*z*d;Q[o+9]+=w*d*d;W[v]+=w}}
  const err=(a,b)=>{/* squared distance of point b from the planes gathered at a */const o=a*10,x=P[b*3],y=P[b*3+1],z=P[b*3+2],e=Q[o]*x*x+2*Q[o+1]*x*y+2*Q[o+2]*x*z+2*Q[o+3]*x+Q[o+4]*y*y+2*Q[o+5]*y*z+2*Q[o+6]*y+Q[o+7]*z*z+2*Q[o+8]*z+Q[o+9];return Math.max(0,e)/(W[a]||1)};
  /* the rim of a colour patch, and anything odd, stays: material edges are lines the eye follows */
  {const m=new Map();for(let t=0;t<nt;t++)for(let j=0;j<3;j++){const a=T[t*3+j],b=T[t*3+(j+1)%3],q=a<b?a*n+b:b*n+a;m.set(q,(m.get(q)||0)+1)}for(const[q,c]of m)if(c!==2){lock[q/n|0]=1;lock[q%n]=1}}
  const heavy=new Uint8Array(n);for(let i=0;i<n;i++){const o=i*28;let b=20;for(let j=1;j<4;j++)if((i8[o+24+j]&255)>(i8[o+24+b-20]&255))b=20+j;heavy[i]=i8[o+b]}
  const out=[],first=new Uint32Array(n+1),mark=new Uint32Array(n);let stamp=0;
  for(const e of E){const lim=e*e;
    for(let pass=0;pass<24;pass++){
      /* triangles around each point */
      first.fill(0);for(let i=0;i<nt*3;i++)first[T[i]+1]++;for(let i=0;i<n;i++)first[i+1]+=first[i];const fill=first.slice(),adj=new Uint32Array(nt*3);for(let t=0;t<nt;t++)for(let j=0;j<3;j++)adj[fill[T[t*3+j]]++]=t;
      const C=[];for(let t=0;t<nt;t++)for(let j=0;j<3;j++){const a=T[t*3+j],b=T[t*3+(j+1)%3];if(lock[a])continue;const nd=1-(N[a*3]*N[b*3]+N[a*3+1]*N[b*3+1]+N[a*3+2]*N[b*3+2]);if(nd>.75)continue;
        const dx=P[a*3]-P[b*3],dy=P[a*3+1]-P[b*3+1],dz=P[a*3+2]-P[b*3+2],L2=dx*dx+dy*dy+dz*dz,c=err(a,b)+L2*nd*.06+(heavy[a]!==heavy[b]?L2*.06:0);if(c<=lim)C.push([c,a,b])}
      if(!C.length)break;C.sort((x,y)=>x[0]-y[0]);
      const busy=new Uint8Array(n),to=new Int32Array(n).fill(-1);let done=0;
      for(const[,a,b]of C){if(busy[a]||busy[b])continue;
        /* the two points may share only the two neighbours of their own edge */
        stamp++;for(let i=first[a];i<first[a+1];i++)for(let j=0;j<3;j++)mark[T[adj[i]*3+j]]=stamp;let sh=0,ok=true;const seen=stamp;stamp++;
        for(let i=first[b];i<first[b+1];i++)for(let j=0;j<3;j++){const v=T[adj[i]*3+j];if(v!==a&&v!==b&&mark[v]===seen){mark[v]=stamp;sh++}}if(sh>2)continue;
        /* no triangle may turn over */
        for(let i=first[a];i<first[a+1]&&ok;i++){const t=adj[i]*3,x=T[t],y=T[t+1],z=T[t+2];if(x===b||y===b||z===b)continue;const g=(p,q,r)=>{p*=3;q*=3;r*=3;const ux=P[q]-P[p],uy=P[q+1]-P[p+1],uz=P[q+2]-P[p+2],vx=P[r]-P[p],vy=P[r+1]-P[p+1],vz=P[r+2]-P[p+2];return[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]};
          const o=g(x,y,z),w=g(x===a?b:x,y===a?b:y,z===a?b:z),d=o[0]*w[0]+o[1]*w[1]+o[2]*w[2];if(d<=.25*Math.hypot(...o)*Math.hypot(...w))ok=false}
        if(!ok)continue;
        to[a]=b;done++;for(let i=0;i<10;i++)Q[b*10+i]+=Q[a*10+i];W[b]+=W[a];
        for(let i=first[a];i<first[a+1];i++)for(let j=0;j<3;j++)busy[T[adj[i]*3+j]]=1;busy[b]=1}
      if(!done)break;let m=0;for(let t=0;t<nt;t++){let a=T[t*3],b=T[t*3+1],c=T[t*3+2];if(to[a]>=0)a=to[a];if(to[b]>=0)b=to[b];if(to[c]>=0)c=to[c];if(a===b||b===c||a===c)continue;T[m++]=a;T[m++]=b;T[m++]=c}
      const was=nt;nt=m/3;if(was-nt<was*.004)break}
    out.push(n<65536?Uint16Array.from(T.subarray(0,nt*3)):T.slice(0,nt*3))}
  return out}
/* jobs: {k (name), V, I, s, E}; done(k, lists) as each is ready */
let W=null;const wait=new Map();
function ask(k,V,I,s,E,done){
  if(!W){if(typeof Worker==='undefined')return;try{const u=URL.createObjectURL(new Blob([`const f=${simplify};onmessage=e=>{const d=e.data;let r=null;try{r=f(d.V,d.I,d.s,d.E)}catch(x){}postMessage([d.k,r],r?r.map(a=>a.buffer):[])}`],{type:'text/javascript'}));W=new Worker(u);
      W.onmessage=e=>{const f=wait.get(e.data[0]);wait.delete(e.data[0]);if(f&&e.data[1])f(e.data[1])};W.onerror=()=>{wait.clear()}}catch(e){return}}
  wait.set(k,done);W.postMessage({k,V,I,s,E})}
return{simplify,ask,get waiting(){return wait.size}}})();
self.Lod=Lod;
