const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
};
function button(text, action) {
  const node = element("button",text);
  node.type = "button";
  node.onclick = action;
  return node;
}
export function mountAccountPanel(host, account, topicName = id => id) {
  if (!host) return;
  const compact = element("span","本机记录");
  compact.className = "physics-account-local";
  if (!account.state().configured) {
    compact.title = "学习进度保存在当前浏览器";
    host.replaceChildren(compact);
    return account.subscribe(()=>{ compact.textContent=account.state().status || "本机记录"; });
  }

  const details = element("details"), summary = element("summary","学习记录"), body = element("section");
  details.className="physics-account";
  details.append(summary,body);
  host.replaceChildren(details);
  const feedback = element("p");
  feedback.setAttribute("role","status");
  let mode, generation=0;
  function task(action, message) {
    return async event => {
      const control = event?.currentTarget, gen = generation;
      if (control) control.disabled = true;
      try {
        await action();
        if (message && generation===gen) feedback.textContent = message;
      } catch (err) {
        if (generation===gen) feedback.textContent = err.status === 429 ? "请求较频繁，请稍后再试。" :
          /otp|expired|token/i.test(err.message) ? "验证信息无效或已过期，请重新获取验证码。" :
          "操作未完成，请检查网络和当前账号权限。";
      } finally { if (control) control.disabled = false; }
    };
  }
  function labelled(text, input) { const label = element("label",text); label.append(input); return label; }
  async function roster(box, offset=0) {
    const current=account.state().user?.id;
    const rows=await account.roster(offset);
    if (!box.isConnected || current!==account.state().user?.id) return;
    box.replaceChildren(element("h3","物理学习者"));
    if (!rows.length) box.append(element("p","本页暂无学习者。"));
    for(const row of rows) {
      const group=element("article"), weak=(row.weak || []).map(topicName).join("、");
      group.append(element("h4",row.email),element("p","已答 "+row.answered+" 题，当前答对 "+row.correct+" 题。最近主题为 "+(row.last ? topicName(row.last) : "尚无记录")+"。待复习主题为 "+(weak || "暂无")+"。"));
      if(row.id!==current) group.append(button(row.suspended ? "恢复物理访问":"暂停物理访问",task(async()=>{
        await account.suspend(row.id,!row.suspended);
        await roster(box,offset);
      })));
      box.append(group);
    }
    if(offset>0) box.append(button("上一页",task(()=>roster(box,Math.max(0,offset-50)))));
    if(rows.length===50) box.append(button("下一页",task(()=>roster(box,offset+50))));
  }
  function render() {
    const s=account.state(), next=s.user?.id || "guest";
    summary.textContent = s.user ? "我的学习记录" : "本机记录 · 邮箱登录";
    if(next!==mode) {
      mode=next;
      generation++;
      feedback.textContent="";
      body.replaceChildren();
      if(!s.user) {
        const form=element("form"), email=element("input"), code=element("input");
        email.type="email"; email.autocomplete="email"; email.required=true;
        code.type="text"; code.inputMode="numeric"; code.autocomplete="one-time-code"; code.required=true;
        const send=button("发送验证码",task(async()=>{
          if (!email.reportValidity()) return;
          await account.sendCode(email.value);
          feedback.textContent="已请求验证码，请查看邮箱。";
          code.focus();
        }));
        const submit=element("button","验证并登录");
        submit.type="submit";
        form.onsubmit=event=>{event.preventDefault();if(form.reportValidity()) task(()=>account.signIn(email.value,code.value))({currentTarget:submit});};
        form.append(labelled("邮箱",email),send,labelled("邮箱验证码",code),submit);
        body.append(element("p","登录后可在其他设备继续学习。共用设备请在结束时退出账号。"),form);
      } else {
        body.append(element("p","当前账号 "+s.user.email),button("同步进度",task(()=>account.sync())),
          button("退出账号",task(()=>account.logout())));
      }
      const notice=element("p");
      notice.dataset.accountStatus="";
      notice.setAttribute("aria-live","polite");
      const extras=element("div"); extras.dataset.accountExtras="";
      body.append(notice,feedback,extras);
    }
    body.querySelector("[data-account-status]").textContent=s.status;
    const extras=body.querySelector("[data-account-extras]");
    const signature=JSON.stringify([s.admin,s.importing,s.alternateDrafts]);
    if(extras.dataset.signature===signature) return;
    extras.dataset.signature=signature;
    extras.replaceChildren();
    if(s.user && s.importing) extras.append(element("p","此浏览器有游客记录。请确认这些记录属于你，再将它们导入当前账号。已有答案会保留，不同的草稿可在此查阅。"),
      button("导入我的游客记录",task(()=>account.chooseImport(true))),button("跳过导入",task(()=>account.chooseImport(false))));
    if(s.alternateDrafts.length) {
      const versions=element("details"); versions.append(element("summary","查看其他设备的草稿"));
      for(const d of s.alternateDrafts) versions.append(element("p",d.path.slice(1,-1).join(" / ")+"　"+String(d.value)));
      extras.append(versions);
    }
    if(s.admin) {
      const results=element("div");
      extras.append(button("查看物理学习者",task(()=>roster(results))),results);
    }
  }
  render();
  return account.subscribe(render);
}
