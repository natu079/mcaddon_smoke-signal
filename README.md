# smoke-signal（色付き狼煙）

Minecraft 統合版（Bedrock Edition）のアドオンです。
焚き火に染料を使うと、その色の煙が空高く立ち上ります。新ブロック・新アイテム・レシピは追加せず、バニラの焚き火と染料だけで動きます。

## 遊び方

- **色付け**: 焚き火またはソウルキャンプファイアに染料を使う（染料を 1 個消費。クリエイティブでは消費なし）
- **色変更**: 別の染料をもう一度使う
- **色を消す**: 色付きの焚き火をシャベルで叩く（右クリック）と、色だけが消えて**同じ高さの無色の煙**が続きます。もう一度シャベルで叩くと通常の焚き火の煙に戻ります
- **焚き火を壊す**: 色や高い煙の設定は消えます
- **消火中**: 焚き火が消えている間は煙も止まり、火をつけ直すと元の色（または無色の高い煙）で再開
- **風**: 同じ日の同じディメンションでは、すべての狼煙が同じ方向へなびく

対応する染料はバニラの染料 16 色すべてです。

## テスト用コマンド

チャンクが読み込まれている場所で、任意の座標に狼煙を立てられます（チート有効 / 権限 GameDirectors 以上）。

```mcfunction
/smoke_signal:test <x> <y> <z> [色名]
```

- 色名を省略すると赤になります
- 色名: `white`, `light_gray`, `gray`, `black`, `brown`, `red`, `orange`, `yellow`, `lime`, `green`, `cyan`, `light_blue`, `blue`, `purple`, `magenta`, `pink`
- そこに焚き火がなければ設置してから色を付けます
- 実行元がプレイヤーならそのディメンション、コンソールなら overworld が対象です
- 誰もいないワールドではチャンクが読み込まれていないため、先に `/tickingarea add` で読み込み領域を用意するか、プレイヤーが近くにいてください

## 仕様メモ

- 煙は 12 フレームの煙テクスチャアトラスを使い、回転・上昇・拡散・フェードしながら高さ約 44 ブロックまで立ち上ります
- 風下へなびき、上に行くほど大きく薄くなります。色ごとに粒子ごとの明るさもわずかに揺らぎます
- **バニラの焚き火煙は、色を付けたときだけ止まるようにしています**: リソースパックでバニラの `campfire_smoke` テクスチャを透明化し、色を付けていない焚き火の煙はスクリプトから出し直しています
- 未着色の焚き火はプレイヤー周囲 48 ブロックの読み込み済みチャンクをネイティブ検索（`dimension.getBlocks`）で定期走査し、通常の煙を再現します。焚き火の上に干し草の俵がある場合は背の高い煙になります
- パーティクル定義:
  - `packs/RP/particles/smoke_signal_colored_smoke.json` — 着色煙
  - `packs/RP/particles/smoke_signal_normal_smoke.json` / `smoke_signal_normal_smoke_tall.json` — 未着色の通常煙
  - `packs/RP/textures/particle/smoke_signal_smoke_atlas.png` — 12 フレームの煙アトラス
  - `packs/RP/textures/particle/campfire_smoke.png` — バニラ煙を消すための透明テクスチャ上書き
- 色の状態はワールドの動的プロパティ `smoke_signal:signals` に保存され、再起動後も残ります（無色の高い煙は `c = -1` として保存）
- 焚き火が消えた場所の記録は定期チェックで自動整理されます
- 粒子はチャンクが読み込まれている範囲でしか表示されないため、見える距離はシミュレーション距離に依存します
- 同時に登録できる狼煙は最大 128 個です
- プレイヤーの水平 192 ブロック以内にいるときだけ粒子を生成します（負荷対策）

## ビルド

```sh
npm install
npm run build
```

`dist/` に `.mcaddon` / `.mcpack` ができます。

型チェック:

```sh
npm run typecheck
```

## BDS で確認

```sh
cd ..
./stop-bds.sh      # 別のアドオンが動いている場合
./start-bds.sh smoke-signal
```

確認済み（BDS 1.26.70.3）:

- パック読み込みとスクリプト起動（`[smoke-signal] loaded`）
- `/smoke_signal:test` で焚き火設置・色登録
- ワールド再起動後も登録が保持される
- `particle smoke_signal:colored_smoke` コマンドでパーティクル ID が認識される

色味・煙の見え方・染料やシャベルでの操作は公式クライアントでの確認が必要です。

## 構成

- `src/main.ts` — イベント処理・煙の生成・コマンド
- `src/logic.ts` — 染料 16 色の定義・保存データの解析・風向き計算
- `packs/BP/` — ビヘイビアパック
- `packs/RP/particles/` — カスタムパーティクル
- `packs/RP/textures/particle/smoke_signal_smoke_atlas.png` — 煙の 12 フレームアトラス
- `build.mjs` — ビルド / manifest 更新 / パッケージング

カスタムコマンド: `/smoke_signal:test <location> [color]`
