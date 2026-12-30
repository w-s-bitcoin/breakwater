// Keep reflections local to the eye, ripples in world space and shoreline foam on
// the coast. The only moving water mesh follows the camera out over open ocean.
function breakwaterOcean(T,scene,coast,sun,ripples) {
  // A compact shoreline mask, baked from the same ground query used by the pilot.
  const n=768, depth=new Uint8Array(n*n);
  for (let z=0;z<n;z++) for (let x=0;x<n;x++) {
    const y=coast.terrain((x+.5)*.25-96,(z+.5)*.25-96);
    depth[z*n+x]=Math.max(0,Math.min(255,255*(y-coast.water+1)));
  }
  const shore=new T.DataTexture(depth,n,n,T.RedFormat);
  shore.minFilter=shore.magFilter=T.LinearFilter;
  shore.needsUpdate=true;
  const water=new Water(new T.PlaneGeometry(32000,32000,32,32),{
    textureWidth:1024,textureHeight:1024,waterNormals:ripples,sunDirection:sun,
    sunColor:0xffd4a1,waterColor:0x035361,distortionScale:1.65,fog:false
  });
  water.rotation.x=-Math.PI/2;
  water.position.y=coast.water;
  const mat=water.material, u=mat.uniforms;
  u.size.value=8;
  u.coastDepth={value:shore};
  u.footprint={value:new T.Vector3()};
  u.entry={value:new T.Vector4(0,0,0,0)};
  mat.fragmentShader=mat.fragmentShader
    .replace("uniform sampler2D mirrorSampler;",`uniform sampler2D mirrorSampler;
      uniform sampler2D coastDepth;
      uniform vec3 footprint;
      uniform vec4 entry;`)
    .replace("vec3 outgoingLight = albedo;",`
      vec2 p = worldPosition.xz;
      vec2 tc = p / 192.0 + 0.5;
      float shallow = texture2D(coastDepth,tc + noise.xy*.0011).r;
      shallow *= 1.0-smoothstep(.48,.5,max(abs(tc.x-.5),abs(tc.y-.5)));
      float swell = 0.5 + 0.5*sin(p.x*.72 + p.y*.41 + 2.0*noise.r + time*3.2);
      // A cold layer below the warm reflected sky. Long swells break up the
      // reflection while grazing angles at the horizon keep the colour of the sky.
      float trough=.5+.5*sin(p.y*.81+p.x*.24+time*1.7+2.7*noise.g+sin(.72*p.x));
      vec3 deep=mix(vec3(.006,.043,.062),vec3(.012,.124,.15),trough);
      albedo=mix(albedo,deep,(.42+.32*theta+.13*noise.r)*(1.-smoothstep(48.,220.,length(worldToEye))));
      albedo += vec3(.015,.17,.145) * shallow * (.5+.5*theta);
      float foam = smoothstep(.79,1.12,shallow+.21*swell+.36*noise.g);
      float crest = smoothstep(.42,.85,noise.r + .15*swell);
      float d = length(p - footprint.xy);
      float rings = smoothstep(.74,1.0,cos(20.0*d-time*18.0+noise.r*2.0));
      float wake = footprint.z * rings * smoothstep(.16,.4,d) * (1.0-smoothstep(.6,2.,d));
      float impact = abs(length(p-entry.xy) - entry.z - noise.g*.13);
      wake += entry.w * (1.0-smoothstep(.03,.17,impact));
      albedo = mix(albedo,reflectionSample, smoothstep(110.,600.,length(worldToEye))*.86);
      vec3 outgoingLight = mix(albedo,vec3(1.03,1.16,1.12),
        clamp(.62*foam + .21*crest + .52*wake,0.,.83));`);
  scene.add(water);
  let impactAt=-10, power=0;
  function splash(x,z,strength) {
    impactAt=u.time.value;
    power=strength;
    u.entry.value.set(x,z,0,power);
  }
  function update(t,camera,feet,swimming,speed) {
    water.position.x=camera.position.x;
    water.position.z=camera.position.z;
    u.time.value=t*.42;
    u.footprint.value.set(feet.x,feet.z,swimming ? .38+.62*Math.min(1,speed/5) : 0);
    const age=u.time.value-impactAt;
    u.entry.value.z=.35+age*5.6;
    u.entry.value.w=power*Math.max(0,1-age*1.9);
  }
  return {update,splash};
}
