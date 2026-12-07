# DBDraft 市场

[DBDraft 库稿](https://github.com/leo1988100801-ai/DBDraft) 的 Skill 市场和插件市场官方源。DBDraft 的 AI 设置里「Skill 市场」和「插件市场」两页从这里读取内容。

| 内容 | 索引 | 目录 | 说明 |
|---|---|---|---|
| Skill | `skills.json` | `skills/<name>/` | 设计规范，只有文本 |
| 插件 | `plugins.json` | `plugins/<name>/` | 给 AI 助手提供工具，只能做计算，见 [插件规范](docs/plugin-spec.md) |

`templates/plugin` 是插件模板，不会出现在市场里。

## 修改内容

1. 修改或新增 `skills/<name>/`、`plugins/<name>/`。
2. 运行 `node scripts/build-index.mjs`（需要 Node 22 以上）。它会检查插件，并重新计算所有文件的大小和 SHA-256。
3. 把内容和更新后的 `skills.json`、`plugins.json` 一起提交。

DBDraft 下载每个文件时都会核对索引里登记的大小和 SHA-256，不一致就停止安装，所以改了文件一定要重新生成索引。`.gitattributes` 关闭了换行符转换，保证提交的字节和索引一致。

`node scripts/build-index.mjs --check` 只检查、不写文件，索引不是最新时返回非零退出码，可以放进 CI。
