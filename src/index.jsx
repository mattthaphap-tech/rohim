import React, {useEffect, useLayoutEffect, useMemo} from 'react';
import {registerRoot, Composition, AbsoluteFill, useCurrentFrame, useVideoConfig, Audio, staticFile, Img} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {buildGroup, disposeGroup} from './meshes.js';
import {buildScene, camera, overlay, FPS, DURATION} from './scene.mjs';

function Scene({f}) {
  const group = useMemo(()=>buildGroup(buildScene(f)), [f]);
  useEffect(()=>()=>disposeGroup(group), [group]);
  return <primitive object={group} dispose={null}/>;
}
function Cam({f}) {
  const cam = useThree(s=>s.camera);
  useLayoutEffect(()=>{const c=camera(f); cam.position.set(...c.pos); cam.fov=c.fov; cam.lookAt(...c.target); cam.updateProjectionMatrix();},[f,cam]);
  return null;
}
function Video() {
  const f = useCurrentFrame(), {width,height} = useVideoConfig(), t = overlay(f);
  const text = {fontFamily:'Arial Black, Arial, sans-serif', fontWeight:900};
  return <AbsoluteFill style={{background:'#8fb8e6'}}>
    <Audio src={staticFile('vo.wav')}/>
    <Img src={staticFile('cerah.png')} style={{position:'absolute'}}/>
    <Img src={staticFile('mendung.png')} style={{position:'absolute',opacity:t.storm,filter:t.flash?'brightness(1.8)':'none'}}/>
    <ThreeCanvas width={width} height={height} shadows camera={{near:0.1,far:300}}>
      <Cam f={f}/>
      <fog attach="fog" args={[t.sky[1], 30, 150]}/>
      <hemisphereLight args={['#dfe9ff','#8a6a50',1.6*t.dim]}/>
      <directionalLight position={[-12,22,14]} intensity={2.2*t.dim} color="#ffe0b8" castShadow shadow-mapSize={[4096,4096]}
        shadow-camera-left={-25} shadow-camera-right={25} shadow-camera-top={35} shadow-camera-bottom={-35} shadow-bias={-0.0004}/>
      <Scene f={f}/>
    </ThreeCanvas>
    {t.badge && <div style={{...text,position:'absolute',top:150,width:'100%',textAlign:'center'}}>
      <span style={{background:'#d7262b',color:'#fff',fontSize:54,padding:'14px 34px',borderRadius:18}}>{t.badge}</span></div>}
    <div style={{...text,position:'absolute',top:1470,width:'100%',textAlign:'center',fontSize:58,padding:'0 50px',boxSizing:'border-box',
      color:t.hot?'#ffd23a':'#fff',whiteSpace:'pre-line', WebkitTextStroke:'12px #111',paintOrder:'stroke fill'}}>{t.word}</div>
  </AbsoluteFill>;
}
registerRoot(()=><Composition id="PakDarto" component={Video} width={1080} height={1920} fps={FPS} durationInFrames={DURATION}/>);
