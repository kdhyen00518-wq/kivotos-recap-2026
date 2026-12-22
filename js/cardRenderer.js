// ==========================================
// 커스텀 트로피 이미지 경로 (원하는 파일명/확장자로 수정 가능)
// ==========================================
export const TROPHY_IMAGES = {
  platinum: "./assets/trophies/platinum.png",
  gold: "./assets/trophies/gold.png",
  silver: "./assets/trophies/silver.png",
};

export function getRaidTitle(raidCounts) {
  const p = raidCounts?.platinum || 0;
  const g = raidCounts?.gold || 0;
  const s = raidCounts?.silver || 0;
  const k = raidCounts?.skip || 0;
  const total = p + g + s + k;

  if (total === 0) return null;
  if (p === total) return { label: "순혈플래단", color: "#0284C7" };
  if (g === total) return { label: "순혈골드단", color: "#CA8A04" };
  if (s === total) return { label: "순혈실버단", color: "#64748B" };
  if (k === total) return { label: "쉬었음 선생", color: "#334155" };
  if (p >= 1 && p <= 2) return { label: "플래단입성성공", color: "#FF5FA2" };
  return null;
}

export const CARD_THEMES = {
  arona: {
    bg: "#EAF6FF",
    surface: "#FFFFFF",
    darkTile: "#162235",
    accent: "#16A3F5",
    pink: "#FF5FA2",
    text: "#0F172A",
    muted: "#52657E",
    border: "#B9DCF8",
    headerBg: "#0F172A",
    headerText: "#FFFFFF",
    dashed: false,
  },
  plana: {
    bg: "#0F1422",
    surface: "#182034",
    darkTile: "#1E293B",
    accent: "#38BDF8",
    pink: "#F472B6",
    text: "#F8FAFC",
    muted: "#94A3B8",
    border: "#2E3B56",
    headerBg: "#090D18",
    headerText: "#F8FAFC",
    dashed: false,
  },
  receipt: {
    bg: "#F2EFE8",
    surface: "#FFFDF7",
    darkTile: "#242424",
    accent: "#1F2937",
    pink: "#DC2626",
    text: "#171717",
    muted: "#57534E",
    border: "#B8B2A6",
    headerBg: "#171717",
    headerText: "#FFFDF7",
    dashed: true,
  },
  momotalk: {
    bg: "#FFF2F7",
    surface: "#FFFFFF",
    darkTile: "#2A1B2E",
    accent: "#FB7185",
    pink: "#38BDF8",
    text: "#1E293B",
    muted: "#64748B",
    border: "#FBCFE8",
    headerBg: "#FB7185",
    headerText: "#FFFFFF",
    dashed: false,
  },
};

const TROPHY_PALETTES = {
  platinum: { top: "#E0F2FE", mid: "#38BDF8", dark: "#0284C7", stroke: "#0369A1", star: "#FFFFFF" },
  gold:     { top: "#FEF08A", mid: "#FACC15", dark: "#CA8A04", stroke: "#854D0E", star: "#FFFBEB" },
  silver:   { top: "#F1F5F9", mid: "#CBD5E1", dark: "#64748B", stroke: "#475569", star: "#FFFFFF" },
};

function buildFallbackTrophySvg(tier) {
  const p = TROPHY_PALETTES[tier] || TROPHY_PALETTES.silver;
  return `
    <svg viewBox="0 0 40 44" xmlns="http://www.w3.org/2000/svg" aria-label="${tier}" style="width:100%;height:100%;display:block;">
      <path d="M9 8 H31 V18 C31 24.5 26.2 29 20 29 C13.8 29 9 24.5 9 18 Z" fill="${p.mid}" stroke="${p.stroke}" stroke-width="2"/>
      <path d="M9 11 H4 C4 17 6.5 21 10 21" fill="none" stroke="${p.dark}" stroke-width="2.2"/>
      <path d="M31 11 H36 C36 17 33.5 21 30 21" fill="none" stroke="${p.dark}" stroke-width="2.2"/>
      <rect x="17" y="29" width="6" height="6" fill="${p.dark}"/>
      <rect x="12" y="35" width="16" height="4" fill="${p.stroke}"/>
      <polygon points="20,13 21.8,16.8 26,17.3 22.8,20.1 23.7,24 20,22 16.3,24 17.2,20.1 14,17.3 18.2,16.8" fill="${p.star}"/>
    </svg>
  `;
}

export function getTrophySvg(tier) {
  const imgSrc = TROPHY_IMAGES[tier];
  const fallback = buildFallbackTrophySvg(tier);
  if (!imgSrc) {
    return `<span style="display:inline-block;width:44px;height:44px;">${fallback}</span>`;
  }
  return `
    <span style="display:inline-block;width:44px;height:44px;">
      <img src="${imgSrc}" alt="${tier}"
        style="width:100%;height:100%;object-fit:contain;display:block;"
        onerror="this.style.display='none';this.nextElementSibling.style.display='block';" />
      <span style="display:none;width:100%;height:100%;">${fallback}</span>
    </span>
  `;
}

function drawTrophyCanvas(ctx, x, y, size, tier) {
  const p = TROPHY_PALETTES[tier] || TROPHY_PALETTES.silver;
  ctx.save();
  ctx.translate(x, y);
  const s = size / 40;
  ctx.scale(s, s);

  ctx.strokeStyle = p.dark;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(9, 11);
  ctx.lineTo(4, 11);
  ctx.quadraticCurveTo(4, 20, 10, 21);
  ctx.moveTo(31, 11);
  ctx.lineTo(36, 11);
  ctx.quadraticCurveTo(36, 20, 30, 21);
  ctx.stroke();

  const grad = ctx.createLinearGradient(9, 7, 31, 29);
  grad.addColorStop(0, p.top);
  grad.addColorStop(0.5, p.mid);
  grad.addColorStop(1, p.dark);

  ctx.fillStyle = grad;
  ctx.strokeStyle = p.stroke;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(9, 8);
  ctx.lineTo(31, 8);
  ctx.lineTo(31, 18);
  ctx.bezierCurveTo(31, 25, 26, 29, 20, 29);
  ctx.bezierCurveTo(14, 29, 9, 25, 9, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.dark;
  ctx.fillRect(17, 29, 6, 6);
  ctx.fillStyle = p.stroke;
  ctx.fillRect(11.5, 35, 17, 4.5);

  ctx.fillStyle = p.star;
  ctx.beginPath();
  const cx = 20, cy = 18.5, outer = 5.4, inner = 2.4;
  for (let i = 0; i < 10; i++) {
    const rad = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(rad) * r;
    const py = cy + Math.sin(rad) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function loadImageSafe(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawImageCover(ctx, img, x, y, w, h, focusY = 0.5) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) * focusY;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawImageContain(ctx, img, x, y, w, h) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let dw = w, dh = h;
  if (imgRatio > boxRatio) {
    dh = w / imgRatio;
  } else {
    dw = h * imgRatio;
  }
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function strokeRectStyled(ctx, x, y, w, h, color, dashed = false) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (dashed) ctx.setLineDash([7, 5]);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawPill(ctx, x, y, text, bgColor, textColor = "#FFFFFF") {
  ctx.save();
  ctx.font = "800 18px Pretendard, sans-serif";
  const tw = ctx.measureText(text).width;
  const pw = tw + 20;
  const ph = 30;
  ctx.fillStyle = bgColor;
  ctx.fillRect(x, y, pw, ph);
  ctx.fillStyle = textColor;
  ctx.fillText(text, x + 10, y + 21);
  ctx.restore();
  return pw;
}

function drawWrappedText(ctx, text, x, y, maxW, lineH, maxLines = 2) {
  const chars = Array.from(String(text || ""));
  let line = "";
  const lines = [];

  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = ch;
      if (lines.length === maxLines) break;
    } else {
      line = test;
    }
  }
  if (lines.length < maxLines && line) {
    lines.push(line);
  } else if (lines.length === maxLines && chars.join("") !== lines.join("")) {
    let last = lines[maxLines - 1];
    while (ctx.measureText(last + "…").width > maxW && last.length > 1) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = last + "…";
  }

  lines.forEach((ln, idx) => ctx.fillText(ln, x, y + idx * lineH));
  return lines.length;
}

function drawFullBleedTile(ctx, { x, y, w, h, img, focusY = 0.22, tag, tagColor, title, sub = "", border, dashed, fallbackBg }) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (img) {
    drawImageCover(ctx, img, x, y, w, h, focusY);
  } else {
    const bgGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    bgGrad.addColorStop(0, fallbackBg);
    bgGrad.addColorStop(1, "#2B3B54");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(x, y, w, h);
  }

  const scrim = ctx.createLinearGradient(x, y, x, y + h);
  scrim.addColorStop(0, "rgba(10, 15, 28, 0.25)");
  scrim.addColorStop(0.45, "rgba(10, 15, 28, 0.08)");
  scrim.addColorStop(1, "rgba(10, 15, 28, 0.90)");
  ctx.fillStyle = scrim;
  ctx.fillRect(x, y, w, h);

  if (tag) {
    drawPill(ctx, x + 14, y + 14, tag, tagColor);
  }

  const titleFontSize = h >= 300 ? 30 : 24;
  ctx.font = `900 ${titleFontSize}px Pretendard, sans-serif`;
  ctx.fillStyle = "#FFFFFF";
  const maxW = w - 28;
  const lineH = titleFontSize + 6;
  const lineCount = Math.min(2, Math.max(1, Math.ceil(ctx.measureText(title || "").width / maxW)));
  const subOffset = sub ? 26 : 0;
  const startY = y + h - 18 - subOffset - (lineCount - 1) * lineH;

  drawWrappedText(ctx, title || "선택 안 함", x + 14, startY, maxW, lineH, 2);

  if (sub) {
    ctx.font = "600 17px Pretendard, sans-serif";
    ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
    drawWrappedText(ctx, sub, x + 14, y + h - 16, maxW, 20, 1);
  }

  ctx.restore();
  strokeRectStyled(ctx, x, y, w, h, border, dashed);
}

function drawWishTile(ctx, { x, y, w, h, img, wish, t }) {
  const isWide = w > 600;
  const portraitW = isWide ? 245 : 206;
  const portraitX = x + w - portraitW;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (img) {
    ctx.save();
    ctx.filter = "blur(18px)";
    drawImageCover(ctx, img, x - 24, y - 24, w + 48, h + 48, 0.25);
    ctx.restore();
  } else {
    const bgGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    bgGrad.addColorStop(0, t.darkTile);
    bgGrad.addColorStop(1, "#2B3B54");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(x, y, w, h);
  }

  const scrim = ctx.createLinearGradient(x, y, x + w, y);
  scrim.addColorStop(0, "rgba(10, 16, 30, 0.88)");
  scrim.addColorStop(0.68, "rgba(10, 16, 30, 0.72)");
  scrim.addColorStop(1, "rgba(10, 16, 30, 0.35)");
  ctx.fillStyle = scrim;
  ctx.fillRect(x, y, w, h);

  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(portraitX, y, portraitW, h);
    ctx.clip();
    drawImageCover(ctx, img, portraitX, y, portraitW, h, 0.16);
    ctx.restore();

    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(portraitX, y, 2, h);
  }

  const textX = x + 22;
  const textMaxW = img ? portraitX - textX - 20 : w - 44;

  drawPill(ctx, textX, y + 18, "2027 기대 학생", t.accent);

  const name = wish?.name || "선택 안 함";
  const sub = wish ? `${wish.school}${wish.isNpc ? " · NPC" : ""}` : "";
  const titleSize = isWide ? 42 : 30;
  const lineH = titleSize + 8;

  ctx.font = `900 ${titleSize}px Pretendard, sans-serif`;
  ctx.fillStyle = "#FFFFFF";
  const lineCount = Math.min(2, Math.max(1, Math.ceil(ctx.measureText(name).width / textMaxW)));
  const subOffset = sub ? 32 : 0;
  const startY = y + h - 24 - subOffset - (lineCount - 1) * lineH;

  drawWrappedText(ctx, name, textX, startY, textMaxW, lineH, 2);

  if (sub) {
    ctx.font = `700 ${isWide ? 21 : 18}px Pretendard, sans-serif`;
    ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
    drawWrappedText(ctx, sub, textX, y + h - 22, textMaxW, 24, 1);
  }

  ctx.restore();
  strokeRectStyled(ctx, x, y, w, h, t.border, t.dashed);
}

function buildBentoLayout(payload) {
  const { enabled, raidCounts } = payload;
  const rows = [];

  const halfCandidates = ["gacha", "story", "song", "meme", "wish"].filter((k) => enabled[k]);
  const halfPairs = [];
  for (let i = 0; i < halfCandidates.length; i += 2) {
    halfPairs.push(halfCandidates[i + 1] ? [halfCandidates[i], halfCandidates[i + 1]] : [halfCandidates[i]]);
  }

  const totalTrophies = raidCounts.platinum + raidCounts.gold + raidCounts.silver;
  const trophyRows = totalTrophies > 0 ? Math.ceil(totalTrophies / 15) : 0;
  const raidsHeight = totalTrophies > 0 ? 74 + trophyRows * 62 + 16 : 116;

  if (enabled.students) {
    rows.push({ items: [{ key: "students", span: 2 }], height: 392 });
  }
  if (halfPairs.length > 0) {
    const first = halfPairs.shift();
    rows.push({
      items: first.map((k) => ({ key: k, span: first.length === 1 ? 2 : 1 })),
      height: 270,
    });
  }
  if (enabled.raids) {
    rows.push({ items: [{ key: "raids", span: 2 }], height: raidsHeight });
  }
  for (const pair of halfPairs) {
    rows.push({
      items: pair.map((k) => ({ key: k, span: pair.length === 1 ? 2 : 1 })),
      height: 270,
    });
  }

  return rows;
}

export async function renderBentoCard(canvas, payload) {
  await document.fonts.ready;

  const t = CARD_THEMES[payload.skin] || CARD_THEMES.arona;
  const rows = buildBentoLayout(payload);

  const W = 1080;
  const PAD = 28;
  const CONTENT_W = W - PAD * 2; // 1024
  const GAP = 12;
  const TOP_BAR_H = 10;
  const HEADER_H = 96;
  const FOOTER_H = 38;

  const bodyH = rows.reduce((acc, r) => acc + r.height, 0) + Math.max(0, rows.length - 1) * GAP;
  const H = TOP_BAR_H + PAD + HEADER_H + GAP + bodyH + GAP + FOOTER_H + 14;

  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const imgKeys = {
    favorite: payload.students.favorite?.img,
    unexpected: payload.students.unexpected?.img,
    mvp: payload.students.mvp?.img,
    luckyPick: payload.gacha.luckyPick?.img,
    painPick: payload.gacha.painPick?.img,
    bestMain: payload.story.bestMain?.image,
    bestEvent: payload.story.bestEvent?.image,
    song: payload.song?.image,
    meme: payload.meme.image,
    nextWish: payload.wish?.img,
    trophy_platinum: TROPHY_IMAGES.platinum,
    trophy_gold: TROPHY_IMAGES.gold,
    trophy_silver: TROPHY_IMAGES.silver,
  };
  const loaded = await Promise.all(
    Object.entries(imgKeys).map(async ([k, src]) => [k, await loadImageSafe(src)])
  );
  const imgs = Object.fromEntries(loaded);

  // 배경 & 상단 그라데이션 스트립
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);

  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, t.pink);
  grad.addColorStop(1, t.accent);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, TOP_BAR_H);

  // 슬림 헤더
  const headerY = TOP_BAR_H + PAD;
  ctx.fillStyle = t.headerBg;
  ctx.fillRect(PAD, headerY, CONTENT_W, HEADER_H);

  ctx.fillStyle = t.headerText;
  ctx.font = "900 40px Pretendard, sans-serif";
  drawWrappedText(ctx, `${payload.nickname}의 2026 결산`, PAD + 26, headerY + 62, 680, 44, 1);

  ctx.fillStyle = t.accent;
  ctx.font = "800 20px Pretendard, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("SCHALE REPORT · KR", PAD + CONTENT_W - 26, headerY + 56);
  ctx.textAlign = "left";

  // Bento Grid 블록 렌더링
  let curY = headerY + HEADER_H + GAP;

  for (const row of rows) {
    const colW = row.items.length === 2 ? (CONTENT_W - GAP) / 2 : CONTENT_W;

    row.items.forEach((item, colIdx) => {
      const bx = PAD + colIdx * (colW + GAP);
      const bw = item.span === 2 ? CONTENT_W : colW;
      const bh = row.height;

      if (item.key === "students") {
        const subGap = 10;
        const tileW = (bw - subGap * 2) / 3;
        const list = [
          { tag: "올해의 최애", color: t.accent, st: payload.students.favorite, img: imgs.favorite },
          { tag: "의외의 입덕", color: t.pink, st: payload.students.unexpected, img: imgs.unexpected },
          { tag: "최고 일꾼", color: t.accent, st: payload.students.mvp, img: imgs.mvp },
        ];
        list.forEach((entry, i) => {
          drawFullBleedTile(ctx, {
            x: bx + i * (tileW + subGap),
            y: curY,
            w: tileW,
            h: bh,
            img: entry.img,
            focusY: 0.18,
            tag: entry.tag,
            tagColor: entry.color,
            title: entry.st?.name || "미선택",
            sub: entry.st?.school || "",
            border: t.border,
            dashed: t.dashed,
            fallbackBg: t.darkTile,
          });
        });
      } else if (item.key === "gacha") {
        const barH = 44;
        ctx.fillStyle = t.surface;
        ctx.fillRect(bx, curY, bw, barH);
        strokeRectStyled(ctx, bx, curY, bw, barH, t.border, t.dashed);

        ctx.fillStyle = t.text;
        ctx.font = "900 20px Pretendard, sans-serif";
        ctx.fillText("올해의 가챠", bx + 16, curY + 29);

        drawPill(ctx, bx + bw - 128, curY + 7, `천장 ${payload.gacha.sparkCount}회`, t.pink);

        const splitGap = 8;
        const halfW = (bw - splitGap) / 2;
        const imgY = curY + barH + 6;
        const imgH = bh - barH - 6;

        drawFullBleedTile(ctx, {
          x: bx,
          y: imgY,
          w: halfW,
          h: imgH,
          img: imgs.luckyPick,
          focusY: 0.2,
          tag: "최고 비틱",
          tagColor: t.accent,
          title: payload.gacha.luckyPick?.name || "-",
          border: t.border,
          dashed: t.dashed,
          fallbackBg: t.darkTile,
        });
        drawFullBleedTile(ctx, {
          x: bx + halfW + splitGap,
          y: imgY,
          w: halfW,
          h: imgH,
          img: imgs.painPick,
          focusY: 0.2,
          tag: "최고 폭사",
          tagColor: t.pink,
          title: payload.gacha.painPick?.name || "-",
          border: t.border,
          dashed: t.dashed,
          fallbackBg: t.darkTile,
        });
      } else if (item.key === "raids") {
        ctx.fillStyle = t.surface;
        ctx.fillRect(bx, curY, bw, bh);
        strokeRectStyled(ctx, bx, curY, bw, bh, t.border, t.dashed);

        const c = payload.raidCounts;
        ctx.fillStyle = t.text;
        ctx.font = "900 22px Pretendard, sans-serif";
        const raidTitle = "총력전 · 대결전";
        ctx.fillText(raidTitle, bx + 20, curY + 38);

        const raidBadge = getRaidTitle(c);
        if (raidBadge) {
          const titleW = ctx.measureText(raidTitle).width;
          drawPill(ctx, bx + 20 + titleW + 14, curY + 15, raidBadge.label, raidBadge.color);
        }

        ctx.font = "800 20px Pretendard, sans-serif";
        ctx.textAlign = "right";
        ctx.fillStyle = t.muted;
        ctx.fillText(`플래 ${c.platinum}  ·  골드 ${c.gold}  ·  실버 ${c.silver}  ·  유기 ${c.skip}`, bx + bw - 20, curY + 38);
        ctx.textAlign = "left";

        const trophies = [
          ...Array(c.platinum).fill("platinum"),
          ...Array(c.gold).fill("gold"),
          ...Array(c.silver).fill("silver"),
        ];

        if (trophies.length === 0) {
          ctx.fillStyle = t.muted;
          ctx.font = "700 20px Pretendard, sans-serif";
          ctx.fillText(`올해 총력전 · 대결전 휴식 (유기 ${c.skip}회)`, bx + 20, curY + 84);
        } else {
          const perRow = 15;
          const iconSize = 52;
          const innerPad = 24;
          const cellW = (bw - innerPad * 2) / perRow;
          const cellH = 62;
          const offsetX = (cellW - iconSize) / 2;

          trophies.forEach((tier, i) => {
            const r = Math.floor(i / perRow);
            const col = i % perRow;
            const tx = bx + innerPad + col * cellW + offsetX;
            const ty = curY + 60 + r * cellH;
            const customImg = imgs[`trophy_${tier}`];

            if (customImg) {
              drawImageContain(ctx, customImg, tx, ty, iconSize, iconSize);
            } else {
              drawTrophyCanvas(ctx, tx, ty, iconSize, tier);
            }
          });
        }
      } else if (item.key === "story") {
        const isWide = bw > 600;
        const subGap = 8;
        if (isWide) {
          const halfW = (bw - subGap) / 2;
          drawFullBleedTile(ctx, {
            x: bx, y: curY, w: halfW, h: bh,
            img: imgs.bestMain, focusY: 0.5,
            tag: "최고의 메인 스토리", tagColor: t.accent,
            title: payload.story.bestMain?.title || "선택 안 함",
            border: t.border, dashed: t.dashed, fallbackBg: t.darkTile,
          });
          drawFullBleedTile(ctx, {
            x: bx + halfW + subGap, y: curY, w: halfW, h: bh,
            img: imgs.bestEvent, focusY: 0.5,
            tag: "최고의 이벤트 스토리", tagColor: t.pink,
            title: payload.story.bestEvent?.title || "선택 안 함",
            border: t.border, dashed: t.dashed, fallbackBg: t.darkTile,
          });
        } else {
          const halfH = (bh - subGap) / 2;
          drawFullBleedTile(ctx, {
            x: bx, y: curY, w: bw, h: halfH,
            img: imgs.bestMain, focusY: 0.5,
            tag: "메인 스토리", tagColor: t.accent,
            title: payload.story.bestMain?.title || "선택 안 함",
            border: t.border, dashed: t.dashed, fallbackBg: t.darkTile,
          });
          drawFullBleedTile(ctx, {
            x: bx, y: curY + halfH + subGap, w: bw, h: halfH,
            img: imgs.bestEvent, focusY: 0.5,
            tag: "이벤트 스토리", tagColor: t.pink,
            title: payload.story.bestEvent?.title || "선택 안 함",
            border: t.border, dashed: t.dashed, fallbackBg: t.darkTile,
          });
        }
      } else if (item.key === "song") {
        drawFullBleedTile(ctx, {
          x: bx, y: curY, w: bw, h: bh,
          img: imgs.song, focusY: 0.5,
          tag: "2026 올해의 노래", tagColor: t.accent,
          title: payload.song?.title || "선택 안 함",
          sub: payload.song?.artist || "",
          border: t.border, dashed: t.dashed, fallbackBg: t.darkTile,
        });
      } else if (item.key === "meme") {
        drawFullBleedTile(ctx, {
          x: bx, y: curY, w: bw, h: bh,
          img: imgs.meme, focusY: 0.5,
          tag: "2026 최고의 밈", tagColor: t.pink,
          title: payload.meme.title || "선택 안 함",
          sub: payload.meme.desc || "",
          border: t.border, dashed: t.dashed, fallbackBg: t.darkTile,
        });
      } else if (item.key === "wish") {
        drawWishTile(ctx, {
          x: bx,
          y: curY,
          w: bw,
          h: bh,
          img: imgs.nextWish,
          wish: payload.wish,
          t,
        });
      }
    });

    curY += row.height + GAP;
  }

  // 하단 푸터
  ctx.fillStyle = t.muted;
  ctx.font = "700 18px Pretendard, sans-serif";
  ctx.fillText("KIVOTOS WRAPPED 2026", PAD, H - 18);
}