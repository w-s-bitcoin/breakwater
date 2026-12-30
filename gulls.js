// Coastal gulls. Local +Z points along the bill. The shoulder and wrist fold
// separately. Each flight feather sweeps aft from the underside of the wing.
function breakwaterGulls(T,scene) {
  const points=[],rgb=[],bones=[],triangles=[],tau=2*Math.PI;
  const snow=0xeceae3, pearl=0xd0d5dc, mantle=0x7b8c9e, ink=0x19222c;
  const tint=new T.Color(),q=new T.Vector3(),rot=new T.Euler();
  function point(x,y,z,color,wing=false) {
    tint.setHex(color);
    points.push(x,y,z);
    rgb.push(tint.r,tint.g,tint.b);
    bones.push(wing ? Math.sign(x) : 0);
  }
  const globe=new T.SphereGeometry(1,16,10);
  function oval(color,x,y,z,w,h,d,pitch=0,yaw=0) {
    const start=points.length/3;
    rot.set(pitch,yaw,0,"YXZ");
    for (let i=0;i<globe.attributes.position.count;i++) {
      q.fromBufferAttribute(globe.attributes.position,i);
      q.set(q.x*w,q.y*h,q.z*d).applyEuler(rot);
      point(x+q.x,y+q.y,z+q.z,color);
    }
    for (const i of globe.index.array) triangles.push(start+i);
  }
  // Build a smooth skin through elliptical cross sections. The spine narrows
  // toward the tail, rises over the shoulders and rounds out at the throat.
  function loft(sections,n,side=0) {
    let start=points.length/3;
    for (let j=0;j<sections.length;j++) {
      const [axis,height,centre,width,depth,top,bottom]=sections[j];
      for (let i=0;i<n;i++) {
        const a=tau*i/n,s=Math.sin(a),u=Math.cos(a);
        const c=s>.28 ? top : bottom;
        if (side) point(axis*side,height+depth*s,centre+width*u,c,true);
        else point(centre+width*u,height+depth*s,axis,c);
        if (!j) continue;
        const b=start+j*n+i,d=start+j*n+(i+1)%n;
        if (side===1) triangles.push(b-n,b,d,d,d-n,b-n);
        else triangles.push(b-n,d-n,d,d,b,b-n);
      }
    }
  }
  loft([[-.25,.028,0,.012,.009,mantle,pearl],[-.163,.012,0,.049,.04,mantle,pearl],
    [-.066,0,0,.076,.07,mantle,pearl],[.014,-.003,0,.082,.082,mantle,snow],
    [.075,.002,0,.077,.084,mantle,snow],[.116,.014,0,.065,.075,pearl,snow],
    [.147,.03,0,.057,.064,snow,snow],[.177,.05,0,.051,.058,snow,snow],
    [.202,.062,0,.05,.049,snow,snow],[.223,.064,0,.043,.041,snow,snow],
    [.244,.064,0,.027,.026,snow,snow],[.252,.06,0,.01,.016,snow,snow]],28);
  // Tapered upper mandible, hooked tip, lower bill and red gonys spot.
  loft([[.225,.057,0,.024,.017,0xebac25,0xc97b14],[.27,.054,0,.014,.012,0xffce48,0xe39619],
    [.305,.051,0,.01,.013,0xffc843,0xe79b1e],[.321,.04,0,.003,.004,0xffda79,0xc9771b]],10);
  oval(0xeeb132,0,.04,.266,.015,.008,.046,.03);
  for (const side of [-1,1]) {
    oval(0xa22d1b,side*.009,.038,.293,.003,.004,.007);
    oval(0x654427,side*.014,.059,.265,.002,.002,.006);
    oval(0x704133,side*.045,.076,.206,.004,.007,.008);
    oval(0xc8ac66,side*.047,.076,.206,.0035,.006,.006);
    oval(0x17130f,side*.049,.076,.206,.0022,.004,.004);
    oval(snow,side*.051,.078,.207,.0008,.0009,.0009);
    // Legs trail close to the belly. Tail rectrices spread in a shallow fan.
    oval(0xc09073,side*.03,-.039,-.133,.007,.006,.064,-.16,side*.08);
    oval(0xc5836a,side*.034,-.046,-.194,.013,.003,.021,.1,side*.14);
    for (let i=0;i<6;i++) oval(i%2 ? snow : pearl,side*(.005+.008*i),.021-i*.001,-.235,
      .016,.004,.108-i*.001,.065,-side*(.024+.049*i));
    // Rounded leading edge, cambered upper surface, dark outer hand.
    loft([[.042,.024,.008,.099,.038,mantle,pearl],[.112,.045,.007,.12,.027,mantle,snow],
      [.223,.064,.028,.109,.02,mantle,snow],[.338,.078,.054,.087,.015,mantle,snow],
      [.42,.066,.052,.072,.013,0xb0baca,snow],[.52,.039,.024,.061,.009,mantle,pearl],
      [.63,.013,-.024,.048,.007,ink,0x9ca5ad],[.73,-.01,-.092,.006,.002,ink,ink]],12,side);
    // Overlapping tapered flight feathers. Pale mirrors on black wing tips.
    for (let j=0;j<20;j++) {
      const t=j/19,x=.075+.409*t, z=.022+.05*Math.sin(t*2.5);
      const reach=.014+.263*t**3, sweep=.178-.024*t+.026*Math.sin(4*t)+.049*t**6+.004*Math.sin(j*2.72);
      const y=.024+.042*Math.sin(t*2.82),delta=.018+.06*t**4;
      const c=j>15 ? ink : j>13 ? 0x708295 : j%2 ? 0xa7b4c2 : 0xbac5ce;
      const feather=[];
      for (let k=0;k<7;k++) {
        const u=k===6 ? 1 : .19*k,w=.022*(.29+Math.sin(Math.PI*u**1.5)**.36);
        const end=k===6 || k===5 && (j<13 || j>=18);
        feather.push([x+reach*u,y-delta*u+.004*Math.sin(u*Math.PI),z-sweep*u,w,.003,end ? snow : c,end || j<15 ? pearl : ink]);
      }
      // The feather cross section is perpendicular to its sweep.
      const first=points.length/3;
      for (const [px,py,pz,w,d,over,under] of feather) {
        const len=Math.hypot(sweep,reach);
        for (let i=0;i<6;i++) {
          const a=i*tau/6,r=w*Math.cos(a);
          point(side*(px+r*sweep/len),py+d*Math.sin(a),pz+r*reach/len,Math.sin(a)>0 ? over : under,true);
        }
      }
      for (let row=0;row<6;row++) for (let i=0;i<6;i++) {
        const b=first+row*6+i,d=first+row*6+(i+1)%6;
        if (side===1) triangles.push(b,b+6,d+6,d+6,d,b);
        else triangles.push(b,d,d+6,d+6,b+6,b);
      }
    }
  }
  globe.dispose();
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  geometry.setAttribute("wing",new T.Float32BufferAttribute(bones,1));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const count=9, joints=new T.InstancedBufferAttribute(new Float32Array(count*2),2);
  geometry.setAttribute("bend",joints);
  function articulate(shader) {
    shader.vertexShader=`attribute float wing;
      varying vec3 plumage;
      varying float span;
      attribute vec2 bend;
      mat2 hinge(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      `+shader.vertexShader
      .replace("#include <beginnormal_vertex>",`#include <beginnormal_vertex>
        objectNormal.xy=hinge(wing*(bend.x+bend.y*smoothstep(.29,.44,abs(position.x))))*objectNormal.xy;`)
      .replace("#include <begin_vertex>",`#include <begin_vertex>
        plumage=position;
        span=abs(wing);
        vec2 wrist=vec2(.35*wing,.078), shoulder=vec2(.05*wing,.024);
        transformed.xy=wrist+hinge(wing*bend.y*smoothstep(.29,.44,abs(position.x)))*(transformed.xy-wrist);
        transformed.xy=shoulder+hinge(wing*bend.x)*(transformed.xy-shoulder);`);
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide,envMapIntensity:.44});
  material.onBeforeCompile=shader=>{
    articulate(shader);
    // Stagger the rows of coverts and follow the sweep of each wing with
    // finer barbs. Fade patterns once they would be smaller than one pixel.
    shader.fragmentShader=`varying vec3 plumage;
      varying float span;
      float tuft(vec2 p) {
        p+=.14*sin(p.yx*2.3)+.063*sin(p.xy*7.1);
        float row=floor(p.y);
        float s=fract(p.x+row*.53)-.5;
        float b=fract(p.y+.6*s*s);
        float seam=smoothstep(.68,1.,b)*.13;
        float barb=sin((b-abs(s)*.82)*74.)*.044;
        return .98-seam+barb-.09*abs(s);
      }
      `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float x=abs(plumage.x),z=plumage.z,y=plumage.y;
        float detail=1.-smoothstep(.001,.008,length(fwidth(plumage)));
        float u=x+z*smoothstep(.08,.7,x)*1.2;
        float feather=tuft(vec2(u*48.,(-z+.35*y+.04*sin(7.*x))*48.));
        float stripe=fract(u*41.);
        float vanes=.98-.22*smoothstep(.76,.99,stripe)+.03*sin(z*1090.+stripe*34.);
        float wingTone=mix(feather,vanes,smoothstep(.026,.11,-z));
        float bodyTone=tuft(vec2((x+y)*96.,(-z+.19*y)*76.));
        float shade=mix(bodyTone,wingTone,span);
        float throat=smoothstep(.12,.19,z)*(1.-smoothstep(.21,.245,z));
        float down=mix(shade,.83+.08*sin(y*2013.+x*876.+sin(164.*z)),throat);
        diffuseColor.rgb*=mix(.91,down,detail);
        diffuseColor.rgb*=.77+.23*smoothstep(-.04,.07,y);
      `);
  };
  const flock=new T.InstancedMesh(geometry,material,count),bird=new T.Object3D();
  flock.frustumCulled=false;
  flock.castShadow=true;
  flock.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  flock.customDepthMaterial.onBeforeCompile=articulate;
  scene.add(flock);
  function update(t) {
    for (let i=0;i<count;i++) {
      const low=i<3, radius=low ? 13+i*6 : 21+i*2.8;
      const rate=low ? .39-i*.085 : .165-i*.005;
      const phase=t*rate+i*4.21, s=Math.sin(phase), c=Math.cos(phase);
      const beat=t*(14+i*.41)+i*2.81;
      const active=Math.min(1,Math.max(0,Math.sin(t*1.23+2*i)*2.1-.4));
      const h=low ? 2.2+i*.61 : 11+i*.54, zScale=low ? .83 : .72;
      const rise=.65*Math.sin(phase*2+i);
      bird.position.set(s*radius,h+rise+.06*active*Math.cos(beat),(low ? -1 : -24)+c*radius*zScale);
      bird.rotation.set(-.095*Math.cos(phase*2+i),Math.atan2(c,-s*zScale),.18+.13*s,"YXZ");
      bird.scale.setScalar(1+.038*i);
      bird.updateMatrix();
      flock.setMatrixAt(i,bird.matrix);
      joints.setXY(i,.07+.53*active*Math.sin(beat),-.07+.34*active*Math.sin(beat-1.22));
    }
    joints.needsUpdate=flock.instanceMatrix.needsUpdate=true;
  }
  return update;
}
