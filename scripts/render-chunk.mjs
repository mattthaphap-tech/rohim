import {execSync} from 'node:child_process';
import fs from 'node:fs';
const run=(c)=>execSync(c,{stdio:'inherit'});
fs.mkdirSync('public',{recursive:true});
if(!fs.existsSync('public/voice-matt.mp3')){
  run('cat audio-parts/voice-matt.mp3.b64.part-* | base64 -d > public/voice-matt.mp3');
}
const arg=process.argv[2];
if(arg==='captions'){
  run('sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg');
  fs.mkdirSync('out/rohim',{recursive:true});
  run('ffmpeg -y -f lavfi -i color=c=0x00FF00:s=720x1280:r=30:d=50.2 -c:v libx264 -pix_fmt yuv420p out/rohim/Rohim_Captions_GreenScreen.mp4');
} else {
  const start=+arg, end=+process.argv[3];
  // Komposisi 50,2 dtk = 1506 frame, 8 chunk.
  const ranges=[[0,187],[188,375],[376,563],[564,751],[752,939],[940,1127],[1128,1315],[1316,1505]];
  const idx=[0,411,822,1233,1644,2055,2466,2877].indexOf(start);
  const [a,b]=ranges[idx<0?0:idx];
  fs.mkdirSync('out/rohim/chunks',{recursive:true});
  run(`npx remotion render src/index.ts AsalMula out/rohim/chunks/chunk-${start}-${end}.mp4 --frames=${a}-${b} --gl=swangle --concurrency=2 --timeout=180000 --image-format=jpeg --jpeg-quality=90 --codec=h264 --crf=18 --pixel-format=yuv420p`);
}
