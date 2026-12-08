# 物理学习记录的可选云端接口

## 一、当前运行方式

网页默认使用本机记录。学习者无需账号即可保存和恢复进度，已有第三章数据继续使用当前浏览器的 `force-course-v1`。清除网站数据或更换浏览器会影响本机记录。未配置后端时，页面只显示「本机记录」，不会请求 Supabase，也没有邮箱输入框。

## 二、日后启用邮箱验证码

在选定的 Supabase 项目中，按迁移文件顺序执行 `migrations/202612080001_physics_force_lab.sql` 一次。迁移会新建 `physics_force` 私有 schema，并在公开 API 中定义三个带有 `physics_force_` 前缀的函数。可以通过项目 SQL Editor 执行。若使用迁移系统，请沿用该项目已有的迁移履历。

在 Authentication 中启用 Email 和所需的用户注册策略，配置可送达学习者邮箱的 SMTP。将 Magic Link 邮件正文设为直接展示 `{{ .Token }}`，并检查新用户确认邮件及对目标地址的送达情况。页面调用 GoTrue 的 `/otp` 和 `/verify` 完成登录。验证码位数和时效使用项目设置，页面只在收到真实验证成功且成功读取物理学习服务后才显示已登录。[Supabase 邮箱验证码说明](https://supabase.com/docs/guides/auth/auth-email-passwordless)

在 GitHub Actions 的仓库变量中填写 `PHYSICS_SUPABASE_URL` 和 `PHYSICS_SUPABASE_PUBLISHABLE_KEY`。构建阶段运行 `node account/configure.mjs site/account/config.mjs`，将公开配置写入静态发布目录。变量全部留空即可使用本机模式。生成器拒绝私密密钥及仅填写一个变量的配置。数据库密码、管理员令牌、SMTP 凭证和 service_role 密钥均属于服务端。[Supabase 密钥说明](https://supabase.com/docs/guides/getting-started/api-keys)

若需要物理管理员，将已验证用户的 UUID 由项目所有者写入下表。管理员首次访问物理课程后能看到已实际登录过本课程的学习者、答题数和待复习主题。通过管理界面暂停或恢复的范围仅限此物理课程的云端读写，本机游客课程仍然开放。

```sql
insert into physics_force.administrators (user_id)
values ('替换为已确认的管理员 UUID'::uuid)
on conflict do nothing;
```

## 三、保存、恢复与设备共用

`createPhysicsAccount({onHydrate})` 返回同步可读的 `initialState`、同步本地保存函数 `save(state)` 和异步启动函数 `start()`。`onHydrate(state, reason)` 在账号变更及跨设备进度合并时更新课程界面。`mountAccountPanel(host, account, topicName)` 安装对应的本机状态或邮箱入口。课程位置由调用方保存在 `resume`，答题历史宜按唯一作答 ID 分别存储。

邮箱会话保存在当前标签页的 sessionStorage。账号数据及待同步队列按物理项目地址和用户 ID 分区。已登录用户掉线后仍可保存，恢复连接时会补传。重新加载时，必须先验证该账号的云端访问权限才会显示账号数据。退出会话后立刻恢复游客视图，另一个用户登录时只看到自己的账号分区。本机上的浏览器存储仍归同一操作系统用户所有，共用设备的用户用完应退出，私密设备可使用独立系统账户或浏览器配置文件。

每批操作带唯一 ID，服务端按学习者串行确认并向客户端分页返回事件。不同题目、不同字段分别合并；同一题的并发草稿会保留多个版本，可在账户面板查阅。游客进度仅在学习者选择导入后才写入账号。导入会补充账号中缺少的字段，保留已有答案，同时保留不同的游客草稿。原始游客数据始终留在本机。暂停访问的账号不能继续读写物理云记录，恢复后可再次登录和同步本机待传记录。

## 四、本地验收

在课程目录运行 `node --test tests/account.test.mjs`，可验证游客兼容、双端合并、掉线重试、会话切换和 HTTP 接口。运行 `node tests/account-postgres.mjs` 时需要可导入的 `@electric-sql/pglite`，也可通过环境变量 `PGLITE_MODULE` 指定临时安装目录中的模块文件。该脚本在临时 PostgreSQL 实例中执行实际迁移，创建测试角色，验证自读权限、重复写入、非管理员访问及物理课程范围内的停用与恢复。正式启用前，仍需用正式项目和实际收件邮箱验收验证码送达及两台设备间续学。

浏览器端可使用 Playwright 和本机 Chrome 运行 `node tests/account-browser.cjs`。测试在隔离页面中截获网络请求，覆盖未配置时纯本机运行、刷新恢复、显式导入、切换账号和重新登录取回个人草稿。
