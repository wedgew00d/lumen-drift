# LUMEN DRIFT　光の漂流　v0.1.0

[プレイ](https://wedgew00d.github.io/lumen-drift/)　／　[LINE 用](https://wedgew00d.github.io/lumen-drift/?openExternalBrowser=1)

ゲームクリア条件のない環境表現デモ。index.html をブラウザで開く。外部通信は不要。WebGL2 と EXT_color_buffer_float のあるPCのChrome / Edge推奨。未対応環境では流体が無効になる。

初期位置は無光層。Qで光波を出してから左に泳ぎ、向きを変えて自分の航跡を横切る。ドラッグで渦を作る。1・2・3は浅瀬、中層、深部。Gは流体と連動粒子、Pは演出全体、Hは表示切替、Fはライト、Mは音。WASDか矢印で泳ぎ、Spaceで加速。音は最初の操作から。タッチでは左側で泳ぎ、右側で水をかき混ぜる。横持ち推奨。

## 実装

- wedgew00d/deep-dive e6d47e4 を土台に使用。水中の立体舞台、ダイバー、魚群、音、入力とポスト処理を継承。js/main.js にワールド座標の流体合成、光波、HUDと入力を追加。
- wedgew00d/vector-tide-s04 240dfab の makeFluid を js/current.js へ移植。176×278 の速度・圧力、352×556 の発光濃度を持つ2D流体。岩壁の衝突表をマスクに変換して発散と圧力の境界を補正。圧力計算は10回。144×144のGPU粒子状態を交互に更新する。20,736は全域の計算枠で、同時に画面に見える数ではない。
- js/bell.js で発光クラゲを生成。傘・放射状の管・口腕・触手を描いた板を変形し、速度場で先端を揺らす。光波は視覚演出で、流体への入力は中心付近のみ。水は平面近似で、奥行き方向の流体や全オブジェクトの流体衝突は扱わない。
- 手元での比較には index.html?manual を使用。window.__game.step(3) でシミュレーションを3ステップ、描画とGPU更新を1回進める。通常の起動ではパラメータ不要。

Three.js は MIT ライセンス。 [ライセンス](lib/LICENSE.txt)
