# 相互作用——力 · 力学实验室

面向高一学生的人教版物理必修第一册第三章互动学习站。学生可按七个主题或教材五节进入学习，在实验台改变条件，完成即时题并回看教材。学习进度和解题草稿保存在当前浏览器。

[进入力学实验室](https://actcooljason-droid.github.io/gaoyi-force-lab/)　[查看验收清单](验收清单.md)

## 课堂使用

首页打开滑动摩擦力实验。先判断木板对木块的摩擦力方向，再改变木板速度或切换参照物。选择匀速牵引测量后，可以改变质量或接触材料，记录支持力与拉力并观察散点图。手机上通过“知识、学习、验证”切换栏目。

在学习区切换到“教材同步”，即可阅读五节“练习与应用”和章末“复习与提高”A、B 组，共 40 道原题。题干和小问直接以网页文字显示，实验数据以表格呈现，24 道有图题在题干后附教材插图。每题附参考解答和自查要点。选择题号后可复制地址分享给同学。需要翻阅教材整页时，可在“查看教材”中选择本机的人教版物理必修第一册 PDF（134 页）。

## 本地运行与测试

在仓库根目录执行 `python3 -m http.server 4287`，用浏览器打开本机 4287 端口。执行 `node --test tests/*.test.mjs` 检查课程、教材索引和数值模型。浏览器验收使用 Playwright 和 Chromium，可将 `COURSE_FULL=1`、`COURSE_CHANNEL=chrome`、`COURSE_TEXTBOOK`（本机原书绝对路径）及 `COURSE_URL` 传给 `node tests/browser.cjs`。逐题核对所有答案、订正和教材题干和配图可使用相同环境运行 `node tests/quiz-browser.cjs`。浏览器测试依赖可通过 `npm install --no-save playwright` 安装。

合入 main 后，GitHub Actions 运行测试、打包静态资源并发布至 GitHub Pages。PDF.js 及其资源许可随 vendor/pdf 分发。
