// Two switches. Static details use the pier's instance batches.
// The moving light, sails and flock are the only pieces updated during play.
function breakwaterSignals(T,scene,coast,put,box,cylinder,ball,wood,dark,bronze,hot,plaster) {
  const tau=Math.PI*2, {west,east}=coast;
  const stucco=plaster,vermilion=plaster.clone(),slate=plaster.clone();
  stucco.color.setRGB(1.62,1.52,1.27);
  vermilion.color.setHex(0xd34a31);
  slate.color.setHex(0x3a5150);
  plaster.normalScale.setScalar(.6);
  const lining=new T.MeshStandardMaterial({color:0xf6d593,side:T.DoubleSide});
  const glass=new T.MeshStandardMaterial({color:0x2e6572,metalness:.52,roughness:.18});
  const lanterns=[];
  function tower(site,r,levels,deck,rail) {
    const {x,y,z}=site;
    let bottom=-.18;
    for (const [top,next,mat] of levels) {
      const shape=new T.CylinderGeometry(next,r,top-bottom,48);
      const uv=shape.attributes.uv;
      for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*4,(bottom+uv.getY(i)*(top-bottom))/3);
      put(shape,mat,x,y+(top+bottom)*.5,z,1,1,1);
      bottom=top;
      r=next;
    }
    // Resolve the conical cap and the gallery for a landing from above.
    const [eave,rim]=levels.at(-2), [tip,point]=levels.at(-1);
    site.roof=(px,pz)=>{
      const radius=Math.hypot(px-x,pz-z);
      if (radius<=rim) return y+tip-(tip-eave)*Math.max(0,radius-point)/(rim-point);
      return radius<=rail ? y+deck+.175 : y+levels[0][0];
    };
  }
  function gallery(site,r,h) {
    const {x,y,z}=site;
    put(cylinder,dark,x,y+h,z,r,.22,r);
    put(cylinder,bronze,x,y+h+.14,z,r*.98,.07,r*.98);
    const rail=new T.TorusGeometry(r-.1,.038,6,48);
    rail.rotateX(Math.PI*.5);
    for (const dy of [.58,1.02]) put(rail,dark,x,y+h+dy,z,1,1,1);
    for (let i=0;i<20;i++) {
      const a=tau*i/20;
      put(cylinder,dark,x+(r-.1)*Math.sin(a),y+h+.57,z+(r-.1)*Math.cos(a),.037,.93,.037);
    }
  }
  function windowAt(site,a,level,r,w,h,mat) {
    const s=Math.sin(a), c=Math.cos(a);
    put(box,dark,site.x+s*r,site.y+level,site.z+c*r,w+.16,h+.16,.14,0,a);
    put(box,mat,site.x+s*(r+.08),site.y+level,site.z+c*(r+.08),w,h,.05,0,a);
    const {x,y,z}=site;
    if (mat===wood) {
      for (const side of [-1,1]) {
        put(box,slate,x+s*(r+.13)+side*c*w*.55,y+level,z+c*(r+.13)-side*s*w*.55,.12,h+.22,.22,0,a);
        put(box,dark,x+s*(r+.124),y+level+h*.34*side,z+c*(r+.124),w,.064,.036,0,a);
      }
      put(ball,bronze,x+s*(r+.18)+c*w*.33,y+level,z+c*(r+.18)-s*w*.33,.063,.063,.063);
      put(box,slate,x+s*(r+.18),y+level+h*.5+.15,z+c*(r+.18),w+.58,.16,.62,0,a);
    } else {
      put(box,dark,x+s*(r+.124),y+level,z+c*(r+.124),w,.05,.035,0,a);
      put(box,dark,x+s*(r+.125),y+level,z+c*(r+.125),.044,h,.04,0,a);
    }
    put(box,stucco,site.x+s*(r+.09),site.y+level-h*.5-.07,site.z+c*(r+.09),w+.3,.11,.28,0,a);
  }
  function beacon(site,h,r) {
    const bulb=new T.Mesh(new T.CylinderGeometry(r,r,1.34,24),glass);
    bulb.position.set(site.x,site.y+h,site.z);
    scene.add(bulb);
    lanterns.push(bulb);
    for (let i=0;i<10;i++) {
      const a=tau*i/10;
      put(cylinder,dark,site.x+Math.sin(a)*r,site.y+h,site.z+Math.cos(a)*r,.046,1.43,.046);
    }
  }

  tower(west,2.35,[[.47,2.35,slate],[.62,2.15,stucco],[3.4,1.89,stucco],[5.4,1.71,vermilion],
    [7.65,1.51,stucco],[9.65,1.32,vermilion],[10.85,1.21,stucco],[11.26,1.73,slate],
    [11.56,1.36,slate],[13.1,1.19,glass],[13.29,1.64,dark],[14.26,.2,vermilion]],11.35,2.08);
  gallery(west,2.08,11.35);
  beacon(west,12.36,1.27);
  put(cylinder,bronze,west.x,west.y+14.83,west.z,.058,1.25,.058);
  put(ball,bronze,west.x,west.y+15.43,west.z,.14,.14,.14);
  windowAt(west,.72,1.24,2.23,1,2.14,wood);
  for (let i=0;i<4;i++) {
    const h=2.61+i*2.35;
    windowAt(west,.72+i*1.51,h,2.22-h*.09,.43,.82,hot);
  }
  const beamShape=new T.CylinderGeometry(3.8,.42,61,24,1,true);
  beamShape.rotateX(Math.PI*.5);
  beamShape.translate(0,0,30.5);
  const beam=new T.Mesh(beamShape,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying float t;
      void main(){t=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float t;
      void main(){gl_FragColor=vec4(1.,.82,.51,.19*(1.-t)*(1.-t));}`
  }));
  beam.position.copy(lanterns[0].position);
  beam.visible=false;
  scene.add(beam);

  // A four-sail mill on the opposite headland turns when its station is started.
  tower(east,2.7,[[.5,2.7,slate],[.75,2.55,wood],[6.4,1.76,stucco],
    [7.9,1.74,slate],[8.4,1.97,dark],[10.55,.16,slate]],4.2,2.7);
  gallery(east,2.7,4.2);
  beacon(east,7.22,1.76);
  const facing=-.86;
  windowAt(east,facing,1.3,2.58,1.18,2.34,wood);
  for (let i=0;i<5;i++) windowAt(east,facing+i*tau/5,5.67,1.88,.52,.79,hot);
  const rotor=new T.Group(), hub=new T.Group();
  hub.position.set(east.x,east.y+7.7,east.z);
  hub.rotation.y=facing;
  rotor.position.z=3.12;
  hub.add(rotor);
  scene.add(hub);
  const cap=new T.Mesh(ball,vermilion);
  cap.scale.set(.56,.56,.48);
  rotor.add(cap);
  const axle=new T.Mesh(cylinder,dark);
  axle.rotation.x=Math.PI/2;
  axle.position.z=-1.35;
  axle.scale.set(.28,2.7,.28);
  rotor.add(axle);
  const cloth=new T.PlaneGeometry(1.12,4.27,8,24);
  const fabric=cloth.attributes.position;
  for (let i=0;i<fabric.count;i++) {
    const x=fabric.getX(i),y=fabric.getY(i);
    fabric.setZ(i,(.31-x*x)*(.33+.12*Math.cos(7.4*y)));
  }
  cloth.computeVertexNormals();
  lining.normalMap=plaster.normalMap;
  lining.normalScale.setScalar(.14);
  lining.map=plaster.map;
  lining.color.setRGB(1.34,1.14,.83);
  for (let i=0;i<4;i++) {
    const sail=new T.Group(), spar=new T.Mesh(box,wood), canvas=new T.Mesh(cloth,lining);
    sail.rotation.z=tau*i/4;
    canvas.position.set(.58,3.67,0);
    canvas.rotation.y=-.24;
    spar.position.y=3;
    spar.scale.set(.16,6,.17);
    canvas.castShadow=spar.castShadow=true;
    canvas.receiveShadow=true;
    sail.add(spar,canvas);
    rotor.add(sail);
    for (let j=0;j<6;j++) {
      const batten=new T.Mesh(box,dark);
      batten.scale.set(1.37,.042,.042);
      batten.position.set(.51,1.53+j*.85,.14);
      batten.rotation.y=-.24;
      sail.add(batten);
    }
  }

  const gulls=breakwaterGulls(T,scene);
  let lit=0, speed=0;
  function setFlags(flags) {
    lit=flags;
    lanterns[0].material=(lit&1) ? hot : glass;
    lanterns[1].material=(lit&2) ? hot : glass;
    beam.visible=!!(lit&1);
  }
  function update(t,dt) {
    beam.rotation.y=t*.66;
    speed+=((lit&2 ? 1.06 : .085)-speed)*Math.min(1,dt*1.1);
    rotor.rotation.z-=speed*dt;
    gulls(t);
  }
  function station(x,z,feet) {
    if (!(lit&1) && Math.hypot(x-west.x,z-west.z)<13 && Math.abs(feet-west.y)<1) return 1;
    if (!(lit&2) && Math.hypot(x-east.x,z-east.z)<13 && Math.abs(feet-east.y)<1) return 2;
    return 0;
  }
  return {station,setFlags,update};
}
