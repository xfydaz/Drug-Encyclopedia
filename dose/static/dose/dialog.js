"use strict";
const editorPath = path => /^\/admin\/.+\/(add|change|password)\/$/.test(path);
let changed = false;
document.addEventListener("input", e => { if(e.target.closest("#content-main form")) changed=true; });
document.addEventListener("change", e => { if(e.target.closest("#content-main form")) changed=true; });
document.addEventListener("submit", () => {changed=false;});
window.addEventListener("beforeunload", e=>{if(changed){e.preventDefault();e.returnValue="";}});
function showEditor(url, related, label) {
    const dialog=document.createElement("dialog");
    dialog.className="editor-dialog";
    const header=document.createElement("header"), title=document.createElement("strong");
    title.textContent=label || "编辑";
    const close=document.createElement("button");
    close.type="button";close.textContent="取消 / 关闭";
    const frame=document.createElement("iframe");frame.title=title.textContent;
    function dismiss(){
        if(frame.contentWindow?.hasEditorChanges?.() && !confirm("放弃尚未保存的修改？")) return;
        dialog.close();dialog.remove();
    }
    close.onclick=dismiss;
    dialog.oncancel=e=>{e.preventDefault();dismiss();};
    header.append(title,close);dialog.append(header,frame);document.body.append(dialog);
    frame.onload=()=>{
        const doc=frame.contentDocument;
        if(!doc || frame.contentWindow.location.href==="about:blank")return;
        const response=doc.querySelector("#django-admin-popup-response-constants");
        if(response && related){
            const data=JSON.parse(response.dataset.popupResponse);
            const proxy=frame.contentWindow;proxy.name=related;
            try { if(data.action==="change") window.dismissChangeRelatedObjectPopup(proxy,data.value,data.obj,data.new_value);
            else window.dismissAddRelatedObjectPopup(proxy,data.value,data.obj);
            } finally {dialog.close();dialog.remove();changed=true;} return;
        }
        if(doc.body.classList.contains("change-list") || doc.body.classList.contains("dashboard")){
            dialog.close();dialog.remove();location.reload();return;
        }
        title.textContent=doc.querySelector("#content h1")?.textContent || label;
    };
    dialog.showModal();frame.src=url;
}
window.hasEditorChanges=()=>changed;
if(window.parent!==window) document.documentElement.classList.add("embedded-editor");
document.addEventListener("click",e=>{
    const link=e.target.closest("a[href]");
    if(!link || e.ctrlKey || e.metaKey || e.shiftKey || link.origin!==location.origin || !editorPath(link.pathname))return;
    e.preventDefault();e.stopImmediatePropagation();
    const url=new URL(link.href);
    const related=link.classList.contains("related-widget-wrapper-link") ? link.id.replace(/^(add|change|view)_/,"") : "";
    if(related)url.searchParams.set("_popup","1");
    showEditor(url,related,link.innerText || link.title);
},true);
if(window.top===window && editorPath(location.pathname) && !window.opener){
    const dialog=document.createElement("dialog");dialog.className="editor-dialog direct";
    const close=document.createElement("button");close.type="button";close.textContent="取消 / 关闭";
    close.onclick=()=>location.assign(location.pathname.replace(/(?:[^/]+\/change|add)\/$/,""));
    dialog.oncancel=e=>{e.preventDefault();close.click();};
    dialog.append(close,document.querySelector("#content"));document.body.append(dialog);dialog.showModal();
}
const article=document.querySelector(".model-article #article_form");
if(article){
    const text=article.querySelector("#id_body");
    const tools=article.querySelector(".writing-tools");
    for(const [label,front,back] of [["标题","## ",""],["加粗","**","**"],["列表","- ",""],["引用","> ",""],["链接","[","](https://)"],["表格","| 列一 | 列二 |\n| --- | --- |\n| "," |  |"]]){
        const btn=document.createElement("button");btn.type="button";btn.textContent=label;
        btn.onclick=()=>{text.setRangeText(front+(text.value.slice(text.selectionStart,text.selectionEnd)||"文字")+back,text.selectionStart,text.selectionEnd,"end");text.focus();text.dispatchEvent(new Event("input",{bubbles:true}));};
        tools?.append(btn);
    }
    const cover=article.querySelector("#id_cover");
    if(cover){
        const box=document.createElement("div");box.className="cover-box";
        box.innerHTML='<label>封面图片<input type="file" accept="image/jpeg,image/png,image/webp"></label><img alt="封面预览"><button type="button">移除封面</button><small role="status"></small>';
        const row=cover.closest(".form-row");row.hidden=false;row.style.display="block";row.append(box);
        const file=box.querySelector("input"),img=box.querySelector("img"),status=box.querySelector("small");
        function render(){img.hidden=!cover.value;if(cover.value)img.src="/illustrations/"+cover.value+"/";box.querySelector("button").hidden=!cover.value;}
        async function upload(f){if(!f)return;try{
            const bitmap=await createImageBitmap(f),canvas=document.createElement("canvas"),s=Math.min(1,1500/Math.max(bitmap.width,bitmap.height));
            canvas.width=Math.max(1,Math.round(bitmap.width*s));canvas.height=Math.max(1,Math.round(bitmap.height*s));
            canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
            const blob=await new Promise(ok=>canvas.toBlob(ok,"image/webp",0.78));
            const data=new FormData();data.append("image",blob,"cover.webp");status.textContent="正在上传…";
            const res=await fetch("/editor/upload/",{method:"POST",body:data,headers:{"X-CSRFToken":article.querySelector("[name=csrfmiddlewaretoken]").value}});
            if(!res.ok)throw Error();cover.value=(await res.json()).url.split("/")[2];changed=true;render();status.textContent="已上传，保存后生效";
        }catch{status.textContent="上传失败，请重试";}}
        file.onchange=()=>upload(file.files[0]);box.ondragover=e=>e.preventDefault();box.ondrop=e=>{e.preventDefault();upload(e.dataTransfer.files[0]);};
        box.querySelector("button").onclick=()=>{cover.value="";changed=true;render();};render();
    }
    const published=article.querySelector("#id_published"),save=article.querySelector("[name=_save]");
    if(save && published){
        const draft=document.createElement("button");draft.type="button";draft.textContent="保存草稿";save.before(draft);
        save.value=published.checked?"保存更新":"发布文章";
        draft.onclick=()=>{published.checked=false;article.requestSubmit(save);};
        save.addEventListener("click",()=>{published.checked=true;});
    }
}


