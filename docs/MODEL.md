# 为工作台接入文本模型

直接打开仓库中的 `index.html` 即可离线使用。只有想让模型根据提示词返回新方案时，才需要启动 `studio.py`。它使用 Python 3.10 及以上版本的标准库，不用安装软件包。

## 本机运行

在项目根目录打开 PowerShell，执行以下命令。启动脚本会打开浏览器。

```powershell
python studio.py
```

如未自动打开，请访问 [本机工作台](http://127.0.0.1:8765/)。也可以使用 `python studio.py --no-browser --port 8766` 改用另一个端口。按 Ctrl+C 停止服务。修改环境变量后需重新启动。

## 选择一种模型连接方式

### 本机 Ollama

先在这台机器上准备好可用的文本模型。通过 `ollama list` 查看已安装的模型名。选本地模型时，请确认它不走云端推理。

```powershell
$env:YAN_BASE_URL = "http://127.0.0.1:11434/v1"
$env:YAN_MODEL = Read-Host "输入已安装的模型名，包含标签"
Remove-Item Env:YAN_API_KEY -ErrorAction SilentlyContinue
python studio.py
```

这里移除的是当前 PowerShell 进程中的临时密钥变量。可在新开的终端中操作。

### 远程服务

选择支持 Chat Completions 的模型。默认地址为 `https://api.openai.com/v1`。如果当前环境已提供 `OPENAI_API_KEY`，只需配置 `YAN_MODEL`。也可在新终端中用以下方式临时读取密钥，避免将它写入命令历史。

```powershell
$env:YAN_MODEL = Read-Host "输入服务商提供的模型标识"
$secret = Read-Host "输入 API 密钥" -AsSecureString
try {
    $env:YAN_API_KEY = [System.Net.NetworkCredential]::new("", $secret).Password
    python studio.py
} finally {
    Remove-Item Env:YAN_API_KEY -ErrorAction SilentlyContinue
    $secret.Dispose()
}
```

其他兼容服务请先将 `YAN_BASE_URL` 设置为受信任的 HTTPS 基地址，如 `https://example.com/v1`，并使用该服务自己的 `YAN_API_KEY`。服务会自动追加 `/chat/completions`。只有默认地址会在缺少 `YAN_API_KEY` 时使用 `OPENAI_API_KEY`。切换服务前请核对终端里已有的变量。不要将密钥写入网页、项目文件、命令行参数或版本库。

## 数据流与排查

- 打开页面、读取状态均不会调用模型。`GET /api/status` 中的 `ready` 表示本机配置齐全，不验证服务可达性、模型可用性或余额。`local` 仅表示接口位于本机，本地代理仍可能把请求发至云端。
- 用户发起生成时，工作台从同源页面提交 `POST /api/direct`，请求类型为 `application/json`，内容为 `{"prompt":"完整文字指令"}`。模型收到模型标识和这一段文字，可能包含作品信息。请在提交前确认数据范围与服务商费用。桥接程序不读取素材或工程目录，不记录正文、密钥和回复。
- 接口返回 `{"result":{...}}` 或 `{"error":"错误信息"}`。模型需在 `choices[0].message.content` 中返回单个 JSON 对象，可用 Markdown 的 JSON 代码块包裹。若模型夹带了解释或输出被截断，建议减少单次镜头数。
- 每次只执行一个模型请求。请求体上限 512 KiB，模型回复上限 4 MiB，模型连接和单次读写超时时间 120 秒。不会自动重试。超时后服务商仍可能计费，请先查看服务端任务状态。
- 服务仅监听 `127.0.0.1`，不支持外网访问或跨站调用。请从启动脚本打开的页面发起模型请求。上游连接不跟随重定向，也不读取系统代理配置。共享电脑用完请关闭服务，本机其他进程可能访问端口。

### 验证桥接程序

以下命令只访问本机模拟服务，不需要密钥。

```powershell
python -B -m unittest discover -s tests -p test_studio.py -v
```

接口参考见 [OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) 和 [Ollama 接口说明](https://docs.ollama.com/api/introduction)。
