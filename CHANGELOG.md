## [1.38.1](https://github.com/uchi-stock/opinion-map/compare/v1.38.0...v1.38.1) (2027-01-02)


### Performance Improvements

* **frontend:** Bootstrapを使っているクラスの規則だけに絞る ([#303](https://github.com/uchi-stock/opinion-map/issues/303)) ([1247b33](https://github.com/uchi-stock/opinion-map/commit/1247b33447556d856364507a6bcbf41f16a1fd27))

# [1.38.0](https://github.com/uchi-stock/opinion-map/compare/v1.37.1...v1.38.0) (2027-01-02)


### Features

* **admin:** イベントとテーマを1件取るAPIを足し、管理画面を切り替える ([73314ba](https://github.com/uchi-stock/opinion-map/commit/73314ba3104c752faaacdef123e46d9b72a7b311))

## [1.37.1](https://github.com/uchi-stock/opinion-map/compare/v1.37.0...v1.37.1) (2027-01-02)


### Bug Fixes

* **deps:** update dependency @fontsource/m-plus-rounded-1c to v6 ([c74af31](https://github.com/uchi-stock/opinion-map/commit/c74af3169a9e0b1c99929f4387ec73dfaf37050c))

# [1.37.0](https://github.com/uchi-stock/opinion-map/compare/v1.36.5...v1.37.0) (2027-01-02)


### Features

* **monitoring:** 締め切りの自動分析と付箋の候補の失敗、定期実行の停止を監視に出す ([80389ab](https://github.com/uchi-stock/opinion-map/commit/80389ab5459b0dee84e024a6d87c87d1135ac586))

## [1.36.5](https://github.com/uchi-stock/opinion-map/compare/v1.36.4...v1.36.5) (2027-01-02)


### Bug Fixes

* **kouchou:** 分析用のPythonを3.12に戻し、自動更新を固定する ([#259](https://github.com/uchi-stock/opinion-map/issues/259)) ([453700c](https://github.com/uchi-stock/opinion-map/commit/453700c6cc8e745d82a7b5864ee9a0bbbe066dae))

## [1.36.4](https://github.com/uchi-stock/opinion-map/compare/v1.36.3...v1.36.4) (2027-01-02)


### Performance Improvements

* **frontend:** フォントのCSSを最初のCSSから分け、後から読む ([#287](https://github.com/uchi-stock/opinion-map/issues/287)) ([c61395e](https://github.com/uchi-stock/opinion-map/commit/c61395e97b4c423e7cba883246e02c36aa7719fd)), closes [#214](https://github.com/uchi-stock/opinion-map/issues/214)

## [1.36.3](https://github.com/uchi-stock/opinion-map/compare/v1.36.2...v1.36.3) (2027-01-02)


### Bug Fixes

* **admin:** 管理者の画面の残り時間を、サーバーの時刻で出す ([#281](https://github.com/uchi-stock/opinion-map/issues/281)) ([812003f](https://github.com/uchi-stock/opinion-map/commit/812003f67e2ceb44749b8cc8bbbce2474cbcb6d7)), closes [#216](https://github.com/uchi-stock/opinion-map/issues/216)

## [1.36.2](https://github.com/uchi-stock/opinion-map/compare/v1.36.1...v1.36.2) (2027-01-02)


### Performance Improvements

* **api:** 大きい応答をgzipで返し、意見が多いときのボードの表示を計測する ([#280](https://github.com/uchi-stock/opinion-map/issues/280)) ([9e177bd](https://github.com/uchi-stock/opinion-map/commit/9e177bd657017ba5832ea9a6b282522a848ee1c6)), closes [#215](https://github.com/uchi-stock/opinion-map/issues/215)

## [1.36.1](https://github.com/uchi-stock/opinion-map/compare/v1.36.0...v1.36.1) (2027-01-02)


### Performance Improvements

* **api:** 締め切りの定期処理に、締め切りの順に引ける索引を作る ([#276](https://github.com/uchi-stock/opinion-map/issues/276)) ([a135fca](https://github.com/uchi-stock/opinion-map/commit/a135fcac1faf320fee14a583c109e1582d5fda68))

# [1.36.0](https://github.com/uchi-stock/opinion-map/compare/v1.35.1...v1.36.0) (2026-12-31)


### Features

* **transcript:** 付箋の候補を作るAPIに、端末ごと・テーマごとの上限を足す ([577c82f](https://github.com/uchi-stock/opinion-map/commit/577c82f42ebb34dea7ede60f9a4d574872ba7c07))

## [1.35.1](https://github.com/uchi-stock/opinion-map/compare/v1.35.0...v1.35.1) (2026-12-31)


### Bug Fixes

* 画面と文書の役割の呼び方を「管理者」にそろえる ([61c7516](https://github.com/uchi-stock/opinion-map/commit/61c7516b2281c7d740025b232707f9035ee1f544)), closes [#219](https://github.com/uchi-stock/opinion-map/issues/219)

# [1.35.0](https://github.com/uchi-stock/opinion-map/compare/v1.34.0...v1.35.0) (2026-12-31)


### Features

* 画面に Content-Security-Policy を Report-Only で付ける ([868166a](https://github.com/uchi-stock/opinion-map/commit/868166a9b7bf80bc8f72def408ce3480a29c2bc9))

# [1.34.0](https://github.com/uchi-stock/opinion-map/compare/v1.33.1...v1.34.0) (2026-12-24)


### Features

* 運営者がイベントを、属するデータごと削除できるようにする ([#241](https://github.com/uchi-stock/opinion-map/issues/241)) ([2dfad28](https://github.com/uchi-stock/opinion-map/commit/2dfad28914acf472b0300afa2008c8a0b15931f5))

## [1.33.1](https://github.com/uchi-stock/opinion-map/compare/v1.33.0...v1.33.1) (2026-12-24)


### Bug Fixes

* **session:** テーマの更新に版を持たせ、分析が二重に始まるのを防ぐ ([#235](https://github.com/uchi-stock/opinion-map/issues/235)) ([bbfaf85](https://github.com/uchi-stock/opinion-map/commit/bbfaf85bc7dbca1a528a4194c772333f09cafb44)), closes [#207](https://github.com/uchi-stock/opinion-map/issues/207)

# [1.33.0](https://github.com/uchi-stock/opinion-map/compare/v1.32.0...v1.33.0) (2026-12-24)


### Features

* **frontend:** 意見のボードを30秒ごとに読み直し、ほかの人の投稿を出す ([#232](https://github.com/uchi-stock/opinion-map/issues/232)) ([40b817a](https://github.com/uchi-stock/opinion-map/commit/40b817acd82cac98f9941aaafc10b6a3e1cf0c64))

# [1.32.0](https://github.com/uchi-stock/opinion-map/compare/v1.31.0...v1.32.0) (2026-11-03)


### Features

* 話した内容から付箋を作る(録音・文字起こし・AIで候補) ([#203](https://github.com/uchi-stock/opinion-map/issues/203)) ([9e056b0](https://github.com/uchi-stock/opinion-map/commit/9e056b07b593d438a27f11376e120a924197d50b)), closes [#185](https://github.com/uchi-stock/opinion-map/issues/185)

# [1.31.0](https://github.com/uchi-stock/opinion-map/compare/v1.30.0...v1.31.0) (2026-10-31)


### Features

* テーマに任意の制限時間を付け、時間が来たら締め切って分析する ([#183](https://github.com/uchi-stock/opinion-map/issues/183)) ([cf5c7fa](https://github.com/uchi-stock/opinion-map/commit/cf5c7fa799028e478ac3842f94a07385f0271b4b)), closes [#177](https://github.com/uchi-stock/opinion-map/issues/177)

# [1.30.0](https://github.com/uchi-stock/opinion-map/compare/v1.29.0...v1.30.0) (2026-10-31)


### Features

* テーマ選択後はボードを基本画面にする ([#179](https://github.com/uchi-stock/opinion-map/issues/179)) ([72954fb](https://github.com/uchi-stock/opinion-map/commit/72954fb97e397fbb3adb396de02c1e5105da3c70)), closes [#175](https://github.com/uchi-stock/opinion-map/issues/175)

# [1.29.0](https://github.com/uchi-stock/opinion-map/compare/v1.28.0...v1.29.0) (2026-10-31)


### Features

* merge the open-theme radio, the theme list and the links into one list ([#174](https://github.com/uchi-stock/opinion-map/issues/174)) ([2cf02fe](https://github.com/uchi-stock/opinion-map/commit/2cf02fe69fcbee1a4080b14ad9856850f6b48d0a)), closes [#173](https://github.com/uchi-stock/opinion-map/issues/173)

# [1.28.0](https://github.com/uchi-stock/opinion-map/compare/v1.27.1...v1.28.0) (2026-10-31)


### Features

* show buttons as a single emoji for a cleaner app-like UI ([#171](https://github.com/uchi-stock/opinion-map/issues/171)) ([9b95163](https://github.com/uchi-stock/opinion-map/commit/9b95163f0dae7102fe430f78c21f5ff7b4fee7d2)), closes [#170](https://github.com/uchi-stock/opinion-map/issues/170)

## [1.27.1](https://github.com/uchi-stock/opinion-map/compare/v1.27.0...v1.27.1) (2026-10-31)


### Bug Fixes

* fetch the submodule when building the demo for GitHub Pages ([#168](https://github.com/uchi-stock/opinion-map/issues/168)) ([c26a3cc](https://github.com/uchi-stock/opinion-map/commit/c26a3ccaf192701fe3393479898e64fd30ced375)), closes [#131](https://github.com/uchi-stock/opinion-map/issues/131) [#167](https://github.com/uchi-stock/opinion-map/issues/167)

# [1.27.0](https://github.com/uchi-stock/opinion-map/compare/v1.26.0...v1.27.0) (2026-10-31)


### Features

* list public events on the top page without an invitation ([#165](https://github.com/uchi-stock/opinion-map/issues/165)) ([589f5ca](https://github.com/uchi-stock/opinion-map/commit/589f5ca0622736161316365a50d9e2405df651b1)), closes [#164](https://github.com/uchi-stock/opinion-map/issues/164)

# [1.26.0](https://github.com/uchi-stock/opinion-map/compare/v1.25.0...v1.26.0) (2026-10-31)


### Features

* show the logged-in account icon at the top right of admin screens ([#162](https://github.com/uchi-stock/opinion-map/issues/162)) ([b16c582](https://github.com/uchi-stock/opinion-map/commit/b16c5821c1d7ffbc7088ce6e96cf14f40ff5c49e)), closes [#161](https://github.com/uchi-stock/opinion-map/issues/161)

# [1.25.0](https://github.com/uchi-stock/opinion-map/compare/v1.24.0...v1.25.0) (2026-10-31)


### Features

* split the admin theme page and remove dead ends for participants ([#156](https://github.com/uchi-stock/opinion-map/issues/156)) ([8846c1d](https://github.com/uchi-stock/opinion-map/commit/8846c1d00b018588d7c0ba31cc0dc6a033a8326a)), closes [#153](https://github.com/uchi-stock/opinion-map/issues/153)

# [1.24.0](https://github.com/uchi-stock/opinion-map/compare/v1.23.0...v1.24.0) (2026-10-31)


### Features

* split the heavy admin screens into single-purpose screens ([#154](https://github.com/uchi-stock/opinion-map/issues/154)) ([e335fde](https://github.com/uchi-stock/opinion-map/commit/e335fde92f9b53a61f3ddd7ed9aa284a269de675)), closes [#153](https://github.com/uchi-stock/opinion-map/issues/153)

# [1.23.0](https://github.com/uchi-stock/opinion-map/compare/v1.22.0...v1.23.0) (2026-10-31)


### Features

* show opinions and the board first on the admin theme page ([#151](https://github.com/uchi-stock/opinion-map/issues/151)) ([a2edf3e](https://github.com/uchi-stock/opinion-map/commit/a2edf3e5d84ddd4496202bd9089349ac517ca952)), closes [#149](https://github.com/uchi-stock/opinion-map/issues/149)

# [1.22.0](https://github.com/uchi-stock/opinion-map/compare/v1.21.0...v1.22.0) (2026-10-31)


### Features

* unify the wording to "theme" and drop the per-theme URL copy and QR ([#148](https://github.com/uchi-stock/opinion-map/issues/148)) ([af217c5](https://github.com/uchi-stock/opinion-map/commit/af217c52fa411e9123129fa46f78b768255184ee)), closes [#147](https://github.com/uchi-stock/opinion-map/issues/147)

# [1.21.0](https://github.com/uchi-stock/opinion-map/compare/v1.20.0...v1.21.0) (2026-10-31)


### Features

* make the admin event page compact by moving forms to their own screens ([#145](https://github.com/uchi-stock/opinion-map/issues/145)) ([6350d7b](https://github.com/uchi-stock/opinion-map/commit/6350d7b050878fe8548679ae4fdb87801bea9614)), closes [#143](https://github.com/uchi-stock/opinion-map/issues/143)

# [1.20.0](https://github.com/uchi-stock/opinion-map/compare/v1.19.0...v1.20.0) (2026-10-31)


### Features

* show account icons on the event list and in an account menu ([#142](https://github.com/uchi-stock/opinion-map/issues/142)) ([0d709f3](https://github.com/uchi-stock/opinion-map/commit/0d709f3ad547afd23fbd4721f014ba4517594a37)), closes [#140](https://github.com/uchi-stock/opinion-map/issues/140) [#141](https://github.com/uchi-stock/opinion-map/issues/141)

# [1.19.0](https://github.com/uchi-stock/opinion-map/compare/v1.18.0...v1.19.0) (2026-10-31)


### Features

* make the app installable as a PWA and prompt for reload on updates ([#138](https://github.com/uchi-stock/opinion-map/issues/138)) ([eabd6c7](https://github.com/uchi-stock/opinion-map/commit/eabd6c78f09fd76af52e0c2114d0b5c23e574d13)), closes [#134](https://github.com/uchi-stock/opinion-map/issues/134)

# [1.18.0](https://github.com/uchi-stock/opinion-map/compare/v1.17.0...v1.18.0) (2026-10-31)


### Features

* add a link back to the top page on every admin screen ([#136](https://github.com/uchi-stock/opinion-map/issues/136)) ([5257c07](https://github.com/uchi-stock/opinion-map/commit/5257c074af9d457f3e04d4d5dfdd6b259a3f02cb)), closes [#135](https://github.com/uchi-stock/opinion-map/issues/135)

# [1.17.0](https://github.com/uchi-stock/opinion-map/compare/v1.16.0...v1.17.0) (2026-10-31)


### Features

* choose the open theme with radio buttons and list all themes for participants ([#129](https://github.com/uchi-stock/opinion-map/issues/129)) ([a2ed2a9](https://github.com/uchi-stock/opinion-map/commit/a2ed2a91c0c12113b7052c9d6ce04670ed678c5d)), closes [#127](https://github.com/uchi-stock/opinion-map/issues/127)

# [1.16.0](https://github.com/uchi-stock/opinion-map/compare/v1.15.0...v1.16.0) (2026-10-31)


### Features

* apply the shared dev-standards Bootstrap theme ([#131](https://github.com/uchi-stock/opinion-map/issues/131)) ([107526d](https://github.com/uchi-stock/opinion-map/commit/107526d1ceecbe98824cc04ed5a228291f06c8f4)), closes [#130](https://github.com/uchi-stock/opinion-map/issues/130)

# [1.15.0](https://github.com/uchi-stock/opinion-map/compare/v1.14.0...v1.15.0) (2026-10-31)


### Features

* tell participants when an event has not started yet ([#125](https://github.com/uchi-stock/opinion-map/issues/125)) ([8a46a7a](https://github.com/uchi-stock/opinion-map/commit/8a46a7a5ebcfe5be7483495ee4dfb562b41348e2)), closes [#124](https://github.com/uchi-stock/opinion-map/issues/124)

# [1.14.0](https://github.com/uchi-stock/opinion-map/compare/v1.13.0...v1.14.0) (2026-10-31)


### Features

* auto-refresh participant themes and show a viewer estimate ([#118](https://github.com/uchi-stock/opinion-map/issues/118)) ([bb3e4bc](https://github.com/uchi-stock/opinion-map/commit/bb3e4bc1ee072771fe86c2240328f7148194531c))

# [1.13.0](https://github.com/uchi-stock/opinion-map/compare/v1.12.0...v1.13.0) (2026-10-31)


### Features

* split the analysis input into chunks to stay under the 400KB item limit ([#51](https://github.com/uchi-stock/opinion-map/issues/51)) ([#115](https://github.com/uchi-stock/opinion-map/issues/115)) ([cf9c739](https://github.com/uchi-stock/opinion-map/commit/cf9c73912c94011bc245a200a607476327961895))

# [1.12.0](https://github.com/uchi-stock/opinion-map/compare/v1.11.0...v1.12.0) (2026-10-31)


### Features

* add operational monitoring with alarms and client error reports ([#81](https://github.com/uchi-stock/opinion-map/issues/81)) ([#109](https://github.com/uchi-stock/opinion-map/issues/109)) ([ad885f2](https://github.com/uchi-stock/opinion-map/commit/ad885f25a3f51c89cc6b34c7601a2707a4eebcba))

# [1.11.0](https://github.com/uchi-stock/opinion-map/compare/v1.10.0...v1.11.0) (2026-10-31)


### Features

* cap AI usage per event per day ([#82](https://github.com/uchi-stock/opinion-map/issues/82)) ([#107](https://github.com/uchi-stock/opinion-map/issues/107)) ([52aead0](https://github.com/uchi-stock/opinion-map/commit/52aead0ffad2bc540f3ef01e8b9bd119fafd79b5))

# [1.10.0](https://github.com/uchi-stock/opinion-map/compare/v1.9.0...v1.10.0) (2026-10-31)


### Features

* import a draft of the notes from the AI summary ([#99](https://github.com/uchi-stock/opinion-map/issues/99)) ([#105](https://github.com/uchi-stock/opinion-map/issues/105)) ([fbad913](https://github.com/uchi-stock/opinion-map/commit/fbad913ee04f155feae4d69ed7d6b637b692bf4b))

# [1.9.0](https://github.com/uchi-stock/opinion-map/compare/v1.8.0...v1.9.0) (2026-10-31)


### Features

* separate the as-posted view from the summarized view ([#85](https://github.com/uchi-stock/opinion-map/issues/85)) ([#103](https://github.com/uchi-stock/opinion-map/issues/103)) ([90c56c0](https://github.com/uchi-stock/opinion-map/commit/90c56c034caadc44e174fa3fa7ac083278a5dcc2))

# [1.8.0](https://github.com/uchi-stock/opinion-map/compare/v1.7.0...v1.8.0) (2026-10-31)


### Features

* record and share the notes of each theme ([#90](https://github.com/uchi-stock/opinion-map/issues/90)) ([#100](https://github.com/uchi-stock/opinion-map/issues/100)) ([ed3af36](https://github.com/uchi-stock/opinion-map/commit/ed3af3617aa0368172f9740ca7cfc3d6943b00cb))

# [1.7.0](https://github.com/uchi-stock/opinion-map/compare/v1.6.0...v1.7.0) (2026-10-31)


### Features

* let participants propose topics and the facilitator approve them ([#94](https://github.com/uchi-stock/opinion-map/issues/94)) ([4ee43fd](https://github.com/uchi-stock/opinion-map/commit/4ee43fd3ee099c240a43a56ec2cadd94e6c85150)), closes [#89](https://github.com/uchi-stock/opinion-map/issues/89) [#84](https://github.com/uchi-stock/opinion-map/issues/84) [#88](https://github.com/uchi-stock/opinion-map/issues/88) [#88](https://github.com/uchi-stock/opinion-map/issues/88)

# [1.6.0](https://github.com/uchi-stock/opinion-map/compare/v1.5.0...v1.6.0) (2026-10-31)


### Features

* open several themes at once for OST ([#89](https://github.com/uchi-stock/opinion-map/issues/89)) ([#92](https://github.com/uchi-stock/opinion-map/issues/92)) ([1d873c0](https://github.com/uchi-stock/opinion-map/commit/1d873c0f6b42e0c79bd06563912629d4270d353b)), closes [#84](https://github.com/uchi-stock/opinion-map/issues/84)

# [1.5.0](https://github.com/uchi-stock/opinion-map/compare/v1.4.0...v1.5.0) (2026-10-31)


### Features

* one invite URL per event with a switchable current theme ([#84](https://github.com/uchi-stock/opinion-map/issues/84)) ([#86](https://github.com/uchi-stock/opinion-map/issues/86)) ([e4fda81](https://github.com/uchi-stock/opinion-map/commit/e4fda814ef12c066fd4f41db6ba36ac6218df75e))

# [1.4.0](https://github.com/uchi-stock/opinion-map/compare/v1.3.0...v1.4.0) (2026-10-31)


### Features

* **ci:** consolidate release and deploy into the CD pipeline and deploy automatically ([#73](https://github.com/uchi-stock/opinion-map/issues/73)) ([2f852ec](https://github.com/uchi-stock/opinion-map/commit/2f852ec986ddd2bddb72cba4935ee5c6fb657d0b)), closes [#72](https://github.com/uchi-stock/opinion-map/issues/72) [#72](https://github.com/uchi-stock/opinion-map/issues/72)

# [1.3.0](https://github.com/uchi-stock/opinion-map/compare/v1.2.0...v1.3.0) (2026-10-31)


### Features

* show a sample whiteboard on the top page ([#64](https://github.com/uchi-stock/opinion-map/issues/64)) ([#70](https://github.com/uchi-stock/opinion-map/issues/70)) ([1050701](https://github.com/uchi-stock/opinion-map/commit/1050701c2f74c6e7c843b52f9f89bfb306626452)), closes [#68](https://github.com/uchi-stock/opinion-map/issues/68)

# [1.2.0](https://github.com/uchi-stock/opinion-map/compare/v1.1.0...v1.2.0) (2026-10-31)


### Features

* add a sticky-note board view of opinions ([#54](https://github.com/uchi-stock/opinion-map/issues/54)) ([#68](https://github.com/uchi-stock/opinion-map/issues/68)) ([f5f6133](https://github.com/uchi-stock/opinion-map/commit/f5f61339a38e8874966d27c0d35c87c3234f45ad))

# [1.1.0](https://github.com/uchi-stock/opinion-map/compare/v1.0.0...v1.1.0) (2026-10-31)


### Features

* let participants react to opinions with a like ([#55](https://github.com/uchi-stock/opinion-map/issues/55)) ([#66](https://github.com/uchi-stock/opinion-map/issues/66)) ([84faccf](https://github.com/uchi-stock/opinion-map/commit/84faccffa9bcf9edae97c435359d929e77a08a6a))

# 1.0.0 (2026-10-31)


### Bug Fixes

* ci.ymlに必須入力self_refを追加する ([#9](https://github.com/uchi-stock/opinion-map/issues/9)) ([#10](https://github.com/uchi-stock/opinion-map/issues/10)) ([1d321e4](https://github.com/uchi-stock/opinion-map/commit/1d321e42f6cc6b1f163484f08fbb059da8b6e003))
* **ci:** add semantic-release plugins to devDependencies ([#62](https://github.com/uchi-stock/opinion-map/issues/62)) ([#63](https://github.com/uchi-stock/opinion-map/issues/63)) ([c8c25dc](https://github.com/uchi-stock/opinion-map/commit/c8c25dc605ba7e3648ab1c981f97f8ee53fc048e))
* define CloudFront policies and clean up a failed first deploy ([#49](https://github.com/uchi-stock/opinion-map/issues/49)) ([d65a1a2](https://github.com/uchi-stock/opinion-map/commit/d65a1a2257e552102a95ef5d4b7961bc8ad1eff4)), closes [#30](https://github.com/uchi-stock/opinion-map/issues/30)
* 広聴AIをGitHubの固定コミットから入れてGemini埋め込みを通す ([#3](https://github.com/uchi-stock/opinion-map/issues/3)) ([#14](https://github.com/uchi-stock/opinion-map/issues/14)) ([3b59802](https://github.com/uchi-stock/opinion-map/commit/3b598028aa297dfdfca7df784cc038e1cf390e4e))
* 広聴AI評価workflowをPRでも実行できるようにする ([#3](https://github.com/uchi-stock/opinion-map/issues/3)) ([#13](https://github.com/uchi-stock/opinion-map/issues/13)) ([7512d3f](https://github.com/uchi-stock/opinion-map/commit/7512d3f22a4e022e7e08b8c2ad724024f10bf567))
* 広聴AI評価でpolarsを1.xに固定する ([#3](https://github.com/uchi-stock/opinion-map/issues/3)) ([#15](https://github.com/uchi-stock/opinion-map/issues/15)) ([41886e7](https://github.com/uchi-stock/opinion-map/commit/41886e78da5104bcf68e6944cbe36afb8f0e3adf))


### Features

* add an admin login link to the top page ([#58](https://github.com/uchi-stock/opinion-map/issues/58)) ([#59](https://github.com/uchi-stock/opinion-map/issues/59)) ([48f9231](https://github.com/uchi-stock/opinion-map/commit/48f9231870b124e40780b4a0bdb6c01e603526cf))
* add event-scoped revocable operator tokens ([#39](https://github.com/uchi-stock/opinion-map/issues/39)) ([a46eaf8](https://github.com/uchi-stock/opinion-map/commit/a46eaf8b83473a2c61879e177010fdb854c0179d)), closes [#31](https://github.com/uchi-stock/opinion-map/issues/31)
* add Google SSO login for the owner ([#47](https://github.com/uchi-stock/opinion-map/issues/47)) ([4ed462d](https://github.com/uchi-stock/opinion-map/commit/4ed462d38403e28bc188d5296f33c4488ec53af8)), closes [#30](https://github.com/uchi-stock/opinion-map/issues/30)
* add Kouchou AI runner image and Fargate infrastructure ([#53](https://github.com/uchi-stock/opinion-map/issues/53)) ([9c1df72](https://github.com/uchi-stock/opinion-map/commit/9c1df7273b2792c996af946ddc4dce8a71f8e9d7)), closes [#50](https://github.com/uchi-stock/opinion-map/issues/50)
* add OSLS deployment and manual deploy workflow ([#46](https://github.com/uchi-stock/opinion-map/issues/46)) ([12ca865](https://github.com/uchi-stock/opinion-map/commit/12ca86553997973be025d4bac8d15699835abacf)), closes [#30](https://github.com/uchi-stock/opinion-map/issues/30)
* **backend:** add AnalysisProvider and Kouchou AI adapter ([#37](https://github.com/uchi-stock/opinion-map/issues/37)) ([fae31dd](https://github.com/uchi-stock/opinion-map/commit/fae31dde94bd1980e6378fe3dc1a345e88eca42b)), closes [#22](https://github.com/uchi-stock/opinion-map/issues/22)
* **backend:** add DynamoDB repositories and Lambda handler ([#44](https://github.com/uchi-stock/opinion-map/issues/44)) ([99b6158](https://github.com/uchi-stock/opinion-map/commit/99b615807c3aa8ea8053f76f3d5aa52d01862278)), closes [#30](https://github.com/uchi-stock/opinion-map/issues/30)
* **backend:** run Kouchou AI as a one-shot Fargate task per analysis ([#52](https://github.com/uchi-stock/opinion-map/issues/52)) ([0abb0c5](https://github.com/uchi-stock/opinion-map/commit/0abb0c57ba664a73c52c35e098f8f3fc2343fa36)), closes [#50](https://github.com/uchi-stock/opinion-map/issues/50)
* **frontend:** show analysis results with unclassified opinions ([#38](https://github.com/uchi-stock/opinion-map/issues/38)) ([c30073c](https://github.com/uchi-stock/opinion-map/commit/c30073c5d41620d30df8d37fdce82d57f5d7927f)), closes [#23](https://github.com/uchi-stock/opinion-map/issues/23)
* generate editable common points, differences and questions ([#41](https://github.com/uchi-stock/opinion-map/issues/41)) ([163c0be](https://github.com/uchi-stock/opinion-map/commit/163c0be166731305265f91eb13b182d47aee46c1)), closes [#24](https://github.com/uchi-stock/opinion-map/issues/24) [#24](https://github.com/uchi-stock/opinion-map/issues/24)
* manage the admin list in the app instead of an env var ([#56](https://github.com/uchi-stock/opinion-map/issues/56)) ([#57](https://github.com/uchi-stock/opinion-map/issues/57)) ([d57550d](https://github.com/uchi-stock/opinion-map/commit/d57550d50afa298dded46824d2891a944ee13785))
* rate limit posts and let authors and operators fix posts ([#42](https://github.com/uchi-stock/opinion-map/issues/42)) ([d472a08](https://github.com/uchi-stock/opinion-map/commit/d472a08ac00c400fc0301aa3ca0e8d51ef09ad36)), closes [#32](https://github.com/uchi-stock/opinion-map/issues/32)
* イベント・セッション・投稿のバックエンドAPIを追加する ([#21](https://github.com/uchi-stock/opinion-map/issues/21)) ([#26](https://github.com/uchi-stock/opinion-map/issues/26)) ([dd0b897](https://github.com/uchi-stock/opinion-map/commit/dd0b89754e3cb896120892862e7f641222743a23))
* スマホで操作できるデモ版を追加し、GitHub Pagesに公開できるようにする ([#34](https://github.com/uchi-stock/opinion-map/issues/34)) ([#36](https://github.com/uchi-stock/opinion-map/issues/36)) ([7d5ca65](https://github.com/uchi-stock/opinion-map/commit/7d5ca650a3d81a0b982a7577242ecc1ef476c757)), closes [#30](https://github.com/uchi-stock/opinion-map/issues/30)
* 参加者の投稿画面とカード表示を追加する ([#21](https://github.com/uchi-stock/opinion-map/issues/21)) ([#27](https://github.com/uchi-stock/opinion-map/issues/27)) ([75e6f23](https://github.com/uchi-stock/opinion-map/commit/75e6f239174f626dcf4ddc26d3d60fd19e326a80))
* 広聴AIをActionsで実行しサンプル意見を分析する評価workflowを追加する ([#3](https://github.com/uchi-stock/opinion-map/issues/3)) ([#12](https://github.com/uchi-stock/opinion-map/issues/12)) ([d078eda](https://github.com/uchi-stock/opinion-map/commit/d078eda61cfd756dddc78f5037bb03167eb4502a))
* 運営者向けの画面を追加する ([#29](https://github.com/uchi-stock/opinion-map/issues/29)) ([#33](https://github.com/uchi-stock/opinion-map/issues/33)) ([8258ece](https://github.com/uchi-stock/opinion-map/commit/8258ece930f37b6f5c1a7f4cb6b6b985afe95eb6)), closes [#31](https://github.com/uchi-stock/opinion-map/issues/31)
