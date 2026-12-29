# 立项目标验收表

#嘉立创EDA AI生态热身赛

| 立项内容 | 检查方法及证据 | 实际边界 |
|---|---|---|
| 自然语言转约束 | [任务](task.txt)、[宿主提案](proposal.json)、[对照结果](gate.json)，改 view 复测 | 宿主工作流，示例卡与提案在同一开发会话构造，非盲测。核准冻结卡是人工环节 |
| 生成与原生读回 | [运行证据](evidence.json) cases 0、2 的 actual、native；[导图](sch.png) | 自绘直通板，磁盘与 CLI 双路径。6 份原生工程均完成打开和检查 |
| 同错定位 | cases 1 的 issues、native.schematic、native.pcb 和两个 DRC | J2.2 期望 P、实为 N，J2.3 相反。两图一致，双 DRC 为 0 |
| 受限改版 | cases 3、4、5 与 baselineIntact，见 [检查器](audit.cjs) | 虚构授权外改动和断线仅在实验板副本上注入。对其他板提供只读 LINE/VIA 差异 |
| 供电复算与无解 | cases 5、6 的 power.options，见 [计算](plan.cjs) | 比较五档线宽，功率翻倍时 12 mil 为 54.38 mV，30 mil 为 26.01 mV。固定拓扑，没有一般性改线寻优或回流仿真 |
| 真实板回归 | 两版私有四层板的 22 条受保护网络，712 段线和 28 个过孔，增删均为 0 | 本地只读验证，私有数据未入库。公开可用 README 的 lock 命令复测同一算法 |
| 可复现交付 | [测试](test.cjs)、[报告生成器](report.cjs)、[运行记录](MODEL.md) | 离线与原生模式区分。缺工具不会自动记作通过 |

打开 [原始数据](evidence.json) 可按 mode 查每项。工程时间戳、原生检查时间及对应哈希随运行改变，复测比较引脚、几何、诊断和压降。
