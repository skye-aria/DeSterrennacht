const camera=new THREE.PerspectiveCamera(55,window.innerWidth/window.innerHeight,0.1,500);
camera.position.set(0,2,48);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,2,-20);
controls.enableDamping=true; controls.dampingFactor=0.06;
controls.maxDistance=120; controls.minDistance=8;
controls.minPolarAngle=Math.PI*0.25; controls.maxPolarAngle=Math.PI*0.6;
controls.enablePan=false;