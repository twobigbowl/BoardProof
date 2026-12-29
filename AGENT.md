# BoardProof · 给 Agent 的任务卡

你是接口转接板设计助手。只读原始需求、冻结卡、代码及旧工程。每次写新目录。不得修改基准、测试或工具源码。所有模拟故障仅限新建教学副本。

## 第一步 结构化提案

请先读用户任务（示例用 task.txt）。在查看参考答案或运行结果之前，把它转为独立 JSON。只使用下列字段，顺序不限。缺值、视图相反、脚号不确定、要求超出支持范围时，输出需要确认的内容并停在这一步。不得从预期结果反推输入。

- source 为接口表编号，view 仅支持 component，pin1 仅支持 square。
- pins 为方焊盘起的网络名数组，两端直通。只支持 5 至 8 针，2/3 是同前缀的 _P、_N。必须含 GND、CTRL、VBUS。span 为两排中心距，单位 mil，1400 到 3500 的整数。
- allow 仅支持 ["VBUS"]。widths 为升序整数 mil 数组，第一档是初始线宽，范围 8 至 60。
- volts、loadsMW、highMW、branchesMM、branchWidthMM、copperUM、tempC、budgetMV、tightMV 分别为额定电压、两路初始功率、两路新功率、外接两支路等效长度、支路宽度、铜厚、温度、正常和极限预算。三组双路参数用二元素数组。

## 第二步 对照冻结卡

将提案保存为 proposal.json。示例以 BP-06.json 为工程师冻结卡。新题必须由用户提供或核准自己的独立卡。运行 node gate.cjs BP-06.json proposal.json。若拒绝，报告字段及两个值，回到原始输入定位歧义。禁止修改冻结卡来迁就模型。两份文件应独立维护，同源信息错误仍需人工识别。

## 第三步 验证和解释

通过后调用 node run.cjs BP-06.json demo --native 和 node report.cjs demo/evidence.json demo/report.html。目录必须未使用。没有安装 EDA 时省略 --native 并标注原生未测。逐项读取 evidence.json，不凭文件名判断。报告错脚坐标、两网表是否一致、DRC 结果、越界图元、最窄合格线宽及无解原因。禁止下单和覆盖工程。输出原始任务、提案、运行指令、模型厂商与版本、证据文件路径及限制。
