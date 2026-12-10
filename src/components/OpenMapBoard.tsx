"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Navigation,
  Copy,
  Check,
  X,
  Images,
  Upload,
  Layers,
  Crosshair,
  Search,
  Save,
  Loader2,
  CheckCircle2,
  Move,
  Link2,
  Maximize2,
  Minimize2,
} from "lucide-react";
import {
  MAP_CATEGORIES,
  MapCategoryKey,
  MapLocationDTO,
  MapLocationImage,
  PHAYAPHRAI_CENTER,
  READINESS_META,
  ReadinessColor,
} from "@/lib/map-locations";
import ImageLightbox from "@/components/ImageLightbox";

export interface MapTaskOption {
  id: string;
  title: string;
  department: string;
  progress: number;
  status: string;
  committeeId: string;
}

export interface TimelinePhotoOption {
  url: string;
  caption: string;
  taskId: string | null;
  sender: string;
  createdAt: string;
}

interface OpenMapBoardProps {
  locations: MapLocationDTO[];
  tasks: MapTaskOption[];
  timelinePhotos: TimelinePhotoOption[];
  isAdmin: boolean;
  initialLocationId?: string | null;
  onChanged: () => Promise<void>;
}

function buildMarkerHtml(loc: MapLocationDTO, isSelected: boolean): string {
  const cat = MAP_CATEGORIES[loc.category] || MAP_CATEGORIES.OTHER;
  const rd = READINESS_META[loc.readinessStatus] || READINESS_META.YELLOW;
  const pulse =
    loc.readinessStatus === "RED" || isSelected
      ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:${rd.ringHex};animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>`
      : "";
  const scale = isSelected ? "transform:scale(1.16);" : "";

  return `
    <div style="position:relative;width:40px;height:48px;display:flex;flex-direction:column;align-items:center;${scale}transition:transform 0.15s ease;">
      ${pulse}
      <div style="position:relative;width:38px;height:38px;border-radius:9999px;background:${rd.hex};border:3px solid #ffffff;box-shadow:0 4px 12px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;">
        <span style="width:26px;height:26px;border-radius:9999px;background:#ffffff;display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1;">${cat.emoji}</span>
      </div>
      <div style="width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:10px solid ${rd.hex};margin-top:-2px;filter:drop-shadow(0 2px 2px rgba(0,0,0,0.25));"></div>
    </div>
  `;
}

export default function OpenMapBoard({
  locations,
  tasks,
  timelinePhotos,
  isAdmin,
  initialLocationId,
  onChanged,
}: OpenMapBoardProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  const [mapStyle, setMapStyle] = useState<"hybrid" | "satellite" | "osm">(
    "hybrid"
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    initialLocationId || null
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [readinessFilter, setReadinessFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [pickMode, setPickMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Lightbox state
  const [lightboxState, setLightboxState] = useState<{
    images: { src: string; alt: string }[];
    index: number;
    caption?: string | null;
    meta?: string | null;
  } | null>(null);

  // Add / Edit Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState<MapCategoryKey>("VENUE");
  const [formReadiness, setFormReadiness] = useState<ReadinessColor>("YELLOW");
  const [formDescription, setFormDescription] = useState("");
  const [formCapacity, setFormCapacity] = useState("");
  const [formContact, setFormContact] = useState("");
  const [formLinkedTaskId, setFormLinkedTaskId] = useState("");
  const [formLat, setFormLat] = useState<number>(PHAYAPHRAI_CENTER[0]);
  const [formLng, setFormLng] = useState<number>(PHAYAPHRAI_CENTER[1]);
  const [formImages, setFormImages] = useState<MapLocationImage[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadCaption, setUploadCaption] = useState("");
  const [showAllTimelinePhotos, setShowAllTimelinePhotos] = useState(false);
  const [saving, setSaving] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3500);
  };

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locations.filter((loc) => {
      const matchCat =
        categoryFilter === "ALL" || loc.category === categoryFilter;
      const matchRd =
        readinessFilter === "ALL" || loc.readinessStatus === readinessFilter;
      const matchQ =
        !q ||
        loc.name.toLowerCase().includes(q) ||
        (loc.description || "").toLowerCase().includes(q) ||
        (loc.contactNote || "").toLowerCase().includes(q) ||
        (loc.linkedTaskId || "").toLowerCase().includes(q) ||
        (loc.linkedTask?.title || "").toLowerCase().includes(q);
      return matchCat && matchRd && matchQ;
    });
  }, [locations, categoryFilter, readinessFilter, searchQuery]);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === selectedId) ?? null,
    [locations, selectedId]
  );

  // รูปภาพที่แสดงในแกลเลอรีของจุดที่เลือก: รวมรูปที่ผูกไว้กับพิกัด + รูปจากไทม์ไลน์ของภารกิจที่เชื่อมโยง (ถ้ายังไม่มีรูปเอง)
  const selectedGalleryImages = useMemo(() => {
    if (!selectedLocation) return [];
    const list: MapLocationImage[] = [...selectedLocation.images];
    if (selectedLocation.linkedTaskId && list.length === 0) {
      const fromTask = timelinePhotos
        .filter((p) => p.taskId === selectedLocation.linkedTaskId)
        .slice(0, 8);
      for (const p of fromTask) {
        list.push({ url: p.url, caption: p.caption, source: "timeline" });
      }
    }
    return list;
  }, [selectedLocation, timelinePhotos]);

  const statusCounts = useMemo(() => {
    let green = 0;
    let yellow = 0;
    let red = 0;
    for (const l of locations) {
      if (l.readinessStatus === "GREEN") green++;
      else if (l.readinessStatus === "RED") red++;
      else yellow++;
    }
    return { green, yellow, red };
  }, [locations]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: PHAYAPHRAI_CENTER,
      zoom: 16,
      maxZoom: 21,
      zoomControl: true,
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // Switch Base Tile Layer (Google Hybrid HD / Esri Satellite / OSM) with maxNativeZoom so zooming in never shows "Map data not yet available"
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const layer =
      mapStyle === "hybrid"
        ? L.tileLayer("https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
            subdomains: ["mt0", "mt1", "mt2", "mt3"],
            attribution: "Map data &copy; Google Satellite Hybrid",
            maxNativeZoom: 20,
            maxZoom: 21,
          })
        : mapStyle === "satellite"
        ? L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            {
              attribution: "Tiles &copy; Esri &mdash; Open Map พญาไพรเกมส์ 2027",
              maxNativeZoom: 17,
              maxZoom: 21,
            }
          )
        : L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxNativeZoom: 18,
            maxZoom: 21,
          });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [mapStyle]);

  // Handle Click-to-Pin on Map (Admin pickMode)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      if (!isAdmin || !pickMode) return;
      openCreateModal(e.latlng.lat, e.latlng.lng);
      setPickMode(false);
    };

    map.on("click", handleMapClick);
    return () => {
      map.off("click", handleMapClick);
    };
  }, [isAdmin, pickMode]);

  // Render & Sync Markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear old markers
    for (const marker of markersRef.current.values()) {
      map.removeLayer(marker);
    }
    markersRef.current.clear();

    for (const loc of filteredLocations) {
      const isSelected = loc.id === selectedId;
      const icon = L.divIcon({
        html: buildMarkerHtml(loc, isSelected),
        className: "custom-map-pin-icon",
        iconSize: [40, 48],
        iconAnchor: [20, 46],
      });

      const marker = L.marker([loc.latitude, loc.longitude], {
        icon,
        draggable: isAdmin,
      }).addTo(map);

      const rd = READINESS_META[loc.readinessStatus] || READINESS_META.YELLOW;
      marker.bindTooltip(
        `<div style="font-weight:700;font-size:12px;">${loc.name}</div><div style="font-size:11px;color:${rd.hex};font-weight:600;">● ${rd.shortLabel}${
          isAdmin ? " • ลากย้ายพิกัดได้" : ""
        }</div>`,
        { direction: "top", offset: [0, -44] }
      );

      marker.on("click", () => {
        setSelectedId(loc.id);
        map.flyTo([loc.latitude, loc.longitude], Math.max(map.getZoom(), 17), {
          duration: 0.45,
        });
      });

      if (isAdmin) {
        marker.on("dragend", async () => {
          const pos = marker.getLatLng();
          const res = await fetch(
            `/api/map-locations/${encodeURIComponent(loc.id)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                latitude: Number(pos.lat.toFixed(6)),
                longitude: Number(pos.lng.toFixed(6)),
              }),
            }
          );
          if (res.ok) {
            showToast(
              `📍 ย้ายพิกัด "${loc.name}" ไปที่ (${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}) แล้ว`
            );
            await onChanged();
          } else {
            showToast("❌ ไม่สามารถบันทึกพิกัดใหม่ได้");
            await onChanged();
          }
        });
      }

      markersRef.current.set(loc.id, marker);
    }
  }, [filteredLocations, selectedId, isAdmin, onChanged]);

  // Recalculate Leaflet viewport & support Escape when toggling Fullscreen
  useEffect(() => {
    const timer = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 80);

    if (!isFullscreen) return () => clearTimeout(timer);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !lightboxState && !editorOpen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [isFullscreen, lightboxState, editorOpen]);

  // Focus initial deep-linked location (?loc=...)
  useEffect(() => {
    if (!initialLocationId || !mapRef.current) return;
    const found = locations.find((l) => l.id === initialLocationId);
    if (found) {
      setSelectedId(found.id);
      mapRef.current.flyTo([found.latitude, found.longitude], 18, {
        duration: 0.6,
      });
    }
  }, [initialLocationId, locations]);

  const openCreateModal = (lat?: number, lng?: number) => {
    const center = mapRef.current?.getCenter();
    setEditingId(null);
    setFormName("");
    setFormCategory("VENUE");
    setFormReadiness("YELLOW");
    setFormDescription("");
    setFormCapacity("");
    setFormContact("");
    setFormLinkedTaskId("");
    setFormLat(
      Number((lat ?? center?.lat ?? PHAYAPHRAI_CENTER[0]).toFixed(6))
    );
    setFormLng(
      Number((lng ?? center?.lng ?? PHAYAPHRAI_CENTER[1]).toFixed(6))
    );
    setFormImages([]);
    setUploadCaption("");
    setShowAllTimelinePhotos(false);
    setEditorOpen(true);
  };

  const openEditModal = (loc: MapLocationDTO) => {
    setEditingId(loc.id);
    setFormName(loc.name);
    setFormCategory(loc.category);
    setFormReadiness(loc.readinessStatus);
    setFormDescription(loc.description || "");
    setFormCapacity(loc.capacity || "");
    setFormContact(loc.contactNote || "");
    setFormLinkedTaskId(loc.linkedTaskId || "");
    setFormLat(loc.latitude);
    setFormLng(loc.longitude);
    setFormImages(loc.images || []);
    setUploadCaption("");
    setShowAllTimelinePhotos(false);
    setEditorOpen(true);
  };

  const handleSelectLinkedTask = (taskId: string) => {
    setFormLinkedTaskId(taskId);
    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    if (!formName.trim()) {
      setFormName(task.title);
    }
    if (!formContact.trim()) {
      setFormContact(task.department);
    }
    if (!formDescription.trim()) {
      setFormDescription(
        `อ้างอิงภารกิจ ${task.id}: ${task.title} (${task.department}) • ความคืบหน้า ${task.progress}%`
      );
    }
  };

  const handleToggleTimelinePhoto = (photo: TimelinePhotoOption) => {
    setFormImages((prev) => {
      const exists = prev.some((i) => i.url === photo.url);
      if (exists) {
        return prev.filter((i) => i.url !== photo.url);
      }
      return [
        ...prev,
        { url: photo.url, caption: photo.caption, source: "timeline" },
      ];
    });
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingPhotos(true);
    try {
      const fd = new FormData();
      for (const f of Array.from(files)) {
        fd.append("files", f);
      }
      if (uploadCaption.trim()) {
        fd.append("caption", uploadCaption.trim());
      }
      const res = await fetch("/api/map-locations/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "อัปโหลดรูปภาพไม่สำเร็จ");
        return;
      }
      if (Array.isArray(json.images)) {
        setFormImages((prev) => [...prev, ...json.images]);
        setUploadCaption("");
      }
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: formName.trim(),
        category: formCategory,
        readinessStatus: formReadiness,
        description: formDescription.trim() || null,
        capacity: formCapacity.trim() || null,
        contactNote: formContact.trim() || null,
        linkedTaskId: formLinkedTaskId || null,
        latitude: Number(formLat),
        longitude: Number(formLng),
        images: formImages,
      };

      const url = editingId
        ? `/api/map-locations/${encodeURIComponent(editingId)}`
        : "/api/map-locations";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "บันทึกพิกัดไม่สำเร็จ");
        return;
      }

      setEditorOpen(false);
      await onChanged();
      if (json.location?.id) {
        setSelectedId(json.location.id);
        mapRef.current?.flyTo(
          [json.location.latitude, json.location.longitude],
          17,
          { duration: 0.5 }
        );
      }
      showToast(
        editingId
          ? `✅ อัปเดตพิกัด "${formName.trim()}" เรียบร้อยแล้ว`
          : `✅ เพิ่มพิกัดใหม่ "${formName.trim()}" ลงแผนที่แล้ว`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLocation = async (loc: MapLocationDTO) => {
    const ok = window.confirm(
      `ยืนยันการลบพิกัด "${loc.name}" ออกจากแผนที่ใช่หรือไม่?`
    );
    if (!ok) return;

    const res = await fetch(
      `/api/map-locations/${encodeURIComponent(loc.id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      if (selectedId === loc.id) setSelectedId(null);
      await onChanged();
      showToast(`🗑️ ลบพิกัด "${loc.name}" ออกจากแผนที่แล้ว`);
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "ลบพิกัดไม่สำเร็จ");
    }
  };

  const handleCopyDeepLink = async (loc: MapLocationDTO) => {
    const url = `${window.location.origin}/map?loc=${encodeURIComponent(loc.id)}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(loc.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const candidateTimelinePhotos = useMemo(() => {
    if (showAllTimelinePhotos || !formLinkedTaskId) return timelinePhotos;
    const matched = timelinePhotos.filter((p) => p.taskId === formLinkedTaskId);
    return matched.length > 0 ? matched : timelinePhotos;
  }, [timelinePhotos, formLinkedTaskId, showAllTimelinePhotos]);

  return (
    <div className="space-y-4">
      {/* Top Filter & Readiness Legend Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Readiness Status Filter Chips (เขียว / เหลือง / แดง) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setReadinessFilter("ALL")}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                readinessFilter === "ALL"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              ทั้งหมด ({locations.length} จุด)
            </button>
            <button
              type="button"
              onClick={() =>
                setReadinessFilter((v) => (v === "GREEN" ? "ALL" : "GREEN"))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                readinessFilter === "GREEN"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
              พร้อมใช้งาน ({statusCounts.green})
            </button>
            <button
              type="button"
              onClick={() =>
                setReadinessFilter((v) => (v === "YELLOW" ? "ALL" : "YELLOW"))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                readinessFilter === "YELLOW"
                  ? "bg-amber-500 text-white border-amber-500"
                  : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-white" />
              กำลังเตรียมการ ({statusCounts.yellow})
            </button>
            <button
              type="button"
              onClick={() =>
                setReadinessFilter((v) => (v === "RED" ? "ALL" : "RED"))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                readinessFilter === "RED"
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-white" />
              ยังไม่พร้อม/เร่งด่วน ({statusCounts.red})
            </button>
          </div>

          {/* Search & Admin Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาสนาม, ที่พัก, จุดจอดรถ..."
                className="pl-9 pr-3 py-1.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 w-52 sm:w-64"
              />
            </div>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setPickMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border transition ${
                    pickMode
                      ? "bg-rose-600 text-white border-rose-600 animate-pulse"
                      : "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100"
                  }`}
                  title="คลิกที่จุดใดก็ได้บนแผนที่เพื่อปักหมุดเพิ่มพิกัดใหม่"
                >
                  <Crosshair className="w-4 h-4" />
                  {pickMode ? "คลิกบนแผนที่เพื่อปักหมุด..." : "จิ้มปักหมุดบนแผนที่"}
                </button>
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 shadow-xs transition"
                >
                  <Plus className="w-4 h-4" />
                  เพิ่มพิกัดใหม่
                </button>
              </>
            )}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
              categoryFilter === "ALL"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            ทุกประเภท
          </button>
          {(Object.keys(MAP_CATEGORIES) as MapCategoryKey[]).map((key) => {
            const cat = MAP_CATEGORIES[key];
            const count = locations.filter((l) => l.category === key).length;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  categoryFilter === key
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <span>{cat.emoji}</span>
                <span>{cat.shortLabel}</span>
                <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 text-xs text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2">
            <Move className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              <strong>โหมดผู้ดูแลระบบ (Admin):</strong> สามารถ{" "}
              <strong>ลากวางหมุด</strong> บนแผนที่เพื่อย้ายพิกัดได้ทันที, กด{" "}
              <strong>&quot;จิ้มปักหมุดบนแผนที่&quot;</strong> เพื่อเพิ่มจุดใหม่,
              หรือคลิกที่หมุดเพื่อแก้ไข/แนบรูปจากไทม์ไลน์/ลบพิกัด
            </span>
          </div>
        )}

        {toast && (
          <div className="text-xs sm:text-sm font-semibold bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-3.5 py-2.5">
            {toast}
          </div>
        )}
      </div>

      {/* Main Layout: Left Sidebar List + Right Interactive Open Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left List (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col max-h-[680px]">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              รายชื่อพิกัดทั้งหมด ({filteredLocations.length} จุด)
            </span>
            <span className="text-[11px] text-slate-500">
              คลิกเพื่อซูมดูบนแผนที่
            </span>
          </div>

          <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
            {filteredLocations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                ไม่พบพิกัดที่ตรงกับเงื่อนไข
              </div>
            ) : (
              filteredLocations.map((loc) => {
                const cat = MAP_CATEGORIES[loc.category] || MAP_CATEGORIES.OTHER;
                const rd =
                  READINESS_META[loc.readinessStatus] || READINESS_META.YELLOW;
                const isSelected = loc.id === selectedId;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(loc.id);
                      mapRef.current?.flyTo([loc.latitude, loc.longitude], 18, {
                        duration: 0.5,
                      });
                    }}
                    className={`w-full text-left p-3.5 transition flex items-start gap-3 ${
                      isSelected
                        ? "bg-blue-50/80 border-l-4 border-l-blue-600"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 border-2 border-white shadow-xs"
                      style={{ backgroundColor: rd.hex }}
                    >
                      <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-sm">
                        {cat.emoji}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${rd.badgeCls}`}
                        >
                          {rd.shortLabel}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${cat.badgeCls}`}
                        >
                          {cat.shortLabel}
                        </span>
                        {loc.images.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                            <Images className="w-3 h-3" /> {loc.images.length}
                          </span>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-1">
                        {loc.name}
                      </div>
                      {loc.description && (
                        <div className="text-[11px] text-slate-500 line-clamp-1">
                          {loc.description}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Interactive Map Container (8 cols, or Fullscreen overlay) */}
        <div
          className={
            isFullscreen
              ? "fixed inset-0 z-[900] bg-slate-200 overflow-hidden h-screen w-screen"
              : "lg:col-span-8 relative bg-slate-200 rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-[680px]"
          }
        >
          {/* Leaflet Map Div (วางก่อน overlay เพื่อให้ปุ่มควบคุมอยู่ด้านบนสุดเสมอ) */}
          <div
            ref={mapContainerRef}
            className={`w-full h-full z-0 ${pickMode ? "cursor-crosshair" : ""}`}
          />

          {/* Map Layer Switcher & Fullscreen Button */}
          <div
            className="absolute top-3 right-3 flex items-center gap-1.5"
            style={{ zIndex: 1000 }}
          >
            <div className="flex items-center gap-1 bg-white/95 backdrop-blur rounded-xl p-1 shadow-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setMapStyle("hybrid")}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  mapStyle === "hybrid"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
                title="ภาพดาวเทียมความละเอียดสูงพร้อมชื่อถนน/สถานที่ (ซูมได้ถึงระดับ 21)"
              >
                <Layers className="w-3.5 h-3.5" />
                ดาวเทียม HD
              </button>
              <button
                type="button"
                onClick={() => setMapStyle("satellite")}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  mapStyle === "satellite"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
                title="ภาพดาวเทียม Esri World Imagery"
              >
                Esri
              </button>
              <button
                type="button"
                onClick={() => setMapStyle("osm")}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  mapStyle === "osm"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
                title="แผนที่ถนน OpenStreetMap"
              >
                <MapPin className="w-3.5 h-3.5" />
                แผนที่ถนน
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 hover:bg-slate-900 hover:text-white text-slate-900 text-xs font-bold shadow-lg border border-slate-200 backdrop-blur transition"
              title={
                isFullscreen
                  ? "ออกจากโหมดเต็มหน้าจอ (Esc)"
                  : "ขยายแผนที่เต็มหน้าจอ"
              }
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-4 h-4" />
                  <span>ย่อจอ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-4 h-4" />
                  <span>เต็มจอ</span>
                </>
              )}
            </button>
          </div>

          {pickMode && (
            <div
              className="absolute top-3 left-1/2 -translate-x-1/2 bg-rose-600 text-white text-xs font-bold px-4 py-2 rounded-full shadow-lg flex items-center gap-2"
              style={{ zIndex: 1000 }}
            >
              <Crosshair className="w-4 h-4" />
              คลิกตำแหน่งที่ต้องการบนแผนที่เพื่อปักหมุดใหม่
              <button
                type="button"
                onClick={() => setPickMode(false)}
                className="ml-1 bg-white/20 hover:bg-white/30 rounded-full p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Floating Selected Pin Popup + Gallery Overlay on Open Map */}
          {selectedLocation && (
            <div
              className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[430px] bg-white/98 backdrop-blur rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[85%] flex flex-col"
              style={{ zIndex: 1000 }}
            >
              {/* Popup Header */}
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        READINESS_META[selectedLocation.readinessStatus].badgeCls
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          READINESS_META[selectedLocation.readinessStatus].dotCls
                        }`}
                      />
                      {READINESS_META[selectedLocation.readinessStatus].label}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        MAP_CATEGORIES[selectedLocation.category].badgeCls
                      }`}
                    >
                      {MAP_CATEGORIES[selectedLocation.category].emoji}{" "}
                      {MAP_CATEGORIES[selectedLocation.category].shortLabel}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    {selectedLocation.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 shrink-0"
                  title="ปิดหน้าต่าง"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Popup Body (Scrollable) */}
              <div className="p-4 overflow-y-auto space-y-3 text-xs">
                {/* Instant Photo Gallery */}
                {selectedGalleryImages.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Images className="w-3.5 h-3.5 text-blue-600" />
                        แกลเลอรีภาพสถานที่ ({selectedGalleryImages.length} รูป)
                      </span>
                      <span className="text-slate-400 font-normal">
                        คลิกรูปเพื่อเปิดเต็มจอ
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl overflow-hidden">
                      {selectedGalleryImages.slice(0, 4).map((img, idx) => {
                        const isOverflow =
                          idx === 3 && selectedGalleryImages.length > 4;
                        return (
                          <button
                            key={`${img.url}-${idx}`}
                            type="button"
                            onClick={() =>
                              setLightboxState({
                                images: selectedGalleryImages.map((g) => ({
                                  src: g.url,
                                  alt: g.caption || selectedLocation.name,
                                })),
                                index: idx,
                                caption:
                                  img.caption || selectedLocation.description,
                                meta: `${selectedLocation.name} • พิกัด ${selectedLocation.latitude.toFixed(
                                  5
                                )}, ${selectedLocation.longitude.toFixed(5)}`,
                              })
                            }
                            className={`relative overflow-hidden bg-slate-100 cursor-zoom-in group ${
                              selectedGalleryImages.length === 1
                                ? "col-span-2 h-40"
                                : "h-24"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={img.url}
                              alt={img.caption || selectedLocation.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition"
                            />
                            {isOverflow && (
                              <div className="absolute inset-0 bg-slate-950/65 flex items-center justify-center text-white font-extrabold text-base">
                                +{selectedGalleryImages.length - 4} รูป
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-center text-[11px] text-slate-400">
                    ยังไม่มีรูปภาพประกอบพิกัดนี้
                    {isAdmin && " (กด 'แก้ไข / เพิ่มรูป' เพื่อแนบรูปหรือดึงจากไทม์ไลน์)"}
                  </div>
                )}

                {selectedLocation.description && (
                  <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {selectedLocation.description}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  {selectedLocation.capacity && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                      <span className="text-slate-500">ความจุ/รองรับ:</span>{" "}
                      <strong className="text-slate-800">
                        {selectedLocation.capacity}
                      </strong>
                    </div>
                  )}
                  {selectedLocation.contactNote && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                      <span className="text-slate-500">ผู้รับผิดชอบ:</span>{" "}
                      <strong className="text-slate-800">
                        {selectedLocation.contactNote}
                      </strong>
                    </div>
                  )}
                </div>

                {selectedLocation.linkedTask && (
                  <div className="flex items-center justify-between gap-2 bg-blue-50/70 border border-blue-200 rounded-xl px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-blue-700 inline-flex items-center gap-1">
                        <Link2 className="w-3 h-3" />
                        ภารกิจที่เชื่อมโยง: {selectedLocation.linkedTask.id}
                      </div>
                      <div className="text-xs font-semibold text-slate-800 truncate">
                        {selectedLocation.linkedTask.title}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-white border border-blue-200 text-xs font-extrabold text-blue-700 tabular-nums shrink-0">
                      {selectedLocation.linkedTask.progress}%
                    </span>
                  </div>
                )}

                <div className="text-[11px] text-slate-400 font-mono">
                  GPS: {selectedLocation.latitude.toFixed(6)},{" "}
                  {selectedLocation.longitude.toFixed(6)}
                </div>
              </div>

              {/* Popup Footer Actions */}
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <a
                    href={`https://www.google.com/maps?q=${selectedLocation.latitude},${selectedLocation.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    นำทาง Google Maps
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyDeepLink(selectedLocation)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 transition"
                    title="คัดลอกลิงก์เปิดพิกัดนี้โดยตรง"
                  >
                    {copiedId === selectedLocation.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        คัดลอกแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        แชร์ลิงก์
                      </>
                    )}
                  </button>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(selectedLocation)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      แก้ไข / รูป
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteLocation(selectedLocation)}
                      className="p-1.5 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 transition"
                      title="ลบพิกัดนี้"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Admin Add / Edit Location Modal */}
      {editorOpen && isAdmin && (
        <div className="fixed inset-0 z-[1050] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold inline-flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                {editingId
                  ? "แก้ไขรายละเอียดพิกัดและแกลเลอรีรูปภาพ"
                  : "เพิ่มพิกัดใหม่บนแผนที่ Open Map"}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveLocation}
              className="p-5 overflow-y-auto space-y-4 flex-1 text-xs sm:text-sm"
            >
              {/* Select existing Task from DB (Optional) */}
              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 space-y-2">
                <label className="block text-xs font-bold text-blue-900">
                  1) เชื่อมโยงกับงาน/ภารกิจที่มีในระบบ (ไม่บังคับ — เลือกเพื่อดึงรายละเอียดและรูปจากไทม์ไลน์ หรือข้ามเพื่อกรอกเองอิสระ)
                </label>
                <select
                  value={formLinkedTaskId}
                  onChange={(e) => handleSelectLinkedTask(e.target.value)}
                  className="w-full text-xs sm:text-sm rounded-lg border border-blue-300 bg-white px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">
                    -- ไม่เชื่อมโยง (บันทึกข้อมูลใหม่เองอิสระ) --
                  </option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} — {t.title} ({t.department}) [{t.progress}%]
                    </option>
                  ))}
                </select>
              </div>

              {/* Category + Name */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ประเภทจุด/พิกัด *
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as MapCategoryKey)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs sm:text-sm"
                  >
                    {(Object.keys(MAP_CATEGORIES) as MapCategoryKey[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {MAP_CATEGORIES[k].emoji} {MAP_CATEGORIES[k].label}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ชื่อสถานที่ / จุดพิกัด *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="เช่น สนามฟุตบอล 2, อาคารที่พัก A02, จุดจอดรถหน้าวัด..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Readiness Color Picker (แดง / เหลือง / เขียว) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  สถานะระดับความพร้อมบนแผนที่ (แสดงสีหมุด แดง / เหลือง / เขียว) *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["RED", "YELLOW", "GREEN"] as ReadinessColor[]).map((st) => {
                    const meta = READINESS_META[st];
                    const active = formReadiness === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setFormReadiness(st)}
                        className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border-2 text-xs font-bold transition ${
                          active
                            ? "border-slate-900 shadow-sm scale-[1.01]"
                            : "border-slate-200 opacity-75 hover:opacity-100"
                        } ${meta.badgeCls}`}
                      >
                        <span
                          className={`w-3 h-3 rounded-full ${meta.dotCls}`}
                        />
                        {meta.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Coordinates + Capacity + Contact */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ละติจูด (Lat)
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={formLat}
                    onChange={(e) => setFormLat(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ลองจิจูด (Lng)
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={formLng}
                    onChange={(e) => setFormLng(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ความจุ / รองรับ
                  </label>
                  <input
                    type="text"
                    value={formCapacity}
                    onChange={(e) => setFormCapacity(e.target.value)}
                    placeholder="เช่น 200 คัน / 500 คน"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ฝ่ายผู้รับผิดชอบ
                  </label>
                  <input
                    type="text"
                    value={formContact}
                    onChange={(e) => setFormContact(e.target.value)}
                    placeholder="เช่น 3. ฝ่ายสถานที่"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  รายละเอียด / คำบรรยายจุดนี้
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="ระบุรายละเอียดสภาพพื้นที่ การเดินทาง หรือหมายเหตุความพร้อม..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                />
              </div>

              {/* Gallery Manager: Upload New Photos + Pick From Timeline */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                    <Images className="w-4 h-4 text-blue-600" />
                    แกลเลอรีรูปภาพของจุดนี้ ({formImages.length} รูป)
                  </h4>
                </div>

                {/* Upload New Images */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-emerald-600" />
                    อัปโหลดรูปภาพใหม่เพิ่มเติม (เลือกได้หลายรูปพร้อมกัน)
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={uploadCaption}
                      onChange={(e) => setUploadCaption(e.target.value)}
                      placeholder="คำบรรยายใต้รูป (ไม่บังคับ)"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer shrink-0">
                      {uploadingPhotos ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      {uploadingPhotos ? "กำลังอัปโหลด..." : "เลือกรูปอัปโหลด"}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={uploadingPhotos}
                        onChange={(e) => handleUploadFiles(e.target.files)}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Attached Images Preview */}
                {formImages.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {formImages.map((img, idx) => (
                      <div
                        key={`${img.url}-${idx}`}
                        className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-100 group"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.url}
                          alt={img.caption || "map photo"}
                          className="w-full h-24 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFormImages((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white shadow hover:bg-rose-700"
                          title="นำรูปนี้ออก"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <input
                          type="text"
                          value={img.caption || ""}
                          onChange={(e) =>
                            setFormImages((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, caption: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="คำบรรยาย..."
                          className="w-full text-[10px] px-1.5 py-1 bg-white border-t border-slate-200 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Pick Existing Photos From Timeline / LINE */}
                {timelinePhotos.length > 0 && (
                  <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-indigo-900">
                        เลือกรูปอ้างอิงจากไทม์ไลน์ / LINE ({candidateTimelinePhotos.length} รูป)
                      </span>
                      {formLinkedTaskId && (
                        <button
                          type="button"
                          onClick={() => setShowAllTimelinePhotos((v) => !v)}
                          className="text-[11px] font-semibold text-indigo-700 hover:underline"
                        >
                          {showAllTimelinePhotos
                            ? "แสดงเฉพาะรูปของภารกิจนี้"
                            : "ดูรูปจากไทม์ไลน์ทั้งหมด"}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-40 overflow-y-auto pr-1">
                      {candidateTimelinePhotos.slice(0, 36).map((p, idx) => {
                        const checked = formImages.some(
                          (img) => img.url === p.url
                        );
                        return (
                          <button
                            key={`${p.url}-${idx}`}
                            type="button"
                            onClick={() => handleToggleTimelinePhoto(p)}
                            className={`relative h-16 rounded-lg overflow-hidden border-2 transition ${
                              checked
                                ? "border-emerald-500 ring-2 ring-emerald-300"
                                : "border-white hover:border-indigo-400"
                            }`}
                            title={p.caption}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.url}
                              alt={p.caption}
                              className="w-full h-full object-cover"
                            />
                            {checked && (
                              <span className="absolute top-1 right-1 bg-emerald-600 text-white rounded-full p-0.5">
                                <CheckCircle2 className="w-3 h-3" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-bold hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {saving ? "กำลังบันทึก..." : "บันทึกพิกัดลงแผนที่"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Multi-Image Lightbox Popup */}
      {lightboxState && (
        <ImageLightbox
          src={lightboxState.images[lightboxState.index]?.src || ""}
          alt={lightboxState.images[lightboxState.index]?.alt || ""}
          images={lightboxState.images}
          initialIndex={lightboxState.index}
          caption={lightboxState.caption}
          meta={lightboxState.meta}
          onClose={() => setLightboxState(null)}
        />
      )}
    </div>
  );
}
