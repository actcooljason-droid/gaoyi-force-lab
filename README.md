# 高中物理学习工作台

面向使用人教版六册教材的高中生。首次进入从必修第一册「质点」开始，之后在同一浏览器打开首页，会回到上次学习的位置。学生可以沿册、章、节查找知识点，也可以从力学、电磁学、振动与波、光学、热学和近代物理进入同一份课件，保留同一份进度。[学生入口](https://actcooljason-droid.github.io/high-school-physics/) · [本次发布验收清单](工作台验收清单.md)

此前分享的第三章网址会自动转到新站，并保留知识点、实验阶段或题号。两个网址共用同一浏览器中的学习进度和解题草稿。后续课程更新发布在[高中物理学习工作台仓库](https://github.com/actcooljason-droid/high-school-physics)。

## 一、从一次学习开始

在左侧选知识点，中间直接拖动实验器材，切换到模型观察规律，再根据给定条件完成挑战。右边的即时验证从三道核心题开始，涉及概念、条件和迁移。实验课需要复核时追加变式，一轮至多五道。教材目录下，每节有对应的「练习与应用」，章末另列「复习与提高」。已收录的教材题支持文字作答、看配图、查解析和恢复草稿。[必修一第一节](https://actcooljason-droid.github.io/high-school-physics/#unit/B1-1-1-K1) · [第一章复习与提高](https://actcooljason-droid.github.io/high-school-physics/#review/B1-1)

六册共收录 27 章、125 节的教材目录、正文和知识点。三册必修合计 182 个知识点配有可拖动的三段实验，60 节和 13 章末的同步练习共 445 道。选择性必修可先按教材阅读、看图、完成知识点验证。工作台已预留专项训练、整卷训练、错题记录和各章验证卷入口。章节或知识点可以挂上教师挑选的外部资源链接，已有资源会随学习位置出现。

当前学习者直接以访客身份使用。学习位置、实验读数、即时题首答、订正和教材草稿保存在当前浏览器。仓库附有可选的 Supabase 账号接口、进度合并和数据库迁移。[账号与进度接口说明](supabase/README.md)

## 二、第三章实验课

全章 24 个知识点都有三个环节。先在实物场景中移动器材，再到力学模型中查看同一实验的力箭头、作用线或测量关系，最后动手完成一个可检验的任务。例如学习“共点力”时，学生先拉动木板上的第三根绳，在模型中延长作用线，再独立把三条作用线调到经过同一个点。检验后可以根据反馈继续拖动、重试。[共点力实验](https://actcooljason-droid.github.io/high-school-physics/#concurrent)

在“滑动摩擦力”学习区内点“展开实验”可把画面放大，返回课程时可接着刚才的位置操作。电脑宽屏及平板横屏把画布放在左边，读数和操作集中在右边。手机竖屏或较窄的学习区把读数放在画布下方。平板和手机可通过顶部的“知识、学习、验证”切换栏目。滑动摩擦力下方的拓展实验还可以把砝码拖到木块上、拉动测力计，记录匀速牵引时的支持力与拉力，观察散点图。[滑动摩擦力](https://actcooljason-droid.github.io/high-school-physics/#slide)

“合力与分力”提供三种触控实验。实物实验台可以用两指分别拉动两支测力计，再换单绳复现结点 O。矢量绘图板支持拖动箭头、切换作图方法。合力挑战让学生先画预测，再检验大小和方向。点击“展开实验”可独立使用整个学习窗口，键盘方向键也可微调把手。[实物实验台](https://actcooljason-droid.github.io/high-school-physics/#studio/bench) · [矢量绘图板](https://actcooljason-droid.github.io/high-school-physics/#studio/plot) · [合力挑战](https://actcooljason-droid.github.io/high-school-physics/#studio/challenge)

图形与读数联动参考了科罗拉多大学博尔德分校的 PhET《矢量加法》，拖动箭头和显示作图过程参考了 Walter Fendt 的《合力》。[PhET Vector Addition](https://phet.colorado.edu/en/simulations/vector-addition) · [Walter Fendt Resultant of Forces](https://www.walter-fendt.de/html5/phen/resultant_en.htm)

在学习区切换到“同步练习”，即可阅读五节“练习与应用”和章末“复习与提高”A、B 组，共 40 道原题。题干和小问直接以网页文字显示，实验数据以表格呈现，24 道有图题在题干后附教材插图。每题附参考解答和自查要点。选择题号后可复制地址分享给同学。点击知识点内的“查看教材正文”，即可阅读对应的原文、公式和教材配图。每部分末尾可查看相邻标题，按教材顺序继续阅读，或进入本节练习。做题时可翻到上一题、下一题，也可查阅正文后返回原题继续填写草稿。

## 三、本地运行与测试

在仓库根目录执行 `python3 -m http.server 4287`，用浏览器打开本机 4287 端口。执行 `node --test tests/*.test.mjs` 检查课程、教材索引和数值模型。浏览器验收使用 Playwright 和 Chromium，可将 `COURSE_FULL=1`、`COURSE_CHANNEL=chrome`及 `COURSE_URL` 传给 `node tests/browser.cjs`。逐题核对所有答案、订正和教材题干和配图可使用相同环境运行 `node tests/quiz-browser.cjs`。浏览器测试依赖可通过 `npm install --no-save playwright` 安装。

合入 main 后，GitHub Actions 运行测试、打包静态资源并发布至 GitHub Pages。

设置 `COURSE_URL` 后，运行 `node tests/topic-workshops-browser.cjs` 可分别用桌面鼠标、平板触控和手机触控逐课验证新增的 23 个实验，包括挑战的错答、订正与返回课程。运行 `node tests/studio-browser.cjs` 可复测合力样课的双指拖动和三关预测，`node tests/workshop-layout.cjs` 则在同一个实验中连续改变窗口尺寸，核对画布、工具区与测力计状态。设置 `COURSE_EVIDENCE` 可保存验收截图。
