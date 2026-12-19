"use strict";

for (const canvas of document.querySelectorAll("canvas[data-points]")) {
    const source = document.getElementById(canvas.dataset.points);
    let points = JSON.parse(source.textContent).map(({time, amount}) => ({time: Date.parse(time), amount}));
    canvas.addEventListener("preview", event => {
        points = event.detail;
        draw();
    });
    const formatter = new Intl.DateTimeFormat("zh-CN", {
        month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
        timeZone: canvas.dataset.zone,
    });

    function draw() {
        const {width, height} = canvas.getBoundingClientRect();
        if (!points.length || width < 110 || height < 100) return;
        const ctx = canvas.getContext("2d");
        const scale = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        ctx.scale(scale, scale);
        const left = Math.min(82, width * 0.28);
        const right = width - 18;
        const top = 17;
        const bottom = height - 38;
        const first = points[0].time;
        const last = points.at(-1).time;
        const max = Math.max(...points.map(point => point.amount));
        const x = t => first === last ? (left + right) / 2 : left + (t - first) / (last - first) * (right - left);
        const y = amount => bottom - amount / max * (bottom - top);
        ctx.font = "12px system-ui";
        ctx.textBaseline = "middle";
        ctx.textAlign = "right";
        ctx.fillStyle = "#a0b5c0";
        ctx.strokeStyle = "#263b49";
        for (let index = 0; index <= 4; index++) {
            const amount = max * index / 4;
            ctx.beginPath();
            ctx.moveTo(left, y(amount));
            ctx.lineTo(right, y(amount));
            ctx.stroke();
            ctx.fillText(Number(amount.toPrecision(4)).toString(), left - 7, y(amount));
        }
        ctx.textAlign = first === last ? "center" : "left";
        ctx.fillText(formatter.format(first), x(first), bottom + 18);
        if (first !== last) {
            ctx.textAlign = "right";
            ctx.fillText(formatter.format(last), x(last), bottom + 18);
        }
        ctx.beginPath();
        for (const [index, point] of points.entries()) {
            if (index) ctx.lineTo(x(point.time), y(point.amount));
            else ctx.moveTo(x(point.time), y(point.amount));
        }
        ctx.strokeStyle = "#59aafa";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#8cdde0";
        for (const point of points) {
            ctx.beginPath();
            ctx.fillStyle = point.draft ? "#ffb467" : "#8cdde0";
            ctx.arc(x(point.time), y(point.amount), point.draft ? 6 : 3.5, 0, 2 * Math.PI);
            ctx.fill();
        }
    }

    new ResizeObserver(draw).observe(canvas);
    draw();
}
