"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Sparkles,
  Image as ImageIcon,
  Play,
  Pause,
  Globe,
  ExternalLink,
  Search,
  Paperclip,
} from "lucide-react";
import type {
  CanvasRouteAnimation,
  CanvasSlideData,
} from "@/app/api/ai/canvas-summary/route";

interface CanvasSummaryStageProps {
  slide: CanvasSlideData;
  slideIndex: number;
  totalInGroup: number;
  globalIndex?: number;
  totalGlobalSlides?: number;
  animate2D: boolean;
  fullscreen?: boolean;
  onToggleAnimate2D: () => void;
  onMagnifierChange?: (active: boolean) => void;
  onOpenReferences?: () => void;
}

const CANVAS_W = 1280;
const CANVAS_H = 720;
// รัศมีวงกลมครอบคลุมพื้นที่ ~1/4 ของหน้าจอ (π * 271^2 ≈ 230,722 จาก 1280*720 = 921,600)
const MAGNIFIER_RADIUS = 271;
const MAGNIFIER_ZOOM = 2.0;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapThaiText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const lines: string[] = [];
  let current = "";

  // แบ่งตามช่องว่างก่อน แล้วจึงตัดรายตัวอักษรกรณีคำไทยยาวติดกัน
  const words = clean.split(" ");
  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    const word = words[wIdx];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else if (ctx.measureText(word).width > maxWidth) {
      // คำเดี่ยวยาวเกิน maxWidth -> ตัดทีละตัวอักษร
      for (const ch of word) {
        const next = current + ch;
        if (ctx.measureText(next).width <= maxWidth) {
          current = next;
        } else {
          if (current) lines.push(current);
          current = ch;
          if (lines.length >= maxLines) break;
        }
      }
      if (lines.length >= maxLines) break;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && clean.length > lines.join("").length + 4) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] =
      last.length > 3 ? `${last.slice(0, last.length - 2)}…` : `${last}…`;
  }
  return lines;
}

/**
 * วาดแอนิเมชันเวกเตอร์ 2 มิติ (2D Procedural Scene) ประจำแต่ละคณะ/ธีม
 */
function draw2DScene(
  ctx: CanvasRenderingContext2D,
  theme: CanvasSlideData["sceneTheme"],
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  accent: string
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.clip();

  // พื้นหลังไล่สีแบบ Deep Studio
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, "#0f172a");
  bg.addColorStop(1, "#1e293b");
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  // เส้นกริดจางๆ
  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  for (let gx = x; gx < x + w; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let gy = y; gy < y + h; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }

  const cx = x + w / 2;
  const cy = y + h / 2;

  if (theme === "sports") {
    // สนามกีฬา 2D + เส้นสนาม + ลูกบอลเด้งเป็นเส้นโค้ง + ธงสะบัด
    ctx.fillStyle = "rgba(16, 185, 129, 0.22)";
    drawRoundedRect(ctx, x + 36, y + 66, w - 72, h - 120, 26);
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.7)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // เส้นกลางสนาม + วงกลมกลาง
    ctx.beginPath();
    ctx.moveTo(cx, y + 66);
    ctx.lineTo(cx, y + h - 54);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 6, 36, 0, Math.PI * 2);
    ctx.stroke();

    // ลูกบอลวิ่งเป็นเส้นโค้ง 2D
    const phase = (t * 0.9) % 1;
    const bx = x + 70 + phase * (w - 140);
    const by = cy + 6 - Math.abs(Math.sin(phase * Math.PI * 2)) * 68;
    ctx.fillStyle = "rgba(250, 204, 21, 0.25)";
    ctx.beginPath();
    ctx.arc(bx, by, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();

    // ธง 2D โบกสะบัด 2 ด้าน
    for (const fx of [x + 58, x + w - 58]) {
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx, y + 60);
      ctx.lineTo(fx, y + 22);
      ctx.stroke();
      const wave = Math.sin(t * 4 + fx) * 4;
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.moveTo(fx, y + 22);
      ctx.quadraticCurveTo(fx + 14, y + 26 + wave, fx + 28, y + 30);
      ctx.lineTo(fx, y + 38);
      ctx.closePath();
      ctx.fill();
    }
  } else if (theme === "finance") {
    // กราฟแท่ง 2D พุ่งขึ้น + เส้นแนวโน้มเรืองแสง
    const bars = [0.42, 0.65, 0.55, 0.82, 0.94];
    const barW = 46;
    const gap = 22;
    const startX = cx - (bars.length * (barW + gap) - gap) / 2;
    const baseY = y + h - 56;
    const maxBarH = h - 130;

    bars.forEach((ratio, idx) => {
      const pulse = 0.92 + 0.08 * Math.sin(t * 2.2 + idx * 0.9);
      const bh = maxBarH * ratio * pulse;
      const bx = startX + idx * (barW + gap);
      const grad = ctx.createLinearGradient(bx, baseY - bh, bx, baseY);
      grad.addColorStop(0, "#38bdf8");
      grad.addColorStop(1, accent);
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, bx, baseY - bh, barW, bh, 8);
      ctx.fill();
    });

    // เส้นคลื่นแนวโน้มด้านบน
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    ctx.beginPath();
    bars.forEach((ratio, idx) => {
      const bx = startX + idx * (barW + gap) + barW / 2;
      const by = baseY - maxBarH * ratio - 18 + Math.sin(t * 2.5 + idx) * 6;
      if (idx === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    });
    ctx.stroke();
  } else if (theme === "ceremony") {
    // เวทีกลาง 2D + แสงสปอตไลต์ส่ายไปมา + ดาว/ประกายไฟลอยขึ้น
    for (let i = 0; i < 3; i++) {
      const sx = x + 90 + i * ((w - 180) / 2);
      const angle = Math.sin(t * 1.4 + i * 2) * 0.35;
      ctx.save();
      ctx.translate(sx, y + 10);
      ctx.rotate(angle);
      const beam = ctx.createLinearGradient(0, 0, 0, h - 50);
      beam.addColorStop(
        0,
        i === 1 ? "rgba(251, 191, 36, 0.45)" : "rgba(192, 132, 252, 0.35)"
      );
      beam.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(12, 0);
      ctx.lineTo(75, h - 50);
      ctx.lineTo(-75, h - 50);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // แท่นเวทีด้านล่าง
    ctx.fillStyle = "rgba(248, 250, 252, 0.14)";
    drawRoundedRect(ctx, x + 50, y + h - 74, w - 100, 32, 10);
    ctx.fill();

    // ประกายดาวลอยขึ้น
    for (let p = 0; p < 14; p++) {
      const px = x + 40 + ((p * 67) % (w - 80));
      const py = y + h - 70 - (((t * 38 + p * 29) % (h - 90)));
      ctx.fillStyle = p % 2 === 0 ? "#fde047" : "#f472b6";
      ctx.beginPath();
      ctx.arc(px, py, 3 + (p % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === "docs") {
    // ไทม์ไลน์ 2D + โหนดเอกสารเรืองแสงวิ่งตามเส้น
    const lineY = cy;
    ctx.strokeStyle = "rgba(96, 165, 250, 0.45)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 48, lineY);
    ctx.lineTo(x + w - 48, lineY);
    ctx.stroke();

    const nodes = 4;
    for (let i = 0; i < nodes; i++) {
      const nx = x + 76 + (i * (w - 152)) / (nodes - 1);
      const active = Math.floor(t * 1.2) % nodes === i;
      ctx.fillStyle = active ? "#34d399" : "#3b82f6";
      ctx.beginPath();
      ctx.arc(nx, lineY, active ? 16 : 11, 0, Math.PI * 2);
      ctx.fill();

      // การ์ดเอกสาร 2D ลอยขึ้นลงสลับบน-ล่าง
      const cardY = i % 2 === 0 ? lineY - 82 : lineY + 28;
      const bob = Math.sin(t * 2 + i) * 4;
      ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
      drawRoundedRect(ctx, nx - 36, cardY + bob, 72, 48, 8);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
      ctx.fillRect(nx - 24, cardY + bob + 14, 48, 5);
      ctx.fillRect(nx - 24, cardY + bob + 26, 32, 5);
    }
  } else {
    // Overview: วงโคจร 2D รอบตรา 329 พร้อมดาวเทียม 4 คณะทำงาน
    for (let r = 1; r <= 3; r++) {
      ctx.strokeStyle = `rgba(96, 165, 250, ${0.14 + r * 0.08})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 42, 0, Math.PI * 2);
      ctx.stroke();
    }

    // แกนกลาง 329
    const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
    coreGrad.addColorStop(0, "#38bdf8");
    coreGrad.addColorStop(1, "#1d4ed8");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px Sarabun, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("329", cx, cy);

    // ดาวเทียม 4 คณะหมุนรอบแกน
    const satColors = ["#f59e0b", "#10b981", "#ec4899", "#38bdf8"];
    const satLabels = ["C1", "C2", "C3", "C4"];
    satColors.forEach((col, idx) => {
      const ang = t * 0.7 + (idx * Math.PI) / 2;
      const sx = cx + Math.cos(ang) * 96;
      const sy = cy + Math.sin(ang) * 96;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(sx, sy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px Sarabun, sans-serif";
      ctx.fillText(satLabels[idx], sx, sy);
    });
  }

  // ป้ายกำกับด้านล่างฉาก 2D
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(x, y + h - 36, w, 36);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "600 13px Sarabun, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("2D Interactive Motion Graphic • พญาไพรเกมส์ 2027", x + 16, y + h - 18);

  ctx.restore();
}

/**
 * วาดแอนิเมชันเส้นทางผ่าน Google Earth / ภาพดาวเทียม เชื่อมจากพิกัด "กองอำนวยการ" ไปยังจุดหมาย (สนามกีฬา / ที่พัก / อาหาร / จอดรถ)
 */
function drawGoogleEarthRouteScene(
  ctx: CanvasRenderingContext2D,
  route: CanvasRouteAnimation,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  satTileImg: HTMLImageElement | null
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.clip();

  // พื้นหลังภาพดาวเทียม (Google Satellite) พร้อมเอฟเฟกต์ซูม/เอียงนุ่มๆ แบบ Google Earth
  if (satTileImg && satTileImg.complete && satTileImg.naturalWidth > 0) {
    const scale = 1.12 + 0.05 * Math.sin(t * 0.45);
    const sw = w * scale;
    const sh = h * scale;
    ctx.drawImage(satTileImg, x + (w - sw) / 2, y + (h - sh) / 2, sw, sh);
    // เพิ่มฟิลเตอร์มืดเล็กน้อยให้เส้นทางเรืองแสงอ่านชัดเจน
    ctx.fillStyle = "rgba(8, 15, 32, 0.38)";
    ctx.fillRect(x, y, w, h);
  } else {
    const bg = ctx.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, "#0b2239");
    bg.addColorStop(1, "#0f2e24");
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    // เส้นละติจูด/ลองจิจูด
    ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
    ctx.lineWidth = 1;
    for (let gx = x; gx < x + w; gx += 36) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
      ctx.stroke();
    }
    for (let gy = y; gy < y + h; gy += 36) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    }
  }

  // คำนวณ Bounding Box จากพิกัดจริง (กองอำนวยการ + จุดหมายทั้งหมด)
  const allPts = [
    { lat: route.origin.lat, lng: route.origin.lng },
    ...route.destinations.map((d) => ({ lat: d.lat, lng: d.lng })),
  ];
  let minLat = Math.min(...allPts.map((p) => p.lat));
  let maxLat = Math.max(...allPts.map((p) => p.lat));
  let minLng = Math.min(...allPts.map((p) => p.lng));
  let maxLng = Math.max(...allPts.map((p) => p.lng));

  const padLat = Math.max(0.00055, (maxLat - minLat) * 0.35);
  const padLng = Math.max(0.00065, (maxLng - minLng) * 0.35);
  minLat -= padLat;
  maxLat += padLat;
  minLng -= padLng;
  maxLng += padLng;

  const padPxX = 56;
  const padPxTop = 58;
  const padPxBottom = 64;
  const mapW = w - padPxX * 2;
  const mapH = h - padPxTop - padPxBottom;

  const project = (lat: number, lng: number) => ({
    px: x + padPxX + ((lng - minLng) / Math.max(0.0001, maxLng - minLng)) * mapW,
    py: y + padPxTop + ((maxLat - lat) / Math.max(0.0001, maxLat - minLat)) * mapH,
  });

  const oPt = project(route.origin.lat, route.origin.lng);

  // วาดเส้นทางเชื่อมจากกองอำนวยการ -> ทุกจุดหมาย พร้อมจุดแสงวิ่งเคลื่อนไหว
  const destCount = Math.max(1, route.destinations.length);
  const activeDestIdx = Math.floor(t / 3.2) % destCount;

  route.destinations.forEach((dest, idx) => {
    const dPt = project(dest.lat, dest.lng);
    const isActive = idx === activeDestIdx;
    const ctrlX = (oPt.px + dPt.px) / 2;
    const ctrlY = Math.min(oPt.py, dPt.py) - 24 - (idx % 2) * 14;

    // เส้นเชื่อมโค้ง 3D Arc
    ctx.save();
    ctx.strokeStyle = isActive
      ? "rgba(250, 204, 21, 0.95)"
      : "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = isActive ? 3.5 : 2;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -t * 28;
    ctx.beginPath();
    ctx.moveTo(oPt.px, oPt.py);
    ctx.quadraticCurveTo(ctrlX, ctrlY, dPt.px, dPt.py);
    ctx.stroke();
    ctx.restore();

    // จุดแสงวิ่งจากกองอำนวยการไปจุดหมาย (เฉพาะเส้นที่กำลังไฮไลต์)
    if (isActive) {
      const u = (t % 3.2) / 3.2;
      const mx =
        (1 - u) * (1 - u) * oPt.px + 2 * (1 - u) * u * ctrlX + u * u * dPt.px;
      const my =
        (1 - u) * (1 - u) * oPt.py + 2 * (1 - u) * u * ctrlY + u * u * dPt.py;

      ctx.fillStyle = "rgba(250, 204, 21, 0.35)";
      ctx.beginPath();
      ctx.arc(mx, my, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // หมุดจุดหมายปลายทาง (สีตามความพร้อม แดง/เหลือง/เขียว)
    const pinColor =
      dest.readinessStatus === "GREEN"
        ? "#16a34a"
        : dest.readinessStatus === "RED"
        ? "#dc2626"
        : "#eab308";

    if (isActive) {
      const pulseR = 16 + ((t * 16) % 14);
      ctx.strokeStyle = pinColor;
      ctx.lineWidth = 2;
      ctx.globalAlpha = Math.max(0, 1 - ((t * 16) % 14) / 14);
      ctx.beginPath();
      ctx.arc(dPt.px, dPt.py, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = pinColor;
    ctx.beginPath();
    ctx.arc(dPt.px, dPt.py, isActive ? 14 : 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `${isActive ? "14px" : "11px"} sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(dest.emoji, dPt.px, dPt.py + 1);
  });

  // หมุดกองอำนวยการ (จุดอ้างอิงหลักเสมอ!)
  const hqPulse = 18 + ((t * 14) % 14);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
  ctx.lineWidth = 2;
  ctx.globalAlpha = Math.max(0, 1 - ((t * 14) % 14) / 14);
  ctx.beginPath();
  ctx.arc(oPt.px, oPt.py, hqPulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(oPt.px, oPt.py, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.font = "14px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(route.origin.emoji, oPt.px, oPt.py + 1);

  // ป้าย "กองอำนวยการ"
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  drawRoundedRect(ctx, oPt.px - 44, oPt.py + 18, 88, 19, 9);
  ctx.fill();
  ctx.fillStyle = "#93c5fd";
  ctx.font = "bold 10px Sarabun, sans-serif";
  ctx.fillText("กองอำนวยการ", oPt.px, oPt.py + 28);

  // ป้ายหัวข้อ Google Earth Route ด้านบนซ้าย
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  drawRoundedRect(ctx, x + 12, y + 12, 265, 28, 14);
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 12px Sarabun, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("🌍 Google Earth Route • อ้างอิงจากกองอำนวยการ", x + 22, y + 26);

  // แถบข้อมูลเส้นทางปัจจุบันด้านล่าง
  const activeDest = route.destinations[activeDestIdx];
  ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
  ctx.fillRect(x, y + h - 46, w, 46);
  ctx.fillStyle = "#fef08a";
  ctx.font = "bold 13px Sarabun, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const routeLabel = activeDest
    ? `🏛️ กองอำนวยการ ➔ ${activeDest.emoji} ${activeDest.name.slice(0, 32)} (~${activeDest.distanceMeters} ม.)`
    : "🏛️ พิกัดกองอำนวยการ โรงเรียนบ้านพญาไพร";
  ctx.fillText(routeLabel, x + 14, y + h - 23);

  ctx.restore();

  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.stroke();
}

export default function CanvasSummaryStage({
  slide,
  slideIndex,
  totalInGroup,
  globalIndex,
  totalGlobalSlides,
  animate2D,
  fullscreen = false,
  onToggleAnimate2D,
  onMagnifierChange,
  onOpenReferences,
}: CanvasSummaryStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const satTileRef = useRef<HTMLImageElement | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [visualMode, setVisualMode] = useState<"auto" | "photo" | "earth" | "vector">("auto");
  const [magnifierEnabled, setMagnifierEnabled] = useState(false);
  const [isHoldingLens, setIsHoldingLens] = useState(false);
  const magnifierStateRef = useRef({
    enabled: false,
    holding: false,
    x: CANVAS_W / 2,
    y: CANVAS_H / 2,
  });

  useEffect(() => {
    magnifierStateRef.current.enabled = magnifierEnabled;
    if (!magnifierEnabled) {
      magnifierStateRef.current.holding = false;
      setIsHoldingLens(false);
    }
    onMagnifierChange?.(magnifierEnabled);
  }, [magnifierEnabled, onMagnifierChange]);

  // กดปุ่ม Esc เพื่อยกเลิกโหมดแว่นขยายทันที
  useEffect(() => {
    if (!magnifierEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        setMagnifierEnabled(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [magnifierEnabled]);

  const updatePointerToCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    magnifierStateRef.current.x = Math.max(0, Math.min(CANVAS_W, x));
    magnifierStateRef.current.y = Math.max(0, Math.min(CANVAS_H, y));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!magnifierStateRef.current.enabled || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePointerToCanvasCoords(e);
    magnifierStateRef.current.holding = true;
    setIsHoldingLens(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!magnifierStateRef.current.enabled) return;
    updatePointerToCanvasCoords(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!magnifierStateRef.current.holding) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    magnifierStateRef.current.holding = false;
    setIsHoldingLens(false);
  };

  // โหลดภาพพื้นหลังดาวเทียมของโรงเรียนบ้านพญาไพร (zoom 17) สำหรับแอนิเมชัน Google Earth Route
  useEffect(() => {
    if (satTileRef.current) return;
    // คำนวณ Slippy Tile x,y สำหรับ 20.321562, 99.619011 ที่ zoom 17
    const lat = 20.321562;
    const lng = 99.619011;
    const z = 17;
    const xTile = Math.floor(((lng + 180) / 360) * Math.pow(2, z));
    const latRad = (lat * Math.PI) / 180;
    const yTile = Math.floor(
      ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
        Math.pow(2, z)
    );
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${yTile}/${xTile}`;
    img.onload = () => {
      satTileRef.current = img;
    };
  }, []);

  // รีเซ็ต index รูปและโหมดเมื่อเปลี่ยนสไลด์
  useEffect(() => {
    setPhotoIdx(0);
    setVisualMode("auto");
  }, [slide.id]);

  // คำนวณโหมดภาพที่แสดงจริง: ถ้าเป็นงานสถานที่/ที่พัก/อาหาร/จอดรถ/กองอำนวยการ ให้แสดงเส้นทาง Google Earth (หรือสลับดูภาพจริงได้)
  const effectiveVisualMode: "photo" | "earth" | "vector" =
    visualMode !== "auto"
      ? visualMode
      : slide.routeAnimation
      ? "earth"
      : slide.photos.length > 0
      ? "photo"
      : "vector";

  // โหลดรูปภาพของสไลด์ปัจจุบันเข้า cache
  useEffect(() => {
    for (const p of slide.photos) {
      if (!p.url || loadedImagesRef.current.has(p.url)) continue;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = p.url;
      img.onload = () => {
        loadedImagesRef.current.set(p.url, img);
      };
    }
  }, [slide.photos]);

  // สลับรูปอัตโนมัติทุก 4.5 วินาทีเมื่อมีหลายรูปและเปิดแอนิเมชันอยู่
  useEffect(() => {
    if (!animate2D || effectiveVisualMode !== "photo" || slide.photos.length <= 1) return;
    const timer = setInterval(() => {
      setPhotoIdx((prev) => (prev + 1) % slide.photos.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [animate2D, effectiveVisualMode, slide.photos.length, slide.id]);

  // Main 2D Canvas Render Loop (60fps) + Circular Spotlight Magnifier
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mainCtx = canvas.getContext("2d");
    if (!mainCtx) return;

    if (!offscreenCanvasRef.current) {
      const off = document.createElement("canvas");
      off.width = CANVAS_W;
      off.height = CANVAS_H;
      offscreenCanvasRef.current = off;
    }
    const offscreen = offscreenCanvasRef.current;
    const ctx = offscreen.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const startTime = performance.now();

    const renderFrame = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      const introEase = animate2D ? Math.min(1, 1 - Math.pow(1 - Math.min(1, elapsedSec / 0.85), 3)) : 1;
      const t = animate2D ? elapsedSec : 1.2;

      // 1. Background Gradient (Modern Executive Navy-Slate)
      const bgGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
      bgGrad.addColorStop(0, "#0b1220");
      bgGrad.addColorStop(0.55, "#111c34");
      bgGrad.addColorStop(1, "#0f172a");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // แถบสี Accent ด้านบนสุด
      const accent = slide.accentColor || "#2563eb";
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, CANVAS_W, 8);

      // วงแสงฟุ้งนุ่มๆ พื้นหลัง
      const glow = ctx.createRadialGradient(1040, 140, 10, 1040, 140, 340);
      glow.addColorStop(0, `${accent}33`);
      glow.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // 2. Top Header Strip (Group Badge + Slide Counter)
      ctx.save();
      ctx.fillStyle = `${accent}2b`;
      ctx.strokeStyle = `${accent}aa`;
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, 44, 30, 360, 34, 17);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 14px Sarabun, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `${slide.groupName.slice(0, 38)}`,
        62,
        47
      );

      // Status Pill
      const statusBg =
        slide.progress >= 100
          ? "#059669"
          : slide.progress > 0
          ? "#d97706"
          : "#475569";
      ctx.fillStyle = statusBg;
      drawRoundedRect(ctx, 418, 30, 200, 34, 17);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px Sarabun, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(slide.statusLabel.slice(0, 24), 418 + 100, 47);

      // Slide Page Number (top right)
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 15px Sarabun, sans-serif";
      ctx.textAlign = "right";
      const pageLabel =
        typeof globalIndex === "number" && typeof totalGlobalSlides === "number"
          ? `แผ่นที่ ${globalIndex + 1}/${totalGlobalSlides} (กลุ่ม ${slide.groupId}: ${slideIndex + 1}/${totalInGroup}) • พญาไพรเกมส์ 2027`
          : `แผ่นงานที่ ${slideIndex + 1} / ${totalInGroup}  •  พญาไพรเกมส์ 2027`;
      ctx.fillText(pageLabel, CANVAS_W - 44, 47);
      ctx.restore();

      // 3. Left Column: Title & Subtitle
      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 30px Sarabun, sans-serif";
      const titleLines = wrapThaiText(ctx, slide.title, 700, 2);
      titleLines.forEach((line, i) => {
        ctx.fillText(line, 44, 80 + i * 38);
      });
      const afterTitleY = 80 + titleLines.length * 38 + 4;

      ctx.fillStyle = "#93c5fd";
      ctx.font = "500 16px Sarabun, sans-serif";
      ctx.fillText(slide.subtitle.slice(0, 75), 44, afterTitleY);

      // 4. AI Narrative Summary Card (Left Mid)
      const cardY = afterTitleY + 32;
      const cardW = 700;
      const cardH = 198;
      ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, 44, cardY, cardW, cardH, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 15px Sarabun, sans-serif";
      ctx.fillText("✨ สรุปผลการดำเนินงานโดย AI", 64, cardY + 16);

      ctx.fillStyle = "#f1f5f9";
      ctx.font = "600 16px Sarabun, sans-serif";
      const narLines = wrapThaiText(ctx, slide.aiNarrative, cardW - 40, 2);
      narLines.forEach((ln, i) => {
        ctx.fillText(ln, 64, cardY + 42 + i * 24);
      });

      // Key Bullets
      let bulletY = cardY + 42 + narLines.length * 24 + 10;
      ctx.font = "400 14px Sarabun, sans-serif";
      for (const b of slide.bullets.slice(0, 3)) {
        ctx.fillStyle = "#34d399";
        ctx.fillText("●", 64, bulletY);
        ctx.fillStyle = "#cbd5e1";
        const bLines = wrapThaiText(ctx, b, cardW - 64, 1);
        ctx.fillText(bLines[0] || "", 82, bulletY);
        bulletY += 25;
      }

      // 5. Animated Subtasks Breakdown (Left Bottom)
      const subStartY = cardY + cardH + 18;
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 16px Sarabun, sans-serif";
      ctx.fillText(
        `ความคืบหน้ารายงานย่อย (${slide.subtasks.length} รายการ)`,
        44,
        subStartY
      );

      const visibleSubs = slide.subtasks.slice(0, 5);
      visibleSubs.forEach((st, idx) => {
        const sy = subStartY + 28 + idx * 42;
        const barW = 700;
        ctx.fillStyle = "rgba(30, 41, 59, 0.7)";
        drawRoundedRect(ctx, 44, sy, barW, 34, 10);
        ctx.fill();

        const animPct = (st.percent / 100) * introEase;
        if (animPct > 0.005) {
          ctx.fillStyle =
            st.percent >= 100
              ? "rgba(16, 185, 129, 0.35)"
              : "rgba(59, 130, 246, 0.32)";
          drawRoundedRect(ctx, 44, sy, Math.max(14, barW * animPct), 34, 10);
          ctx.fill();
        }

        ctx.fillStyle = "#f8fafc";
        ctx.font = "500 14px Sarabun, sans-serif";
        const refTag = st.referenceCount > 0 ? `  [📎${st.referenceCount}]` : "";
        const subTitle =
          wrapThaiText(ctx, `${idx + 1}. ${st.title}${refTag}`, 520, 1)[0] || "";
        ctx.fillText(subTitle, 58, sy + 9);

        ctx.textAlign = "right";
        ctx.fillStyle = st.percent >= 100 ? "#34d399" : "#93c5fd";
        ctx.font = "bold 14px Sarabun, sans-serif";
        ctx.fillText(
          `${st.completedUnits}/${st.targetUnits} ${st.unitLabel} (${st.percent}%)`,
          44 + barW - 14,
          sy + 9
        );
        ctx.textAlign = "left";
      });

      // Next Step Footer Strip
      ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
      ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, 44, CANVAS_H - 54, 700, 36, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fcd34d";
      ctx.font = "bold 13px Sarabun, sans-serif";
      const nextText =
        wrapThaiText(ctx, `▶ แนวทางขั้นถัดไป: ${slide.nextStep}`, 676, 1)[0] || "";
      ctx.fillText(nextText, 58, CANVAS_H - 43);
      ctx.restore();

      // 6. Right Column Top: Animated 2D Circular Progress Gauge
      const rightX = 774;
      const rightW = 462;
      const gaugeCardY = 80;
      const gaugeCardH = 225;

      ctx.save();
      ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, rightX, gaugeCardY, rightW, gaugeCardH, 20);
      ctx.fill();
      ctx.stroke();

      const gcx = rightX + 116;
      const gcy = gaugeCardY + gaugeCardH / 2;
      const gr = 74;

      // Track circle
      ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(gcx, gcy, gr, 0, Math.PI * 2);
      ctx.stroke();

      // Animated progress arc
      const animProgress = slide.progress * introEase;
      const endAngle = -Math.PI / 2 + (Math.min(100, animProgress) / 100) * Math.PI * 2;
      const arcColor =
        slide.progress >= 100
          ? "#10b981"
          : slide.progress >= 50
          ? "#3b82f6"
          : slide.progress > 0
          ? "#f59e0b"
          : "#64748b";
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = 16;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(gcx, gcy, gr, -Math.PI / 2, endAngle);
      ctx.stroke();

      // Percentage Text inside gauge
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 32px Sarabun, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${animProgress.toFixed(1)}%`, gcx, gcy - 6);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 13px Sarabun, sans-serif";
      ctx.fillText("ระดับความสำเร็จ", gcx, gcy + 24);

      // Right Stats beside gauge
      const statX = rightX + 220;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 15px Sarabun, sans-serif";
      ctx.fillText("ข้อมูลประกอบภารกิจ", statX, gaugeCardY + 34);

      const statRows = [
        `📷 ภาพประกอบ: ${slide.photos.length} ภาพ`,
        `📎 หลักฐานแนบ: ${slide.evidenceCount} รายการ`,
        `💬 รายงาน LINE: ${slide.lineLogCount} รายการ`,
        `✅ งานย่อย: ${
          slide.subtasks.filter((s) => s.percent >= 100).length
        }/${slide.subtasks.length} เสร็จแล้ว`,
      ];
      ctx.font = "500 14px Sarabun, sans-serif";
      statRows.forEach((row, i) => {
        ctx.fillStyle = i === 0 ? "#38bdf8" : "#e2e8f0";
        ctx.fillText(row, statX, gaugeCardY + 68 + i * 31);
      });
      ctx.restore();

      // 7. Right Column Bottom: Google Earth Route Animation / Real Photo Frame / 2D Vector Animation Scene
      const visualY = gaugeCardY + gaugeCardH + 20;
      const visualH = CANVAS_H - visualY - 18;
      const activePhoto =
        effectiveVisualMode === "photo" ? slide.photos[photoIdx] : null;
      const loadedImg = activePhoto
        ? loadedImagesRef.current.get(activePhoto.url)
        : null;

      if (effectiveVisualMode === "earth" && slide.routeAnimation) {
        drawGoogleEarthRouteScene(
          ctx,
          slide.routeAnimation,
          rightX,
          visualY,
          rightW,
          visualH,
          t,
          satTileRef.current
        );
      } else if (
        activePhoto &&
        loadedImg &&
        loadedImg.complete &&
        loadedImg.naturalWidth > 0
      ) {
        ctx.save();
        drawRoundedRect(ctx, rightX, visualY, rightW, visualH, 20);
        ctx.clip();

        // Cover fit + smooth Ken Burns zoom/pan
        const imgRatio = loadedImg.naturalWidth / loadedImg.naturalHeight;
        const boxRatio = rightW / visualH;
        let drawW = rightW;
        let drawH = visualH;
        if (imgRatio > boxRatio) {
          drawH = visualH;
          drawW = visualH * imgRatio;
        } else {
          drawW = rightW;
          drawH = rightW / imgRatio;
        }

        const kbScale = animate2D ? 1.0 + 0.06 * Math.sin(t * 0.55) : 1.0;
        const scaledW = drawW * kbScale;
        const scaledH = drawH * kbScale;
        const dx = rightX + (rightW - scaledW) / 2;
        const dy = visualY + (visualH - scaledH) / 2;

        ctx.drawImage(loadedImg, dx, dy, scaledW, scaledH);

        // Top badge: ภาพจริงจากหน้างาน
        ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
        drawRoundedRect(ctx, rightX + 14, visualY + 14, 178, 28, 14);
        ctx.fill();
        ctx.fillStyle = "#34d399";
        ctx.font = "bold 12px Sarabun, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(
          `📷 ภาพจริงหน้างาน (${photoIdx + 1}/${slide.photos.length})`,
          rightX + 26,
          visualY + 28
        );

        // Bottom caption overlay
        const capGrad = ctx.createLinearGradient(
          0,
          visualY + visualH - 78,
          0,
          visualY + visualH
        );
        capGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
        capGrad.addColorStop(1, "rgba(15, 23, 42, 0.92)");
        ctx.fillStyle = capGrad;
        ctx.fillRect(rightX, visualY + visualH - 78, rightW, 78);

        ctx.fillStyle = "#f8fafc";
        ctx.font = "600 14px Sarabun, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        const capLine =
          wrapThaiText(ctx, activePhoto.caption || slide.title, rightW - 28, 1)[0] ||
          "";
        ctx.fillText(capLine, rightX + 14, visualY + visualH - 14);

        ctx.restore();

        // กรอบสีอ่อนรอบรูป
        ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, rightX, visualY, rightW, visualH, 20);
        ctx.stroke();
      } else {
        draw2DScene(
          ctx,
          slide.sceneTheme,
          rightX,
          visualY,
          rightW,
          visualH,
          t,
          accent
        );
      }

      // 8. Composite onto visible Canvas (พร้อมโหมดแว่นขยายวงกลม 1/8 จอ + เบลอพื้นหลังนอกวง)
      const mag = magnifierStateRef.current;
      mainCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      if (mag.enabled && mag.holding) {
        // พื้นที่นอกวงกลม: เบลอและลดความสว่างลงเพื่อให้จุดโฟกัสโดดเด่น
        mainCtx.save();
        mainCtx.filter = "blur(7px) brightness(0.6)";
        mainCtx.drawImage(offscreen, 0, 0);
        mainCtx.restore();

        // พื้นที่ในวงกลมรัศมี MAGNIFIER_RADIUS (~1/4 ของหน้าจอ): ขยายใหญ่คมชัด 2.0x
        // ตรึงกรอบวงกลมให้อยู่ภายในขอบหน้าจอ 100% เสมอ เพื่อไม่ให้ขอบซ้าย/ขวา/บน/ล่างถูกตัดขาด
        const mx = mag.x;
        const my = mag.y;
        const r = MAGNIFIER_RADIUS;
        const pad = 12;
        const lensX = Math.max(r + pad, Math.min(CANVAS_W - r - pad, mx));
        const lensY = Math.max(r + pad, Math.min(CANVAS_H - r - pad, my));

        mainCtx.save();
        mainCtx.beginPath();
        mainCtx.arc(lensX, lensY, r, 0, Math.PI * 2);
        mainCtx.clip();

        mainCtx.fillStyle = "#0b1220";
        mainCtx.fillRect(lensX - r, lensY - r, r * 2, r * 2);

        // จัดตำแหน่งให้จุดใต้เมาส์ (mx, my) อยู่กลางเลนส์พอดี ทำให้ซูมดูได้ครบถึงขอบซ้ายสุด ขวาสุด บนสุด และล่างสุด
        mainCtx.save();
        mainCtx.translate(lensX, lensY);
        mainCtx.scale(MAGNIFIER_ZOOM, MAGNIFIER_ZOOM);
        mainCtx.drawImage(offscreen, -mx, -my);
        mainCtx.restore();

        // เงาสะท้อนขอบกระจกแว่นขยายด้านใน
        const glassGrad = mainCtx.createRadialGradient(
          lensX - r * 0.25,
          lensY - r * 0.25,
          r * 0.1,
          lensX,
          lensY,
          r
        );
        glassGrad.addColorStop(0, "rgba(255, 255, 255, 0.08)");
        glassGrad.addColorStop(0.82, "rgba(255, 255, 255, 0)");
        glassGrad.addColorStop(1, "rgba(15, 23, 42, 0.35)");
        mainCtx.fillStyle = glassGrad;
        mainCtx.fillRect(lensX - r, lensY - r, r * 2, r * 2);
        mainCtx.restore();

        // ขอบวงกลมเรืองแสงของแว่นขยาย
        mainCtx.save();
        mainCtx.shadowColor = "rgba(56, 189, 248, 0.65)";
        mainCtx.shadowBlur = 22;
        mainCtx.strokeStyle = "#38bdf8";
        mainCtx.lineWidth = 4;
        mainCtx.beginPath();
        mainCtx.arc(lensX, lensY, r, 0, Math.PI * 2);
        mainCtx.stroke();
        mainCtx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        mainCtx.lineWidth = 1.5;
        mainCtx.beginPath();
        mainCtx.arc(lensX, lensY, r - 3, 0, Math.PI * 2);
        mainCtx.stroke();
        mainCtx.restore();
      } else {
        mainCtx.drawImage(offscreen, 0, 0);
      }

      if (animate2D || mag.enabled) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [slide, slideIndex, totalInGroup, globalIndex, totalGlobalSlides, animate2D, photoIdx, effectiveVisualMode, magnifierEnabled]);

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `329-canvas-${slide.taskId || slide.id}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className={fullscreen ? "w-full h-full flex flex-col items-center justify-center gap-2" : "space-y-3"}>
      {/* 16:9 HD Canvas Container */}
      <div
        className={
          fullscreen
            ? "relative bg-slate-950 rounded-xl overflow-hidden shadow-2xl border border-slate-800 aspect-video max-h-[calc(100vh-120px)] max-w-[calc((100vh-120px)*16/9)] w-full"
            : "relative bg-slate-950 rounded-2xl overflow-hidden shadow-xl border border-slate-800 aspect-video w-full"
        }
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full block select-none touch-none ${
            magnifierEnabled
              ? isHoldingLens
                ? "cursor-none"
                : "cursor-zoom-in"
              : ""
          }`}
        />

        {magnifierEnabled && !isHoldingLens && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-sky-600/95 text-white text-xs font-bold px-4 py-1.5 rounded-full shadow-lg border border-sky-300/40 backdrop-blur-xs whitespace-nowrap">
            🔍 โหมดแว่นขยายทำงานแล้ว — กดเมาส์ซ้ายค้างไว้แล้วเลื่อนเพื่อขยาย • กด Esc เพื่อยกเลิก
          </div>
        )}
      </div>

      {/* Canvas Toolbar: Visual Mode Switcher (Google Earth Route / Real Photo / 2D) + Export PNG */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2 shadow-2xs w-full ${
          fullscreen
            ? "bg-slate-900/90 border border-slate-800 max-w-6xl"
            : "bg-white border border-slate-200"
        }`}
      >
        <div className="flex items-center gap-2 flex-wrap">
          {slide.routeAnimation && (
            <>
              <button
                type="button"
                onClick={() => setVisualMode("earth")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  effectiveVisualMode === "earth"
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                เส้นทาง Google Earth
              </button>
              <a
                href={slide.routeAnimation.googleEarthUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition"
                title="เปิดพิกัดนี้บน Google Earth 3D"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                เปิด Google Earth 3D
              </a>
            </>
          )}

          {slide.photos.length > 0 && (
            <button
              type="button"
              onClick={() => setVisualMode("photo")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                effectiveVisualMode === "photo"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              ภาพจริง ({slide.photos.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => setVisualMode("vector")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              effectiveVisualMode === "vector"
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            แอนิเมชัน 2D
          </button>

          {effectiveVisualMode === "photo" && slide.photos.length > 1 && (
            <div className="flex items-center gap-1">
              {slide.photos.map((p, idx) => (
                <button
                  key={`${p.url}-${idx}`}
                  type="button"
                  onClick={() => setPhotoIdx(idx)}
                  className={`w-6 h-6 rounded-md text-[11px] font-bold transition ${
                    idx === photoIdx
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                  title={`ดูภาพที่ ${idx + 1}: ${p.caption}`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenReferences && (
            <button
              type="button"
              onClick={onOpenReferences}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 transition"
              title="ดูรูปภาพ เอกสาร และลิงก์อ้างอิงจาก LINE / ไทม์ไลน์ที่เชื่อมโยงกับงานนี้"
            >
              <Paperclip className="w-3.5 h-3.5" />
              อ้างอิงรูป/ไฟล์ ({slide.references?.length || 0})
            </button>
          )}

          <button
            type="button"
            onClick={() => setMagnifierEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              magnifierEnabled
                ? "bg-sky-600 text-white border-sky-500 shadow-sm"
                : "bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100"
            }`}
            title="เปิดโหมดแว่นขยาย: กดเมาส์ซ้ายค้างไว้แล้วเลื่อนเพื่อโฟกัสขยายวงกลม (กด Esc เพื่อยกเลิก)"
          >
            <Search className="w-3.5 h-3.5" />
            {magnifierEnabled ? "แว่นขยายทำงานอยู่ (Esc ยกเลิก)" : "แว่นขยาย"}
          </button>

          <button
            type="button"
            onClick={onToggleAnimate2D}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              animate2D
                ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
            }`}
          >
            {animate2D ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                หยุดแอนิเมชัน 2D
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                เล่นแอนิเมชัน 2D
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
            title="ดาวน์โหลดแผ่นงาน Canvas นี้เป็นไฟล์รูปภาพ PNG (1280×720)"
          >
            <Download className="w-3.5 h-3.5" />
            ดาวน์โหลดภาพ PNG
          </button>
        </div>
      </div>
    </div>
  );
}
