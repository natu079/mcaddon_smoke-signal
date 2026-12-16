# Smoke Signal v1.0.0 公開手順（MCPEDL / CurseForge）

## 公開状況（2026-12-16）

- GitHub Releases: **公開済み** — https://github.com/natu079/mcaddon_smoke-signal/releases/tag/v1.0.0
- GitHub リポジトリ: **公開** — https://github.com/natu079/mcaddon_smoke-signal
- CurseForge: **投稿済み・審査中**
  - 管理画面: https://authors.curseforge.com/#/projects/1879465
  - プレビュー: https://www.curseforge.com/minecraft-bedrock/addons/smoke-signal/preview
  - 公開 URL 予定: https://www.curseforge.com/minecraft-bedrock/addons/smoke-signal
  - slug: `smoke-signal`
  - ファイル: `Smoke Signal v1.0.0`（Release / 26.70）— 自動公開設定・Under Review
  - 画像: スクリーンショット6枚 + MCPEDL サムネイル（タイトル `MCPEDL`）
  - ライセンス: MIT / Allow distribution to 3rd party
  - Source: GitHub `https://github.com/natu079/mcaddon_smoke-signal`
- MCPEDL: CurseForge 承認・同期待ち
  - 同期 URL 予定: https://mcpedl.com/smoke-signal/

## 用意するファイル

| 用途 | ファイル |
| --- | --- |
| プロジェクト画像（アバター） | `art/pack_icon_512.png` |
| MCPEDL サムネイル 720×340 | `art/mcpedl_thumbnail_720x340.png` |
| アドオンファイル | `smoke-signal_v1.0.0.mcaddon` |
| BP / RP 単体 | `smoke-signal_v1.0.0_BP.mcpack` / `smoke-signal_v1.0.0_RP.mcpack` |
| スクリーンショット 6枚 | `screenshots/01〜06` |
| 説明文 | `description-ja.txt` / `description-en.txt` |
| ライセンス | MIT（ルートの `LICENSE`） |

## スクリーンショット（この順で並べる）

1. `01-all-colors.jpg` — 16色の着色狼煙を一列に並べた様子
2. `02-closeup-white-orange.jpg` — 白〜オレンジのクローズアップ
3. `03-closeup-gray-green.jpg` — 灰〜緑のクローズアップ
4. `04-closeup-red-blue.jpg` — 赤〜青のクローズアップ
5. `05-closeup-cyan-pink.jpg` — 青緑〜桃色のクローズアップ
6. `06-normal-world-yellow.jpg` — 通常ワールドの村で黄色い狼煙を上げた様子

MCPEDL 同期用に、ギャラリー内の1枚（`mcpedl_thumbnail_720x340.png`）はタイトルを **`MCPEDL`** にしてください（最初の20枚以内）。

## プロジェクト設定（コピペ用）

| 項目 | 値 |
| --- | --- |
| Project name | `Smoke Signal` |
| Slug | `smoke-signal` |
| Summary | 下の「短い説明」 |
| Game | `Minecraft Bedrock` |
| Project class | `Addons` |
| Categories | `Utility`（なければ `Decoration`） |
| License | `MIT` |
| Project Distribution | **allow 3rd party distribution を有効** |
| Version | `1.0.0` |

### 短い説明（英語）

```
Colorful campfire smoke signals with all 16 vanilla dyes. No new blocks or items — just dye a campfire and watch the smoke rise.
```

### 短い説明（日本語）

```
焚き火に染料を使うと16色の煙が空高く立ち上るアドオン。新ブロック不要、バニラの焚き火と染料だけで遊べます。
```

## 説明文（英語・HTML）

```html
<h2>Smoke Signal</h2>
<p>Turn a vanilla campfire into a tall colored smoke signal. This add-on adds no new blocks, items, or recipes — it works with the campfire and dyes you already have.</p>

<h2>Features</h2>
<ul>
  <li>Use any of the 16 vanilla dyes on a campfire or soul campfire to raise a tall colored smoke signal</li>
  <li>Uses one dye per coloring (not consumed in creative mode)</li>
  <li>Use another dye to change the color</li>
  <li>Tap the campfire with a shovel to clear the color and return to normal campfire smoke</li>
  <li>While colored, the vanilla white campfire smoke stops so only the colored smoke rises</li>
  <li>Uncolored campfires keep normal smoke, including taller smoke above a hay bale</li>
  <li>Smoke rises to about 44 blocks with a 12-frame particle texture, rotation, spreading, and fading</li>
  <li>Smoke drifts downwind — on the same day, all signals in a dimension lean the same way</li>
  <li>Color settings are saved per world and restored after restart</li>
</ul>

<h2>How to use</h2>
<ol>
  <li>Place a campfire.</li>
  <li>Use any dye on the campfire.</li>
  <li>Watch the colored smoke rise as a signal.</li>
  <li>Tap with a shovel to return to a normal campfire.</li>
</ol>

<h2>Test command</h2>
<p>With cheats enabled:</p>
<pre><code>/smoke_signal:test &lt;x&gt; &lt;y&gt; &lt;z&gt; [color]</code></pre>
<p>Colors: white, light_gray, gray, black, brown, red, orange, yellow, lime, green, cyan, light_blue, blue, purple, magenta, pink</p>

<h2>Notes</h2>
<ul>
  <li>Particles only render in loaded chunks; visible distance depends on render/simulation distance.</li>
  <li>Up to 128 colored signals per world.</li>
  <li>Requires Minecraft Bedrock 1.26.70 or newer. No experimental toggles required.</li>
</ul>

<h2>License</h2>
<p>MIT</p>
```

## 説明文（日本語・HTML）

```html
<h2>Smoke Signal — 色付き狼煙</h2>
<p>焚き火に染料を使うと、その色の煙が空高く立ち上るアドオンです。新ブロック・新アイテム・レシピは追加せず、バニラの焚き火と染料だけで遊べます。</p>

<h2>特徴</h2>
<ul>
  <li>焚き火・ソウルキャンプファイアに16色の染料を使うと、高さ約44ブロックの着色狼煙が立ち上ります</li>
  <li>染料は1回につき1個消費（クリエイティブでは消費しません）</li>
  <li>別の染料を使うと色を変更できます</li>
  <li>シャベルで叩くと色が消えて、通常の焚き火の煙に戻ります</li>
  <li>色を付けている間はバニラの白い煙を止め、着色煙だけが出ます</li>
  <li>色を付けていない焚き火は通常の煙を出します（干し草の俵の上の高煙にも対応）</li>
  <li>12フレームの煙テクスチャで、回転・上昇・拡散・フェードしながら立ち上ります</li>
  <li>同じ日の同じディメンションでは、すべての狼煙が同じ風下方向へなびきます</li>
  <li>色の状態はワールドごとに保存され、再起動後も残ります</li>
</ul>

<h2>使い方</h2>
<ol>
  <li>焚き火を設置します。</li>
  <li>焚き火に染料を使います。</li>
  <li>色付きの煙が立ち上ります。</li>
  <li>シャベルで叩くと通常の焚き火に戻ります。</li>
</ol>

<h2>テスト用コマンド</h2>
<pre><code>/smoke_signal:test &lt;x&gt; &lt;y&gt; &lt;z&gt; [色名]</code></pre>
<p>色名: white, light_gray, gray, black, brown, red, orange, yellow, lime, green, cyan, light_blue, blue, purple, magenta, pink</p>

<h2>注意</h2>
<ul>
  <li>粒子はチャンクが読み込まれている範囲でしか表示されません</li>
  <li>同時に登録できる狼煙は最大128個です</li>
  <li>Minecraft Bedrock 1.26.70 以降 / 実験的機能の有効化は不要</li>
</ul>

<h2>ライセンス</h2>
<p>MIT</p>
```

## 投稿手順

1. CurseForge で Minecraft Bedrock / Addons のプロジェクトを作成
2. 上記のタイトル・短い説明・説明文・タグ・ライセンスを設定
3. `smoke-signal_v1.0.0.mcaddon` をアップロード（Release 26.70）
4. `pack_icon_512.png` をプロジェクト画像に、スクリーンショット6枚をギャラリーに追加
5. `mcpedl_thumbnail_720x340.png` をタイトル `MCPEDL` で追加
6. Project Distribution で 3rd party distribution を許可
7. 承認後、MCPEDL 同期 URL と CurseForge URL を `site.json` に追加して公式サイトを更新
