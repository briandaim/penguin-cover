/* Classic Cover Maker */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const cover = $("cover");
  const art = $("art");

  const DESIGN_W = 540;   // ancho de diseño de la portada (1 unidad --u = 1px a este ancho)
  const DESIGN_H = 827;   // alto de diseño (mismo aspect-ratio que .cover en el CSS)
  const EXPORT_W = 2400;  // ancho en píxeles de la imagen exportada
  const EXPORT_H = Math.round(EXPORT_W * DESIGN_H / DESIGN_W); // 3676

  // Resolución nativa de pantalla (vertical) de los lectores más comunes.
  // La primera opción es la predeterminada.
  const DEVICES = [
    { id: "kindle-paperwhite-signature-2024", group: "Kindle", name: "Kindle Paperwhite Signature Edition (2024)", w: 1264, h: 1680 },
    { id: "kindle-paperwhite-2024", group: "Kindle", name: "Kindle Paperwhite (2024)", w: 1264, h: 1680 },
    { id: "kindle-colorsoft", group: "Kindle", name: "Kindle Colorsoft / Signature (2024)", w: 1264, h: 1680 },
    { id: "kindle-2024", group: "Kindle", name: "Kindle (2022 / 2024)", w: 1072, h: 1448 },
    { id: "kindle-paperwhite-2021", group: "Kindle", name: "Kindle Paperwhite (2021)", w: 1236, h: 1648 },
    { id: "kindle-oasis", group: "Kindle", name: "Kindle Oasis", w: 1264, h: 1680 },
    { id: "kindle-scribe", group: "Kindle", name: "Kindle Scribe (2022 / 2024)", w: 1860, h: 2480 },
    { id: "kobo-clara", group: "Kobo", name: "Kobo Clara BW / Clara Colour / Clara 2E", w: 1072, h: 1448 },
    { id: "kobo-libra", group: "Kobo", name: "Kobo Libra Colour / Libra 2", w: 1264, h: 1680 },
    { id: "kobo-sage", group: "Kobo", name: "Kobo Sage", w: 1440, h: 1920 },
    { id: "kobo-elipsa-2e", group: "Kobo", name: "Kobo Elipsa 2E", w: 1404, h: 1872 },
  ];
  const TITLE = { min: 14, max: 60, step: 2, initial: 26 };
  let titleSize = TITLE.initial;

  // Logos y limón: se vuelven a dibujar desde el archivo original al exportar.
  const LOGO_SRC = {
    penguin: "resources/penguin.png",
    ao3: "resources/ao3.png",
    fanfiction: "resources/fanfiction.jpeg",
    wattpad: "resources/wattpad.png",
  };
  const LEMON_SRC = "resources/lemon.png";

  // Librerías que solo se cargan si se usa el módulo de ebook.
  const JSZIP_URL = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
  const PDFLIB_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js";

  /* ---------- 1. Escala: la portada se ve igual en cualquier pantalla ---------- */
  const updateScale = () => {
    cover.style.setProperty("--u", cover.clientWidth / DESIGN_W + "px");
  };
  new ResizeObserver(updateScale).observe(cover);
  updateScale();

  /* ---------- 2. Textos en vivo ---------- */
  const TEXT_FIELDS = [
    ["author", "out-author"],
    ["title", "out-title"],
    ["subtitle", "out-subtitle"],
    ["band-text", "out-band-text"],
  ];
  for (const [inputId, outputId] of TEXT_FIELDS) {
    const input = $(inputId);
    const output = $(outputId);
    const sync = () => { output.textContent = input.value; };
    input.addEventListener("input", sync);
    // Algunos navegadores restauran lo escrito al recargar: empezamos siempre en blanco.
    input.value = "";
    sync();
  }

  // Botón × de cada campo
  for (const btn of document.querySelectorAll("[data-clear]")) {
    btn.addEventListener("click", (e) => {
      e.preventDefault(); // evita que el <label> mande el clic al input
      const input = $(btn.dataset.clear);
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    });
  }

  /* ---------- 3. Tamaño del título (A− / A+) ---------- */
  const applyTitleSize = () => {
    cover.style.setProperty("--title-size", titleSize);
    $("size-value").textContent = titleSize;
    $("size-down").disabled = titleSize <= TITLE.min;
    $("size-up").disabled = titleSize >= TITLE.max;
  };
  $("size-down").addEventListener("click", () => {
    titleSize = Math.max(TITLE.min, titleSize - TITLE.step);
    applyTitleSize();
  });
  $("size-up").addEventListener("click", () => {
    titleSize = Math.min(TITLE.max, titleSize + TITLE.step);
    applyTitleSize();
  });
  applyTitleSize();

  /* ---------- 4. Opciones: Ω, limón y logo (el CSS reacciona a data-*) ---------- */
  const bindOption = (id, attr, read) => {
    const el = $(id);
    const sync = () => { cover.dataset[attr] = read(el); };
    el.addEventListener("change", sync);
    sync();
  };
  bindOption("omega", "omega", (el) => el.checked);
  bindOption("lemon", "lemon", (el) => el.checked);
  bindOption("logo-select", "logo", (el) => el.value);

  /* ---------- 5. Cargar imagen ---------- */
  const FILE_HINT = $("file-name").textContent;
  let artSrc = null; // imagen del fondo (data URL); se redibuja al exportar

  // Se reduce a un máximo de 3000px para que no pese de más (útil en celulares).
  const readImage = (file, maxSide = 3000) =>
    new Promise((resolve, reject) => {
      const src = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.naturalWidth * k);
        canvas.height = Math.round(img.naturalHeight * k);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(src);
        resolve(canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.92));
      };
      img.onerror = () => {
        URL.revokeObjectURL(src);
        reject(new Error("No se pudo leer la imagen"));
      };
      img.src = src;
    });

  const clearImage = () => {
    art.style.backgroundImage = "";
    artSrc = null;
    $("file-name").textContent = FILE_HINT;
    $("clear-image").hidden = true;
  };

  $("image-file").addEventListener("change", async (e) => {
    const input = e.target;
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const dataUrl = await readImage(file);
      art.style.backgroundImage = `url("${dataUrl}")`;
      artSrc = dataUrl;
      $("file-name").textContent = file.name;
      $("clear-image").hidden = false;
    } catch (err) {
      console.error(err);
      alert("No se pudo abrir esa imagen. Prueba con un JPG o PNG.");
    }
    input.value = ""; // permite volver a elegir el mismo archivo
  });
  $("clear-image").addEventListener("click", clearImage);

  /* ---------- 6. Nueva portada: borra todos los datos rellenables ---------- */
  $("clear-all").addEventListener("click", () => {
    const hasData =
      TEXT_FIELDS.some(([id]) => $(id).value.trim() !== "") ||
      art.style.backgroundImage !== "" ||
      titleSize !== TITLE.initial;
    if (hasData && !confirm("¿Borrar todos los datos y empezar una portada nueva?")) return;

    for (const [id] of TEXT_FIELDS) {
      $(id).value = "";
      $(id).dispatchEvent(new Event("input", { bubbles: true }));
    }
    clearImage();
    titleSize = TITLE.initial;
    applyTitleSize();
    $("author").focus();
  });

  /* ---------- 7. Render de la portada en alta resolución ---------- */
  const imageCache = new Map();
  const loadImage = (src) => {
    if (!imageCache.has(src)) {
      imageCache.set(src, new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("No se pudo cargar " + src));
        img.src = src;
      }));
    }
    return imageCache.get(src);
  };

  // Reduce la imagen a la mitad varias veces antes del tamaño final:
  // así no se ve pixelada ni en Safari (que ignora imageSmoothingQuality).
  const resample = (img, w, h) => {
    let source = img;
    let sw = img.naturalWidth || img.width;
    let sh = img.naturalHeight || img.height;
    while (sw / 2 >= w && sh / 2 >= h) {
      const step = document.createElement("canvas");
      step.width = Math.round(sw / 2);
      step.height = Math.round(sh / 2);
      const sctx = step.getContext("2d");
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = "high";
      sctx.drawImage(source, 0, 0, step.width, step.height);
      source = step;
      sw = step.width;
      sh = step.height;
    }
    return source;
  };

  // Dibuja la imagen como "background-size: contain" dentro de la caja de `el`.
  // `dy` desplaza en vertical (la franja baja o sube si cambia el alto de salida).
  const drawContained = async (ctx, el, src, scale, dy = 0) => {
    const style = getComputedStyle(el);
    if (style.display === "none") return;
    const img = await loadImage(src);
    const c = cover.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const boxW = r.width * scale;
    const boxH = r.height * scale;
    const k = Math.min(boxW / img.naturalWidth, boxH / img.naturalHeight);
    const w = img.naturalWidth * k;
    const h = img.naturalHeight * k;
    const x = (r.left - c.left) * scale + (boxW - w) / 2;
    const y = (r.top - c.top) * scale + (boxH - h) / 2 + dy;

    ctx.save();
    ctx.globalAlpha = parseFloat(style.opacity) || 1;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(resample(img, Math.ceil(w), Math.ceil(h)), x, y, w, h);
    ctx.restore();
  };

  // Genera la portada a un tamaño exacto en píxeles, siempre opaca.
  // La franja blanca y la zona negra conservan su alto; la zona de imagen
  // absorbe la diferencia de proporción (como background-size: cover).
  // Así sirve igual para la descarga normal que para la pantalla de un e-reader.
  const renderCover = async (outW = EXPORT_W, outH = EXPORT_H) => {
    if (typeof html2canvas !== "function") {
      throw new Error("No se pudo cargar html2canvas. Revisa tu conexión e intenta de nuevo.");
    }
    await document.fonts.ready;
    cover.classList.add("exporting"); // quita esquinas redondeadas y sombra
    try {
      // Medidas reales (con decimales): offsetWidth redondea y dejaba
      // columnas transparentes en el borde derecho.
      const c = cover.getBoundingClientRect();
      const bandTop = cover.querySelector(".band").getBoundingClientRect().top - c.top;
      const k = outW / c.width;                      // px de salida por px CSS
      const bottomH = Math.round((c.height - bandTop) * k); // franja + zona negra
      const artH = outH - bottomH;

      // html2canvas solo aporta la franja y los textos; imagen, logo y limón
      // se dibujan aparte desde el archivo original.
      const shot = await html2canvas(cover, {
        scale: k,
        width: c.width,
        height: c.height,
        backgroundColor: "#000",
        useCORS: true,
        logging: false,
        scrollX: 0,
        scrollY: 0,
        onclone: (doc) => {
          for (const el of doc.querySelectorAll("#cover .logo, #cover .lemon")) {
            el.style.visibility = "hidden";
          }
          // Blanco como la franja: la fila de borde entre ambas no sale gris.
          const a = doc.querySelector("#cover .art");
          a.style.backgroundImage = "none";
          a.style.backgroundColor = "#fff";
        },
      });

      const out = document.createElement("canvas");
      out.width = outW;
      out.height = outH;
      const ctx = out.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, outW, outH);

      // 1) Zona de imagen: color de fondo + imagen centrada que cubre la caja.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, outW, artH);
      ctx.clip();
      ctx.fillStyle = getComputedStyle(art).backgroundColor;
      ctx.fillRect(0, 0, outW, artH);
      if (artSrc) {
        const img = await loadImage(artSrc);
        const s = Math.max(outW / img.naturalWidth, artH / img.naturalHeight);
        const w = img.naturalWidth * s;
        const h = img.naturalHeight * s;
        ctx.drawImage(resample(img, Math.ceil(w), Math.ceil(h)), (outW - w) / 2, (artH - h) / 2, w, h);
      }
      ctx.restore();

      // 2) Franja + zona negra, copiadas del render, pegadas abajo.
      //    Primero se pintan sus colores exactos de borde a borde: si html2canvas
      //    deja una columna o fila suavizada en las orillas, no se nota.
      const bandH = Math.round(cover.querySelector(".band").getBoundingClientRect().height * k);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, artH, outW, bandH);
      const sy = Math.round(bandTop * k);
      const sw = Math.min(shot.width, outW);
      const sh = Math.min(bottomH, shot.height - sy);
      ctx.drawImage(shot, 0, sy, sw, sh, 0, artH, outW, sh);

      // Las orillas izquierda/derecha y la última fila se repintan con el color
      // sólido de cada zona (el texto nunca llega ahí: la franja y la zona negra
      // tienen relleno lateral). Así ningún lector muestra un filo oscuro o claro.
      const edge = Math.max(2, Math.ceil(k));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, artH, edge, bandH);
      ctx.fillRect(outW - edge, artH, edge, bandH);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, artH + bandH, edge, outH - artH - bandH);
      ctx.fillRect(outW - edge, artH + bandH, edge, outH - artH - bandH);
      ctx.fillRect(0, outH - edge, outW, edge);

      // 3) Logo (se mueve con la franja) y limón (anclado arriba a la derecha).
      await drawContained(ctx, cover.querySelector(".logo"), LOGO_SRC[cover.dataset.logo] || LOGO_SRC.penguin, k, artH - bandTop * k);
      await drawContained(ctx, cover.querySelector(".lemon"), LEMON_SRC, k);
      return out;
    } finally {
      cover.classList.remove("exporting");
    }
  };

  const canvasToBlob = (canvas, type, quality) =>
    new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se generó el archivo"))), type, quality));

  /* ---------- 8. Descargas ---------- */
  const slugify = (s) =>
    s.normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  const saveBlob = (blob, filename) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  };

  // Deshabilita el botón mientras se genera y avisa si algo falla.
  const withBusy = (btn, task) => async () => {
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Generando…";
    try {
      await task();
    } catch (err) {
      console.error(err);
      alert(err.message.startsWith("No se pudo cargar html2canvas")
        ? err.message
        : "No se pudo generar la imagen. Abre el sitio con Live Server (http://) y no haciendo doble clic en el archivo.");
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  };

  const fileBase = () => slugify($("title").value) || "portada";

  const downloadBtn = $("download");
  downloadBtn.addEventListener("click", withBusy(downloadBtn, async () => {
    const canvas = await renderCover();
    saveBlob(await canvasToBlob(canvas, "image/png"), `${fileBase()}-cover.png`);
  }));

  // Selectores de e-reader, agrupados por marca. El de la descarga de imagen y
  // el del ebook van sincronizados: eliges tu lector una vez y vale para ambos.
  const ORIGINAL = "original";
  const fillDeviceSelect = (select, withOriginal = false) => {
    for (const group of [...new Set(DEVICES.map((d) => d.group))]) {
      const og = document.createElement("optgroup");
      og.label = group;
      for (const d of DEVICES.filter((x) => x.group === group)) {
        og.appendChild(new Option(`${d.name} — ${d.w} × ${d.h}`, d.id));
      }
      select.appendChild(og);
    }
    if (withOriginal) {
      const og = document.createElement("optgroup");
      og.label = "Other";
      og.appendChild(new Option("Original proportions (not full screen)", ORIGINAL));
      select.appendChild(og);
    }
    select.value = DEVICES[0].id;
  };
  const deviceById = (id) => DEVICES.find((x) => x.id === id) || null;

  const deviceSelect = $("device-select");
  const ebookDeviceSelect = $("ebook-device-select");
  fillDeviceSelect(deviceSelect);
  fillDeviceSelect(ebookDeviceSelect, true);
  deviceSelect.addEventListener("change", () => {
    if (ebookDeviceSelect.value !== ORIGINAL) ebookDeviceSelect.value = deviceSelect.value;
  });
  ebookDeviceSelect.addEventListener("change", () => {
    if (deviceById(ebookDeviceSelect.value)) deviceSelect.value = ebookDeviceSelect.value;
  });

  // JPEG: sin canal alfa, que algunos lectores pintan como borde.
  const deviceBtn = $("download-device");
  deviceBtn.addEventListener("click", withBusy(deviceBtn, async () => {
    const d = deviceById(deviceSelect.value) || DEVICES[0];
    const canvas = await renderCover(d.w, d.h);
    saveBlob(await canvasToBlob(canvas, "image/jpeg", 0.95), `${fileBase()}-${d.id}-${d.w}x${d.h}.jpg`);
  }));

  /* =====================================================================
     9. Portada para ebook: EPUB / KEPUB, FB2, CBZ y PDF.
        Todo ocurre en el navegador; el archivo nunca sale del dispositivo.
     ===================================================================== */
  const scriptCache = new Map();
  const loadScript = (src) => {
    if (!scriptCache.has(src)) {
      scriptCache.set(src, new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = resolve;
        s.onerror = () => {
          scriptCache.delete(src);
          reject(new Error("No se pudo cargar una librería. Revisa tu conexión e intenta de nuevo."));
        };
        document.head.appendChild(s);
      }));
    }
    return scriptCache.get(src);
  };

  class UserError extends Error {}

  const parseXML = (text, type = "application/xml") => {
    const doc = new DOMParser().parseFromString(text, type);
    if (doc.getElementsByTagName("parsererror").length) return null;
    return doc;
  };
  const serializeXML = (doc) =>
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    new XMLSerializer().serializeToString(doc).replace(/^<\?xml[^>]*\?>\s*/, "");

  const byLocalName = (root, name) =>
    [...root.getElementsByTagName("*")].filter((el) => el.localName === name);

  // Resuelve una ruta relativa dentro del zip ("OEBPS/" + "../Images/a.jpg").
  const resolvePath = (baseDir, href) => {
    const clean = href.split("#")[0];
    const url = new URL(clean, "https://x/" + baseDir);
    return decodeURIComponent(url.pathname.slice(1));
  };
  const dirOf = (path) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "");
  const baseName = (path) => path.slice(path.lastIndexOf("/") + 1);

  const zipFile = (zip, path) =>
    zip.file(path) || zip.file(new RegExp("^" + path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i"))[0] || null;

  // Copia el zip poniendo "mimetype" primero y sin comprimir (requisito de EPUB).
  const rebuildZip = async (zip, { epub = false } = {}) => {
    const out = new JSZip();
    if (epub) out.file("mimetype", "application/epub+zip", { compression: "STORE" });
    const entries = [];
    zip.forEach((path, entry) => {
      if (entry.dir || (epub && path === "mimetype")) return;
      entries.push([path, entry]);
    });
    for (const [path, entry] of entries) {
      out.file(path, await entry.async("uint8array"), { date: entry.date, createFolders: false });
    }
    return out.generateAsync({
      type: "blob",
      mimeType: epub ? "application/epub+zip" : "application/vnd.comicbook+zip",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });
  };

  /* ----- EPUB ----- */
  // Algoritmos de "encryption.xml" que solo ofuscan fuentes (no son DRM).
  const FONT_OBFUSCATION = [
    "http://www.idpf.org/2008/embedding",
    "http://ns.adobe.com/pdf/enc#RC",
  ];

  // Ajusta las páginas de portada que envuelven la imagen en un <svg> con
  // el tamaño viejo, para que la nueva no se vea deformada.
  const fixCoverWrappers = async (zip, opfDir, items, coverPath, w, h) => {
    const name = baseName(coverPath);
    for (const item of items) {
      const type = item.getAttribute("media-type") || "";
      if (!/xhtml|html/.test(type)) continue;
      const path = resolvePath(opfDir, item.getAttribute("href") || "");
      const file = zipFile(zip, path);
      if (!file) continue;
      const text = await file.async("string");
      if (!text.includes(name) && !text.includes(encodeURIComponent(name))) continue;
      const doc = parseXML(text, "application/xhtml+xml");
      if (!doc) continue;

      let changed = false;
      for (const img of byLocalName(doc, "image")) {
        const href = img.getAttribute("xlink:href") || img.getAttribute("href") ||
          img.getAttributeNS("http://www.w3.org/1999/xlink", "href") || "";
        if (resolvePath(dirOf(path), href) !== coverPath) continue;
        if (img.hasAttribute("width")) img.setAttribute("width", w);
        if (img.hasAttribute("height")) img.setAttribute("height", h);
        let svg = img.parentNode;
        while (svg && svg.localName !== "svg") svg = svg.parentNode;
        if (svg && svg.setAttribute) {
          svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
          changed = true;
        }
      }
      if (changed) zip.file(path, serializeXML(doc));
    }
  };

  const epubSetCover = async (buffer, art) => {
    await loadScript(JSZIP_URL);
    let zip;
    try {
      zip = await JSZip.loadAsync(buffer);
    } catch {
      throw new UserError("Ese archivo no parece un EPUB válido.");
    }

    const encryption = zipFile(zip, "META-INF/encryption.xml");
    if (encryption) {
      const doc = parseXML(await encryption.async("string"));
      const algorithms = doc ? byLocalName(doc, "EncryptionMethod").map((m) => m.getAttribute("Algorithm")) : [];
      if (algorithms.some((a) => !FONT_OBFUSCATION.includes(a))) {
        throw new UserError("Este EPUB tiene DRM (está cifrado). No se puede modificar.");
      }
    }

    const containerFile = zipFile(zip, "META-INF/container.xml");
    const container = containerFile && parseXML(await containerFile.async("string"));
    const rootfile = container && byLocalName(container, "rootfile")[0];
    const opfPath = rootfile && rootfile.getAttribute("full-path");
    const opfFile = opfPath && zipFile(zip, opfPath);
    const opf = opfFile && parseXML(await opfFile.async("string"));
    if (!opf) throw new UserError("No se encontró el índice del EPUB (archivo .opf).");

    const pkg = opf.documentElement;
    const NS = pkg.namespaceURI;
    const isV3 = parseFloat(pkg.getAttribute("version") || "2") >= 3;
    const opfDir = dirOf(opfFile.name);
    const manifest = byLocalName(opf, "manifest")[0];
    const metadata = byLocalName(opf, "metadata")[0];
    const spine = byLocalName(opf, "spine")[0];
    if (!manifest || !metadata || !spine) throw new UserError("El EPUB está incompleto (falta manifest, metadata o spine).");

    const items = byLocalName(manifest, "item");
    const isImage = (item) => /^image\/(jpeg|png|gif|webp)$/.test(item.getAttribute("media-type") || "");
    const metaCover = byLocalName(metadata, "meta").find((m) => m.getAttribute("name") === "cover");

    // 1) EPUB 3: properties="cover-image"; 2) EPUB 2: <meta name="cover">; 3) una imagen llamada "cover".
    let coverItem =
      items.find((i) => (i.getAttribute("properties") || "").split(/\s+/).includes("cover-image")) ||
      (metaCover && items.find((i) => i.getAttribute("id") === metaCover.getAttribute("content"))) ||
      items.find((i) => isImage(i) && /cover|portada/i.test((i.getAttribute("id") || "") + (i.getAttribute("href") || "")));
    if (coverItem && !isImage(coverItem)) coverItem = null;

    let changedOpf = false;
    if (coverItem) {
      // Sustituye la imagen en la misma ruta para que todo lo que la usa siga funcionando.
      const coverPath = resolvePath(opfDir, coverItem.getAttribute("href"));
      const asPng = coverItem.getAttribute("media-type") === "image/png";
      zip.file(coverPath, asPng ? art.png : art.jpeg);
      if (!asPng && coverItem.getAttribute("media-type") !== "image/jpeg") {
        coverItem.setAttribute("media-type", "image/jpeg");
        changedOpf = true;
      }
      await fixCoverWrappers(zip, opfDir, items, coverPath, art.width, art.height);
    } else {
      // No tenía portada: se agrega la imagen, una página de portada al inicio y los metadatos.
      const ids = new Set(items.map((i) => i.getAttribute("id")));
      const uniqueId = (base) => { let id = base, n = 1; while (ids.has(id)) id = base + "-" + n++; ids.add(id); return id; };
      const uniquePath = (base, ext) => { let p = base + ext, n = 1; while (zip.file(opfDir + p)) p = `${base}-${n++}${ext}`; return p; };

      const imgHref = uniquePath("cover-image", ".jpg");
      const pageHref = uniquePath("cover-page", ".xhtml");
      const imgId = uniqueId("cover-image");
      const pageId = uniqueId("cover-page");
      zip.file(opfDir + imgHref, art.jpeg);
      zip.file(opfDir + pageHref,
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">\n' +
        "<head><title>Cover</title>" +
        '<style type="text/css">html,body{margin:0;padding:0;height:100%;text-align:center}svg{display:block;width:100%;height:100%}</style></head>\n' +
        '<body epub:type="cover"><div>\n' +
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="100%" height="100%" viewBox="0 0 ${art.width} ${art.height}" preserveAspectRatio="xMidYMid meet">` +
        `<image width="${art.width}" height="${art.height}" xlink:href="${imgHref}"/></svg>\n` +
        "</div></body>\n</html>\n");

      const imgItem = opf.createElementNS(NS, "item");
      imgItem.setAttribute("id", imgId);
      imgItem.setAttribute("href", imgHref);
      imgItem.setAttribute("media-type", "image/jpeg");
      if (isV3) imgItem.setAttribute("properties", "cover-image");
      manifest.appendChild(imgItem);

      const pageItem = opf.createElementNS(NS, "item");
      pageItem.setAttribute("id", pageId);
      pageItem.setAttribute("href", pageHref);
      pageItem.setAttribute("media-type", "application/xhtml+xml");
      if (isV3) pageItem.setAttribute("properties", "svg");
      manifest.appendChild(pageItem);

      const itemref = opf.createElementNS(NS, "itemref");
      itemref.setAttribute("idref", pageId);
      spine.insertBefore(itemref, byLocalName(spine, "itemref")[0] || null);

      if (metaCover) {
        metaCover.setAttribute("content", imgId);
      } else {
        const meta = opf.createElementNS(NS, "meta");
        meta.setAttribute("name", "cover");
        meta.setAttribute("content", imgId);
        metadata.appendChild(meta);
      }

      let guide = byLocalName(opf, "guide")[0];
      if (!guide && !isV3) {
        guide = opf.createElementNS(NS, "guide");
        pkg.appendChild(guide);
      }
      if (guide) {
        for (const ref of byLocalName(guide, "reference")) {
          if (ref.getAttribute("type") === "cover") ref.remove();
        }
        const ref = opf.createElementNS(NS, "reference");
        ref.setAttribute("type", "cover");
        ref.setAttribute("title", "Cover");
        ref.setAttribute("href", pageHref);
        guide.insertBefore(ref, guide.firstChild);
      }
      changedOpf = true;
    }

    if (changedOpf) zip.file(opfFile.name, serializeXML(opf));
    return rebuildZip(zip, { epub: true });
  };

  /* ----- FB2 ----- */
  const blobToBase64 = (blob) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });

  const fb2SetCover = async (buffer, art) => {
    const bytes = new Uint8Array(buffer);
    const head = new TextDecoder("latin1").decode(bytes.slice(0, 300));
    const encoding = (/encoding=["']([^"']+)["']/i.exec(head) || [])[1] || "utf-8";
    let text;
    try {
      text = new TextDecoder(encoding).decode(bytes);
    } catch {
      text = new TextDecoder("utf-8").decode(bytes);
    }
    const doc = parseXML(text);
    const root = doc && doc.documentElement;
    if (!root || root.localName !== "FictionBook") throw new UserError("Ese archivo no parece un FB2 válido.");

    const NS = root.namespaceURI;
    const XLINK = "http://www.w3.org/1999/xlink";
    const titleInfo = byLocalName(root, "title-info")[0];
    if (!titleInfo) throw new UserError("El FB2 no tiene sección <title-info>.");

    let prefix = root.lookupPrefix(XLINK);
    if (!prefix) {
      prefix = "l";
      root.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns:l", XLINK);
    }

    const binaries = byLocalName(root, "binary");
    let coverpage = byLocalName(titleInfo, "coverpage")[0];
    let id = "";
    if (coverpage) {
      const img = byLocalName(coverpage, "image")[0];
      const href = img && (img.getAttributeNS(XLINK, "href") || img.getAttribute(prefix + ":href") || "");
      id = (href || "").replace(/^#/, "");
      // Deja solo una imagen en la portada
      for (const extra of byLocalName(coverpage, "image").slice(1)) extra.remove();
      if (!img) coverpage = null;
    }
    if (!coverpage) {
      coverpage = byLocalName(titleInfo, "coverpage")[0] || doc.createElementNS(NS, "coverpage");
      while (coverpage.firstChild) coverpage.firstChild.remove();
      const before = ["lang", "src-lang", "translator", "sequence"]
        .map((n) => byLocalName(titleInfo, n)[0]).find(Boolean) || null;
      if (!coverpage.parentNode) titleInfo.insertBefore(coverpage, before);
    }
    const ids = new Set(binaries.map((b) => b.getAttribute("id")));
    if (!id) {
      id = "cover.jpg";
      for (let n = 1; ids.has(id); n++) id = `cover-${n}.jpg`;
    }
    let img = byLocalName(coverpage, "image")[0];
    if (!img) {
      img = doc.createElementNS(NS, "image");
      coverpage.appendChild(img);
    }
    img.setAttributeNS(XLINK, prefix + ":href", "#" + id);

    let binary = binaries.find((b) => b.getAttribute("id") === id);
    if (!binary) {
      binary = doc.createElementNS(NS, "binary");
      binary.setAttribute("id", id);
      root.appendChild(binary);
    }
    binary.setAttribute("content-type", "image/jpeg");
    binary.textContent = await blobToBase64(art.jpeg);

    return new Blob([serializeXML(doc)], { type: "application/x-fictionbook+xml" });
  };

  /* ----- CBZ (cómic) ----- */
  const IMAGE_RE = /\.(jpe?g|png|gif|webp|avif|bmp)$/i;

  const cbzSetCover = async (buffer, art, replace) => {
    await loadScript(JSZIP_URL);
    let zip;
    try {
      zip = await JSZip.loadAsync(buffer);
    } catch {
      throw new UserError("Ese archivo no parece un CBZ válido.");
    }
    const pages = [];
    zip.forEach((path, entry) => {
      if (!entry.dir && IMAGE_RE.test(path) && !path.startsWith("__MACOSX/") && !baseName(path).startsWith(".")) {
        pages.push(path);
      }
    });
    if (!pages.length) throw new UserError("El CBZ no tiene imágenes.");
    pages.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
    const first = pages[0];

    if (replace) {
      zip.remove(first);
      zip.file(first.replace(/\.[^.]+$/, ".jpg"), art.jpeg);
    } else {
      // "!" va antes que números y letras: los lectores la muestran como primera página.
      zip.file(dirOf(first) + "!cover.jpg", art.jpeg);
    }
    return rebuildZip(zip);
  };

  /* ----- PDF ----- */
  const pdfSetCover = async (buffer, art, replace) => {
    await loadScript(PDFLIB_URL);
    const { PDFDocument } = window.PDFLib;
    let pdf;
    try {
      pdf = await PDFDocument.load(buffer);
    } catch (err) {
      if (/encrypt/i.test(String(err && err.message))) {
        throw new UserError("Este PDF está protegido con contraseña. No se puede modificar.");
      }
      throw new UserError("Ese archivo no parece un PDF válido.");
    }
    const jpg = await pdf.embedJpg(new Uint8Array(await art.jpeg.arrayBuffer()));
    const count = pdf.getPageCount();
    const ref = count ? pdf.getPage(0).getSize() : { width: 595.28, height: 841.89 };
    const width = ref.width;
    const height = width * (art.height / art.width);

    if (replace && count) pdf.removePage(0);
    const page = pdf.insertPage(0, [width, height]);
    page.drawImage(jpg, { x: 0, y: 0, width, height });

    const bytes = await pdf.save();
    return new Blob([bytes], { type: "application/pdf" });
  };

  /* ----- UI del módulo ----- */
  const FORMATS = {
    epub: { label: "EPUB", run: epubSetCover },
    kepub: { label: "KEPUB", run: epubSetCover },
    fb2: { label: "FB2", run: fb2SetCover },
    cbz: { label: "CBZ", run: cbzSetCover, canReplace: true },
    pdf: { label: "PDF", run: pdfSetCover, canReplace: true },
  };
  const UNSUPPORTED = /\.(mobi|azw3?|kfx|prc|cbr|cb7|djvu|lit)$/i;

  const customInput = $("custom-cover-file");
  const customRow = $("custom-cover-row");
  const customName = $("custom-cover-name");
  const customThumb = $("custom-cover-thumb");
  const customIcon = $("custom-cover-icon");
  const customClear = $("clear-custom-cover");
  const CUSTOM_HINT = customName.textContent;
  let customFile = null;

  const ebookInput = $("ebook-file");
  const ebookName = $("ebook-name");
  const ebookApply = $("ebook-apply");
  const ebookStatus = $("ebook-status");
  const replaceRow = $("ebook-replace-row");
  const EBOOK_HINT = ebookName.textContent;
  let ebookFile = null;
  let ebookFormat = null;

  const setStatus = (msg, kind = "") => {
    ebookStatus.textContent = msg;
    ebookStatus.className = "status" + (kind ? " " + kind : "");
  };

  const coverSource = () => document.querySelector('input[name="cover-source"]:checked').value;

  // El botón se habilita cuando hay libro y, si se eligió "My image", también imagen.
  const sizeHint = $("ebook-size-hint");
  const refreshSizeHint = () => {
    const custom = coverSource() === "custom";
    const d = deviceById(ebookDeviceSelect.value);
    sizeHint.textContent = !d
      ? (custom ? "Your image is used as is. It may show bars on the reader's screen." : "Classic proportions. It may show bars on the reader's screen.")
      : custom
        ? `Fills the whole ${d.w} × ${d.h} screen. Your image is centered and its edges are trimmed to fit.`
        : `Fills the whole ${d.w} × ${d.h} screen. Band and text stay the same; the image area adjusts.`;
  };
  ebookDeviceSelect.addEventListener("change", refreshSizeHint);

  const refreshApply = () => {
    const custom = coverSource() === "custom";
    customRow.hidden = !custom;
    refreshSizeHint();
    ebookApply.disabled = !ebookFile || (custom && !customFile);
    if (!ebookFile) return;
    const fmt = FORMATS[ebookFormat].label;
    if (custom && !customFile) setStatus(`${fmt} listo. Elige la imagen de portada.`);
    else if (custom) setStatus(`${fmt} listo. Se usará tu imagen: ${customFile.name}.`);
    else setStatus(`${fmt} listo. Se usará la portada que tienes en pantalla.`);
  };

  const setCustomFile = (file) => {
    if (customThumb.src) URL.revokeObjectURL(customThumb.src);
    customFile = file;
    if (file) {
      customThumb.src = URL.createObjectURL(file);
      customName.textContent = file.name;
    } else {
      customThumb.removeAttribute("src");
      customName.textContent = CUSTOM_HINT;
    }
    customThumb.hidden = !file;
    customIcon.style.display = file ? "none" : "";
    customClear.hidden = !file;
    refreshApply();
  };

  for (const radio of document.querySelectorAll('input[name="cover-source"]')) {
    radio.addEventListener("change", refreshApply);
  }
  refreshSizeHint();
  customInput.addEventListener("change", () => {
    const file = customInput.files && customInput.files[0];
    customInput.value = "";
    if (file) setCustomFile(file);
  });
  customClear.addEventListener("click", () => setCustomFile(null));

  // Imagen propia → canvas.
  // Sin `size`: máx. 3000px por lado, sin recortar ni deformar.
  // Con `size` ({ w, h }): tamaño exacto de la pantalla; la imagen se centra y
  // cubre todo (como background-size: cover), recortando lo que sobre.
  const fileToCanvas = (file, size = null, maxSide = 3000) =>
    new Promise((resolve, reject) => {
      const src = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(src);
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        const canvas = document.createElement("canvas");
        let w, h, x, y;
        if (size) {
          canvas.width = size.w;
          canvas.height = size.h;
          const s = Math.max(size.w / iw, size.h / ih);
          w = iw * s;
          h = ih * s;
          x = (size.w - w) / 2;
          y = (size.h - h) / 2;
        } else {
          const k = Math.min(1, maxSide / Math.max(iw, ih));
          canvas.width = Math.round(iw * k);
          canvas.height = Math.round(ih * k);
          w = canvas.width;
          h = canvas.height;
          x = 0;
          y = 0;
        }
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff"; // fondo blanco para PNG con transparencia (JPEG no la admite)
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(resample(img, Math.ceil(w), Math.ceil(h)), x, y, w, h);
        resolve(canvas);
      };
      img.onerror = () => {
        URL.revokeObjectURL(src);
        reject(new UserError("No se pudo abrir esa imagen. Prueba con un JPG o PNG."));
      };
      img.src = src;
    });

  const formatOf = (name) => {
    const lower = name.toLowerCase();
    if (lower.endsWith(".kepub.epub") || lower.endsWith(".kepub")) return "kepub";
    const ext = lower.slice(lower.lastIndexOf(".") + 1);
    return FORMATS[ext] ? ext : null;
  };

  ebookInput.addEventListener("change", () => {
    const file = ebookInput.files && ebookInput.files[0];
    ebookInput.value = "";
    if (!file) return;

    ebookFile = null;
    ebookFormat = null;
    ebookApply.disabled = true;
    replaceRow.hidden = true;

    if (UNSUPPORTED.test(file.name)) {
      ebookName.textContent = EBOOK_HINT;
      setStatus("Ese formato (MOBI/AZW/KFX/CBR) no se puede editar aquí. Conviértelo a EPUB con Calibre y vuelve a intentarlo.", "error");
      return;
    }
    const format = formatOf(file.name);
    if (!format) {
      ebookName.textContent = EBOOK_HINT;
      setStatus("Formato no reconocido. Usa EPUB, KEPUB, FB2, CBZ o PDF.", "error");
      return;
    }

    ebookFile = file;
    ebookFormat = format;
    ebookName.textContent = file.name;
    replaceRow.hidden = !FORMATS[format].canReplace;
    refreshApply();
  });

  ebookApply.addEventListener("click", async () => {
    if (!ebookFile || !ebookFormat) return;
    const custom = coverSource() === "custom";
    if (custom && !customFile) return;
    const label = ebookApply.textContent;
    ebookApply.disabled = true;
    ebookApply.textContent = "Procesando…";
    setStatus(custom ? "Preparando tu imagen…" : "Generando la portada…");

    try {
      const d = deviceById(ebookDeviceSelect.value); // null = proporciones originales
      const canvas = custom
        ? await fileToCanvas(customFile, d)
        : await (d ? renderCover(d.w, d.h) : renderCover());
      const art = {
        width: canvas.width,
        height: canvas.height,
        jpeg: await canvasToBlob(canvas, "image/jpeg", 0.92),
        // PNG solo para EPUBs cuya portada original ya era PNG
        png: await canvasToBlob(canvas, "image/png"),
      };

      setStatus(`Aplicando la portada al ${FORMATS[ebookFormat].label}…`);
      const buffer = await ebookFile.arrayBuffer();
      const blob = await FORMATS[ebookFormat].run(buffer, art, $("ebook-replace").checked);

      saveBlob(blob, ebookFile.name.replace(/(\.kepub)?(\.[^.]+)$/i, "-cover$1$2"));
      setStatus("¡Listo! Se descargó el libro con la nueva portada.", "ok");
    } catch (err) {
      console.error(err);
      setStatus(err instanceof UserError || /librería/.test(err.message)
        ? err.message
        : "No se pudo aplicar la portada a este archivo.", "error");
    } finally {
      ebookApply.textContent = label;
      ebookApply.disabled = !ebookFile || (coverSource() === "custom" && !customFile);
    }
  });
})();
