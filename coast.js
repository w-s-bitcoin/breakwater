// Terrain for the Breakwater example. Build the floor once from the same triangles
// that will be drawn. Walking, the jetpack, the camera and pets share the query.
function breakwaterCoast(T,scene,cliff,rocks,stone,height,turf) {
  const tau=2*Math.PI, water=-0.79, deck=0.067, bed=water-4;
  const west={x:-39,z:-53,y:7.8,sx:1.13,sz:1.37,angle:2.06};
  const east={x:39,z:-50,y:10.2,sx:1.36,sz:1.04,angle:2.54};
  const sheets=[];
  // Record the upper surface at each sample, including overlapping scan faces.
  // No ray casts through the million-triangle scans during a simulation step.
  function sheet(x,z,width,depth,spacing,owner=null) {
    const nx=Math.ceil(width/spacing)+1, nz=Math.ceil(depth/spacing)+1;
    const left=x-width/2, top=z-depth/2, grid=new Float32Array(nx*nz).fill(bed);
    function add(mesh) {
      mesh.updateWorldMatrix(true,false);
      const geo=mesh.geometry, index=geo.index?.array, pos=geo.attributes.position;
      const v=new T.Vector3(), xyz=new Float32Array(pos.count*3);
      for (let i=0;i<pos.count;i++) {
        v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
        xyz[3*i]=(v.x-left)/spacing;
        xyz[3*i+1]=v.y;
        xyz[3*i+2]=(v.z-top)/spacing;
      }
      const count=index ? index.length : pos.count;
      for (let i=0;i<count;i+=3) {
        const a=index ? index[i]*3 : i*3,b=index ? index[i+1]*3 : a+3,c=index ? index[i+2]*3 : a+6;
        const ax=xyz[a],az=xyz[a+2],bx=xyz[b],bz=xyz[b+2],cx=xyz[c],cz=xyz[c+2];
        const ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az,det=ux*vz-uz*vx;
        if (Math.abs(det)<1e-8) continue;
        const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(nx-1,Math.floor(Math.max(ax,bx,cx)));
        const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),z1=Math.min(nz-1,Math.floor(Math.max(az,bz,cz)));
        for (let j=z0;j<=z1;j++) for (let k=x0;k<=x1;k++) {
          const u=((k-ax)*vz-(j-az)*vx)/det, v=(ux*(j-az)-uz*(k-ax))/det;
          if (u< -1e-6 || v< -1e-6 || u+v>1.000001) continue;
          const y=xyz[a+1]+u*(xyz[b+1]-xyz[a+1])+v*(xyz[c+1]-xyz[a+1]);
          if (y>grid[j*nx+k]) grid[j*nx+k]=y;
        }
      }
    }
    function sample(px,pz) {
      const u=(px-left)/spacing, v=(pz-top)/spacing;
      if (owner && !owner.visible || u<0 || v<0 || u>=nx-1 || v>=nz-1) return bed;
      const i=Math.floor(u),j=Math.floor(v),at=j*nx+i,dx=u-i,dz=v-j;
      return (grid[at]*(1-dx)+grid[at+1]*dx)*(1-dz)+(grid[at+nx]*(1-dx)+grid[at+nx+1]*dx)*dz;
    }
    sheets.push({left,top,right:left+width,bottom:top+depth,sample});
    return add;
  }
  function terrain(x,z) {
    let floor=bed;
    for (let i=0;i<sheets.length;i++) {
      const s=sheets[i];
      if (x>=s.left && x<=s.right && z>=s.top && z<=s.bottom) floor=Math.max(floor,s.sample(x,z));
    }
    return floor;
  }

  const shoal=sheet(0,-6,67,50,0.12);
  rocks.position.set(0,-1.78,-3);
  rocks.scale.set(0.95,1.37,0.97);
  rocks.receiveShadow=true;
  scene.add(rocks);
  shoal(rocks);
  // Bake the beach displacement before sampling, so feet and shadows see it.
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=256;
  const context=canvas.getContext("2d");
  context.drawImage(height.image,0,0,256,256);
  const displacement=context.getImageData(0,0,256,256).data;
  height.dispose();
  const bank=new T.PlaneGeometry(13.7,13.7,180,180);
  const points=bank.attributes.position,uv=bank.attributes.uv;
  for (let i=0;i<points.count;i++) {
    const x=points.getX(i),z=points.getY(i),r=Math.hypot(x,z);
    const a=Math.floor(1024*uv.getX(i))&255,b=Math.floor(1024*(1-uv.getY(i)))&255;
    points.setZ(i,displacement[(b*256+a)*4]*0.49/255+0.16*Math.cos(x*2.9)*Math.sin(z*2.2)
      -0.035*r-Math.max(0,r-6.15)*1.85);
  }
  bank.computeVertexNormals();
  const beach=new T.Mesh(bank,stone);
  beach.rotation.x=-Math.PI/2;
  beach.position.set(0,-0.51,-2);
  beach.receiveShadow=true;
  scene.add(beach);
  shoal(beach);

  // Bend the long, open coastal scan into a closed headland. Leave a little
  // overlap at the cut, then fit the turf to the highest rock along each bearing.
  const face=cliff.geometry, vertex=face.attributes.position;
  const bins=192, rim=new Float32Array(bins).fill(9);
  for (let i=0;i<vertex.count;i++) {
    const a=(vertex.getX(i)+44)*tau/88, y=vertex.getY(i);
    const r=15+vertex.getZ(i)+Math.sin(3*a)*1.35+Math.cos(5*a)*0.68;
    vertex.setXYZ(i,Math.sin(a)*r,y,Math.cos(a)*r);
    if (y>8.96) {
      const n=(Math.round(a*bins/tau)+bins)%bins;
      rim[n]=Math.max(rim[n],r);
    }
  }
  face.computeVertexNormals();
  // Close gaps under the rock overhangs with a continuous stone skirt.
  // The surrounding grass stops at the lip instead of stretching down the cliff.
  const skirt=new T.CylinderGeometry(1,1,12,bins,12,true);
  const cliffPoints=skirt.attributes.position;
  for (let i=0;i<cliffPoints.count;i++) {
    const k=i%(bins+1),a=tau*k/bins,y=cliffPoints.getY(i)+3;
    const edge=(rim[(k+bins-1)%bins]+2*rim[k%bins]+rim[(k+1)%bins])*.25;
    const radius=edge-1.95+.32*Math.sin(13*a+.51*y)+.28*Math.cos(8*a-.42*y)
      +.09*Math.cos(31*a-1.3*y)+.28*Math.max(0,6-y);
    cliffPoints.setXYZ(i,Math.sin(a)*radius,y,Math.cos(a)*radius);
    skirt.attributes.uv.setXY(i,k/bins*4,y*.045);
  }
  skirt.computeVertexNormals();
  const basalt=stone.clone();
  basalt.color.setHex(0x999995);
  // Project the rock grain along the steep faces so a cliff does not stretch
  // a strip of the top surface all the way to the water.
  basalt.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 strataP, strataN;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nstrataP=position; strataN=normal;");
    shader.fragmentShader="varying vec3 strataP, strataN;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      vec3 weight=pow(abs(strataN),vec3(4.));
      weight/=max(.001,dot(weight,vec3(1.)));
      vec3 v=strataP*.21;
      vec3 grain=texture2D(map,v.zy).rgb*weight.x+texture2D(map,v.xz).rgb*weight.y+texture2D(map,v.xy).rgb*weight.z;
      float seam=sin(7.*strataP.y+.33*strataP.x+sin(2.1*strataP.z));
      diffuseColor.rgb*=grain*(.84+.16*seam+.3*smoothstep(-.5,2.,strataP.y));`);
  };
  const crown=new T.PlaneGeometry(48,48,160,160);
  crown.rotateX(-Math.PI/2);
  const verts=crown.attributes.position,colors=new Float32Array(verts.count*3);
  const tint=new T.Color(), moss=new T.Color(0xc8ce95),earth=new T.Color(0xc9ad81);
  for (let i=0;i<verts.count;i++) {
    const x=verts.getX(i),z=verts.getZ(i),r=Math.hypot(x,z);
    const n=(Math.atan2(x,z)/tau+1)*bins, k=Math.floor(n);
    const edge=(1-n+k)*rim[k%bins]+(n-k)*rim[(k+1)%bins];
    const m=Math.sin(x*0.69+z*.28)*Math.cos(z*.52)+.34*Math.sin(2*x+z*1.5);
    const fringe=Math.max(0,r-edge+3.18);
    const h=9.44+Math.max(0,Math.min(1,(r-3)/4))*(0.23*m+0.15*Math.sin(z))
      -Math.min(12,fringe*fringe*.61);
    verts.setY(i,h);
    // Feed vertical distance into the texture coordinates on steep banks.
    crown.attributes.uv.setXY(i,(x+.61*h)/24,(z+.83*h)/24);
    tint.copy(moss).lerp(earth,Math.min(1,Math.max(0,0.27+m*.23+fringe*.35)));
    tint.multiplyScalar(1.35+0.22*Math.sin(x*.5-z)).toArray(colors,i*3);
  }
  crown.setAttribute("color",new T.BufferAttribute(colors,3));
  const topFaces=[],tri=crown.index.array;
  for (let i=0;i<tri.length;i+=3) {
    if (Math.max(verts.getY(tri[i]),verts.getY(tri[i+1]),verts.getY(tri[i+2]))<=-2.5) continue;
    topFaces.push(tri[i],tri[i+1],tri[i+2]);
  }
  crown.setIndex(topFaces);
  crown.computeVertexNormals();
  turf.vertexColors=true;
  // Blend the cliff into the turf per fragment. A material boundary along
  // triangle edges leaves a sawtooth outline when viewed from above.
  turf.onBeforeCompile=shader=>{
    shader.uniforms.rockMap={value:basalt.map};
    shader.vertexShader="varying vec3 groundPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ngroundPoint=position;");
    shader.fragmentShader="varying vec3 groundPoint; uniform sampler2D rockMap;\n"+shader.fragmentShader
      .replace("#include <color_fragment>",`#include <color_fragment>
        vec3 rock=texture2D(rockMap,vMapUv*1.33).rgb;
        float edge=smoothstep(8.48,9.26,groundPoint.y+.42*(rock.r-.24));
        diffuseColor.rgb=mix(rock*.36,diffuseColor.rgb,edge);`);
  };
  for (const site of [west,east]) {
    const group=new T.Group(), wall=cliff.clone(), field=new T.Mesh(crown,turf);
    const undercut=new T.Mesh(skirt,basalt);
    const sy=(site.y+2.2)/9.44;
    group.scale.set(site.sx,sy,site.sz);
    group.rotation.y=site.angle;
    group.position.set(site.x,-2.2,site.z);
    undercut.receiveShadow=field.receiveShadow=wall.receiveShadow=true;
    group.add(wall,field,undercut);
    scene.add(group);
    const bake=sheet(site.x,site.z,66,66,.12);
    bake(field);
    bake(wall);
    bake(undercut);
  }

  // The outer islands have fewer triangles and a shared rock material.
  const supplies=[];
  function stack(seed,x,z,rx,rz,h,stocked=false) {
    const steps=Math.max(stocked ? 108 : 38,Math.ceil(Math.max(rx,rz)*3.1));
    if (stocked) supplies.push({x,y:h,z});
    const g=new T.PlaneGeometry(rx*2.6,rz*2.6,steps,steps);
    g.rotateX(-Math.PI/2);
    const pos=g.attributes.position;
    for (let i=0;i<pos.count;i++) {
      const u=pos.getX(i)/rx, v=pos.getZ(i)/rz, a=Math.atan2(v,u);
      const r=Math.hypot(u,v)+.09*Math.cos(a*5+seed)+.07*Math.sin(a*3-seed);
      const strata=.038*Math.cos(13*u-5*v+seed)+.054*Math.sin(9*v+8*u)
        +.025*Math.sin(28*u+16*v)*Math.cos(33*v-11*u)+.013*Math.cos(52*u+7*v+seed);
      const ridge=.033*Math.sin(u*21+seed)*Math.cos(18*v)+.019*Math.sin(52*v-7*u);
      const lift=Math.min(1,Math.max(0,(1.02-r+ridge)*2.65));
      let y=(h+2)*lift*(.87+.14*u+strata+.076*Math.sin(4*v+seed))-.06*Math.cos(91*v+15*u)-2;
      // Leave a level landing around the fruit, blending out into the original rock.
      if (stocked) y=h+(y-h)*T.MathUtils.smoothstep(Math.hypot(pos.getX(i),pos.getZ(i)),4.6,7.4);
      pos.setY(i,y);
      g.attributes.uv.setXY(i,(u*rx+.68*y)/22,(v*rz-.71*y)/22);
    }
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,basalt);
    mesh.position.set(x,0,z);
    mesh.receiveShadow=true;
    scene.add(mesh);
    sheet(x,z,rx*2.7,rz*2.7,.23)(mesh);
  }
  const skerries=[
    [-58,-9,6,9,3],[-45,-8,4,6,1.5],[61,-27,9,7,5],[68,-22,5,4,2],
    [-62,49,17,10,8],[-80,56,8,7,4],[26,74,10,13,4],[38,79,7,8,2],
    [59,-115,10,9,4],[72,-122,13,8,8],[82,-120,7,7,3],[-107,-81,18,14,16],
    [-138,-104,28,17,21],[126,12,18,26,12],[145,-26,12,10,5],
    // One stocked summit per outer group, southwest, southeast and northwest.
    [-37,185,28,24,20],[-70,171,22,17,13],[-85,154,18,9,7,true],
    [175,122,38,21,19],[209,109,18,10,10,true],[130,-222,36,25,22],[-109,-243,58,32,31,true]
  ];
  for (let i=0;i<skerries.length;i++) stack(i,...skerries[i]);
  function groundAt(x,z) {
    if (z>=-6.95 && z<=9.11 && Math.abs(x)<(z>3.3 ? 2.18 : Math.abs(z+.62)<1.22 ? 4.8 : 1.8)) return deck;
    // The submerged half of the ramp lets a swimmer wade back up onto the pier.
    if (Math.abs(x)<1.18 && z>9.11 && z<18) return deck-(z-9.11)*(deck-water)/3.29;
    if (west.roof && (x-west.x)**2+(z-west.z)**2<2.35**2) return west.roof(x,z);
    if (east.roof && (x-east.x)**2+(z-east.z)**2<2.7**2) return east.roof(x,z);
    return terrain(x,z);
  }
  function placePile(pile,site) {
    // +Z on each banana faces out of the pile. Darken the crevices and give
    // each peel a stable ripeness, using the same shading at both detail levels.
    const material=pile.core.material;
    material.toneMapped=false; // The coast's filmic highlights wash the gold out of sunlit peels.
    material.color.setRGB(.98,.8,.12);
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace("#include <color_vertex>",`#include <color_vertex>
        #ifdef USE_INSTANCING
          float ripe=fract(float(gl_InstanceID)*.618034);
          float openFace=smoothstep(-.1,.87,normal.z);
          vColor.rgb*=mix(vec3(.82,.62,.4),vec3(1.,1.,1.),ripe)*mix(.33,1.,openFace);
        #else
          vColor.rgb*=.38;
        #endif`);
    };
    pile.object.position.copy(site);
    scene.add(pile.object);
    const size=2*pile.radius+.5;
    sheet(site.x,site.z,size,size,.06,pile.object)(pile.core);
  }
  return {west,east,water,terrain,groundAt,supplies,placePile};
}
