# 砚 · 终端工作流

使用 Node.js 18 或更高版本，在仓库根目录运行。无需安装依赖。命令只处理指定的项目数据，不扫描素材目录、不请求模型、不消耗生成额度。输入为 UTF-8 JSON，支持 BOM。单个输入文件最大 64 MiB。输出目录需已存在，命名冲突会停止写入。

## 先试一个项目

```sh
node yan.cjs sample drama demo.json
node yan.cjs audit demo.json
node yan.cjs pack demo.json demo.zip
```

可将 `drama` 换成 `chorus` 或 `machine`。工作台可以导入同一份项目 JSON。审查报告输出到标准输出。ZIP 内有逐组提示词、单镜补拍提示词、镜头表、校验报告和视频占位 EDL，不包含实际媒体。

## 从创意到导演稿

新建 `brief.json`，例如

```json
{
  "brief": "末班车刚走，两个陌生人同时把仅剩的一把伞让给了对方。",
  "mode": "drama",
  "seconds": 30,
  "ratio": "16:9",
  "fps": 25
}
```

必填项只有 `brief`。类型省略时自动判断。时长为 5–1800 的整数秒，默认 30 秒。画幅支持 16:9、9:16、4:3，默认 16:9。帧率支持 24、25、30，默认 24。可另填 `title`、`style`、`subject`、`place`、`prop`。

```sh
node yan.cjs brief brief.json
node yan.cjs accept brief.json reply.json project.json
node yan.cjs audit project.json
node yan.cjs pack project.json handoff.zip
```

第一条命令将导演指令写到标准输出。由调用方交给选定的模型，保存其返回的纯 JSON 对象为 `reply.json`，去掉 Markdown 围栏。其余命令依次校验和分配帧数、检查项目、打包。模型给出的秒数会作为权重分配净帧，生成状态重置为待生成。

## 迁移旧镜组

```sh
node yan.cjs migrate mapping.json migrated.json
node yan.cjs audit migrated.json
```

映射文件采用 V4.1 镜组数组，按 24 fps 解释。例如

```json
[{"id":"S01-P01","title":"站台","shots":[{"id":"F001","desc":"合上雨伞","f":72}]}]
```

只迁移登记字段。请人工补齐起落幅、参考素材和回片。

## 自动化退出码

- `0` 表示命令执行成功。校验中仍可能存在提醒、拆分建议或返修记录。
- `1` 表示用法、输入、模型格式或文件读写错误。错误输出到标准错误流。
- `2` 仅用于 `audit`，表示报告含“需修正”项。自动化流程应先检查退出码，再决定是否打包。单独执行 `pack` 也能导出待修订工作包。

运行 `node yan.cjs --help` 查看命令，运行 `node --test tests/cli.test.js` 检查终端集成。
