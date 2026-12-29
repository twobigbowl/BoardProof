# BoardProof｜AI原理图与PCB可验证改版工作流

#嘉立创EDA AI生态热身赛

[观看 79 秒分章演示](https://twobigbowl.github.io/BoardProof/) · [逐脚核对错板](https://twobigbowl.github.io/BoardProof/report.html) · [下载 MP4](https://raw.githubusercontent.com/twobigbowl/BoardProof/main/docs/BoardProof.mp4)

离线查看时，下载并解压仓库，双击 docs/index.html 播放视频，打开 docs/report.html 查看交互报告。

**把 J2 的 P、N 在两张图里一起接反，嘉立创 EDA 会报几条 DRC？** 在这里提供的转接板上，答案是零。下图右边的第 2 脚接了 LINK_N，用户要求它直通左边第 2 脚 LINK_P。BoardProof 用独立接口表指出了两处错误。

![swap 工程的原生原理图导出，J1 与 J2 的第 2、3 脚对调](sch.png)

面向设计无源转接板、审核底板布线变更的工程师。Agent 按自然语言提交数据，工程师掌握冻结的要求。工具按要求生成可编辑的本地 .eprj3 工程，读取磁盘图元和嘉立创 EDA 原生网表，给出逐脚差异、铜线端点、授权范围和正向铜降估算。看 [目标验收表](ACCEPTANCE.md) 和 [模型运行记录](MODEL.md)。

## 先跑起来

下载仓库，在仓库根目录打开终端。安装 Node.js 22 或 24，无 npm 依赖，本次实测 v24.24.0。输出目录须为不存在的新路径。请给每次试验使用不同目录，不要在 EDA 中同时打开同一案例的副本。

```sh
node test.cjs evidence.json
node report.cjs evidence.json replay.html
node flow.cjs BP-06.json proposal.json demo
```

首条应以 OK 结束，交叉核验离线结果和已存原生证据。双击 replay.html 看历史回读，选「双图同错」找到 J2.2、J2.3。选「负载翻倍」拖动预算滑块，观察无解点。demo/report.html 是新生成的离线报告，标记 OFFLINE，没跑原生 DRC。两个 HTML 均可断网查看。

### 原生验证

安装并启动嘉立创 EDA 专业版，确认可用本机 CLI。实测 Windows、4.1.128.eafc08c8。默认路径见 native.cjs，其他路径在 PowerShell 设置如下。

```powershell
$env:JLCEDA_CLI = "C:/Program Files/lceda-pro/lceda-pro.exe"
& $env:JLCEDA_CLI --help
node flow.cjs BP-06.json proposal.json review --native
node test.cjs review/evidence.json
```

在 review 中打开 report.html。正常板为 normal/BoardProof.eprj3，错接板为 swap/BoardProof.eprj3。整个工程目录需保留。每次原生验证触发 format validate、open --headless、invoke 和 session close。脚本只关闭自身打开的会话。原生未就绪时停止，检查客户端版本和本地 CLI 权限，再换目录重试。格式检查会给跨文件的 META 引用信息，实际网表另由编辑器回读。

| 案例 | 入口与操作 | BP-06 预期 |
|---|---|---|
| A 正常 | normal | 12 个脚位与要求一致，双 DRC 为 0 |
| B 双图同错 | swap，交换 J2 的 2/3 脚，两层交叉布线 | 两图 DRC 均为 0，PIN 指向 J2.2 和 J2.3，另有 LOCK |
| B 修复 | repair，从冻结表重新生成 | 重新回读通过，几何恢复 |
| C 越权 | drift，LINK_P 局部偏移 25 mil | DRC 均为 0，LOCK 含旧线和五段新线 |
| C 断铜 | open，CTRL 末端短 150 mil | OPEN、LOCK、DRC，实测两条未连接 |
| D 加载 | load，600 → 1200 mW/路 | 仅改副本 VBUS，12 → 30 mil，26.008 mV |
| D 无解 | tight，预算改为 1 mV | NO_SOLUTION，跳过生成和 DRC |

上述七组由一次 flow 执行。预期的 REJECT 是故障实验结果，命令退出 0 只表示流程跑完。用 test.cjs 对 BP-06 存档做断言。测试还包含独立的八针改名变距、非法输入、同网重复图元和不存在的锁定网络。

### 让自己的 Agent 参与

把 [任务卡](AGENT.md) 与 [原始输入](task.txt) 交给能读写本地文件的 Agent。让它将新提案另存为 mine.json，避免覆盖参考提案。验证命令为 `node flow.cjs BP-06.json mine.json mine --native`。把 mine.json 的 view 改为 mating，预期 STOP，退出码 2，不生成候选。模型不需要 API 密钥写入本项目。若使用外部模型，先确认输入可共享。

换题时另建已核准卡和提案，字段见 [BP-06.json](BP-06.json)。仅支持 5–8 针、双排座同序直通、方焊盘起算、2/3 为同名前缀 _P/_N、含 CTRL/GND/VBUS。网名为大写英文字母开头，后接大写字母、数字或下划线，最长 13 字符。首档为初始宽度，递增线宽 8–60 mil，跨距 1400–3500 mil。报告中“负载翻倍”对应 highMW 组，若自定义负载并非两倍，请以实际输入为准。更换任务后自行核对预期，不使用 BP-06 专用断言。

### 在其他 PCB 上检查保护范围

```sh
node lock.cjs review/normal/pcb/Adapter.epcb2 review/load/pcb/Adapter.epcb2 LINK_P LINK_N
node lock.cjs review/normal/pcb/Adapter.epcb2 review/drift/pcb/Adapter.epcb2 LINK_P LINK_N
```

第一项退出 0，第二项退出 2。也可替换成自己的两份 .epcb2 文件并列出网络名。按追加记录还原图元，比较 LINE 层、端点、线宽及 VIA 中心、孔径、外径、类型、未用内层。保留重复次数，忽略记录 ID。线段反向或拆分也会提示。缺网或检测到保护网络引用特定不支持的图形时不通过。**未覆盖所有铜形、铺铜、焊盘和层叠变化**，不能据此判断高速指标。

## 方法和边界

- 受限的转换器由 writer.cjs 自绘符号、封装和走线，plan.cjs 生成测试变体。改版按单根直线 VBUS 的几何模型评估，仅复制并变更候选 PCB 的线宽。无自动合入步骤。repair 是按正确输入重新生成，未做通用故障修复。
- audit.cjs 只解析样板的未旋转直插器件和端点直连标签。连通图按同网、同层精确共端点和过孔建边，不能识别所有铜面接触、线中交点或间距问题。原生 DRC 独立运行。冻结卡和 SHA-256 用于追踪输入，若接口表本身错误或被一同修改，仍需人工复核。
- 以 20 °C 铜电阻率 1.724×10⁻⁸ Ω·m 和温度系数 0.00393/°C 作设计假设。片阻乘长度与宽度之比得到电阻。两路额定电流之和流过板上共用线，各路再计板外等效支路。选择满足最坏压降的最窄候选。未考虑温升耦合、过孔、回流、接触、负载启动和阻抗。未做实物验证。所有案例制板状态为 BLOCKED。
- 运行中不会上传工程、调用外部模型接口或下单。用户选用的 Agent 宿主和 EDA 客户端各自采用其自身网络设置。
