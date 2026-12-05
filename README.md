# 相互作用——力 · 力学实验室

面向高一学生的人教版物理必修第一册第三章互动学习站。学生可按七个主题或教材五节进入学习，在实验台改变条件，完成即时题并回看教材。学习进度和解题草稿保存在当前浏览器。

[进入力学实验室](https://actcooljason-droid.github.io/gaoyi-force-lab/)　[查看验收清单](验收清单.md)

## 课堂使用

首页打开滑动摩擦力实验。先判断木板对木块的摩擦力方向，再改变木板速度或切换参照物。选择匀速牵引测量后，可以改变质量或接触材料，记录支持力与拉力并观察散点图。手机上通过“知识、学习、验证”切换栏目。

教材阅读与同步原题使用学生本机的人教版物理必修第一册 PDF（134 页）。首次在“查看教材”或“查看题面与配图”中选择文件，确认版本后即可按印刷页或题号阅读。浏览器本地保存教材，清理网站数据后需重新选取。课件、即时题和原创解析可独立使用。

## 本地运行与测试

在仓库根目录执行 `python3 -m http.server 4287`，用浏览器打开本机 4287 端口。执行 `node --test tests/*.test.mjs` 检查课程、教材索引和数值模型。浏览器验收使用 Playwright 和 Chromium，可将 `COURSE_FULL=1`、`COURSE_CHANNEL=chrome`、`COURSE_TEXTBOOK`（本机原书绝对路径）及 `COURSE_URL` 传给 `node tests/browser.cjs`。逐题核对所有答案、订正和真实教材选区可使用相同环境运行 `node tests/quiz-browser.cjs`。浏览器测试依赖可通过 `npm install --no-save playwright` 安装。

合入 main 后，GitHub Actions 运行测试、打包静态资源并发布至 GitHub Pages。PDF.js 及其资源许可随 vendor/pdf 分发。
