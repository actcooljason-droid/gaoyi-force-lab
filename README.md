# 相互作用——力 · 力学实验室

面向高一学生的人教版物理必修第一册第三章互动学习站。学生可按七个主题或教材五节进入学习，在实验台改变条件，完成即时题并回看教材。学习进度和解题草稿保存在当前浏览器。

[进入力学实验室](https://actcooljason-droid.github.io/gaoyi-force-lab/)　[查看验收清单](验收清单.md)

## 课堂使用

首页打开滑动摩擦力实验。先判断木板对木块的摩擦力方向，再改变木板速度或切换参照物。选择匀速牵引测量后，可以改变质量或接触材料，记录支持力与拉力并观察散点图。手机上通过“知识、学习、验证”切换栏目。

“合力与分力”提供三种触控实验。实物实验台可以用两指分别拉动两支测力计，再换单绳复现结点 O。矢量绘图板支持拖动箭头、切换作图方法。合力挑战让学生先画预测，再检验大小和方向。点击“展开实验”可独立使用整个学习窗口，键盘方向键也可微调把手。[实物实验台](https://actcooljason-droid.github.io/gaoyi-force-lab/#studio/bench) · [矢量绘图板](https://actcooljason-droid.github.io/gaoyi-force-lab/#studio/plot) · [合力挑战](https://actcooljason-droid.github.io/gaoyi-force-lab/#studio/challenge)

图形与读数联动参考了科罗拉多大学博尔德分校的 PhET《矢量加法》，拖动箭头和显示作图过程参考了 Walter Fendt 的《合力》。[PhET Vector Addition](https://phet.colorado.edu/en/simulations/vector-addition) · [Walter Fendt Resultant of Forces](https://www.walter-fendt.de/html5/phen/resultant_en.htm)

在学习区切换到“同步练习”，即可阅读五节“练习与应用”和章末“复习与提高”A、B 组，共 40 道原题。题干和小问直接以网页文字显示，实验数据以表格呈现，24 道有图题在题干后附教材插图。每题附参考解答和自查要点。选择题号后可复制地址分享给同学。点击知识点内的“查看教材正文”，即可阅读对应的原文、公式和教材配图。每部分末尾可查看相邻标题，按教材顺序继续阅读，或进入本节练习。做题时可翻到上一题、下一题，也可查阅正文后返回原题继续填写草稿。

## 本地运行与测试

在仓库根目录执行 `python3 -m http.server 4287`，用浏览器打开本机 4287 端口。执行 `node --test tests/*.test.mjs` 检查课程、教材索引和数值模型。浏览器验收使用 Playwright 和 Chromium，可将 `COURSE_FULL=1`、`COURSE_CHANNEL=chrome`及 `COURSE_URL` 传给 `node tests/browser.cjs`。逐题核对所有答案、订正和教材题干和配图可使用相同环境运行 `node tests/quiz-browser.cjs`。浏览器测试依赖可通过 `npm install --no-save playwright` 安装。

合入 main 后，GitHub Actions 运行测试、打包静态资源并发布至 GitHub Pages。

使用相同的 Playwright 环境设置 `COURSE_URL` 后，执行 `node tests/studio-browser.cjs` 可复测触摸、鼠标、双指分开拖动、三关预测反馈和返回课程。设置 `COURSE_EVIDENCE` 可导出手机和平板画面。
