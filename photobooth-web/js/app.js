(() => {
  const templates = window.PHOTO_TEMPLATES || [];
  const config = window.BOOTH_CONFIG || {};

  // State
  let selectedTemplate = templates[0];
  let capturedPhotos = []; // Array<HTMLCanvasElement | null>
  let activeSlotIndex = 0;
  let isMirrored = true;
  let facingMode = "user";
  let currentStream = null;
  let isShooting = false;
  const frameCache = new Map();

  // DOM Elements
  const brandTitleEl = document.getElementById("brandTitle");
  const brandSubtitleEl = document.getElementById("brandSubtitle");
  const statusPillEl = document.getElementById("statusPill");
  const templateGridEl = document.getElementById("templateGrid");
  const slotProgressEl = document.getElementById("slotProgress");
  const templateSizeLabelEl = document.getElementById("templateSizeLabel");

  const videoEl = document.getElementById("videoPreview");
  const countdownEl = document.getElementById("countdownOverlay");
  const flashEl = document.getElementById("flashOverlay");
  const cameraErrorEl = document.getElementById("cameraError");
  const cameraErrorTextEl = document.getElementById("cameraErrorText");
  const retryCameraBtn = document.getElementById("retryCameraBtn");

  const timerSelect = document.getElementById("timerSelect");
  const filterSelect = document.getElementById("filterSelect");
  const mirrorBtn = document.getElementById("mirrorBtn");
  const switchCamBtn = document.getElementById("switchCamBtn");

  const autoShootBtn = document.getElementById("autoShootBtn");
  const singleShootBtn = document.getElementById("singleShootBtn");
  const resetShotsBtn = document.getElementById("resetShotsBtn");
  const capturedSlotsEl = document.getElementById("capturedSlots");

  const resultCanvas = document.getElementById("resultCanvas");
  const resultCtx = resultCanvas.getContext("2d");
  const customFooterInput = document.getElementById("customFooterInput");
  const printPdfBtn = document.getElementById("printPdfBtn");
  const downloadPngBtn = document.getElementById("downloadPngBtn");
  const printImageEl = document.getElementById("printImage");

  // Init Branding
  if (config.brandTitle) brandTitleEl.textContent = config.brandTitle;
  if (config.brandSubtitle) brandSubtitleEl.textContent = config.brandSubtitle;

  function setStatus(text) {
    statusPillEl.textContent = text;
  }

  function loadFrameImage(src) {
    if (frameCache.has(src)) {
      return Promise.resolve(frameCache.get(src));
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        frameCache.set(src, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error(`Gagal memuat template: ${src}`));
      img.src = src;
    });
  }

  // Render 8 Template Cards
  function renderTemplateGrid() {
    templateGridEl.innerHTML = "";
    templates.forEach((tpl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `template-card ${tpl.id === selectedTemplate.id ? "active" : ""}`;
      btn.innerHTML = `
        <img class="template-thumb" src="${tpl.frameSrc}" alt="${tpl.name}" loading="lazy" />
        <span class="template-name">${tpl.name}</span>
        <span class="template-desc">${tpl.description}</span>
      `;
      btn.addEventListener("click", () => selectTemplate(tpl));
      templateGridEl.appendChild(btn);
    });
  }

  function selectTemplate(tpl) {
    if (isShooting) return;
    selectedTemplate = tpl;
    capturedPhotos = new Array(tpl.slots.length).fill(null);
    activeSlotIndex = 0;
    templateSizeLabelEl.textContent = tpl.paperType === "strip" ? "Strip 2×6" : "Kartu 4R";
    renderTemplateGrid();
    renderSlotThumbnails();
    renderResultCanvas();
    updateButtonsState();
    setStatus(`Template: ${tpl.name}`);
  }

  // Camera Setup
  async function startCamera() {
    cameraErrorEl.classList.add("hidden");
    setStatus("Mengakses kamera...");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showCameraError(
        "Browser tidak mendukung akses kamera atau halaman tidak dibuka lewat HTTPS / localhost."
      );
      return;
    }

    if (currentStream) {
      currentStream.getTracks().forEach((t) => t.stop());
      currentStream = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      currentStream = stream;
      videoEl.srcObject = stream;
      await videoEl.play();
      setStatus("Kamera aktif • Siap foto");
    } catch (err) {
      let msg = "Kamera tidak dapat diakses. Pastikan izin kamera sudah diberikan.";
      if (err && err.name === "NotAllowedError") {
        msg = "Izin kamera ditolak. Silakan izinkan akses kamera di pengaturan browser.";
      } else if (err && err.name === "NotFoundError") {
        msg = "Perangkat kamera tidak ditemukan.";
      }
      showCameraError(msg);
    }
  }

  function showCameraError(msg) {
    cameraErrorTextEl.textContent = msg;
    cameraErrorEl.classList.remove("hidden");
    setStatus("Kamera bermasalah");
  }

  // Mirror & Filter
  function applyVideoStyles() {
    videoEl.classList.toggle("mirrored", isMirrored);
    videoEl.style.filter = filterSelect.value;
    mirrorBtn.classList.toggle("active", isMirrored);
    mirrorBtn.textContent = isMirrored ? "🪞 Mirror: ON" : "🪞 Mirror: OFF";
  }

  // Capture a single frame from video
  function captureFrameCanvas() {
    const vw = videoEl.videoWidth || 1280;
    const vh = videoEl.videoHeight || 960;
    const offscreen = document.createElement("canvas");
    offscreen.width = vw;
    offscreen.height = vh;
    const ctx = offscreen.getContext("2d");

    ctx.save();
    if (filterSelect.value !== "none") {
      ctx.filter = filterSelect.value;
    }
    if (isMirrored) {
      ctx.translate(vw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, vw, vh);
    ctx.restore();
    return offscreen;
  }

  function triggerFlash() {
    flashEl.classList.add("active");
    setTimeout(() => flashEl.classList.remove("active"), 160);
  }

  function runCountdown(seconds) {
    if (seconds <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      let remaining = seconds;
      countdownEl.textContent = remaining;
      countdownEl.classList.remove("hidden");

      const timer = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          clearInterval(timer);
          countdownEl.classList.add("hidden");
          resolve();
        } else {
          countdownEl.textContent = remaining;
        }
      }, 1000);
    });
  }

  function findNextEmptySlot() {
    const idx = capturedPhotos.findIndex((p) => p === null);
    return idx === -1 ? activeSlotIndex : idx;
  }

  async function shootSlot(slotIdx) {
    if (!currentStream) {
      await startCamera();
      if (!currentStream) return false;
    }
    const seconds = parseInt(timerSelect.value, 10) || 0;
    setStatus(`Bersiap untuk Foto ${slotIdx + 1}...`);
    await runCountdown(seconds);
    triggerFlash();
    capturedPhotos[slotIdx] = captureFrameCanvas();

    const nextEmpty = capturedPhotos.findIndex((p) => p === null);
    activeSlotIndex = nextEmpty !== -1 ? nextEmpty : slotIdx;

    renderSlotThumbnails();
    await renderResultCanvas();
    updateButtonsState();
    return true;
  }

  async function handleAutoShoot() {
    if (isShooting) return;
    isShooting = true;
    updateButtonsState();

    // Jika semua sudah terisi, mulai ulang dari slot 0
    if (capturedPhotos.every((p) => p !== null)) {
      capturedPhotos = new Array(selectedTemplate.slots.length).fill(null);
      activeSlotIndex = 0;
      renderSlotThumbnails();
    }

    for (let i = 0; i < selectedTemplate.slots.length; i++) {
      if (capturedPhotos[i] !== null) continue;
      activeSlotIndex = i;
      renderSlotThumbnails();
      const ok = await shootSlot(i);
      if (!ok) break;
      if (i < selectedTemplate.slots.length - 1) {
        await new Promise((r) => setTimeout(r, 650));
      }
    }

    isShooting = false;
    updateButtonsState();
    if (capturedPhotos.every((p) => p !== null)) {
      setStatus("Semua foto selesai! Siap Print PDF");
    }
  }

  async function handleSingleShoot() {
    if (isShooting) return;
    isShooting = true;
    updateButtonsState();
    const target = activeSlotIndex ?? findNextEmptySlot();
    await shootSlot(target);
    isShooting = false;
    updateButtonsState();
  }

  function handleReset() {
    if (isShooting) return;
    capturedPhotos = new Array(selectedTemplate.slots.length).fill(null);
    activeSlotIndex = 0;
    renderSlotThumbnails();
    renderResultCanvas();
    updateButtonsState();
    setStatus("Foto direset • Siap ambil ulang");
  }

  // Render Slot Thumbnails
  function renderSlotThumbnails() {
    capturedSlotsEl.innerHTML = "";
    const filledCount = capturedPhotos.filter(Boolean).length;
    slotProgressEl.textContent = `${filledCount} / ${selectedTemplate.slots.length} Foto`;

    selectedTemplate.slots.forEach((_, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const photo = capturedPhotos[idx];
      btn.className = "slot-thumb-btn";
      if (photo) btn.classList.add("filled");
      if (idx === activeSlotIndex) btn.classList.add("active-target");

      if (photo) {
        const img = document.createElement("img");
        img.src = photo.toDataURL("image/jpeg", 0.75);
        img.alt = `Foto ${idx + 1}`;
        btn.appendChild(img);
      } else {
        btn.textContent = `#${idx + 1}`;
      }

      const tag = document.createElement("span");
      tag.textContent = photo ? "Ulang" : `${idx + 1}`;
      btn.appendChild(tag);

      btn.addEventListener("click", () => {
        if (isShooting) return;
        activeSlotIndex = idx;
        renderSlotThumbnails();
        setStatus(`Slot #${idx + 1} dipilih`);
      });

      capturedSlotsEl.appendChild(btn);
    });
  }

  // Draw image with object-fit: cover behavior
  function drawCoverImage(ctx, img, dx, dy, dw, dh) {
    const sw = img.width;
    const sh = img.height;
    const targetRatio = dw / dh;
    const sourceRatio = sw / sh;

    let sx = 0;
    let sy = 0;
    let sWidth = sw;
    let sHeight = sh;

    if (sourceRatio > targetRatio) {
      sWidth = sh * targetRatio;
      sx = (sw - sWidth) / 2;
    } else {
      sHeight = sw / targetRatio;
      sy = (sh - sHeight) / 2;
    }

    ctx.drawImage(img, sx, sy, sWidth, sHeight, dx, dy, dw, dh);
  }

  // Compose final result canvas
  async function renderResultCanvas() {
    const tpl = selectedTemplate;
    resultCanvas.width = tpl.width;
    resultCanvas.height = tpl.height;

    // 1. Background dasar di belakang slot kosong
    resultCtx.fillStyle = "#1e293b";
    resultCtx.fillRect(0, 0, tpl.width, tpl.height);

    // 2. Gambar tiap foto ke slot masing-masing
    tpl.slots.forEach((slot, idx) => {
      const photo = capturedPhotos[idx];
      if (photo) {
        drawCoverImage(resultCtx, photo, slot.x, slot.y, slot.width, slot.height);
      } else {
        resultCtx.fillStyle = "#334155";
        resultCtx.fillRect(slot.x, slot.y, slot.width, slot.height);
        resultCtx.fillStyle = "#94a3b8";
        resultCtx.font = `bold ${Math.round(slot.width * 0.09)}px sans-serif`;
        resultCtx.textAlign = "center";
        resultCtx.textBaseline = "middle";
        resultCtx.fillText(
          `FOTO ${idx + 1}`,
          slot.x + slot.width / 2,
          slot.y + slot.height / 2
        );
      }
    });

    // 3. Gambar Frame Template PNG di atas foto
    try {
      const frameImg = await loadFrameImage(tpl.frameSrc);
      resultCtx.drawImage(frameImg, 0, 0, tpl.width, tpl.height);
    } catch (err) {
      console.error(err);
    }

    // 4. Gambar Footer Text + Tanggal
    if (tpl.footer) {
      const customText = customFooterInput.value.trim();
      const mainText = customText || tpl.footer.text || config.defaultFooterText || "";
      if (mainText) {
        resultCtx.fillStyle = tpl.footer.color || "#334155";
        resultCtx.textAlign = "center";
        resultCtx.textBaseline = "middle";
        resultCtx.font = `700 ${tpl.footer.fontSize || 30}px "Segoe UI", sans-serif`;
        resultCtx.fillText(mainText, tpl.width / 2, tpl.footer.y);
      }

      if (config.showDateInFooter) {
        const now = new Date();
        const dateStr = now.toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
        resultCtx.fillStyle = tpl.footer.color || "#64748b";
        resultCtx.globalAlpha = 0.78;
        resultCtx.font = `500 ${Math.round((tpl.footer.fontSize || 30) * 0.62)}px "Segoe UI", sans-serif`;
        resultCtx.fillText(dateStr, tpl.width / 2, tpl.footer.y + (tpl.footer.fontSize || 30) * 1.15);
        resultCtx.globalAlpha = 1;
      }
    }
  }

  function updateButtonsState() {
    const hasAnyPhoto = capturedPhotos.some(Boolean);
    autoShootBtn.disabled = isShooting;
    singleShootBtn.disabled = isShooting;
    resetShotsBtn.disabled = isShooting || !hasAnyPhoto;
    printPdfBtn.disabled = isShooting || !hasAnyPhoto;
    downloadPngBtn.disabled = isShooting || !hasAnyPhoto;
  }

  // Print ke PDF
  function handlePrintPdf() {
    const dataUrl = resultCanvas.toDataURL("image/png");
    printImageEl.onload = () => {
      window.print();
    };
    printImageEl.src = dataUrl;
  }

  // Simpan PNG
  function handleDownloadPng() {
    const link = document.createElement("a");
    link.download = `potobox-${selectedTemplate.id}-${Date.now()}.png`;
    link.href = resultCanvas.toDataURL("image/png");
    link.click();
  }

  // Event Listeners
  mirrorBtn.addEventListener("click", () => {
    isMirrored = !isMirrored;
    applyVideoStyles();
  });

  filterSelect.addEventListener("change", applyVideoStyles);

  switchCamBtn.addEventListener("click", () => {
    facingMode = facingMode === "user" ? "environment" : "user";
    if (facingMode === "environment") {
      isMirrored = false;
    } else {
      isMirrored = true;
    }
    applyVideoStyles();
    startCamera();
  });

  retryCameraBtn.addEventListener("click", startCamera);
  autoShootBtn.addEventListener("click", handleAutoShoot);
  singleShootBtn.addEventListener("click", handleSingleShoot);
  resetShotsBtn.addEventListener("click", handleReset);
  customFooterInput.addEventListener("input", renderResultCanvas);
  printPdfBtn.addEventListener("click", handlePrintPdf);
  downloadPngBtn.addEventListener("click", handleDownloadPng);

  // Boot
  applyVideoStyles();
  selectTemplate(selectedTemplate);
  startCamera();
})();
