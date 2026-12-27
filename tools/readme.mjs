// node tools/readme.mjs : regenerate README.md (decision table and credits come from the scene files)
import fs from 'node:fs';
const order=[...fs.readFileSync('src/scenes/index.js','utf8').matchAll(/import (\w+) from '\.\/(\w+)\.js'/g)].map(m=>m[2]);
const K={'3d':'全面3D',hybrid:'ハイブリッド',canvas:'Canvas維持'};
const S=[];for(const id of order){const j=JSON.parse(fs.readFileSync(`docs/scenes/${id}.json`,'utf8'));const d=(await import(`../src/scenes/${id}.js`)).default;
 S.push({...j,kind:d.kind,name:d.name,cr:(d.credits??[]).map(c=>[c.what,c.source,c.license,c.url])});}
const n=k=>S.filter(s=>s.kind===k).length;
fs.writeFileSync('README.md',`# Calm Mode

車載15インチ16:9向けの、眺めるためのアンビエント表示。全24シーン。Chromeで単一HTMLを開くだけで動き、通信は不要です。

## 使い方
\`\`\`
npm ci
node tools/build.mjs            # dist/calm-mode-v<N>-<日付>.html を新しい名前で作る(上書きしない)
node tools/shot.mjs campfire    # 1シーンを撮影
node tools/perf.mjs campfire    # GPU時間を測定
\`\`\`
検証用の道具は \`tools/verify/\`、結果は [docs/VERIFY.md](docs/VERIFY.md)。シーンの作り方は [docs/CONTRACT.md](docs/CONTRACT.md) と [docs/ENGINE-NOTES.md](docs/ENGINE-NOTES.md)。

## 構成の要点
- 表示用canvasは1枚だけ。CanvasとWebGLを重ねないので、WebGL層が下の絵を隠す事故が起きません。Canvasで描いた絵はテクスチャとしてシェーダーに渡します。
- Three.js 0.188.0(MIT)を固定して同梱。CDNは使いません。圏外の車内でも、file:// でも動かすためです。
- 重い光の計算は事前に済ませて絵にし、水・炎・霧・光・生き物だけを毎フレーム動かします。このためカメラ位置は固定です。
- 画質は高(1080p)/中(900p)/低(720p)の3段階。処理が重いと自動で下がります。
- 構図は常に16:9。ほかの画面比では中央を基準に切り取ります。
- WebGLが使えないときは、完成シーンの静止画にCanvas 2Dの動きを重ねて表示します。
- UIの判断と根拠は [docs/HIG.md](docs/HIG.md)。

## Three.js 判定表 (全面3D ${n('3d')} / ハイブリッド ${n('hybrid')} / Canvas維持 ${n('canvas')})
| シーン | 判定 | 理由 |
|---|---|---|
${S.map(s=>`| ${s.name} | ${K[s.kind]} | ${s.why.replace(/\|/g,'／')} |`).join('\n')}

## 素材の出典
Three.js — MIT License, Copyright three.js authors.

| シーン | 素材 | 出典 | ライセンス |
|---|---|---|---|
${S.flatMap(s=>s.cr.map(c=>`| ${s.name} | ${c[0]} | ${c[3]?`[${c[1]}](${c[3]})`:c[1]} | ${c[2]} |`)).join('\n')}

NASAの素材の利用は、NASAによる推奨や提携を意味しません。
`);console.log(order.length,'scenes; without credits:',S.filter(s=>!s.cr.length).map(s=>s.id).join(' ')||'none');
