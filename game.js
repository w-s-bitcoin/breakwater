// Breakwater owns the terrain and bell. The SDK runs the visiting Ooga.
// Only the standalone #studio route exposes the local fitting room.
(async () => {
  "use strict";
  const T = THREE, $ = id => document.getElementById(id), canvas = $("view");
  // The chamber paints the crossing for hosted visits. Standalone has its own copy.
  const loading=$("land-loading");
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) { loading?.remove(); $("fatal").hidden = false; $("island").hidden = true; return; }
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const land = new T.Scene(), camera = new T.PerspectiveCamera(46,1,0.045,160);
  const world = await makeBreakwater(land);
  const lantern = pierLantern(T);
  loading?.remove();
  let elapsed = 0, frames = 0;
  const gate = new T.Scene(), showcase = new T.Group();
  gate.background = new T.Color(0x122b3d);
  gate.add(showcase, new T.HemisphereLight(0xfff7e8,0xffd0bc,1.75));
  const key = new T.DirectionalLight(0xfff2da,2.1);
  key.position.set(5,6,4);
  gate.add(key);
  for (let i=0;i<4;i++) {
    const rim = new T.Mesh(new T.TorusGeometry(1.52+i*0.11,i === 0 ? 0.022 : 0.008,6,80),
      new T.MeshBasicMaterial({color: [0xffc965,0x3e9b98,0x256275,0x264859][i]}));
    rim.position.set(0.14,1,-0.74);
    showcase.add(rim);
  }
  const plinth = new T.Mesh(new T.CylinderGeometry(1.67,1.8,0.24,48),new T.MeshLambertMaterial({ color:0x235365 }));
  plinth.position.set(0.12,-0.125,0);
  showcase.add(plinth);
  const original = Uint8Array.from(atob($("playerData").textContent), c => c.charCodeAt(0));
  const guest = {handle:"Tidewalker",github:"tidewalker"};

  $("jump").after($("attack-hud"));
  const gatePose = new T.Group();
  showcase.add(gatePose);
  const linked = original.length===0;
  let innerWidth=window.innerWidth, innerHeight=window.innerHeight;
  let nextFrame;
  const incoming = new URLSearchParams(location.hash.slice(1));
  const studio = !linked && incoming.has("studio");
  $("avatar").parentElement.hidden=!studio;
  const rules = {pets:true,weapons:"visitor",jetpack:true,abilities:true};
  let rig, sdk, mallet, lastTime, audio, hintUntil=0, time=0, rungAt=-10, impact=1;
  let gameVolume=1, gameOutput, effects, visit;
  let preview=false, walkToBell=false, byHand=false, revision=0, updating=false;
  const guide = {x:0,z:world.bellZ};
  const pier = {position:{x:0,y:world.groundAt(0,5.45),z:5.45},yaw:0,keepView:true};
  let stalled=0;
  const originalLabel = "Press U in the land to update your look. Files stay local.";
  const picker = lookPicker($,(patch,sequence=++revision)=>rig.updateAppearance(patch,sequence));
  function reportLook() {
    if (!rig.state.fitted) return "Some pieces don’t fit this Ooga. Its own design is preserved.";
    if (!$("pets").checked) return "Pets are off in Breakwater. Your selection will return when you enable pets.";
    return "Load a movement, pet, equipment or outfits JSON file. Changes stay in this visit.";
  }
  function tab(appearance) {
    $("setup").hidden = appearance;
    $("appearance").hidden = !appearance;
    $("choices").setAttribute("aria-pressed",!appearance);
    $("dress").setAttribute("aria-pressed",appearance);
    if (appearance) picker.render(rig);
    $("note").textContent = appearance ? reportLook() : rig.signatureKey==="u" ?
      "Drop your updated look into the land. Files stay local." : originalLabel;
    measurePanel();
  }
  $("dress").onclick = ()=>tab(true);
  $("choices").onclick = ()=>tab(false);
  $("appearance").onchange = e=>{
    const field = e.target, valid = field.validity.valid && (field.value!=="" || field.tagName==="SELECT");
    if (valid) picker.select(field.id);
    rig.step(1/60);
    landRules();
    present();
    tab(true);
    if (!valid) $("note").textContent = "Choose a whole number in the allowed range.";
  };
  const position = () => rig.cave.root.position;
  function hint(text) {
    $("hint").textContent = text;
    $("hint").hidden = false;
    hintUntil = time + 2;
  }
  let portraitRoom = 1;
  function measurePanel() {
    portraitRoom = $("panel").getBoundingClientRect().top / innerHeight;
    if (preview && innerWidth/innerHeight<=1.1)
      camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*(1-portraitRoom)/2,innerWidth,innerHeight);
    else if (camera.view?.enabled) camera.clearViewOffset();
  }
  function fit() {
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect = innerWidth/innerHeight;
    if (preview) { measurePanel(); camera.fov = camera.aspect<=1.1 ? 57 : 46; camera.near = 0.045; }
    else if (camera.view?.enabled) camera.clearViewOffset();
    camera.updateProjectionMatrix();
    rig?.resize(innerWidth,innerHeight);
  }
  function resize(width,height) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width<1 || height<1 || width>16384 || height>16384) return;
    innerWidth=width;
    innerHeight=height;
    fit();
  }
  if (!linked) window.addEventListener("resize",()=>resize(window.innerWidth,window.innerHeight));
  // Local practice supplies, never drawn from the shared pile or a player's account.
  const piles=[];
  let besidePile=false;
  const reloadPolicy = {
    near(cave) {
      if (!cave.weapon.secondaryOwned) return false;
      const p=cave.root.position;
      for (let i=0;i<piles.length;i++) {
        const pile=piles[i], site=pile.object.position;
        if (pile.object.visible && (p.x-site.x)**2+(p.z-site.z)**2<(pile.radius+1.35)**2 &&
          Math.abs(p.y-cave.baseY-world.groundAt(p.x,p.z))<=1.2) return true;
      }
      return false;
    },
    available:()=>true, consume() {}
  };
  function showSignature() {
    const button = $("signature"), label = rig.signatureLabel;
    button.hidden = !label || !!rig.cave.pet?.drive;
    if (label) {
      button.textContent = rig.signatureKey.toUpperCase();
      button.title = label + " (" + button.textContent + ")";
      button.setAttribute("aria-label",button.title);
    }
  }
  function rulesForLand() {
    return {...rules,primary:rules.weapons==="local" ? mallet : null};
  }
  function landRules() {
    rig.enter(rulesForLand());
    $("pets").checked = rules.pets;
    $("weapon").value = rules.weapons;
    $("jetAllowed").checked = rules.jetpack;
    $("abilities").checked = rules.abilities;
    showSignature();
    for (const pile of piles) pile.object.visible = rules.weapons==="visitor";
    const pet = rig.companion==="python-ground-v1" ? "Slithering python" : sdk.pets[rig.companion];
    const hat=rig.hat ? sdk.hats.find(item=>item.id===rig.hat.item) : null;
    $("summary").textContent = rig.handle + (hat ? " · "+hat.label : "") + (pet ? " · "+pet : "") + (rig.movements ? " · Custom motion" : "");
  }
  function load(bytes,appearance,expectedDigest,defaultOoga) {
    const previousView=rig?.pilot.viewState();
    lantern.putAway();
    rig?.dispose();
    sdk = createOogaSDK(T);
    mallet = bellMallet(sdk);
    if (!piles.length) {
      for (const site of world.supplies) {
        const pile=sdk.bananaPile(100_000);
        world.placePile(pile,site);
        piles.push(pile);
      }
    }
    rig = sdk.open(bytes,{
      expectedDigest,defaultOoga,
      appearance:appearance || picker.init(sdk,bytes===original,defaultOoga===guest),
      rules:rulesForLand(), equipment:true, jetpack:true, spare:true, reloadPolicy,
      canvas, jump:$("jump"), width:innerWidth, height:innerHeight, hint,
      spawn:pier.position, groundAt:world.groundAt, waterAt:world.waterAt, onSplash:world.splash, walkable,
      aimSurface:world.aimSurface,
      absorbProjectile(x,y,z,end) {
        if (!world.bellContact(x,y,z,end)) return false;
        ringBell(0.8);
        return true;
      },
      onStrike:power=>{ if (nearBell()) ringBell(power); }
    });
    // Retain the pilot's view, zoom, near plane and projection blend.
    rig.camera.far=18000;
    revision = 0;
    rig.bindActions({
      ability:{
        label:"Dash", activeLabel:"Dashing", duration:0.55, cooldown:1.6,
        dash:{speed:17,turn:4,acceleration:16},
        enabled:()=>!rig.cave.weapon.meleeHeld,
        start() { walkToBell=false; lantern.putAway(); },
        end(_,reason) {
          if (reason!=="cancelled" && nearBell()) ringBell(1);
        }
      },
      action:{
        button:$("action"),text:$("goal"),label:bellLabel,run:begin,
        release(_,cancelled) {
          if (cancelled) rig.cancel();
          else if (byHand) { if (nearBell()) ringBell(0.6); }
          else rig.attack(false);
          byHand=false;
        }
      }
    });
    landRules();
    $("name").textContent = rig.handle;
    $("original").setAttribute("aria-pressed",bytes===original);
    $("guest").setAttribute("aria-pressed",defaultOoga===guest);
    $("note").textContent = originalLabel;
    land.add(rig.pose);
    rig.step(1/60);
    if (previousView) rig.pilot.adopt(previousView,false);
    else if (incoming.get("view")==="first-person") rig.pilot.enterClose();
    if (preview) present();
  }
  // A follower can be several metres behind the player at the gate. Frame its
  // portrait beside the visitor, without touching its position in the simulation.
  function framePet() {
    const pet = rig.cave.pet, pose = rig.pose;
    if (!pet || rig.companion==="none" || pet.mount) return;
    const bounds = new T.Box3(), part = new T.Box3(), center = new T.Vector3();
    pose.updateMatrix();
    gatePose.updateMatrix();
    const stage = new T.Matrix4().multiplyMatrices(gatePose.matrix,pose.matrix);
    const facing = new T.Matrix4().makeRotationY(-0.58-pet.node.rotation.y);
    for (const mesh of pose.children) if (mesh.visible && mesh.userData.companion) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      mesh.matrix.premultiply(facing);
      bounds.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrix));
    }
    if (bounds.isEmpty()) return;
    bounds.getCenter(center);
    const width = Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z);
    const scale = Math.min(1.15,1.5/width*(rig.petChoice?.size || 100)/100);
    const place = stage.invert().multiply(new T.Matrix4().makeTranslation(1,0,0.45))
      .multiply(new T.Matrix4().makeScale(scale,scale,scale))
      .multiply(new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z));
    for (const mesh of pose.children) if (mesh.visible && mesh.userData.companion) {
      mesh.matrix.premultiply(place);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }
  function present() {
    rig.pause(true);
    gatePose.add(rig.pose);
    const p=position();
    rig.pose.position.set(-p.x,rig.cave.baseY-p.y,-p.z);
    gatePose.rotation.y = -rig.cave.root.rotation.y+0.18;
    gatePose.scale.setScalar(Math.min(1.55,1.85/rig.cave.headOffset));
    gatePose.position.x = rig.companion==="none" ? 0 : -0.32;
    framePet();
    fit();
  }
  function leave(returning) {
    preview = true;
    walkToBell = false;
    lantern.putAway();
    landRules();
    $("hint").hidden = true;
    tab(false);
    $("gateTitle").textContent = returning ? "Back at the gate" : "Choose your Ooga";
    $("gate").hidden = false;
    $("island").hidden = true;
    present();
    $("enter").focus({preventScroll:true});
  }
  function start() {
    preview = false;
    $("gate").hidden = true;
    $("island").hidden = false;
    rig.pose.position.set(0,0,0);
    land.add(rig.pose);
    rig.pause(false);
    fit();
    canvas.focus();
  }
  $("return").onclick = () => leave(true);
  $("avatar").onclick = () => leave(false);
  $("enter").onclick = start;
  $("gate").onkeydown = e => {
    if (e.key==="Escape" && e.target.tagName!=="SELECT" && !e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      start();
    }
  };
  $("original").onclick = () => load(original);
  $("guest").onclick = () => load(null,undefined,undefined,guest);
  $("import").onclick = () => { updating=false; $("file").click(); };
  $("addLook").onclick = $("revise").onclick = () => { updating=true; $("file").click(); };
  $("file").onchange = e => {
    const file=e.target.files[0];
    e.target.value="";
    if (file) readCharacter(file,updating);
  };
  // A file dropped while moving stands in for a publication arriving mid-visit.
  canvas.addEventListener("dragover",e=>e.preventDefault());
  canvas.addEventListener("drop",e=>{
    e.preventDefault();
    if (studio && !preview && e.dataTransfer.files.length===1) readCharacter(e.dataTransfer.files[0],true);
  });
  async function readCharacter(file,update) {
    const session=rig, sequence=++revision;
    let bytes;
    try { if (file.size<=sdk.maxBytes) bytes=await file.arrayBuffer(); } catch { bytes=null; }
    if (session!==rig || sequence!==revision) return;
    if (update) {
      let message=null, applied=false;
      try {
        if (bytes && bytes.byteLength<=48*1024) message=picker.read(new TextDecoder("utf-8",{fatal:true}).decode(bytes),sequence);
        applied=!!message || await rig.revise(bytes,sequence);
      } catch { /* Keep the last accepted body and appearance. */ }
      if (session!==rig || sequence!==revision) return;
      message ||= applied ? "Updated "+rig.handle+" in place." : "Choose a valid update for "+rig.handle+". Your last look is still active.";
      if (!preview) { hint(message); return; }
      if (applied) {
        rig.step(1/60);
        landRules();
        present();
        picker.render(rig);
        if (!rig.state.fitted) message=reportLook();
      }
      $("note").textContent=message;
    } else if (preview) {
      try { sdk.inspect(bytes); }
      catch {
        $("note").textContent="Invalid or unsupported Ooga. Your current visitor is unchanged.";
        return;
      }
      load(bytes);
    }
  }
  $("jetAllowed").onchange = $("abilities").onchange = $("pets").onchange = $("weapon").onchange = () => {
    rules.pets=$("pets").checked;
    rules.jetpack=$("jetAllowed").checked;
    rules.abilities=$("abilities").checked;
    rules.weapons=$("weapon").value;
    landRules();
    rig.step(1/60);
    present();
    $("note").textContent="These rules apply only in "+$("title").textContent+".";
  };
  $("perspective").onclick = () => {
    if (rig.pilot.view==="first-person") rig.pilot.exitClose();
    else rig.pilot.enterClose();
    canvas.focus();
  };
  $("camera").onclick = () => { rig.pilot.resetCamera(); canvas.focus(); };
  $("signature").onclick = () => { rig.signature(); canvas.focus(); };
  function nearBell() {
    const p=position();
    return Math.hypot(p.x,p.z-world.bellZ)<2.35 && p.y-rig.cave.baseY<3.65;
  }
  function destination() {
    const p=position(), feet=p.y-rig.cave.baseY;
    const site=world.signals.station(p.x,p.z,feet);
    if (site) return site;
    return rig.state.swimming || Math.abs(p.x)>4.8 || p.z< -7 || p.z>12.4 || feet>4 ? 3 : 0;
  }
  // Allocate the bell once. An automatic burst retriggers the same five partials.
  const partials = [];
  function prepareAudio() {
    if (!window.AudioContext || audio) return;
    audio = new AudioContext();
    gameOutput=audio.createGain();
    gameOutput.gain.value=gameVolume;
    gameOutput.connect(audio.destination);
    effects=audio.createGain();
    effects.connect(gameOutput);
    for (const ratio of [1,2.049,2.52,3.85,5.1]) {
      const osc = audio.createOscillator(), node = audio.createGain();
      osc.frequency.value = 308*ratio;
      node.gain.value = 0;
      osc.connect(node).connect(effects);
      osc.start();
      partials.push({gain:node.gain,level:0.16/ratio,decay:3.9/Math.sqrt(ratio)});
    }
  }
  function wakeAudio() {
    if (!audio) prepareAudio();
    if (audio?.state==="suspended" || audio?.state==="interrupted") audio.resume().catch(()=>{});
  }
  const audioEvents = new AbortController();
  for (const event of ["pointerdown","pointerup","keydown","touchend"]) {
    window.addEventListener(event,wakeAudio,{capture:true,signal:audioEvents.signal});
  }
  function ring() {
    if (!audio) return;
    const now = audio.currentTime;
    for (const {gain,level,decay} of partials) {
      const current=gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current,now);
      gain.linearRampToValueAtTime(level*impact,now+0.009);
      gain.exponentialRampToValueAtTime(0.0001,now+decay);
      gain.linearRampToValueAtTime(0,now+decay+0.02);
    }
  }

  // Only a local contact sends a pulse. Hearing a visitor must never cancel
  // our walk, put away our lantern or send a second bell back to the room.
  let room=null, signals=0;
  function playBell(power) {
    impact = 0.44+0.56*power;
    rungAt=time;
    ring();
  }
  function ringBell(power) {
    lantern.putAway();
    playBell(power);
    room?.pulse(0,Math.round(power*100));
  }
  function hearBell({player,key,value}) {
    if (key!==0) return;
    if (time-rungAt>.7) hint(player.handle+" rang the pier bell");
    playBell(value/100);
  }
  function lightHeadlands(flags,announce) {
    if (signals===flags) return;
    signals=flags;
    world.signals.setFlags(flags);
    if (announce && flags) hint(flags===3 ? "Both headlands are lit!" :
      flags===1 ? "Start the windmill on the eastern cliff" : "Light the lighthouse on the western cliff");
  }
  function begin() {
    byHand=false;
    const site=destination();
    if (site) {
      walkToBell=false;
      lantern.putAway();
      if (site===3) {
        rig.pilot.navigate(pier);
        hint("Back at Breakwater Pier");
      } else if (room) room.activate(site-1);
      else lightHeadlands(signals|site,true);
    } else if (!nearBell()) {
      walkToBell = !walkToBell;
      stalled=0;
      if (walkToBell) lantern.take(rig);
      else lantern.putAway();
    }
    else if (rules.weapons==="none") byHand=true;
    else {
      if (!rig.cave.weapon.primaryEquipped) rig.pilot.weaponMode(1);
      rig.attack(true);
    }
  }
  const icon=$("action").querySelector("path");
  const symbols=[icon.getAttribute("d"),
    "M6 21h12M8 21l1-11h6l1 11M8 10h8V6l-4-3-4 3zM2 6l3 1M19 7l3-1M9 15h6",
    "M7 21h10l-2-8M9 13l-2 8M12 10L7 2 4 5zM12 10l8-5-3-3zM12 10l5 8 3-3zM12 10l-8 5 3 3z",
    "M9 4L3 10l6 6M4 10h11a6 6 0 0 1 0 12h-3"];
  let currentIcon=0;
  function bellLabel() {
    const site=destination();
    if (site!==currentIcon) {
      currentIcon=site;
      icon.setAttribute("d",symbols[site]);
    }
    if (site) return site===1 ? "Light the lighthouse" : site===2 ? "Start the windmill" : "Return to pier";
    return byHand ? "Release to ring" : rig.cave.weapon.meleeHeld ? "Release to swing" : time-rungAt<2.6 ? "The bell is ringing!" :
      nearBell() ? rules.weapons==="none" ? "Ring the bell" : "Hold to ring" :
      walkToBell ? "Stop walking" : "Walk to the bell";
  }
  window.addEventListener("blur",()=>{ walkToBell=false; rig?.cancel(); });
  // Land and file controls remain available when the pilot routes keys to the pet.
  window.addEventListener("keydown",e=>{
    if (!rig || e.repeat || e.defaultPrevented || preview || e.altKey || e.ctrlKey || e.metaKey) return;
    if (studio && e.code==="KeyU" && rig.signatureKey!=="u") { updating=true; $("file").click(); }
    else if (studio && e.code==="Backquote") $("meter").hidden=!$("meter").hidden;
  },true);
  const obstacles = [[0,world.bellZ,1.1,4.22]];
  for (const side of [-1,1]) {
    obstacles.push([side*1.62,world.bellZ,0.65,4.22]);
    for (const z of [8.91,6.36,3.54,1.12,-2.45,-6.74]) obstacles.push([side*(z>3.3 ? 2.08 : 1.98),z,.46,1.84]);
  }
  function walkable(ax,az,x,z,feet) {
    // Reject vertical faces on foot or in the water. The pilot checks the floor at
    // flight height, so a jetpack can clear the same ledge from above.
    if (world.groundAt(x,z)>feet+.39) return false;
    if (Math.abs(x)>2.8 || z< -7.4 || z>9.6) return true;
    for (let i=0;i<obstacles.length;i++) {
      const o = obstacles[i];
      if (feet>=o[3]) continue;
      const d=(x-o[0])**2+(z-o[1])**2;
      if (d<o[2]*o[2] && d<(ax-o[0])**2+(az-o[1])**2) return false;
    }
    return true;
  }

  let lastBody, driving = false;
  function frame(ms) {
    nextFrame=requestAnimationFrame(frame);
    if (lastTime && ms-lastTime<15) return;
    const duration=lastTime ? (ms-lastTime)/1000 : 1/60, dt=Math.min(duration,0.07);
    lastTime=ms;
    time+=dt;
    if (preview) {
      const mobile=camera.aspect<=1.1;
      const size=mobile ? Math.min(0.85,camera.aspect*1.35,portraitRoom*1.2) : Math.min(1,camera.aspect*0.54);
      showcase.scale.setScalar(size);
      showcase.position.set(mobile ? -size*0.16 : camera.aspect*0.93,1-size,0);
      camera.position.set(0,1.45,mobile ? 5.1 : 4.65);
      camera.up.set(0,1,0);
      camera.lookAt(0,0.97,0);
      renderer.toneMapping = T.NoToneMapping;
      renderer.render(gate,camera);
      visit?.broadcastFrame(null);
      return;
    }
    if (walkToBell && (rig.cave.pet?.drive || rig.pilot.controls.moving() || destination() || Math.hypot(position().x,position().z-world.bellZ)<1.5)) walkToBell=false;
    guide.z=Math.abs(position().x)>1.2 ? position().z : world.bellZ;
    rig.step(dt,walkToBell ? guide : null);
    lantern.step(dt,rig);
    if (lastBody !== rig.cave.traits.baked || driving !== !!rig.cave.pet?.drive) {
      lastBody = rig.cave.traits.baked;
      driving = !!rig.cave.pet?.drive;
      showSignature();
    }
    rig.applyCamera(camera);
    for (let i=0;i<piles.length;i++) if (piles[i].object.visible) piles[i].update(camera);
    const near=reloadPolicy.near(rig.cave);
    if (near && !besidePile) hint("100,000 bananas · Practice supplies");
    besidePile=near;
    stalled=walkToBell && !rig.state.speed ? stalled+dt : 0;
    if (stalled>.35) { walkToBell=false; lantern.putAway(); }
    const weapon=rig.cave.weapon;
    rig.actions.refresh();
    const view=rig.pilot.view==="first-person" ? "3rd person" : "1st person";
    if ($("perspective").textContent!==view) $("perspective").textContent=view;
    if (weapon.meleeHeld || $("bar").style.transform!=="scaleX(0)") $("bar").style.transform="scaleX("+(weapon.meleeHeld ? weapon.meleeCharge : 0)+")";
    if (time>hintUntil && !$("hint").hidden) $("hint").hidden=true;
    world.update(time,time-rungAt,impact,dt,camera,rig);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.render(land,camera);
    // Hand off the public WebGL buffer before the browser discards it.
    visit?.broadcastFrame(canvas);
    if (!$("meter").hidden) {
      elapsed += duration;
      frames++;
      if (elapsed >= 1) {
        const stats = renderer.info.render;
        $("meter").textContent = Math.round(frames/elapsed) + " fps · " + stats.triangles.toLocaleString("en-US") +
          " triangles · " + stats.calls + " calls";
        frames = elapsed = 0;
      }
    }
  }
  // Membership comes from the chamber. The land only draws the public list.
  let landed=false;
  function showRoom(snapshot) {
    const {status,self,players,slot,flags}=snapshot;
    const continuing=room?.self===self;
    room=status==="joined" ? snapshot : null;
    const panel=$("players"), list=$("roster");
    panel.hidden=false;
    panel.dataset.live=status==="joined";
    list.replaceChildren();
    const others=players.filter(p=>p.id!==self);
    $("company").textContent=others.length===1 ? others[0].handle : "";
    if (status!=="joined") {
      panel.open=false;
      $("player-count").textContent=({joining:"Joining…",reconnecting:"Reconnecting…",
        replaced:"Open elsewhere",full:"Room full",offline:"Offline"})[status];
      return;
    }
    lightHeadlands(flags&3,continuing);
    $("headlands").textContent="Lighthouse "+(signals&1 ? "lit" : "off")+" · Windmill "+(signals&2 ? "on" : "off");
    // Use the assigned pier berth once. A later join or reconnect must not
    // drag a visitor back from the islands or change their camera.
    if (!landed && Number.isInteger(slot)) {
      landed=true;
      const x=slot%2 ? -.79 : .79, z=pier.position.z-(slot>>1)*2.4-(slot%2)*.65;
      rig.pilot.navigate({position:{x,y:world.groundAt(x,z),z},yaw:pier.yaw,keepView:true});
      rig.step(0);
    }
    $("player-count").textContent=players.length===1 ? "1 player" : players.length+" players";
    for (const member of [players.find(p=>p.id===self),...others]) {
      const item=document.createElement("li");
      item.textContent=member.handle+(member.id===self ? " (you)" : "");
      list.append(item);
    }
  }
  if (linked) {
    visit=connectOogaLand({
      gameSound:()=>effects,
      shellChanged({volume,width}) {
        gameVolume=volume;
        if (gameOutput) gameOutput.gain.setTargetAtTime(volume,audio.currentTime,0.012);
        $("place").toggleAttribute("data-compact",width<190);
      },
      roomChanged:showRoom,
      roomPulse:hearBell,
      resize,
      open(bytes,{appearance,expectedDigest,defaultOoga}) {
        load(bytes,appearance,expectedDigest,defaultOoga);
        return rig;
      },
      start() {
        prepareAudio();
        canvas.focus();
        nextFrame=requestAnimationFrame(frame);
      },
      changed:landRules,
      dispose() {
        cancelAnimationFrame(nextFrame);
        lantern.dispose();
        for (const pile of piles) pile.dispose();
        audioEvents.abort();
        audio?.close();
        renderer.dispose();
      }
    });
    return;
  }
  load(original);
  fit();
  prepareAudio();
  if (studio) leave(false);
  nextFrame=requestAnimationFrame(frame);
})();
