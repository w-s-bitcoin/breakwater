// Build one textured fir, then vary height, lean, bearing and colour per instance.
// The small twig regions come from the same photographed fir atlas as the bark.
function breakwaterGrove(T,scene,coast,stone,twig,mask,normal,bark,barkNormal) {
  const tau=Math.PI*2;
  let seed=78;
  function random() { seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; }
  const needles=new T.MeshStandardMaterial({
    map:twig,alphaMap:mask,normalMap:normal,alphaTest:.18,side:T.DoubleSide,roughness:.85
  });
  needles.color.setRGB(1.35,1.53,1.42);
  needles.normalScale.setScalar(.4);
  const wood=new T.MeshStandardMaterial({map:bark,normalMap:barkNormal,roughness:.95});
  const stems=[],planes=[];
  const branch=new T.CylinderGeometry(.002,.015,1,5,1,true);
  const up=new T.Vector3(0,1,0), direction=new T.Vector3(), transform=new T.Object3D();
  function stem(from,to) {
    direction.subVectors(to,from);
    transform.position.lerpVectors(from,to,.5);
    transform.scale.set(1,direction.length(),1);
    transform.quaternion.setFromUnitVectors(up,direction.normalize());
    transform.updateMatrix();
    stems.push(transform.matrix.clone());
  }
  // Two broad sprays occupy the lower half of the atlas. Each curls up from the
  // woody branch and has side shoots, so the tree has depth from above as well.
  const atlas=[[306,405,664,797],[654,455,976,852],[186,38,441,324],[667,32,972,380]];
  function spray(root,bearing,pitch,length,roll,region) {
    const [u0,v0,u1,v1]=atlas[region];
    const rotation=new T.Euler(Math.PI/2-pitch,bearing,roll,"YXZ");
    const width=length*(u1-u0)/(v1-v0), offset=new T.Vector3();
    for (let row=0;row<3;row++) for (let col=0;col<2;col++) {
      offset.set((col-.5)*width,row*.5*length,row===1 ? .065*length : 0);
      offset.applyEuler(rotation).add(root);
      planes.push(offset.x,offset.y,offset.z,(col ? u1 : u0)/1024,1-(v1+(v0-v1)*row*.5)/1024);
    }
  }
  const base=new T.Vector3(),tip=new T.Vector3(),bud=new T.Vector3();
  for (let i=0;i<94;i++) {
    const t=i/94, y=.58+t*4.28, a=i*2.4+.38*random();
    const radius=(.19+1.33*(1-t)**.76)*(.64+.41*random());
    const slope=-.19+.52*t+.25*(random()-.5);
    base.set(0,y,0);
    tip.set(Math.sin(a)*radius,y+slope*radius,Math.cos(a)*radius);
    stem(base,tip);
    for (let j=0;j<5;j++) {
      bud.lerpVectors(base,tip,.09+j*.205);
      const len=(.23+.38*radius)*(1-.075*j);
      for (const side of [-1,1]) {
        spray(bud,a+side*(.97-.14*j),slope+.04+.36*random(),len,side*random()*.35,j<4 ? j%2 : 2+i%2);
      }
    }
  }
  spray(base,0,1.5,.42,0,1);
  spray(base,Math.PI/2,1.5,.42,0,0);
  const count=planes.length/5, data=new T.InterleavedBuffer(new Float32Array(planes),5);
  const crown=new T.BufferGeometry(), indices=[];
  crown.setAttribute("position",new T.InterleavedBufferAttribute(data,3,0));
  crown.setAttribute("uv",new T.InterleavedBufferAttribute(data,2,3));
  for (let i=0;i<count;i+=6) for (let j=i;j<i+4;j+=2) indices.push(j,j+1,j+2,j+1,j+3,j+2);
  crown.setIndex(indices);
  crown.computeVertexNormals();
  const trunk=new T.CylinderGeometry(.017,.146,5.12,10,7);
  trunk.translate(0,2.31,0);
  const uv=trunk.attributes.uv;
  for (let i=0;i<uv.count;i++) uv.setY(i,uv.getY(i)*3);
  // Clumps of dune grass and broken rocks around the path.
  const blades=[],colours=[];
  for (let i=0;i<24;i++) {
    const a=random()*tau,x=.16*Math.sin(a)*random(),z=.16*Math.cos(a)*random();
    const w=.007+random()*.012,h=.09+random()*.26;
    blades.push(x-w,-.045,z,x+w,-.045,z+.007,x+.12*Math.sin(a)-.065,h,z+.12*Math.cos(a));
    colours.push(.11,.079,.018,.15,.12,.03,.59,.5,.17);
  }
  const tuft=new T.BufferGeometry(), straw=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  tuft.setAttribute("position",new T.Float32BufferAttribute(blades,3));
  tuft.setAttribute("color",new T.Float32BufferAttribute(colours,3));
  tuft.computeVertexNormals();
  const pebble=new T.DodecahedronGeometry(1,1), pos=pebble.attributes.position;
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),r=.9+.13*Math.sin(3*x+5*y+2*z);
    pos.setXYZ(i,x*r,y*r,z*r);
  }
  pebble.computeVertexNormals();
  const m=new T.Matrix4();
  function batch(shape,material,frames,shadow) {
    if (!frames.length) return;
    const mesh=new T.InstancedMesh(shape,material,frames.length);
    for (let i=0;i<frames.length;i++) mesh.setMatrixAt(i,frames[i]);
    mesh.castShadow=shadow;
    mesh.receiveShadow=true;
    scene.add(mesh);
    return mesh;
  }
  for (const site of [coast.west,coast.east]) {
    const trees=[],limbs=[],grass=[],stones=[];
    for (let i=0;i<2300;i++) {
      const a=random()*tau,r=3+Math.sqrt(random())*12;
      const dx=r*Math.sin(a),dz=r*Math.cos(a),x=site.x+dx,z=site.z+dz;
      const y=coast.groundAt(x,z);
      if (Math.abs(y-site.y)>.56) continue;
      // Keep the approaches from the pier open and leave a path to each door.
      const path=dz>0 && dx*site.x<0;
      if (i<65 && r>6 && !path) {
        if (trees.some(v=>(v.elements[12]-x)**2+(v.elements[14]-z)**2<2.6)) continue;
        const h=.5+random()*1.11;
        transform.scale.set(h*(.72+random()*.46),h,h);
        transform.rotation.set(.1*random(),a,.1*random(),"YXZ");
        transform.position.set(x,y-.075,z);
        transform.updateMatrix();
        trees.push(transform.matrix.clone());
        for (const local of stems) limbs.push(m.multiplyMatrices(transform.matrix,local).clone());
      } else {
        const rock=i%16===0;
        if (path && (rock || Math.abs(Math.abs(dx)-dz)<1.6)) continue;
        const size=rock ? .08+.52*random() : .5+random()*.8;
        transform.scale.set(size,rock ? size*.66 : size,size*.82);
        transform.rotation.set(0,a,rock ? .35*random() : 0);
        transform.position.set(x,y,z);
        transform.updateMatrix();
        (rock ? stones : grass).push(transform.matrix.clone());
      }
    }
    batch(trunk,wood,trees,true);
    batch(branch,wood,limbs,false);
    const foliage=batch(crown,needles,trees,true);
    const tint=new T.Color();
    for (let i=0;i<trees.length;i++) foliage.setColorAt(i,tint.setRGB(.78+random()*.4,.92+random()*.38,.84+random()*.36));
    batch(tuft,straw,grass,false);
    batch(pebble,stone,stones,true);
  }
}
