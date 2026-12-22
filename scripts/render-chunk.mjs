import {execSync} from 'node:child_process';
import fs from 'node:fs';
const run=(c)=>execSync(c,{stdio:'inherit'});
// Pak Darto v6: siapkan public/ dari parts (workflow hanya reassemble rohim_mix.wav = vo.wav)
fs.mkdirSync('public',{recursive:true});
if(!fs.existsSync('public/vo.wav') && fs.existsSync('public/rohim_mix.wav')){
  fs.copyFileSync('public/rohim_mix.wav','public/vo.wav');
}
for(const name of ['cerah.png','mendung.png']){
  if(!fs.existsSync(`public/${name}`)){
    run(`base64 -d public-parts/${name}.b64 > public/${name}`);
  }
}
const arg=process.argv[2];
if(arg==='captions'){
  // Caption sudah baked di komposisi PakDarto; green screen polos supaya overlay concat tidak mengubah apa pun.
  run('sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg');
  fs.mkdirSync('out/rohim',{recursive:true});
  run('ffmpeg -y -f lavfi -i color=c=0x00FF00:s=1080x1920:r=30:d=109.13 -c:v libx264 -pix_fmt yuv420p out/rohim/Rohim_Captions_GreenScreen.mp4');
} else {
  const start=+arg, end=+process.argv[3];
  // Komposisi 109,13 dtk = 3274 frame, 8 chunk.
  const ranges=[[0,408],[409,817],[818,1226],[1227,1635],[1636,2044],[2045,2453],[2454,2862],[2863,3273]];
  const idx=[0,411,822,1233,1644,2055,2466,2877].indexOf(start);
  const [a,b]=ranges[idx<0?0:idx];
  fs.mkdirSync('out/rohim/chunks',{recursive:true});
  run(`npx remotion render src/index.jsx PakDarto out/rohim/chunks/chunk-${start}-${end}.mp4 --frames=${a}-${b} --gl=swangle --concurrency=2 --timeout=180000 --image-format=jpeg --jpeg-quality=90 --codec=h264 --crf=18 --pixel-format=yuv420p`);
}
