# 砚 · 终端工作流

使用 Node.js 18 或更高版本，在仓库根目录运行。无需安装依赖。命令只处理指定的项目数据，不扫描素材目录、不请求模型、不消耗生成额度。工程输入为 UTF-8 JSON，支持 BOM。字幕与声音说明见下文。单份工程 JSON 最大 64 MiB。输出目录需已存在，命名冲突会停止写入。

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

## 复核版本与声音说明

```sh
node yan.cjs compare locked.json current.json
node yan.cjs slate R2 24 720 mix_R2.md
node yan.cjs feedback work/a.json work/b.json
```

- `compare` 按先锁定版、后当前版的顺序读取两个 YAN/1 工程。差异输出包括对白原文，请留在本机。
- `slate` 接受目标版本、每秒帧数、实际总帧数和 1 MiB 以内的 UTF-8 文本。示例对应 24 fps 下的 30 秒。工具只读你选的说明，实际帧数请从当前视频核实。使用 `R2`、`V1.2` 这样的版本名，开头两个非空行写明版本、帧率和总帧数。缺项会提醒。详情见[复核实例](REVIEW.md)。
- `feedback` 校验并汇总一份或多份自愿提供的 JSON。每份不超过 4 KiB。详见[完整字段](FEEDBACK.md)。

## 自动化退出码

- `0` 表示命令执行成功。校验中仍可能存在提醒、拆分建议或返修记录。
- `1` 表示用法、输入、模型格式或文件读写错误。错误输出到标准错误流。
- 返回 `2` 可能是 `audit` 报告含“需修正”项、`compare` 发现差异、`sheet` 仍有制作提醒，或 `slate` 有待核事项。自动化流程应先检查退出码，再决定是否打包。单独执行 `pack` 也能导出待修订工作包。

运行 `node yan.cjs --help` 查看命令，运行 `node --test tests/cli.test.js` 检查终端集成。

## 互审与跨工作台

```sh
node yan.cjs room examples/room.json
node yan.cjs blind examples/room.json F005
node yan.cjs peer examples/room.json F005
node yan.cjs hub-out examples/room.json timeline_parsed.json
node yan.cjs hub-in timeline_parsed.json draft.json
```

`room` 打印本机交接单。`blind` 只给位置和任务，另附你选的干净片段。独立审完再生成 `peer`。对照任务会带入动作、意图、同版同区间意见等文字，转交前逐行确认。未写工作版的意见保留在历史里，不进入对照任务。三个命令只出文本，不发给其他人。表格交换仅复原试排，字段详情见[时间线说明](INTEROP.md)。请勿覆盖原项目。

## 检查分版

安装含 ffprobe 的 FFmpeg 工具，将下列示例的两个文件换成本机导出片。在仓库根目录执行

```sh
python tools/check_cut.py --width 1920 --height 1080 --fps 24 --frames 720 --audio-tracks 1 --same-audio a.mp4 b.mp4
```

只查单片时省略第二个文件和 `--same-audio`。手机预览与全清版需一起比较时省略宽高。仅支持单视频流。工具解码并核每帧显示时间戳与首帧起算的等速网格，允许一个时间基单位的舍入差。另看输出中的起点。先用短段测试，再处理大文件。

同声轨对照要求编码数据包、时间戳、时长及音轨参数一致。重新编码、封装差别可能报不同，即使听感相同。它无法判断响度是否合适、声音与嘴形是否同步、动作有没有踩准重音，也不判断字幕、色彩、标识或外发授权。

这条 Python 命令单独使用退出码。0 表示提供的核对项通过或仅列出信息，1 表示读片或测量失败，2 表示发现差异或参数用法错误。详见标准输出 JSON 或标准错误。

## 制作单与字幕试排

在仓库根目录先建立空的 `work` 子目录。输出文件名已存在时请用新名字。

```sh
node yan.cjs sheet examples/production.json
node yan.cjs inventory examples/production.json work/assets.csv
node yan.cjs subtitles examples/production.json 叙事 上 examples/narration.srt work/upper.json
node yan.cjs sheet work/upper.json
node yan.cjs pack work/upper.json work/upper.zip
```

第一条命令故意返回 2，表示有 10 条制作提醒。单独执行余下各行。第三条只把同一份叙事字幕改记在上区，第四条仍返回 2，应剩 9 条。最后一条打包内部试排稿。不要把它当作对真实成片的验收。`sheet` 没有制作提醒时返回 0，参数或文件无效时返回 1。

`subtitles` 的五个参数依次为输入工程、对白 / 歌词 / 叙事、上 / 中 / 下、UTF-8 SRT、新工程。只更新所选轨道。单文件不超过 1 MiB，正文上限 30 万字符。SRT 本身不保存区域。`inventory` 输出 UTF-8 BOM 的 CSV，包含仅供本地使用的代号。检查[完整练习](PRODUCTION.md)里的交付边界。

旧镜组映射没有足够的实际调用证据。迁移时采用通用文字模板，待你另选格式。清单中的预定模型不代表已提交或已生成。
