# Calm Mode

車載15インチ16:9向けの、眺めるためのアンビエント表示。全24シーン。Chromeで単一HTMLを開くだけで動き、通信は不要です。

## 使い方
```
npm ci
node tools/build.mjs            # dist/calm-mode-v<N>-<日付>.html を新しい名前で作る(上書きしない)
node tools/shot.mjs campfire    # 1シーンを撮影
node tools/perf.mjs campfire    # GPU時間を測定
```
検証用の道具は `tools/verify/`、結果は [docs/VERIFY.md](docs/VERIFY.md)。シーンの作り方は [docs/CONTRACT.md](docs/CONTRACT.md) と [docs/ENGINE-NOTES.md](docs/ENGINE-NOTES.md)。

## 構成の要点
- 表示用canvasは1枚だけ。CanvasとWebGLを重ねないので、WebGL層が下の絵を隠す事故が起きません。Canvasで描いた絵はテクスチャとしてシェーダーに渡します。
- Three.js 0.188.0(MIT)を固定して同梱。CDNは使いません。圏外の車内でも、file:// でも動かすためです。
- 重い光の計算は事前に済ませて絵にし、水・炎・霧・光・生き物だけを毎フレーム動かします。このためカメラ位置は固定です。
- 画質は高(1080p)/中(900p)/低(720p)の3段階。処理が重いと自動で下がります。
- 構図は常に16:9。ほかの画面比では中央を基準に切り取ります。
- WebGLが使えないときは、完成シーンの静止画にCanvas 2Dの動きを重ねて表示します。
- UIの判断と根拠は [docs/HIG.md](docs/HIG.md)。

## Three.js 判定表 (全面3D 7 / ハイブリッド 17 / Canvas維持 0)
| シーン | 判定 | 理由 |
|---|---|---|
| 焚き火 | 全面3D | 炎、光、影はたがいに影響し合うため、2Dの絵では本物らしくなりません。薪や石は立体モデルから光の計算をすませておき、炎は流体の計算で毎フレーム動かします。 |
| 雨の森 | ハイブリッド | 森と霧は写真のような絵の層を重ね、ガラスの雨粒は1粒ずつ計算して背景を屈折させる方が、全部を3Dにするより本物に近いため。 |
| 海辺の夕景 | 全面3D | 波の起伏、砕ける波、太陽の映り込みは立体と光の計算でこそ本物らしく動くため。空は実写素材を使う。 |
| オーロラ | 全面3D | オーロラは空に立つ薄い光の幕です。3D空間の幕として計算すると、ひだの重なりや縦の光の筋が自然に出ます。 |
| 雪の静寂 | ハイブリッド | 木と雪原は事前に精密に計算した絵が最もきれいで、降る雪・雲・月明かり・キツネはその場で描くほうが自然なため。 |
| 清流と滝 | ハイブリッド | 実在の渓流の写真素材(CC0)が最も本物らしいため、写真を土台に、水だけをWebGLで動かす。流れの向きと速さは、岩や丸太を障害物とした流体計算で事前に求めたものを使う。 |
| 都会の夜景 | ハイブリッド | 建物は光の反射まで事前に計算した絵が最も写真に近く、車と電車だけを同じ遠近の3Dで走らせると、軽くて本物らしくなるため。 |
| 夜カフェの窓辺 | ハイブリッド | 手前の木のカウンターとカップは事前に光を正確に計算した絵の方が写真に近く、外のぼけた光・雨粒・湯気だけをその場で動かすのが最も自然なため。 |
| ベイエリア夜景 | ハイブリッド | 橋と街は光まで事前に計算した絵が写真に最も近く、観覧車・船・水面は動きが命なので、同じ遠近の3Dとシェーダーでその場で描くため。 |
| 水族館 | 全面3D | 魚の群れの奥行き、水面から差す光の筋、揺れる光の網は、立体と光の計算で作るほうが絵を動かすより本物らしく見えるため。 |
| 宇宙から見た地球 | 全面3D | 地球の丸み、昼と夜の境目、雲の影、海の照り返しは、球の上で光を計算しないと正しく見えません。NASAの公開画像を使い、3Dの球として描いています。 |
| サバンナの夕日 | ハイブリッド | 草原は実写素材、木と動物は逆光のシルエットが主役なので、3D模型にせず、光・砂ぼこり・風だけをシェーダーで動かす方が写真に近い。 |
| フィヨルド | ハイブリッド | 実際の標高データから作った山と、水面に映る逆さの景色は前もって精密に立体計算し、アプリでは霧・水・空だけを毎フレーム動かします。重い計算を車側でしないので、写真に近い絵を軽く表示できます。 |
| サハラの夜 | 全面3D | 砂丘は起伏と月明かりの影で見え方が決まります。3Dの地形として光を計算し、流れる砂も3D空間で動かしています。 |
| サントリーニの夕暮れ | ハイブリッド | 白い家並みは立体モデルを光ごとに分けて焼き込み、空・海・太陽・灯りはその場で計算すると、写真に近い陰影と動きを両立できるため。 |
| 京都の竹林 | ハイブリッド | 竹・落ち葉・苔石は本物の立体として光を計算して焼き込み、木漏れ日・光の筋・霧・揺れはシェーダーで動かすと、奥行きと素材感が最も自然になるため。 |
| ヴェネツィアの運河 | ハイブリッド | 建物・橋・ゴンドラは立体で作って夕暮れと灯りの光を計算し、水面だけをシェーダーで動かすと、水に映った本物の鏡像が波で崩れる様子まで出せるため。 |
| アルプス鉄道 | ハイブリッド | 山・草原・石橋は、実際の標高データと立体モデルから前もって精密に計算した絵を使います。赤い列車だけは本物の3Dモデルとして毎フレーム描き、橋や木の後ろを正しく通ります。日なたと日かげを別々に持つので、日差しや雲の影をあとから動かせます。 |
| ラベンダー畑 | ハイブリッド | 茎と花穂まで作ったラベンダーの株を数万本並べた立体模型を、前もって日なたと日かげに分けて精密に計算しています。アプリでは風・雲の影・光の色だけを毎フレーム動かすので、写真に近い絵を軽く表示できます。 |
| 棚田 | ハイブリッド | 谷の地形を等高線どおりに切った棚田、数十万株の稲、あぜの草、ヤシ、森と山を立体で前もって精密に計算しています。アプリでは水面の映り込み・霧・風・雲の影だけを毎フレーム動かすので、写真に近い絵を軽く表示できます。 |
| アイスランド黒砂浜 | 全面3D | 砕ける波、濡れた砂の映り込み、しぶきは奥行きのある動きなので3Dで計算した。柱状節理の崖は時間のかかる計算を先に済ませて絵にし、距離の情報をつけて重ねた。 |
| エジプト砂漠 | ハイブリッド | ピラミッドと砂丘は立体の光と影が命なので3D計算で正確に描いて焼き込み、再生中は光・砂・空気だけを動かして車載でも軽くした。 |
| モンゴル草原 | ハイブリッド | 積雲は実写の空がいちばん本物らしいので写真を使い、地形とゲルは立体計算で描いて焼き込んだ。距離の情報を使い、雲の影と風の波を実際の地面に沿って動かしている。 |
| 熱帯雨林 | ハイブリッド | 植物はすべて立体の葉として光の透けまで計算して焼き込み、手前の大きな葉・霧・光の筋・しずくは別々に動かすと、密林の奥行きと生気が出るため。 |

## 素材の出典
Three.js — MIT License, Copyright three.js authors.

| シーン | 素材 | 出典 | ライセンス |
|---|---|---|---|
| 焚き火 | 樹皮・木目・地面の写真素材 (pine_bark, rough_wood, burned_ground_01, forest_leaves_03) | [Poly Haven](https://polyhaven.com/textures) | CC0 |
| 焚き火 | 石・枝・シダ・若木の3Dスキャン (stone_01, rock_07, rock_09, namaqualand_boulder_03/05, moon_rock_01, bark_debris_01, dry_branches_medium_01, fern_02, fir_sapling) | [Poly Haven](https://polyhaven.com/models) | CC0 |
| 焚き火 | 薪・残り火・猫・炎 | 自作 (3Dモデルの事前レンダリングと実時間の流体計算) | Original |
| 雨の森 | Fir Tree 01 (rendered to the forest layers) | [Poly Haven](https://polyhaven.com/a/fir_tree_01) | CC0 |
| 海辺の夕景 | 夕焼け空 The Sky Is On Fire (Greg Zaal) | [Poly Haven](https://polyhaven.com/a/the_sky_is_on_fire) | CC0 |
| 海辺の夕景 | 砂 Damp Beach Sand | [Poly Haven](https://polyhaven.com/a/damp_beach_sand) | CC0 |
| オーロラ | 雪山の地形 (アラスカ山脈の標高データ, 3D Elevation Program) | [U.S. Geological Survey](https://www.usgs.gov/3d-elevation-program) | Public domain |
| オーロラ | 星の位置・明るさ (Deep Star Maps 2020: hiptyc_2020_8k_gal) | [NASA/Goddard Space Flight Center Scientific Visualization Studio](https://svs.gsfc.nasa.gov/4851) | Public domain (NASA) |
| オーロラ | 針葉樹の3Dスキャン (fir_sapling) | [Poly Haven](https://polyhaven.com/a/fir_sapling) | CC0 |
| 雪の静寂 | モミの木 Fir Sapling Medium / Fir Tree 01 | [Poly Haven](https://polyhaven.com/a/fir_sapling_medium) | CC0 |
| 雪の静寂 | 雪面 Snow 02 | [Poly Haven](https://polyhaven.com/a/snow_02) | CC0 |
| 清流と滝 | 渓流の360度写真 Monbachtal Riverbank (Andreas Mischok) | [Poly Haven](https://polyhaven.com/a/monbachtal_riverbank) | CC0 |
| 都会の夜景 | 街の絵、車、電車 | 自作 (Calm Mode のために計算で作成) | Original (自作) |
| 都会の夜景 | 壁・屋上の写真素材 (concrete_wall_008, concrete_slab_wall, red_brick_03, brown_brick_02, granite_tile, exterior_wall_cladding, tarred_gravel, bitumen) | [Poly Haven](https://polyhaven.com/textures) | CC0 |
| 夜カフェの窓辺 | Dark Wood texture (counter, rendered) | [Poly Haven](https://polyhaven.com/a/dark_wood) | CC0 |
| ベイエリア夜景 | 橋と港と街の絵、観覧車、船 | 自作 (Calm Mode のために計算で作成) | Original (自作) |
| ベイエリア夜景 | 壁の写真素材 (concrete_wall_008, concrete_slab_wall, red_brick_03, brown_brick_02, granite_tile, exterior_wall_cladding) | [Poly Haven](https://polyhaven.com/textures) | CC0 |
| 水族館 | 岩の3Dモデル Boulder 01 | [Poly Haven](https://polyhaven.com/a/boulder_01) | CC0 |
| 水族館 | 岩の3Dモデル Coast Rocks 05 | [Poly Haven](https://polyhaven.com/a/coast_rocks_05) | CC0 |
| 水族館 | 岩の3Dモデル Namaqualand Boulder 02 | [Poly Haven](https://polyhaven.com/a/namaqualand_boulder_02) | CC0 |
| 水族館 | 岩の3Dモデル Namaqualand Boulder 04 | [Poly Haven](https://polyhaven.com/a/namaqualand_boulder_04) | CC0 |
| 水族館 | 砂地 Coral Ground 02 | [Poly Haven](https://polyhaven.com/a/coral_ground_02) | CC0 |
| 宇宙から見た地球 | 地球の昼の地図 (Blue Marble Next Generation, 2004年5月) | [NASA Visible Earth / Earth Observatory](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/may/world.topo.bathy.200405.3x21600x10800.jpg) | Public domain (NASA) |
| 宇宙から見た地球 | 夜の都市光 (Black Marble 2016) | [NASA Earth Observatory](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg) | Public domain (NASA) |
| 宇宙から見た地球 | 雲 (Suomi NPP VIIRS 2023-04-27/28 の画像から雲だけを抽出) | [NASA EOSDIS GIBS](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi (layer VIIRS_SNPP_CorrectedReflectance_TrueColor)) | Public domain (NASA) |
| 宇宙から見た地球 | 宇宙飛行士 | 自作モデルを事前レンダリング | Original |
| サバンナの夕日 | 草原の写真 (Plains Sunset HDRI, Greg Zaal) | [Poly Haven](https://polyhaven.com/a/plains_sunset) | CC0 |
| サバンナの夕日 | キリンのシルエット (Giraffa, An Ignorant Atheist / Jody Taylor) | [PhyloPic](https://www.phylopic.org/images/bbce74cf-4df3-4b7d-8b1d-f5b24dd3264a) | CC0 1.0 |
| サバンナの夕日 | キリンのシルエット (Giraffa, Steven Traver) | [PhyloPic](https://www.phylopic.org/images/a0b3548c-3757-48e5-8b3f-5c42d212a4a8) | CC0 1.0 |
| サバンナの夕日 | ゾウのシルエット (Loxodonta africana africana, Steven Traver) | [PhyloPic](https://www.phylopic.org/images/62398ac0-f0c3-48f8-8455-53512a05fbc4) | CC0 1.0 |
| サバンナの夕日 | ゾウのシルエット (Loxodonta africana, Margot Michaud) | [PhyloPic](https://www.phylopic.org/images/2a070808-0874-409d-81c0-d0c1995e54bb) | CC0 1.0 |
| サバンナの夕日 | ゾウのシルエット (Loxodonta, An Ignorant Atheist / Jody Taylor) | [PhyloPic](https://www.phylopic.org/images/47a8b95c-4981-4873-a87a-c51e99f34f63) | CC0 1.0 |
| フィヨルド | 標高データ (3D Elevation Program) | [U.S. Geological Survey](https://www.usgs.gov/3d-elevation-program) | Public Domain |
| フィヨルド | 空 (belfast_sunset_puresky) | [Poly Haven](https://polyhaven.com/a/belfast_sunset_puresky) | CC0 |
| サハラの夜 | 天の川と星の位置・明るさ (Deep Star Maps 2020: milkyway_2020_8k_gal, hiptyc_2020_8k_gal) | [NASA/Goddard Space Flight Center Scientific Visualization Studio. Gaia DR2: ESA/Gaia/DPAC](https://svs.gsfc.nasa.gov/4851) | Public domain (NASA) |
| サハラの夜 | 砂の写真素材 (sand_01) | [Poly Haven](https://polyhaven.com/a/sand_01) | CC0 |
| サハラの夜 | 砂丘の地形 | 自作 (3D地形の事前レンダリング) | Original |
| サントリーニの夕暮れ | Texture: White Plaster Rough 01 | [Poly Haven](https://polyhaven.com/a/white_plaster_rough_01) | CC0 |
| サントリーニの夕暮れ | Texture: Cliff Side | [Poly Haven](https://polyhaven.com/a/cliff_side) | CC0 |
| サントリーニの夕暮れ | Texture: Rock Face 03 | [Poly Haven](https://polyhaven.com/a/rock_face_03) | CC0 |
| サントリーニの夕暮れ | Texture: Stone Floor | [Poly Haven](https://polyhaven.com/a/stone_floor) | CC0 |
| サントリーニの夕暮れ | Texture: Wood Planks Grey | [Poly Haven](https://polyhaven.com/a/wood_planks_grey) | CC0 |
| 京都の竹林 | Texture: forest_leaves_03 | [Poly Haven](https://polyhaven.com/a/forest_leaves_03) | CC0 |
| 京都の竹林 | Texture: brown_mud_leaves_01 | [Poly Haven](https://polyhaven.com/a/brown_mud_leaves_01) | CC0 |
| 京都の竹林 | Texture: dry_decay_leaves | [Poly Haven](https://polyhaven.com/a/dry_decay_leaves) | CC0 |
| 京都の竹林 | Texture: rock_pitted_mossy | [Poly Haven](https://polyhaven.com/a/rock_pitted_mossy) | CC0 |
| 京都の竹林 | Model: fern_02 | [Poly Haven](https://polyhaven.com/a/fern_02) | CC0 |
| 京都の竹林 | Model: moss_01 | [Poly Haven](https://polyhaven.com/a/moss_01) | CC0 |
| 京都の竹林 | Model: rock_moss_set_01 | [Poly Haven](https://polyhaven.com/a/rock_moss_set_01) | CC0 |
| 京都の竹林 | Model: rock_moss_set_02 | [Poly Haven](https://polyhaven.com/a/rock_moss_set_02) | CC0 |
| ヴェネツィアの運河 | Texture: plastered_wall | [Poly Haven](https://polyhaven.com/a/plastered_wall) | CC0 |
| ヴェネツィアの運河 | Texture: plastered_wall_04 | [Poly Haven](https://polyhaven.com/a/plastered_wall_04) | CC0 |
| ヴェネツィアの運河 | Texture: worn_plaster_wall | [Poly Haven](https://polyhaven.com/a/worn_plaster_wall) | CC0 |
| ヴェネツィアの運河 | Texture: red_plaster_weathered | [Poly Haven](https://polyhaven.com/a/red_plaster_weathered) | CC0 |
| ヴェネツィアの運河 | Texture: yellow_plaster | [Poly Haven](https://polyhaven.com/a/yellow_plaster) | CC0 |
| ヴェネツィアの運河 | Texture: worn_brick_wall | [Poly Haven](https://polyhaven.com/a/worn_brick_wall) | CC0 |
| ヴェネツィアの運河 | Texture: white_sandstone_blocks_02 | [Poly Haven](https://polyhaven.com/a/white_sandstone_blocks_02) | CC0 |
| ヴェネツィアの運河 | Texture: clay_roof_tiles_02 | [Poly Haven](https://polyhaven.com/a/clay_roof_tiles_02) | CC0 |
| ヴェネツィアの運河 | Texture: wood_shutter | [Poly Haven](https://polyhaven.com/a/wood_shutter) | CC0 |
| ヴェネツィアの運河 | Texture: wood_peeling_paint_weathered | [Poly Haven](https://polyhaven.com/a/wood_peeling_paint_weathered) | CC0 |
| アルプス鉄道 | 標高データ (3D Elevation Program) | [U.S. Geological Survey](https://www.usgs.gov/3d-elevation-program) | Public Domain |
| アルプス鉄道 | 空 (kloofendal_48d_partly_cloudy_puresky) | [Poly Haven](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | CC0 |
| アルプス鉄道 | 木 (fir_sapling_medium) | [Poly Haven](https://polyhaven.com/a/fir_sapling_medium) | CC0 |
| アルプス鉄道 | 草 (grass_medium_01) | [Poly Haven](https://polyhaven.com/a/grass_medium_01) | CC0 |
| ラベンダー畑 | 空 (wasteland_clouds_puresky) | [Poly Haven](https://polyhaven.com/a/wasteland_clouds_puresky) | CC0 |
| ラベンダー畑 | 木 (island_tree_01) | [Poly Haven](https://polyhaven.com/a/island_tree_01) | CC0 |
| ラベンダー畑 | 草 (grass_medium_01) | [Poly Haven](https://polyhaven.com/a/grass_medium_01) | CC0 |
| ラベンダー畑 | 遠くの丘の標高データ (3D Elevation Program) | [U.S. Geological Survey](https://www.usgs.gov/3d-elevation-program) | Public Domain |
| 棚田 | 空 (citrus_orchard_puresky) | [Poly Haven](https://polyhaven.com/a/citrus_orchard_puresky) | CC0 |
| アイスランド黒砂浜 | 曇り空 (Kloofendal Overcast HDRI, Greg Zaal) | [Poly Haven](https://polyhaven.com/a/kloofendal_overcast) | CC0 |
| アイスランド黒砂浜 | 岩の質感と形: rock_face_03 | [Poly Haven](https://polyhaven.com/a/rock_face_03) | CC0 |
| アイスランド黒砂浜 | 岩の質感と形: rock_face_02 | [Poly Haven](https://polyhaven.com/a/rock_face_02) | CC0 |
| アイスランド黒砂浜 | 岩の質感と形: cliff_side | [Poly Haven](https://polyhaven.com/a/cliff_side) | CC0 |
| アイスランド黒砂浜 | 岩の質感と形: namaqualand_cliff_01 | [Poly Haven](https://polyhaven.com/a/namaqualand_cliff_01) | CC0 |
| アイスランド黒砂浜 | 岩の質感と形: namaqualand_cliff_02 | [Poly Haven](https://polyhaven.com/a/namaqualand_cliff_02) | CC0 |
| アイスランド黒砂浜 | 岩の質感と形: namaqualand_boulder_03 | [Poly Haven](https://polyhaven.com/a/namaqualand_boulder_03) | CC0 |
| アイスランド黒砂浜 | 岩の質感と形: namaqualand_boulder_04 | [Poly Haven](https://polyhaven.com/a/namaqualand_boulder_04) | CC0 |
| アイスランド黒砂浜 | 岩の質感と形: namaqualand_boulder_05 | [Poly Haven](https://polyhaven.com/a/namaqualand_boulder_05) | CC0 |
| アイスランド黒砂浜 | 岩の質感と形: coast_rocks_05 | [Poly Haven](https://polyhaven.com/a/coast_rocks_05) | CC0 |
| エジプト砂漠 | ラクダのシルエット (Camelus dromedarius, Katy Lawler) | [PhyloPic](https://www.phylopic.org/images/93c5e5b0-6606-4e10-97e8-699156c57042) | CC0 1.0 |
| モンゴル草原 | 積雲の空 (Rosendal Plains 2 HDRI, Greg Zaal) | [Poly Haven](https://polyhaven.com/a/rosendal_plains_2) | CC0 |
| モンゴル草原 | 草の質感 (Horn-Koppe Spring HDRI) | [Poly Haven](https://polyhaven.com/a/horn-koppe_spring) | CC0 |
| モンゴル草原 | 馬のシルエット (Equus ferus przewalskii, Andy Wilson) | [PhyloPic](https://www.phylopic.org/images/9f550f9e-b8df-43c4-9f00-396548507424) | CC0 1.0 |
| 熱帯雨林 | Texture: bark_willow_02 | [Poly Haven](https://polyhaven.com/a/bark_willow_02) | CC0 |
| 熱帯雨林 | Texture: chinese_cedar_bark | [Poly Haven](https://polyhaven.com/a/chinese_cedar_bark) | CC0 |
| 熱帯雨林 | Texture: forest_leaves_02 | [Poly Haven](https://polyhaven.com/a/forest_leaves_02) | CC0 |
| 熱帯雨林 | Model: calathea_orbifolia_01 | [Poly Haven](https://polyhaven.com/a/calathea_orbifolia_01) | CC0 |
| 熱帯雨林 | Model: anthurium_botany_01 | [Poly Haven](https://polyhaven.com/a/anthurium_botany_01) | CC0 |
| 熱帯雨林 | Model: fern_02 | [Poly Haven](https://polyhaven.com/a/fern_02) | CC0 |
| 熱帯雨林 | Model: pachira_aquatica_01 | [Poly Haven](https://polyhaven.com/a/pachira_aquatica_01) | CC0 |
| 熱帯雨林 | Model: rock_moss_set_01 | [Poly Haven](https://polyhaven.com/a/rock_moss_set_01) | CC0 |

NASAの素材の利用は、NASAによる推奨や提携を意味しません。
