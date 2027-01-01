# NicoVault の拡張機能

Chromium 系のブラウザに読み込む拡張機能の本体である。ニコニコのページに出すボタンと、保存した動画の一覧を持つ。

## 読み込み方

リポジトリのルートで `vp run -r build` を実行すると、このディレクトリの `dist` に次の 2 つができる。

- `unpacked`: ブラウザに直接読み込むフォルダー
- `nicovault-extension.zip`: 配布用のファイル

`chrome://extensions` でデベロッパーモードを入れ、「パッケージ化されていない拡張機能を読み込む」で `dist/unpacked` を選ぶ。
