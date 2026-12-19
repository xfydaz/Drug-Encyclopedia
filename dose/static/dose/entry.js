"use strict";
const find = selector => document.querySelector(selector);
const nameField = find("#id_medicine");
const drugs = [...document.querySelectorAll(".drug")];
const recent = JSON.parse(find("#recent").textContent);
const amount = find("#id_amount");
const unit = find("#id_unit");
const time = find("#id_taken_at");
const slider = find("#scale input");
const lookup = find("#lookup");
const preview = find(".preview");
const chosen = find("#chosen");

function selectDrug(button, custom = false) {
    find("#picker").hidden = Boolean(button || custom);
    find("#details").hidden = !button && !custom;
    nameField.parentElement.hidden = !custom;
    nameField.required = custom;
    chosen.hidden = !button;
    if (button) {
        nameField.value = button.dataset.name;
        find("#chosen strong").textContent = nameField.value;
        find("#chosen p").textContent = button.dataset.summary;
        find("#chosen a").href = button.dataset.url;
    }
    refresh();
}

function refresh() {
    const value = amount.valueAsNumber;
    const valid = value > 0 && amount.validity.valid;
    find("#scale").hidden = !valid;
    if (valid) {
        if (document.activeElement !== slider) {
            slider.max = Math.min(9999999.999, value * 2);
            slider.value = value;
        }
        find("#scale output").textContent = value + " " + unit.value;
    }
    const date = Date.parse(time.value + "+08:00");
    preview.hidden = !valid || !unit.value || !nameField.value.trim() || !Number.isFinite(date);
    if (preview.hidden) return;
    const data = recent.filter(row => row.name === nameField.value.trim() && row.unit === unit.value)
        .map(row => ({time: Date.parse(row.time), amount: row.amount}));
    find(".preview p").textContent = "橙点为本次输入 · 最近 90 条记录中同药同单位 " + data.length + " 条 · " + unit.value;
    data.push({time: date, amount: value, draft: true});
    data.sort((a,b) => a.time - b.time);
    find("#draft").dispatchEvent(new CustomEvent("preview", {detail: data}));
}

lookup.oninput = () => {
    for (const drug of drugs) drug.hidden = !drug.dataset.key.toLowerCase().includes(lookup.value.trim().toLowerCase());
};
lookup.onkeydown = event => {
    if (event.key === "Enter") {
        event.preventDefault();
        drugs.find(drug => !drug.hidden)?.click();
    }
};
for (const button of drugs) button.onclick = () => selectDrug(button);
find("#custom").onclick = () => {
    nameField.value = lookup.value.trim();
    selectDrug(null, true);
    nameField.focus();
};
find("#change").onclick = () => {
    nameField.value = "";
    lookup.value = "";
    lookup.oninput();
    selectDrug(null);
    lookup.focus();
};
slider.oninput = () => { amount.value = slider.value; refresh(); };
for (const field of [amount, unit, time, nameField]) field.addEventListener("input", refresh);
selectDrug(drugs.find(button => button.dataset.name === nameField.value), Boolean(nameField.value || find(".errorlist")));
