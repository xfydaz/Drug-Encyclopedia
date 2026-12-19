const search = document.querySelector("#menu-search");
if (search) {
    search.addEventListener("input", () => {
        for (const link of document.querySelectorAll(".staff-menu a")) {
            link.hidden = !link.textContent.includes(search.value.trim());
        }
    });
}
const table = document.querySelector("#result_list");
if (table) {
    const labels = Array.from(table.tHead.rows[0].cells, cell => cell.innerText.trim());
    for (const row of table.tBodies[0].rows) {
        Array.from(row.cells).forEach((cell, i) => cell.dataset.label = labels[i]);
    }
    table.classList.add("mobile-list");
}
const filters = document.querySelector("#changelist-filter");
if (filters && matchMedia("(max-width: 850px)").matches) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "filter-button";
    toggle.textContent = "展开筛选";
    filters.hidden = true;
    toggle.onclick = () => {
        filters.hidden = !filters.hidden;
        toggle.textContent = filters.hidden ? "展开筛选" : "收起筛选";
    };
    document.querySelector("#changelist").prepend(toggle, filters);
}
const bodyField = document.querySelector(".model-article #id_body");
if (bodyField && !bodyField.disabled) {
    const tools = document.createElement("div");
    tools.className = "writing-tools";
    tools.innerHTML = '<button type="button">＋ 插入图片</button><button type="button">预览正文</button><input hidden type="file" accept="image/jpeg,image/png,image/webp"><span role="status"></span>';
    const [insert, preview] = tools.querySelectorAll("button");
    const file = tools.querySelector("input");
    const status = tools.querySelector("span");
    const panel = document.createElement("div");
    panel.className = "article-preview";
    panel.hidden = true;
    bodyField.before(tools);
    bodyField.after(panel);
    async function post(action, data) {
        const response = await fetch("/editor/" + action + "/", {
            method: "POST", body: data,
            headers: {"X-CSRFToken": document.querySelector("[name=csrfmiddlewaretoken]").value}
        });
        if (!response.ok || response.redirected) throw new Error();
        return response.json();
    }
    insert.onclick = () => file.click();
    file.onchange = async () => {
        if (!file.files.length) return;
        insert.disabled = true;
        status.textContent = "正在处理图片…";
        try {
            const image = await createImageBitmap(file.files[0]);
            const canvas = document.createElement("canvas");
            const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
            canvas.width = Math.max(1, Math.round(image.width * scale));
            canvas.height = Math.max(1, Math.round(image.height * scale));
            canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
            image.close();
            const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.82));
            const data = new FormData();
            data.append("image", blob, "image.webp");
            const result = await post("upload", data);
            bodyField.setRangeText("\n\n![文章配图](" + result.url + ")\n\n", bodyField.selectionStart, bodyField.selectionStart, "end");
            bodyField.dispatchEvent(new Event("input"));
            status.textContent = "已插入，请保存文章";
        } catch {
            status.textContent = "上传失败，请尝试更小的图片或重新登录";
        } finally {
            file.value = "";
            insert.disabled = false;
        }
    };
    function closePreview() {
        panel.hidden = true;
        preview.textContent = "预览正文";
    }
    bodyField.addEventListener("input", closePreview);
    preview.onclick = async () => {
        if (!panel.hidden) return closePreview();
        try {
            panel.innerHTML = (await post("preview", new URLSearchParams({body: bodyField.value}))).html;
            panel.hidden = false;
            preview.textContent = "收起预览";
        } catch {
            status.textContent = "预览失败，请检查登录状态";
        }
    };
}
