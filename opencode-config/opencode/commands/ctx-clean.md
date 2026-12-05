---
description: 清理上下文：标记后立即 flush（用户主动敲才用）
subagent: false
---

清理当前会话的上下文，下面两步必须在同一轮内做完：

1. 按 ctx_reduce 工具的说明，挑出该丢弃的 §N§ 大块工具输出（已读过的文件内容、日志、搜索/构建结果等），调用 ctx_reduce 一次性标记；用户消息、你自己写的文字、还没用到的证据不要动。
2. 标记完成后运行 `${XDG_CONFIG_HOME:-$HOME/.config}/opencode/bin/ctx-flush`（失败则用 `python3` 跑同一路径），把排队中的丢弃立即应用到下一轮。

注意：ctx_reduce 只是排队，不 flush 的话要等下一次缓存重建才生效，所以第 2 步不能省。flush 会重建提示缓存前缀，只有用户主动敲这条命令时才做；你自己例行清理时照旧只调 ctx_reduce。最后用一行汇报：丢弃了哪些 §N§、脚本的真实输出。
