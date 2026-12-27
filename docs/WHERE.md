# どこを直すか(読むファイルを最小にするための索引)
シーン1つの修正は `src/scenes/<id>.js` と `src/scenes/<id>/` だけ読めば足ります。`bake/` `offline/` `make.mjs` は事前レンダリング用で、絵を作り直すときだけ読みます。

| 直したいこと | 読むファイル |
|---|---|
| ドック・ボタン・スライダー | src/ui/index.js, strip.js, slider.js, style.css |
| 時計 / 全画面・WakeLock / 設定の保存 | src/ui/clock.js / fullscreen.js / settings.js |
| オープニング | src/ui/opening.js |
| 切替・フェード・画質段階 | src/core/engine.js |
| レアと雷の間隔 | src/core/rare.js |
| 音の部品 | src/core/audio.js |
| 色味・光のにじみ | src/core/post.js |
| WebGLなしの表示 | src/core/fallback.js, src/scenes/shared/levels.js |

## 共有部品 src/scenes/shared/
| ファイル | 中身 | 使うシーン |
|---|---|---|
| terrain.js | 地形・空・風のノイズ | fjord, alps, provence, bali |
| critter.js | 動物の関節の動き | savanna, egypt, mongolia |
| stars.js | 実際の星の配置 | aurora, sahara |
| sheet.js | コマ画像の読み込み | campfire, space |
| glass.js | 雨粒のガラス | rainforestglass, cafe |
| levels.js | スライダー両端の静止画(WebGLなし用) | 9シーン |
| soft.js | WebGLなし用のぼかし描画 | 5シーン |

APIは [CONTRACT.md](CONTRACT.md)、実装の注意点は [ENGINE-NOTES.md](ENGINE-NOTES.md)。
