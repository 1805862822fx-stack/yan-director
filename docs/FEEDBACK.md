# 自愿反馈与本地汇总

**反馈功能默认不发送任何数据。** 不参与也能使用工作台。预览、保存和汇总均在本机完成，没有后台回传、自动填报或模型训练。另行调用文本模型时发送的内容见[模型配置](MODEL.md)。

## 如何分享

1. 选出本次建议的帮助程度、主要环节和返工量变化。三个问题都要自己选。没试过可以选“还没验证”，没有对照就选“无法比较”。
2. 预览完整 JSON。确认愿意保存后勾选并下载。保存只在本地生成文件，此时维护者收不到任何信息。随时可以退出。
3. 只有愿意分享时，才自行登录 GitHub，进入项目仓库的 Issues。核对仓库名称与可见性。若已启用 Issues 且你能提交，可[新建议题](https://docs.github.com/zh/issues/tracking-your-work-with-issues/using-issues/creating-an-issue)，使用“工作台反馈”作标题，只粘贴这份 JSON。有“工作台反馈”模板时，使用模板，核对本人同意项后再提交。工作台不绑定任何收件账号。请勿附工程、截图、制片包、日志或联络信息。

**GitHub 提交会显示你的账号，并非匿名。** 私有仓库的议题限有访问权限的人查看。公开仓库的议题和你的署名可被公众看到。仓库将来转为公开时，原有议题也可能随之公开。若不能接受，请勿提交。[GitHub 仓库可见性说明](https://docs.github.com/zh/repositories/creating-and-managing-repositories/about-repositories)

## 文件里有什么

下面是一份虚构的完整反馈。工具只接受六个字符串字段，任何增删、未知选项或版本不符都会导致校验失败。

```json
{
  "version": "0.3.0-rc.2",
  "outcome": "partial",
  "topic": "sound",
  "effort": "unknown",
  "shots": "1-10",
  "retakes": "0"
}
```

| 字段 | 含义与取值 |
| --- | --- |
| `version` | 本版导出 `0.3.0-rc.2`。旧版 0.3.0-rc.1 与 0.2.0 也能读取，分批汇总 |
| `outcome` | `useful` 有帮助，`partial` 部分有帮助，`missed` 没帮上忙，`pending` 还没验证 |
| `topic` | `story` 故事，`dialogue` 对白，`continuity` 接戏，`rhythm` 节奏，`visual` 画面，`sound` 声音，`delivery` 交付，`workflow` 工作流程 |
| `effort` | 与以往同类工作比较，`lighter` 返工减少，`same` 大致相同，`heavier` 返工增加，`unknown` 无法比较 |
| `shots` | 当前工程的镜头数量范围，`1-10`、`11-30`、`31-100`、`101+` |
| `retakes` | 此刻标为“返修”的镜头数量范围，`0`、`1-3`、`4+`。不累计历史返工次数 |

最后两项来自当前工程。文件不含片名、剧本、提示词、媒体、路径、账号、设备信息、时间戳、项目或镜头编号。少量反馈与其他公开信息结合仍可能使人猜到具体项目。请自行判断能否分享。

## 如何撤回

未提交时，删除本地文件即可。已提交时，先编辑议题移去内容，再在原议题中请维护者停止使用、移除所保存的对应样本并协助删除议题。不要重复粘贴内容。关闭议题仍会保留记录。请留意[编辑历史](https://docs.github.com/zh/communities/moderating-comments-and-conversations/managing-disruptive-comments)和[删除议题的权限限制](https://docs.github.com/zh/issues/tracking-your-work-with-issues/administering-issues/deleting-an-issue)。已被他人复制的内容无法保证收回。反馈不含追踪编号，脱离来源后可能无法从旧汇总中单独识别和剔除。

## 维护者如何汇总

确认投稿者愿意分享后，只取代码块中的 JSON，不复制标题、Markdown 围栏或勾选说明。将每份 JSON 正文单独保存为一个本地文件，不保留 GitHub 账号、评论或其他内容。反馈文件请留在仓库外或 `work/` 中。先审查内容，再在仓库根目录运行以下命令，支持一个或多个文件。

```sh
node yan.cjs feedback work/a.json work/b.json
```

任一输入无效时整批报错。输出中的 `total` 是反馈份数，各字段分别列出计数，`byTopic` 列出每个有反馈的环节中各种评价的份数。重复输入会重复计数。自愿反馈没有唯一用户标识，不能据此推算用户人数、总体满意率或实际节省的成本。建议仅用于确定下一轮测试的优先级，避免公布可能识别单个项目的细分统计。
