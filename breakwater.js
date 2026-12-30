// Breakwater. The Three.js host runs the OBL player on a scanned coastline.
async function makeBreakwater(scene) {
  "use strict";
  const T = THREE, tau = 2*Math.PI, bellZ = -4.4;
  function take(id) {
    const el = document.getElementById(id), s = el.textContent;
    el.remove();
    return s;
  }
  function bytes(id) {
    const data = take(id);
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(data);
    const raw = atob(data), b = new Uint8Array(raw.length);
    for (let i=0;i<b.length;i++) b[i] = raw.charCodeAt(i);
    return b;
  }
  const loader = new T.TextureLoader();
  async function texture(id, repeat = 1, flip = true) {
    const tex = await loader.loadAsync("data:image/jpeg;base64," + take(id + ".jpg"));
    tex.flipY = flip;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeat,repeat);
    tex.anisotropy = 8;
    if (id.endsWith("-Diffuse") || id.endsWith("_diff")) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  async function surface(id, repeat = 1, flip = true) {
    const [map,normalMap,arm] = await Promise.all(["Diffuse","nor_gl","arm"].map(key=>texture(id+"-"+key,repeat,flip)));
    return new T.MeshStandardMaterial({ map,normalMap,roughnessMap:arm,aoMap:arm,aoMapIntensity:0.86 });
  }
  // Only the two checksummed static Poly Haven models use this fixed layout.
  async function scan(id) {
    const file = JSON.parse(new TextDecoder().decode(bytes(id+".gltf")));
    const raw = bytes(id+".bin"), geo = new T.BufferGeometry();
    function attribute(index, lanes, Type = Float32Array) {
      const a = file.accessors[index], view = file.bufferViews[a.bufferView];
      return new T.BufferAttribute(new Type(raw.buffer,raw.byteOffset+view.byteOffset,a.count*lanes),lanes);
    }
    geo.setAttribute("position",attribute(0,3));
    geo.setAttribute("uv",attribute(1,2));
    geo.setAttribute("normal",attribute(2,3));
    geo.setIndex(attribute(3,1,Uint32Array));
    return new T.Mesh(geo,await surface(id,1,false));
  }
  const [cliff,rocks,wood,stone,height,patina,turf,plaster,twig,mask,normal,bark,barkNormal] = await Promise.all([
    scan("coastal_cliff_01"), scan("coast_rocks_01"), surface("weathered_planks"),
    surface("seaside_rock",4), texture("seaside_rock-Displacement",4), surface("rust_coarse_01"),
    surface("aerial_grass_rock",3),surface("rough_plaster_broken"),
    ...["twigs_diff","twigs_alpha","twigs_nor_gl","branches_diff","branches_nor_gl"].map(key=>texture("fir_sapling_medium-"+key))
  ]);
  const image = new HDRLoader().parse(bytes("sky.hdr").buffer);
  const sky = new T.DataTexture(image.data,image.width,image.height,T.RGBAFormat,image.type);
  sky.mapping = T.EquirectangularReflectionMapping;
  sky.colorSpace = T.LinearSRGBColorSpace;
  sky.magFilter = sky.minFilter = T.LinearFilter;
  sky.flipY = true;
  sky.needsUpdate = true;
  scene.environment = scene.background = sky;
  scene.backgroundRotation.y = scene.environmentRotation.y = 2.04;
  scene.environmentIntensity = 0.61;
  scene.backgroundIntensity = 0.25;
  scene.fog = new T.FogExp2(0xbcb6af,0.0048);
  const sun = new T.Vector3(0.32,0.31,-1).normalize();
  const light = new T.DirectionalLight(0xffc689,3.65);
  const offset=sun.clone().multiplyScalar(55);
  light.position.copy(offset);
  light.castShadow = true;
  light.shadow.mapSize.set(2048,2048);
  light.shadow.bias = -0.00016;
  light.shadow.normalBias = 0.009;
  Object.assign(light.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:0.2,far:115});
  scene.add(light,light.target,new T.HemisphereLight(0xe1f0ff,0xffdbb7,.92));
  const front = new T.DirectionalLight(0xffebd0,.93);
  front.position.set(3,4,6);
  scene.add(front);
  const coast=breakwaterCoast(T,scene,cliff,rocks,stone,height,turf);
  // A tileable wave-normal spectrum. The reflector samples it at several scales and velocities.
  const size = 512, pixels = new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const at = (y*size+x)*4;
    let dx=0,dy=0;
    for (let i=0;i<16;i++) {
      const a = tau*(x*Math.round(Math.sin(7*i)*(.9+i*1.9))+y*(2+i*3))/size+i*5;
      dx += Math.sin(a)*Math.sin(i*7);
      dy += Math.cos(a)*Math.cos(i*7);
    }
    pixels[at]=128+dx*8; pixels[at+1]=128+dy*10; pixels[at+2]=252; pixels[at+3]=255;
  }
  const ripples = new T.DataTexture(pixels,size,size);
  ripples.wrapS = ripples.wrapT = T.RepeatWrapping;
  ripples.magFilter = T.LinearFilter;
  ripples.minFilter = T.LinearMipmapLinearFilter;
  ripples.generateMipmaps = true;
  ripples.needsUpdate = true;
  const ocean=breakwaterOcean(T,scene,coast,sun,ripples);
  const dark = new T.MeshStandardMaterial({ color:0x27272b,roughness:0.43,metalness:0.65,normalMap:patina.normalMap });
  const bronze = new T.MeshStandardMaterial({ color:0xffb56a, metalness:0.88,roughness:0.53,
    normalMap:patina.normalMap,roughnessMap:patina.roughnessMap,normalScale:new T.Vector2(0.62,0.62) });
  const gild = new T.MeshStandardMaterial({ color:0xffce70, roughness:0.29,metalness:0.8 });
  const rope = new T.MeshStandardMaterial({ color:0x64472b, normalMap:wood.normalMap,roughness:0.92 });
  const hot = new T.MeshBasicMaterial({ color:new T.Color(6,2.5,0.42) });
  const post = wood.clone();
  post.color.setHex(0x836145);
  wood.color.setHex(0xad8e73);
  wood.roughness = 0.76;
  const batches = new Map(), transform = new T.Object3D();
  const box = new T.BoxGeometry(), cylinder = new T.CylinderGeometry(1,1,1,24), ball = new T.SphereGeometry(1,16,12);
  function put(geo,mat,x,y,z,w,h,d,rz=0,ry=0) {
    if (!batches.has(geo)) batches.set(geo,new Map());
    const maps = batches.get(geo);
    if (!maps.has(mat)) maps.set(mat,[]);
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.rotation.set(0,ry,rz);
    transform.updateMatrix();
    maps.get(mat).push(transform.matrix.clone());
  }
  function pole(mat,x,y,z,r,h) { put(cylinder,mat,x,y,z,r,h,r); }
  const signals=breakwaterSignals(T,scene,coast,put,box,cylinder,ball,wood,dark,bronze,hot,plaster);
  breakwaterGrove(T,scene,coast,stone,twig,mask,normal,bark,barkNormal);
  // A sloped gangway lets a walker get back aboard from the water.
  const gangway=new T.BoxGeometry(2.36,.13,9.19);
  gangway.rotateX(Math.atan2(.857,3.29));
  put(gangway,wood,0,coast.groundAt(0,13.555)-.066,13.555,1,1,1);
  for (let i=0;i<11;i++) {
    const z=9.24+i*.3;
    put(box,post,0,coast.groundAt(0,z)+.016,z,2.31,.036,.06);
  }
  // Timber slats share a continuous grain pattern with real crevices between boards.
  const boards = new T.BoxGeometry(1,1,1);
  const uv = boards.attributes.uv;
  for (let i=0;i<uv.count;i++) {
    const u = uv.getX(i),v = uv.getY(i);
    uv.setXY(i,v*0.108,u*1.5);
  }
  for (let i=0;i<65;i++) {
    const z = 8.98-i*0.247, width = z>3.3 ? 4.36 : Math.abs(z+0.62)<1.22 ? 9.6 : 3.6;
    const board = boards.clone();
    const coords = board.attributes.uv;
    for (let j=0;j<coords.count;j++) coords.setXY(j,coords.getX(j)+(i%9)/9,coords.getY(j)+(i*0.318)%1);
    const m = new T.Mesh(board,wood);
    m.scale.set(width,0.14,0.24);
    m.position.set(0,-0.013,z); m.receiveShadow = true;
    scene.add(m);
    for (const side of [-1,1]) put(ball,dark,side*(width*0.5-0.12),0.058,z,0.021,0.006,0.021);
  }
  function lantern(x,y,z,lit) {
    pole(dark,x,y+0.045,z,0.21,0.09);
    pole(bronze,x,y+0.12,z,0.165,0.06);
    pole(hot,x,y+0.31,z,0.119,0.35);
    for (let j=0;j<6;j++) pole(dark,x+0.142*Math.sin(j*tau/6),y+0.318,z+0.142*Math.cos(j*tau/6),0.011,0.42);
    pole(dark,x,y+0.525,z,0.19,0.072);
    put(ball,bronze,x,y+0.57,z,0.17,0.094,0.17);
    pole(bronze,x,y+0.66,z,0.035,0.113);
    if (lit) {
      const point = new T.PointLight(0xff9135,4.9,3.6,2);
      point.position.set(x*0.9,y+0.31,z);
      scene.add(point);
    }
  }
  function cord(a,b) {
    const path = [];
    for (let j=0;j<=12;j++) {
      const t = j/12;
      path.push(new T.Vector3(a.x+(b.x-a.x)*t,0.78-0.27*Math.sin(Math.PI*t),a.z+(b.z-a.z)*t));
    }
    const cord = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),32,0.031,8,false),rope);
    cord.castShadow = true;
    scene.add(cord);
  }
  for (const s of [-1,1]) {
    for (const z of [-1.66,0.44]) { pole(post,s*4.67,-0.58,z,0.148,2.07); pole(dark,s*4.67,0.455,z,0.158,0.08); }
    let last;
    for (const z of [8.91,6.36,3.54,1.12,-2.45,-6.74]) {
      const x = s*(z>3.3 ? 2.08 : 1.98);
      pole(post,x,-0.13,z,0.145,2.33);
      pole(dark,x,1.022,z,0.157,0.087);
      for (let j=0;j<4;j++) pole(rope,x,0.71+j*0.05,z,0.155+0.003*(j%2),0.046);
      if (z!==6.36 && z!==1.12) lantern(x,1.06,z,z===3.54||z===-2.45);
      if (last && z>=3.5) cord(last,{x,z});
      last = {x,z};
    }
    put(box,post,s*1.62,1.85,bellZ,0.35,3.89,0.45);
    put(box,post,s*1.18,3.19,bellZ,0.224,1.42,0.28,-s*0.84);
    for (const y of [0.22,0.45,2.64,3.52,3.71]) {
      put(box,dark,s*1.62,y,bellZ,0.383,0.11,0.48);
      put(ball,bronze,s*1.62,y,bellZ+0.244,0.035,0.035,0.016);
    }
    put(box,post,s*1.62,0.12,bellZ,0.44,0.22,1.25);
    put(box,dark,s*2.13,3.96,bellZ,0.19,0.468,0.51);
  }
  put(box,post,0,3.96,bellZ,4.71,0.43,0.48);
  put(box,dark,0,3.96,bellZ,0.47,0.473,0.54);
  put(box,bronze,0,3.68,bellZ,0.72,0.17,0.32);
  const bell = new T.Group();
  bell.position.set(0,3.64,bellZ);
  scene.add(bell);
  function detail(geo,mat,y) {
    const obj = new T.Mesh(geo,mat);
    obj.position.y = y;
    obj.castShadow = obj.receiveShadow = true;
    bell.add(obj);
    return obj;
  }
  const profile = [[0,-0.27],[0.25,-0.3],[0.36,-0.38],[0.54,-0.48],[0.57,-0.54],[0.6,-0.56],[0.63,-0.72],
    [0.66,-1.05],[0.7,-1.25],[0.78,-1.44],[0.92,-1.62],[1.01,-1.67],[1.03,-1.76],[1.02,-1.8],[0.94,-1.81],
    [0.9,-1.76],[0.81,-1.64],[0.7,-1.5],[0.62,-1.26],[0.54,-0.75],[0.46,-0.6],[0,-0.51]];
  detail(new T.LatheGeometry(profile.reverse().map(p=>new T.Vector2(...p)),100),bronze,0);
  for (const [r,y] of [[0.6,-0.56],[0.64,-0.79],[0.655,-0.926],[0.776,-1.42],[0.811,-1.49],[1.032,-1.74]]) {
    detail(new T.TorusGeometry(r,0.023,8,96),gild,y).rotation.x = Math.PI/2;
  }
  detail(new T.CylinderGeometry(0.075,0.065,2.16,24),dark,-1);
  detail(new T.SphereGeometry(0.164,28,18),bronze,-2.1);
  detail(new T.TorusGeometry(0.17,0.061,16,48),bronze,-0.2);
  // Only solid parts take a hit. The expanding echo is never a target.
  const targets = bell.children.slice(), cast = new T.Raycaster(), hits = [];
  function bellContact(x,y,z,end) {
    if (Math.min(z,end.z)>bellZ+2.4 || Math.max(z,end.z)<bellZ-2.4 ||
        Math.min(x,end.x)>1.1 || Math.max(x,end.x)<-1.1) return false;
    const ray = cast.ray;
    ray.origin.set(x,y,z);
    ray.direction.set(end.x-x,end.y-y,end.z-z);
    const length = ray.direction.length();
    if (length<1e-7) return false;
    ray.direction.multiplyScalar(1/length);
    cast.far = length+1e-5;
    hits.length = 0;
    cast.intersectObjects(targets,false,hits);
    if (!hits.length) return false;
    const p = hits[0].point;
    end.x = p.x; end.y = p.y; end.z = p.z;
    return true;
  }
  // Converge the shoulder camera and the muzzle on the same surface.
  // Only the round's actual flight can ring the bell.
  function aimSurface(end,x,y,z) {
    if (!bellContact(x,y,z,end)) return;
    // Aim 2 mm through the skin. Stopping exactly on a shared triangle edge
    // can leave the last segment just outside both faces when fired off-axis.
    const d = cast.ray.direction;
    end.x += d.x*0.002;
    end.y += d.y*0.002;
    end.z += d.z*0.002;
  }
  const echo = detail(new T.TorusGeometry(1,0.011,5,84),new T.MeshBasicMaterial({color:0xffda92,transparent:true}),-1.77);
  echo.castShadow = false;
  echo.rotation.x = Math.PI/2;
  for (const [geo,group] of batches) for (const [mat,matrices] of group) {
    const instances = new T.InstancedMesh(geo,mat,matrices.length);
    matrices.forEach((matrix,i)=>instances.setMatrixAt(i,matrix));
    instances.castShadow = mat!==hot;
    instances.receiveShadow = true;
    scene.add(instances);
  }
  const shadowSites=[coast.west,coast.east,...coast.supplies];
  function update(t,since,impact,dt,camera,rig) {
    const p=rig.cave.root.position;
    // Anchor the shadows to the island being visited so they stay still as the camera moves.
    light.target.position.set(0,0,0);
    for (let i=0;i<shadowSites.length;i++) {
      const site=shadowSites[i];
      if ((p.x-site.x)**2+(p.z-site.z)**2<26*26) {
        light.target.position.set(site.x,site.y+5,site.z);
        break;
      }
    }
    light.position.copy(light.target.position).add(offset);
    ocean.update(t,camera,p,rig.state.swimming,rig.state.speed);
    signals.update(t,dt);
    bell.rotation.x = since<5 ? Math.sin(6.7*since)*Math.exp(-since*1.02)*0.62*impact : 0;
    echo.visible = since<1.45;
    if (echo.visible) {
      echo.scale.setScalar(1+since*6*impact);
      echo.material.opacity = 1-since/1.45;
    }
  }
  return { update, bellZ, groundAt:coast.groundAt, waterAt:()=>coast.water, splash:ocean.splash,
    supplies:coast.supplies, placePile:coast.placePile, signals, aimSurface, bellContact };
}
