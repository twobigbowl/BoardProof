# 模型与原生工具运行记录

2026-12-29，OpenAI GPT-6，Codex 桌面宿主。本记录使用宿主所示模型代际。未取得更细的模型快照标识。没有调用独立模型 API。代码提交 805a2bd 的干净解压副本，Node.js v24.24.0，嘉立创 EDA 专业版 4.1.128.eafc08c8，Windows。原生运行 UTC 起止见 [证据](evidence.json) 的 started、finished。

- 本次开发会话中由模型整理 [实验需求](task.txt) 和 [结构化提案](proposal.json)，运行逐字段检查，读取真实工程输出并解释结果。冻结卡也在该会话中编制，模型可见基准，属于功能验证，不能视为独立盲测或泛化率统计。
- [对照证据](gate.json) 中 MATCH 为正常提案。负例仅将 view 换为 mating，得到 STOP，字段冲突为 component 与 mating。引脚和铜线判断来自本地程序。双图同错的结果为 J2.2、J2.3 与要求相反，原生 DRC 未报错。断铜组同时触发两条原生未连接。高负载下最窄合格档 30 mil。具体预期见 [验收表](ACCEPTANCE.md)。
- 复现时从全新目录运行下列等价命令。实测使用统一入口 node flow.cjs BP-06.json proposal.json release --native，再运行 node test.cjs release/evidence.json。以下拆分命令也可复查。用 [任务卡](AGENT.md) 重新让模型提案时保存新文件、原始输出和失败记录。模型文本可能变化，测试已保存提案无需模型调用。不可由离线执行推断其他厂商通过。

```sh
node gate.cjs BP-06.json proposal.json
node run.cjs BP-06.json review --native
node report.cjs review/evidence.json review/report.html
node test.cjs review/evidence.json
```

首轮开发曾因封装 CANVAS 缺少网格字段被格式校验拦截，补全后复测通过。每份源文件仍各有一条跨文档引用信息。锁线工具初次读取四层板时遇到末行无尾分隔符，已兼容该形式。当前仅记录 OpenAI 一家。
