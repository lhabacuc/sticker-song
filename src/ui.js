// Interface: painel em Shadow DOM que abre com o botão da extensão.
// Três abas, cada uma com seu formulário: vídeo com o próprio som, imagem + áudio, e vídeo ou GIF + outro áudio.
// Sem innerHTML (o WhatsApp Web usa Trusted Types): todo o DOM é criado com createElement / createElementNS.
(() => {
  const WAAS = (window.WAAS = window.WAAS || {});
  const log = (lvl, ev, data) => WAAS.log(lvl, ev, data);
  const FRAME = 1 / 30;     // passo do ajuste fino
  const MIN_LEN = 0.3;      // duração mínima de um trecho
  const DEFAULT_LEN = 10;   // trecho inicial ao abrir um arquivo

  const CSS = `
  :host { all: initial; }
  *, *::before, *::after { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  @keyframes waasFadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes waasPopIn { from { opacity: 0; transform: translateY(10px) scale(.985); } to { opacity: 1; transform: none; } }

  .overlay {
    position: fixed; inset: 0; z-index: 2147483001;
    background: rgba(11, 20, 26, .58); backdrop-filter: blur(4px);
    display: flex; align-items: center; justify-content: center;
    padding: 12px; animation: waasFadeIn .16s ease-out;
  }
  .panel {
    --bg: #ffffff; --fg: #111b21; --muted: #54656f; --card: #f5f6f7; --surface: #ffffff;
    --line: #d9dfe3; --line-soft: #e9edef;
    --accent: #00a884; --accent-hover: #009172; --accent-soft: rgba(0, 168, 132, .12); --accent-fg: #ffffff;
    --ok: #1ea952; --ok-bg: rgba(37, 211, 102, .16);
    --warn: #b7791f; --warn-bg: rgba(240, 180, 0, .18);
    --no: #8696a0; --err: #d13b3b; --err-bg: rgba(209, 59, 59, .1);
    --shadow: 0 18px 54px rgba(11, 20, 26, .35);
    width: min(720px, 100%); max-height: 93vh; overflow-y: auto; overflow-x: hidden;
    background: var(--bg); color: var(--fg);
    border: 1px solid var(--line-soft); border-radius: 18px;
    padding: 20px 22px 16px; box-shadow: var(--shadow);
    font-size: 13.5px; line-height: 1.45;
    animation: waasPopIn .18s cubic-bezier(.16, 1, .3, 1);
  }
  .panel.dark {
    --bg: #111b21; --fg: #e9edef; --muted: #8696a0; --card: #1b272e; --surface: #202c33;
    --line: #2a3942; --line-soft: #222e35;
    --accent-soft: rgba(0, 168, 132, .18);
    --ok: #25d366; --ok-bg: rgba(37, 211, 102, .2);
    --warn: #f0b429; --warn-bg: rgba(240, 180, 0, .18);
    --err: #f87171; --err-bg: rgba(248, 113, 113, .14);
    --shadow: 0 20px 60px rgba(0, 0, 0, .65);
  }
  .panel::-webkit-scrollbar { width: 8px; }
  .panel::-webkit-scrollbar-track { background: transparent; }
  .panel::-webkit-scrollbar-thumb { background: var(--line); border-radius: 4px; }
  .panel::-webkit-scrollbar-thumb:hover { background: var(--muted); }

  button, input, select { font: inherit; color: inherit; }
  button { cursor: pointer; transition: background-color .14s, border-color .14s, transform .1s, opacity .14s, box-shadow .14s; }
  button:active:not(:disabled) { transform: scale(.98); }
  button:disabled { opacity: .45; cursor: not-allowed; }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

  /* Header */
  header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
  .brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
  .brand-badge {
    width: 38px; height: 38px; border-radius: 11px; flex: none;
    background: linear-gradient(135deg, #00a884, #008f70); color: #fff;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 4px 12px rgba(0, 168, 132, .28);
  }
  .brand-txt { min-width: 0; }
  .title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  h2 { margin: 0; font-size: 18px; font-weight: 700; letter-spacing: -.01em; }
  .ver-pill {
    font-size: 11px; font-weight: 600; padding: 1px 7px; border-radius: 99px;
    background: var(--card); color: var(--muted); border: 1px solid var(--line-soft);
  }
  .muted { color: var(--muted); font-size: 12.5px; }
  .hdr-r { display: flex; align-items: center; gap: 8px; flex: none; }
  .kofi {
    display: inline-flex; align-items: center; gap: 5px; padding: 6px 13px; border-radius: 99px;
    background: #fff3cf; border: 1px solid #f2c14e; color: #7a4b00;
    font-size: 12.5px; font-weight: 700; text-decoration: none; white-space: nowrap;
    transition: background .14s, border-color .14s, transform .1s;
  }
  .panel.dark .kofi { background: rgba(255, 196, 60, .14); border-color: rgba(255, 196, 60, .4); color: #ffcf66; }
  .kofi:hover { background: #ffe9a8; transform: translateY(-1px); }
  .panel.dark .kofi:hover { background: rgba(255, 196, 60, .24); }
  .close {
    width: 32px; height: 32px; border-radius: 50%; border: 1px solid transparent;
    background: var(--card); color: var(--muted);
    display: inline-flex; align-items: center; justify-content: center;
  }
  .close:hover { background: var(--line-soft); color: var(--fg); }

  /* Tabs */
  .tabs {
    display: flex; gap: 6px; padding: 4px; background: var(--card);
    border-radius: 12px; border: 1px solid var(--line-soft); margin-bottom: 10px;
  }
  .tabs button {
    flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 7px;
    border: none; background: transparent; color: var(--muted);
    padding: 8px 10px; border-radius: 9px; font-size: 13px; font-weight: 600;
    white-space: nowrap;
  }
  .tabs button:hover:not(:disabled):not(.on) { color: var(--fg); background: rgba(128, 128, 128, .08); }
  .tabs button.on {
    background: var(--surface); color: var(--fg);
    box-shadow: 0 1px 4px rgba(0, 0, 0, .09);
  }
  .tabs button.on svg { color: var(--accent); }
  .tabdesc {
    padding: 8px 12px; border-radius: 10px; background: var(--accent-soft);
    color: var(--fg); font-size: 12.5px; margin-bottom: 10px;
    border-left: 3px solid var(--accent);
  }

  /* Sections / Stepper */
  section {
    background: var(--card); border: 1px solid var(--line-soft);
    border-radius: 13px; padding: 14px 16px; margin: 10px 0;
    transition: opacity .18s ease, border-color .18s ease;
  }
  section.off { opacity: .48; pointer-events: none; }
  section.done { border-color: var(--line); }
  h3 {
    margin: 0 0 10px; font-size: 14px; font-weight: 700;
    display: flex; align-items: center; gap: 9px;
  }
  h3 .n {
    display: inline-flex; width: 24px; height: 24px; border-radius: 50%; flex: none;
    background: var(--line); color: var(--fg); align-items: center; justify-content: center;
    font-size: 12px; font-weight: 700; transition: background .2s, color .2s;
  }
  section:not(.off) h3 .n { background: var(--accent); color: var(--accent-fg); }
  section.done h3 .n { background: var(--ok); color: #fff; }

  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 8px 0; }
  .grow { flex: 1; }

  /* Buttons & Inputs */
  .act {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    padding: 8px 16px; border-radius: 10px; border: none;
    background: var(--accent); color: var(--accent-fg); font-weight: 600;
    box-shadow: 0 2px 6px rgba(0, 168, 132, .22);
  }
  .act:hover:not(:disabled) { background: var(--accent-hover); }
  .sec {
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    padding: 6px 11px; border-radius: 9px; border: 1px solid var(--line);
    background: var(--surface); color: var(--fg); font-size: 12.5px; font-weight: 500;
  }
  .sec:hover:not(:disabled) { border-color: var(--muted); background: var(--bg); }
  .sec.playing { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
  .icon-btn { width: 28px; height: 28px; padding: 0; font-weight: 700; }

  input[type=text], input[type=number], select {
    padding: 6px 10px; border-radius: 8px; border: 1px solid var(--line);
    background: var(--surface); color: var(--fg); font-size: 13px;
    transition: border-color .14s;
  }
  input[type=text]:focus, input[type=number]:focus, select:focus { border-color: var(--accent); outline: none; }
  input[type=number] { width: 76px; text-align: right; font-variant-numeric: tabular-nums; }
  input[type=range] { accent-color: var(--accent); cursor: pointer; width: 160px; max-width: 100%; }
  .vol-pill {
    display: inline-flex; align-items: center; justify-content: center; min-width: 48px;
    padding: 2px 8px; border-radius: 99px; font-size: 12px; font-weight: 700;
    background: var(--surface); border: 1px solid var(--line); font-variant-numeric: tabular-nums;
  }
  .vol-pill.boost { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); }
  select { max-width: 100%; cursor: pointer; }
  label.chk { display: flex; gap: 8px; align-items: flex-start; margin: 8px 0; cursor: pointer; }
  label.chk input { margin-top: 3px; accent-color: var(--accent); }

  /* Dropzone */
  .dropzone {
    display: flex; align-items: center; gap: 12px; padding: 12px 14px;
    border: 1.5px dashed var(--line); border-radius: 11px;
    background: var(--surface); cursor: pointer;
    transition: border-color .15s, background-color .15s;
  }
  .dropzone:hover { border-color: var(--accent); }
  .dropzone.drag { border-color: var(--accent); background: var(--accent-soft); }
  .dropzone.loaded { border-style: solid; border-color: var(--line); cursor: default; }
  .dropzone.err { border-color: var(--err); background: var(--err-bg); }
  .dz-icon {
    width: 38px; height: 38px; border-radius: 10px; flex: none;
    background: var(--accent-soft); color: var(--accent);
    display: flex; align-items: center; justify-content: center;
  }
  .dropzone.err .dz-icon { background: var(--err-bg); color: var(--err); }
  .dz-body { flex: 1; min-width: 0; }
  .dz-title { font-weight: 600; font-size: 13.5px; color: var(--fg); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dz-sub { font-size: 12px; color: var(--muted); margin-top: 1px; }
  .dropzone.err .dz-sub { color: var(--err); font-weight: 500; }

  /* Media & Trimmer */
  video { display: block; width: 100%; max-height: 250px; background: #000; border-radius: 10px; margin-bottom: 4px; }
  .thumb {
    width: 144px; height: 144px; object-fit: contain; border-radius: 10px; flex: none;
    border: 1px solid var(--line);
    background: repeating-conic-gradient(rgba(128,128,128,.22) 0 25%, rgba(128,128,128,.08) 0 50%) 50% / 16px 16px;
  }
  .note {
    color: var(--warn); background: var(--warn-bg); padding: 7px 10px;
    border-radius: 8px; font-size: 12.5px; margin-top: 8px;
  }
  .track {
    position: relative; height: 38px; margin: 14px 8px 6px;
    background: var(--surface); border: 1px solid var(--line); border-radius: 8px;
    cursor: pointer; touch-action: none; user-select: none; overflow: visible;
  }
  .track.audio { height: 52px; }
  .track canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; border-radius: 7px; }
  .track .mask { position: absolute; top: 0; bottom: 0; background: rgba(0, 0, 0, .28); pointer-events: none; }
  .panel.dark .track .mask { background: rgba(0, 0, 0, .48); }
  .track .mask.l { left: 0; border-radius: 7px 0 0 7px; }
  .track .mask.r { right: 0; border-radius: 0 7px 7px 0; }
  .track .sel {
    position: absolute; top: -1px; bottom: -1px;
    background: rgba(0, 168, 132, .16);
    border-top: 2px solid var(--accent); border-bottom: 2px solid var(--accent);
    pointer-events: none;
  }
  .track .handle {
    position: absolute; top: -5px; bottom: -5px; width: 14px; margin-left: -7px;
    background: var(--accent); border-radius: 5px; cursor: ew-resize;
    box-shadow: 0 2px 6px rgba(0, 0, 0, .3); transition: transform .1s, background .1s;
  }
  .track .handle:hover { background: var(--accent-hover); transform: scaleX(1.12); }
  .track .handle::after {
    content: ""; position: absolute; left: 4px; top: 10px; bottom: 10px; width: 4px;
    border-left: 1.5px solid rgba(255, 255, 255, .85); border-right: 1.5px solid rgba(255, 255, 255, .85);
  }
  .track .ph {
    position: absolute; top: -7px; bottom: -7px; width: 2px; margin-left: -1px;
    background: var(--fg); pointer-events: none; z-index: 2;
  }
  .track .ph::before {
    content: ""; position: absolute; top: -3px; left: -3px; width: 8px; height: 8px;
    border-radius: 50%; background: var(--fg);
  }
  .times { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--muted); margin: 0 8px 6px; font-variant-numeric: tabular-nums; }
  .trim-grid {
    display: grid; grid-template-columns: auto auto 1fr; gap: 8px 10px; align-items: center;
    background: var(--surface); padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line-soft);
  }
  .trim-lbl { font-size: 12.5px; font-weight: 600; color: var(--muted); }
  .dur-pill {
    display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 99px;
    background: var(--accent-soft); color: var(--accent); font-weight: 700; font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  /* Format & Grid */
  .seg { display: inline-flex; padding: 3px; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; gap: 3px; }
  .seg button { border: none; padding: 5px 12px; border-radius: 7px; background: transparent; color: var(--muted); font-size: 12.5px; font-weight: 600; }
  .seg button.on { background: var(--accent); color: var(--accent-fg); }
  .summary { background: var(--surface); border: 1px solid var(--line-soft); border-radius: 10px; padding: 9px 12px; margin: 6px 0; font-size: 13px; }
  table.grid { border-collapse: separate; border-spacing: 4px; margin: 8px 0; font-size: 12px; }
  table.grid th { color: var(--muted); font-weight: 600; padding: 2px 5px; text-align: center; }
  table.grid th.side { text-align: right; }
  table.grid td button {
    width: 56px; padding: 6px 0; border-radius: 8px; border: 1px solid transparent;
    font-size: 12px; font-variant-numeric: tabular-nums; background: var(--surface); color: var(--no);
  }
  table.grid td button.ok { background: var(--ok-bg); color: var(--fg); font-weight: 600; }
  table.grid td button.baja { background: var(--warn-bg); color: var(--fg); font-weight: 600; }
  table.grid td button.ok:hover, table.grid td button.baja:hover { filter: brightness(.95); transform: translateY(-1px); }
  table.grid td button.no, table.grid td button.fuera { cursor: default; opacity: .55; }
  table.grid td button.sel { border-color: var(--fg); box-shadow: 0 0 0 1.5px var(--fg); font-weight: 700; }
  .sel-card {
    display: inline-flex; align-items: center; gap: 8px; padding: 6px 11px;
    background: var(--surface); border: 1px solid var(--line); border-radius: 9px;
    font-size: 12.5px; font-weight: 600; margin: 4px 0 6px;
  }
  .legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 11.5px; color: var(--muted); margin-top: 4px; }
  .legend i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; vertical-align: -2px; margin-right: 4px; }
  .stale {
    color: var(--warn); background: var(--warn-bg); padding: 7px 11px;
    border-radius: 8px; font-size: 12.5px; font-weight: 600; margin: 6px 0;
  }

  /* Progress & Status */
  .bar { height: 7px; background: var(--line); border-radius: 99px; overflow: hidden; margin-top: 8px; }
  .bar > div { height: 100%; width: 0; background: linear-gradient(90deg, var(--accent), #25d366); transition: width .2s ease; border-radius: 99px; }
  .status { font-size: 13px; margin: 7px 0 0; min-height: 18px; color: var(--muted); }
  .status.err { color: var(--err); font-weight: 600; }

  /* Metadata & Result */
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 6px 0 10px; }
  .field { display: flex; flex-direction: column; gap: 4px; }
  .field label { font-size: 12px; font-weight: 600; color: var(--muted); }
  .field input { width: 100%; }
  @media (max-width: 520px) { .meta-grid { grid-template-columns: 1fr; } }

  .result-card {
    background: var(--surface); border: 1px solid var(--line); border-radius: 12px;
    padding: 12px 14px; margin-top: 10px;
  }
  .result { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
  .res-side { flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 8px; }
  .res-side audio { width: 100%; height: 36px; }
  .chips { display: flex; flex-wrap: wrap; gap: 5px; }
  .chip {
    font-size: 11.5px; padding: 2px 8px; border-radius: 99px;
    background: var(--card); border: 1px solid var(--line-soft); color: var(--muted);
    font-variant-numeric: tabular-nums;
  }

  details { margin-top: 10px; }
  summary { cursor: pointer; color: var(--muted); font-size: 12.5px; font-weight: 600; user-select: none; }
  summary:hover { color: var(--fg); }
  .logbox {
    max-height: 150px; overflow: auto; font: 11px/1.4 ui-monospace, Consolas, monospace;
    background: var(--surface); border: 1px solid var(--line-soft);
    padding: 8px 10px; border-radius: 8px; white-space: pre-wrap; margin-top: 6px;
  }
  .logbox .e { color: var(--err); } .logbox .w { color: var(--warn); }
  `;

  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k === "class") el.className = v;
        else if (k === "style") el.style.cssText = v;
        else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
        else if (k in el) el[k] = v;
        else el.setAttribute(k, v);
      }
    }
    for (const c of children.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  function svgIcon(paths, size = 16) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.style.flexShrink = "0";
    for (const d of paths) {
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      svg.append(p);
    }
    return svg;
  }
  const ICONS = {
    sticker: ["M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z", "M15 3v6h6"],
    video: ["m22 8-6 4 6 4V8Z", "M14 6H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2Z"],
    image: ["M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Z", "M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z", "m21 15-5-5L5 21"],
    mix: ["M12 2 2 7l10 5 10-5-10-5Z", "m2 17 10 5 10-5", "m2 12 10 5 10-5"],
    upload: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m17 8-5-5-5 5", "M12 3v12"],
    play: ["m6 3 14 9-14 9V3z"],
    stop: ["M6 6h12v12H6z"],
    send: ["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"],
    download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m7 10 5 5 5-5", "M12 15V3"],
    check: ["M20 6 9 17l-5-5"],
    close: ["M18 6 6 18", "m6 6 12 12"],
  };

  function attachStyles(root) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      root.adoptedStyleSheets = [sheet];
    } catch (e) {
      log("warn", "ui:estilos-fallback", e);
      root.append(h("style", { textContent: CSS }));
    }
  }

  function download(blob, name) {
    const a = h("a", { href: URL.createObjectURL(blob), download: name });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  async function saveLog() {
    const stored = await WAAS.getStoredLog();
    const entries = stored && stored.length ? stored : WAAS.entries;
    const content = JSON.stringify({ exportado: new Date().toISOString(), version: WAAS.VERSION, ua: navigator.userAgent, entradas: entries }, null, 1);
    const blob = new Blob([content], { type: "application/json" });
    const name = "registro-figurinhas-com-som-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + ".json";
    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: "Registro JSON", accept: { "application/json": [".json"] } }] });
        const w = await handle.createWritable();
        await w.write(blob);
        await w.close();
        log("info", "registro:guardado", { nombre: handle.name, entradas: entries.length });
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return;
        log("warn", "registro:selector-fallo", e);
      }
    }
    download(blob, name);
    log("info", "registro:descargado", { nombre: name, entradas: entries.length });
  }
  WAAS.saveLog = saveLog;

  const fmtT = (t) => (t >= 60 ? Math.floor(t / 60) + ":" + (t % 60).toFixed(2).padStart(5, "0") : t.toFixed(2) + " s");
  const fmtB = (b) => (b >= 1e6 ? (b / 1e6).toFixed(2) + " MB" : Math.round(b / 1000) + " KB");
  const isDark = () => {
    try {
      return document.body.classList.contains("dark") || document.documentElement.classList.contains("dark") ||
        matchMedia("(prefers-color-scheme: dark)").matches;
    } catch (e) { return false; }
  };
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } },
  };
  const baseName = (f) => (f && f.name.replace(/\.[^.]+$/, "")) || "figurinha";

  function mount() {
    if (document.getElementById("waas-root")) return;
    const host = h("div", { id: "waas-root" });
    document.body.append(host);
    const root = host.attachShadow({ mode: "open" });
    attachStyles(root);

    // Estado compartilhado: só pode haver uma operação por vez em todo o painel.
    const G = { busy: false, forms: [], refreshTabs: () => {} };
    const setBusy = (b) => { G.busy = b; G.forms.forEach((f) => f.refresh()); G.refreshTabs(); };
    const run = async (name, fn) => {
      const ac = new AbortController();
      G.abort = ac;
      setBusy(true);
      try { return await WAAS.run(name, () => fn(ac.signal)); } finally { G.abort = null; setBusy(false); }
    };

    // ============================================================ linha do tempo com alças
    function makeTrimmer(kind, hint) {
      const isVideo = kind === "video";
      const media = isVideo ? h("video", { playsInline: true, preload: "auto" }) : h("audio", { preload: "auto" });
      const wave = isVideo ? null : h("canvas");
      const maskL = h("div", { class: "mask l" });
      const maskR = h("div", { class: "mask r" });
      const selBar = h("div", { class: "sel" });
      const hS = h("div", { class: "handle", title: "Início do trecho (arraste)" });
      const hE = h("div", { class: "handle", title: "Fim do trecho (arraste)" });
      const ph = h("div", { class: "ph" });
      const track = h("div", { class: "track" + (isVideo ? "" : " audio"), title: "Clique ou arraste para mover o cursor" },
        wave, maskL, maskR, selBar, ph, hS, hE);
      const tLeft = h("span"), tRight = h("span");
      const playSegIcon = svgIcon(ICONS.play, 13);
      const playSegTxt = h("span", null, "Trecho");
      const playSegBtn = h("button", { class: "sec" }, playSegIcon, playSegTxt);
      const playCurBtn = h("button", { class: "sec" }, svgIcon(ICONS.play, 13), "Do cursor");
      const playEndBtn = h("button", { class: "sec" }, svgIcon(ICONS.play, 13), "Fim (2s)");
      const curLbl = h("span", { class: "muted grow", style: "text-align:right;font-variant-numeric:tabular-nums" });
      const startNum = h("input", { type: "number", min: 0, step: 0.01 });
      const endNum = h("input", { type: "number", min: 0, step: 0.01 });
      const startCur = h("button", { class: "sec", textContent: "⤓ Usar cursor", title: "Usar a posição do cursor como início" });
      const endCur = h("button", { class: "sec", textContent: "⤓ Usar cursor", title: "Usar a posição do cursor como fim" });
      const lenLbl = h("span", { class: "dur-pill" });
      const t = { start: 0, end: 0, playhead: 0, stopAt: null, dur: 0, offset: 0, url: null, peaks: null, peakMax: 1, muted: false };
      const listeners = new Set();
      const emit = () => listeners.forEach((fn) => fn());
      const mkStep = (txt, title, fn) => h("button", { class: "sec icon-btn", textContent: txt, title, onclick: fn });
      const el = h("div", null,
        isVideo ? media : null, track, h("div", { class: "times" }, tLeft, tRight),
        h("div", { class: "row" }, playSegBtn, playCurBtn, playEndBtn, curLbl),
        h("div", { class: "trim-grid" },
          h("span", { class: "trim-lbl" }, "Início"),
          h("span", { class: "row", style: "margin:0;gap:5px" }, mkStep("−", "Um quadro antes", () => setStart(t.start - FRAME)), startNum, h("span", { class: "muted" }, "s"), mkStep("+", "Um quadro depois", () => setStart(t.start + FRAME))),
          h("span", { class: "row", style: "margin:0" }, startCur),
          h("span", { class: "trim-lbl" }, "Fim"),
          h("span", { class: "row", style: "margin:0;gap:5px" }, mkStep("−", "Um quadro antes", () => setEnd(t.end - FRAME)), endNum, h("span", { class: "muted" }, "s"), mkStep("+", "Um quadro depois", () => setEnd(t.end + FRAME))),
          h("span", { class: "row", style: "margin:0;gap:8px" }, endCur, lenLbl)),
        hint ? h("div", { class: "muted", style: "margin-top:8px" }, hint) : null);

      const layout = () => {
        const d = t.dur || 1;
        const pctNum = (x) => Math.max(0, Math.min(100, (x / d) * 100));
        const pct = (x) => pctNum(x) + "%";
        const sPct = pctNum(t.start), ePct = pctNum(t.end);
        maskL.style.width = sPct + "%";
        maskR.style.width = Math.max(0, 100 - ePct) + "%";
        selBar.style.left = sPct + "%";
        selBar.style.width = Math.max(0, ePct - sPct) + "%";
        hS.style.left = pct(t.start);
        hE.style.left = pct(t.end);
        ph.style.left = pct(t.playhead);
        tLeft.textContent = "0.00 s";
        tRight.textContent = fmtT(t.dur);
        curLbl.textContent = "Cursor: " + fmtT(t.playhead);
        if (root.activeElement !== startNum) startNum.value = t.start.toFixed(2);
        if (root.activeElement !== endNum) endNum.value = t.end.toFixed(2);
        lenLbl.textContent = "Duração: " + fmtT(t.end - t.start);
      };

      const drawWave = () => {
        if (!wave) return;
        const w = track.clientWidth, hh = track.clientHeight;
        if (!w) return;
        const dpr = window.devicePixelRatio || 1;
        wave.width = Math.round(w * dpr); wave.height = Math.round(hh * dpr);
        const ctx = wave.getContext("2d");
        ctx.clearRect(0, 0, wave.width, wave.height);
        if (!t.peaks) return;
        ctx.fillStyle = getComputedStyle(track).getPropertyValue("--accent").trim() || "#00a884";
        ctx.globalAlpha = 0.65;
        const n = t.peaks.length, cols = wave.width, mid = wave.height / 2, norm = 1 / (t.peakMax || 1);
        for (let x = 0; x < cols; x++) {
          const a = Math.floor((x / cols) * n), b = Math.max(a + 1, Math.floor(((x + 1) / cols) * n));
          let p = 0;
          for (let i = a; i < b && i < n; i++) if (t.peaks[i] > p) p = t.peaks[i];
          const hgt = Math.max(2, p * norm * (wave.height - 6));
          ctx.fillRect(x, mid - hgt / 2, 1, hgt);
        }
      };
      if (wave && typeof ResizeObserver !== "undefined") new ResizeObserver(drawWave).observe(track);

      // Saltos encadeados: o seguinte é pedido quando o anterior termina (arraste fluido).
      let seeking = false, pendingSeek = null;
      const seekTo = (x) => { pendingSeek = x; if (!seeking) doSeek(); };
      const doSeek = () => {
        if (pendingSeek == null) return;
        const x = pendingSeek; pendingSeek = null; seeking = true;
        t.playhead = x;
        media.currentTime = t.offset + x;
        layout();
      };
      media.addEventListener("seeked", () => { seeking = false; if (pendingSeek != null) doSeek(); });

      const changed = () => { layout(); emit(); };
      const setStart = (x, seek = true) => {
        if (!t.dur) return;
        t.start = Math.max(0, Math.min(x, t.end - MIN_LEN));
        changed();
        if (seek) { stop(); seekTo(t.start); }
      };
      const setEnd = (x, seek = true) => {
        if (!t.dur) return;
        t.end = Math.min(t.dur, Math.max(x, t.start + MIN_LEN));
        changed();
        if (seek) { stop(); seekTo(Math.max(t.start, t.end - FRAME)); }
      };

      const tAt = (ev) => {
        const r = track.getBoundingClientRect();
        return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * t.dur;
      };
      let drag = null;
      track.addEventListener("pointerdown", (ev) => {
        if (!t.dur || G.busy) return;
        drag = ev.target === hS ? "s" : ev.target === hE ? "e" : "p";
        track.setPointerCapture(ev.pointerId);
        stop();
        applyDrag(ev);
      });
      track.addEventListener("pointermove", (ev) => { if (drag) applyDrag(ev); });
      const endDrag = () => { drag = null; };
      track.addEventListener("pointerup", endDrag);
      track.addEventListener("pointercancel", endDrag);
      const applyDrag = (ev) => {
        const x = tAt(ev);
        if (drag === "s") setStart(x);
        else if (drag === "e") setEnd(x);
        else seekTo(x);
      };
      startNum.addEventListener("change", () => setStart(+startNum.value || 0));
      endNum.addEventListener("change", () => setEnd(+endNum.value || 0));
      startCur.addEventListener("click", () => setStart(t.playhead));
      endCur.addEventListener("click", () => setEnd(t.playhead));

      let raf = 0;
      const tick = () => {
        t.playhead = Math.max(0, media.currentTime - t.offset);
        layout();
        if (t.stopAt != null && media.currentTime >= t.offset + t.stopAt) { stop(); return; }
        if (!media.paused) raf = requestAnimationFrame(tick);
      };
      function stop() {
        cancelAnimationFrame(raf);
        if (!media.paused) media.pause();
        t.stopAt = null;
        // Atualiza visual do botão sem recriar o nó de ícone desnecessariamente
        playSegBtn.classList.remove("playing");
        if (playSegBtn.firstChild) playSegBtn.replaceChild(svgIcon(ICONS.play, 13), playSegBtn.firstChild);
        playSegTxt.textContent = "Trecho";
      }
      let audioCtx = null, gainNode = null;
      let currentVol = 1;
      const applyVolume = (vol) => {
        currentVol = Math.max(0, Math.min(4, vol));
        media.volume = Math.min(1, currentVol);
        if (gainNode) gainNode.gain.value = currentVol > 1 ? currentVol : 1;
      };
      const ensureGain = () => {
        if (currentVol <= 1 || gainNode) {
          if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
          return;
        }
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          audioCtx = new AC();
          const src = audioCtx.createMediaElementSource(media);
          gainNode = audioCtx.createGain();
          gainNode.gain.value = currentVol;
          src.connect(gainNode);
          gainNode.connect(audioCtx.destination);
        } catch (e) { /* fallback para media.volume */ }
      };

      const play = (from, to, muted = t.muted) => {
        stop();
        t.stopAt = to;
        media.muted = muted;
        if (!muted) ensureGain();
        seeking = false; pendingSeek = null;
        media.currentTime = t.offset + from;
        return media.play().then(() => {
          playSegBtn.classList.add("playing");
          if (playSegBtn.firstChild) playSegBtn.replaceChild(svgIcon(ICONS.stop, 13), playSegBtn.firstChild);
          playSegTxt.textContent = "Parar";
          raf = requestAnimationFrame(tick);
        }).catch((e) => log("warn", "ui:reproducir", e));
      };
      const toggleRange = (from, to) => { if (!media.paused) stop(); else play(from, to); };
      playSegBtn.addEventListener("click", () => toggleRange(t.start, t.end));
      playCurBtn.addEventListener("click", () => toggleRange(t.playhead >= t.start && t.playhead < t.end - 0.1 ? t.playhead : t.start, t.end));
      playEndBtn.addEventListener("click", () => toggleRange(Math.max(t.start, t.end - 2), t.end));

      const load = (file, { duration, offset = 0, peaks = null, peakMax = 1 }) => {
        stop();
        if (t.url) URL.revokeObjectURL(t.url);
        t.url = URL.createObjectURL(file);
        Object.assign(t, { dur: duration, offset, start: 0, end: Math.min(duration, DEFAULT_LEN), playhead: 0, peaks, peakMax });
        media.addEventListener("loadeddata", () => seekTo(0), { once: true });
        media.src = t.url;
        changed();
        requestAnimationFrame(drawWave);
      };
      const clear = () => {
        stop();
        if (t.url) URL.revokeObjectURL(t.url);
        t.url = null;
        media.removeAttribute("src");
        Object.assign(t, { dur: 0, start: 0, end: 0, playhead: 0, peaks: null });
        changed();
        drawWave();
      };

      layout();
      return {
        el, media, load, clear, stop, play, layout, drawWave,
        togglePlay: () => toggleRange(t.start, t.end),
        onChange: (fn) => listeners.add(fn),
        setMuted: (m) => { t.muted = m; media.muted = m; },
        setVolume: applyVolume,
        get loaded() { return t.dur > 0; },
        get start() { return t.start; },
        get end() { return t.end; },
        get len() { return t.end - t.start; },
        get key() { return t.start.toFixed(3) + "-" + t.end.toFixed(3); },
      };
    }

    // ============================================================ seções comuns
    const section = (n, title, ...body) => {
      const badge = h("span", { class: "n" }, String(n));
      const sec = h("section", { class: "off" }, h("h3", null, badge, title), ...body);
      sec._badge = badge;
      sec._num = String(n);
      return sec;
    };
    const setSectionState = (sec, { off, done }) => {
      sec.classList.toggle("off", !!off);
      sec.classList.toggle("done", !!done && !off);
      sec._badge.textContent = "";
      if (done && !off) sec._badge.append(svgIcon(ICONS.check, 13));
      else sec._badge.textContent = sec._num;
    };

    // Seletor de arquivo com suporte a clique e arrastar-e-soltar (drag & drop).
    function makePicker(label, accept, hint) {
      const input = h("input", { type: "file", accept, style: "display:none" });
      const titleEl = h("div", { class: "dz-title" }, label);
      const info = h("div", { class: "dz-sub" }, hint + " Clique ou arraste o arquivo aqui.");
      const changeBtn = h("button", { class: "sec", textContent: "Trocar", style: "display:none" });
      const dz = h("div", { class: "dropzone", tabIndex: 0, role: "button" },
        h("div", { class: "dz-icon" }, svgIcon(ICONS.upload, 18)),
        h("div", { class: "dz-body" }, titleEl, info),
        changeBtn,
        input);

      let pickFn = () => {};
      const handleFile = (f) => { if (f && !G.busy) pickFn(f); };

      dz.addEventListener("click", (e) => {
        if (e.target === changeBtn || !dz.classList.contains("loaded")) input.click();
      });
      dz.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && !dz.classList.contains("loaded")) {
          e.preventDefault(); input.click();
        }
      });
      changeBtn.addEventListener("click", (e) => { e.stopPropagation(); input.click(); });

      // Impede que o WhatsApp Web capture arquivos arrastados sobre o painel
      ["dragenter", "dragover"].forEach((evName) => {
        dz.addEventListener(evName, (e) => {
          e.preventDefault(); e.stopPropagation();
          if (!G.busy) dz.classList.add("drag");
        });
      });
      ["dragleave", "drop"].forEach((evName) => {
        dz.addEventListener(evName, (e) => {
          e.preventDefault(); e.stopPropagation();
          dz.classList.remove("drag");
        });
      });
      dz.addEventListener("drop", (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        handleFile(f);
      });

      return {
        el: dz, info,
        setState(state, title, sub) {
          dz.classList.remove("loaded", "err");
          if (state === "loaded") {
            dz.classList.add("loaded");
            changeBtn.style.display = "";
          } else {
            changeBtn.style.display = "none";
            if (state === "err") dz.classList.add("err");
          }
          if (title != null) titleEl.textContent = title;
          if (sub != null) info.textContent = sub;
        },
        reset() {
          dz.classList.remove("loaded", "err");
          changeBtn.style.display = "none";
          titleEl.textContent = label;
          info.textContent = hint + " Clique ou arraste o arquivo aqui.";
        },
        onPick: (fn) => {
          pickFn = fn;
          input.addEventListener("change", () => {
            const f = input.files && input.files[0];
            input.value = "";
            handleFile(f);
          });
        },
      };
    }

    // Seção de áudio separado (abas 2 e 3): arquivo + trecho com forma de onda.
    function makeAudioSource(onChange) {
      const picker = makePicker("Escolher áudio…", "audio/*,video/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,.mp4,.mov,.webm",
        "MP3, M4A, OGG, WAV… ou um vídeo.");
      const trimmer = makeTrimmer("audio", "Escolha de onde até onde o áudio toca. Arraste as alças ou digite os segundos.");
      const wrap = h("div", { style: "display:none;margin-top:10px" }, trimmer.el);
      const s = { file: null };
      picker.onPick(async (f) => {
        picker.setState("loading", "Lendo " + f.name + "…", "Analisando áudio…");
        await run("audio", async () => {
          try {
            const a = await WAAS.probeAudio(f);
            s.file = f;
            trimmer.load(f, { duration: a.duration, peaks: a.peaks, peakMax: a.peakMax });
            wrap.style.display = "";
            picker.setState("loaded", f.name, `${fmtT(a.duration)}${a.peakMax < 0.001 ? " · parece não ter som" : ""}`);
            log("info", "ui:audio-elegido", { nombre: f.name, tipo: f.type, bytes: f.size, duracion: a.duration, canales: a.channels, pico: +a.peakMax.toFixed(4) });
          } catch (e) {
            log("error", "ui:audio-error", e);
            picker.setState("err", "Não foi possível ler " + f.name, e.message);
            s.file = null;
            trimmer.clear();
            wrap.style.display = "none";
          }
        });
        onChange();
      });
      trimmer.onChange(onChange);
      return {
        els: [picker.el, wrap], trimmer, picker,
        get ready() { return !!s.file && trimmer.loaded; },
        get params() { return s.file ? { file: s.file, start: trimmer.start, dur: trimmer.len } : null; },
        get key() { return s.file ? s.file.name + s.file.size + "|" + trimmer.key : ""; },
      };
    }

    // Formato: enquadramento + (opcional) tabela de resolução × fps.
    function makeFormat({ getParams, grid = true, sync = true, still = false, extras = [], onVolume = () => {} }) {
      const f = { mode: "ajustar", an: null, anKey: null, sel: null };
      const segAjustar = h("button", { textContent: "Ajustar (bordas transparentes)", class: "on" });
      const segRecortar = h("button", { textContent: "Recortar (preencher quadro)" });
      const VOL_KEY = "waas-volume-pct";
      const initVol = Math.max(0, Math.min(300, Math.round(+store.get(VOL_KEY, 100) || 100)));
      const volSlider = h("input", { type: "range", min: 0, max: 300, step: 5, value: initVol, title: "Ajustar volume do áudio (0% a 300%)" });
      const volPill = h("span", { class: "vol-pill" + (initVol > 100 ? " boost" : ""), textContent: initVol + "%" });
      const volReset = h("button", { class: "sec", textContent: "100%", title: "Voltar ao volume original", style: initVol === 100 ? "display:none" : "" });
      const applyVolUI = (pct) => {
        volSlider.value = String(pct);
        volPill.textContent = pct + "%";
        volPill.classList.toggle("boost", pct > 100);
        volReset.style.display = pct === 100 ? "none" : "";
        store.set(VOL_KEY, pct);
        onVolume(pct / 100);
        api.onUpdate();
      };
      volSlider.addEventListener("input", () => applyVolUI(+volSlider.value));
      volReset.addEventListener("click", () => applyVolUI(100));
      onVolume(initVol / 100);
      const volRow = h("div", { class: "row" },
        h("span", { style: "font-weight:600" }, "Volume"),
        volSlider, volPill, volReset,
        h("span", { class: "muted" }, "Aumente até 300% se o áudio estiver baixo."));
      const calcBtn = h("button", { class: "act", textContent: "Calcular opções" });
      const calcInfo = h("span", { class: "muted" });
      const staleLbl = h("div", { class: "stale", style: "display:none" }, "Algo mudou: calcule as opções de novo.");
      const calcBarIn = h("div");
      const calcBar = h("div", { class: "bar", style: "display:none" }, calcBarIn);
      const gridHost = h("div");
      const selLbl = h("div", { class: "sel-card", style: "display:none" });
      const legend = h("div", { class: "legend" },
        h("span", null, h("i", { style: "background:var(--ok-bg);border:1px solid var(--ok)" }), "cabe"),
        h("span", null, h("i", { style: "background:var(--warn-bg);border:1px solid var(--warn)" }), "reduz qualidade"),
        h("span", null, h("i", { style: "border:1px solid var(--line)" }), "✕ > 1 MB (rejeitado)"),
        h("span", null, "★ recomendada · valores em KB"));
      const syncNum = h("input", { type: "number", min: 0, max: 1000, step: 10, value: store.get("waas-compensacion-ms", 0) });
      syncNum.addEventListener("change", () => { store.set("waas-compensacion-ms", +syncNum.value || 0); api.onUpdate(); });
      const stillChk = h("input", { type: "checkbox", onchange: () => api.onUpdate() });
      const advRows = [];
      if (sync) advRows.push(h("div", { class: "row" }, h("span", null, "Compensar defasagem (ms)"), syncNum,
        h("span", { class: "muted" }, "Normalmente 0. Se o áudio atrasar em algum celular, a imagem espera esse tempo.")));
      if (still) advRows.push(h("label", { class: "chk" }, stillChk, h("span", null, "Enviar como imagem fixa (experimental)",
        h("div", { class: "muted" }, "Por padrão a imagem é enviada como figurinha animada de um quadro (dura o mesmo que o áudio). Marque para testar figurinha fixa."))));
      const advanced = advRows.length ? h("details", null, h("summary", null, "Opções avançadas"), ...advRows) : null;

      const fileId = (x) => (x ? x.name + "|" + x.size + "|" + x.lastModified : "");
      const key = () => {
        const p = getParams();
        if (!p) return null;
        const v = p.visual;
        const followsAudio = v.kind === "image" || p.fit !== "independiente";
        return JSON.stringify([v.kind, fileId(v.file), v.start, v.dur, followsAudio ? p.fit : "", followsAudio ? +p.audio.dur.toFixed(3) : "", f.mode]);
      };
      const fullKey = () => {
        const p = getParams();
        if (!p) return null;
        return JSON.stringify([key(), fileId(p.audio.file), +p.audio.start.toFixed(3), +p.audio.dur.toFixed(3), p.fit, f.sel, api.options()]);
      };
      const fresh = () => !!f.an && f.anKey === key();
      const CALC_HINT = "Lê o trecho uma vez e estima o tamanho de cada combinação.";
      const reset = () => {
        if (f.an) WAAS.release(f.an);
        f.an = null; f.sel = null;
        gridHost.textContent = "";
        selLbl.textContent = ""; selLbl.style.display = "none";
        calcInfo.textContent = CALC_HINT;
      };
      calcInfo.textContent = CALC_HINT;

      const renderGrid = () => {
        gridHost.textContent = "";
        const an = f.an;
        if (!an) return;
        const L = WAAS.limits;
        const thead = h("tr", null, h("th", { class: "side" }, "px \\ fps"), L.FPS_LIST.map((x) => h("th", null, String(x))));
        const rows = L.SIDES.map((side) => h("tr", null, h("th", { class: "side" }, String(side)), L.FPS_LIST.map((fps) => {
          const c = an.cells.find((x) => x.side === side && x.fps === fps);
          const isAuto = an.auto && an.auto.side === side && an.auto.fps === fps;
          const isSel = f.sel && f.sel.side === side && f.sel.fps === fps;
          const can = !!c && (c.estado === "ok" || c.estado === "baja");
          const label = !c || c.estado === "fuera" ? "·" : c.estado === "no" ? "✕" : (isAuto ? "★ " : "") + Math.round(c.est / 1000);
          const title = !c || c.estado === "fuera" ? "Indisponível para este trecho"
            : c.estado === "no" ? `≈ ${fmtB(c.estMin)} mesmo com a qualidade mínima: passa de 1 MB`
            : c.estado === "baja" ? `≈ ${fmtB(c.est)} com a qualidade normal: a qualidade será reduzida para caber`
            : `≈ ${fmtB(c.est)}`;
          return h("td", null, h("button", {
            class: (c ? c.estado : "fuera") + (isSel ? " sel" : ""), textContent: label, title, disabled: !can,
            onclick: () => { f.sel = { side, fps }; renderGrid(); api.onUpdate(); },
          }));
        })));
        gridHost.append(h("table", { class: "grid" }, thead, rows));
        const c = f.sel && an.cells.find((x) => x.side === f.sel.side && x.fps === f.sel.fps);
        selLbl.style.display = "";
        selLbl.textContent = c
          ? `Selecionado: ${c.side} px · ${c.fps} fps · ≈ ${fmtB(c.est)}${c.estado === "baja" ? " (com menos qualidade)" : ""}`
          : "Nenhuma combinação cabe em 1 MB: encurte o trecho.";
      };

      segAjustar.addEventListener("click", () => { f.mode = "ajustar"; api.onUpdate(); });
      segRecortar.addEventListener("click", () => { f.mode = "recortar"; api.onUpdate(); });
      calcBtn.addEventListener("click", async () => {
        const p = getParams();
        if (!p) return;
        reset();
        const k = key();
        api.onUpdate();
        try {
          const an = await run("analizar", (signal) => WAAS.analyze({
            ...p, mode: f.mode, signal,
            onProgress: (txt, frac) => { calcInfo.textContent = txt; api.setProgress(frac); },
          }));
          f.an = an; f.anKey = k;
          f.sel = an.auto ? { side: an.auto.side, fps: an.auto.fps } : null;
          calcInfo.textContent = `Pronto em ${(an.ms / 1000).toFixed(1)} s. Escolha uma opção abaixo (★ = recomendada).`;
          renderGrid();
        } catch (e) {
          calcInfo.textContent = e.name === "AbortError" ? "Cancelado" : "Erro: " + e.message;
        }
        api.setProgress(0);
        api.onUpdate();
      });

      const body = [...extras,
        h("div", { class: "row" }, h("span", { style: "font-weight:600" }, "Enquadramento"), h("span", { class: "seg" }, segAjustar, segRecortar)),
        volRow,
      ];
      if (grid) body.push(h("div", { class: "row" }, calcBtn, calcInfo), calcBar, staleLbl, gridHost, selLbl, legend);
      if (advanced) body.push(advanced);

      const api = {
        body,
        onUpdate: () => {},
        setProgress: (frac) => { calcBar.style.display = frac > 0 ? "" : "none"; calcBarIn.style.width = Math.round(frac * 100) + "%"; },
        refresh() {
          const has = !!getParams();
          const stale = !!f.an && !fresh();
          staleLbl.style.display = stale ? "" : "none";
          gridHost.style.opacity = stale ? ".35" : "";
          gridHost.style.pointerEvents = stale ? "none" : "";
          calcBtn.disabled = G.busy || !has;
          volSlider.disabled = volReset.disabled = G.busy;
          segAjustar.disabled = segRecortar.disabled = G.busy;
          segAjustar.classList.toggle("on", f.mode === "ajustar");
          segRecortar.classList.toggle("on", f.mode === "recortar");
        },
        get ready() { return grid ? fresh() && !!f.sel : !!getParams(); },
        reset,
        fullKey,
        options: () => ({ syncMs: sync ? +syncNum.value || 0 : 0, still: still && stillChk.checked, volume: (+volSlider.value || 0) / 100 }),
        async prepare(signal, onProgress) {
          const p = getParams();
          if (grid) return { an: f.an, side: f.sel.side, fps: f.sel.fps, audio: p.audio, temp: false };
          const an = await WAAS.analyze({ ...p, mode: f.mode, signal, onProgress });
          return { an, side: an.auto.side, fps: an.auto.fps, audio: p.audio, temp: true };
        },
      };
      return api;
    }

    // Criar e enviar: dados do pacote, criação, prévia e envio.
    function makeCreate({ fmt, getBase }) {
      const META_KEY = "waas-metadatos";
      const packInput = h("input", { type: "text", maxLength: 128, placeholder: "Ex.: Meus memes" });
      const authorInput = h("input", { type: "text", maxLength: 128, placeholder: "Ex.: seu nome ou apelido" });
      const loadMeta = () => { const m = store.get(META_KEY, {}) || {}; packInput.value = m.paquete || ""; authorInput.value = m.autor || ""; };
      const saveMeta = () => store.set(META_KEY, { paquete: packInput.value, autor: authorInput.value });
      loadMeta();
      packInput.addEventListener("input", saveMeta);
      authorInput.addEventListener("input", saveMeta);
      const createBtn = h("button", { class: "act", textContent: "Criar figurinha" });
      const cancelBtn = h("button", { class: "sec", textContent: "Cancelar", style: "display:none" });
      const barIn = h("div");
      const bar = h("div", { class: "bar", style: "display:none" }, barIn);
      const status = h("div", { class: "status" });
      const resImg = h("img", { class: "thumb", alt: "prévia da figurinha" });
      const resAudio = h("audio", { controls: true });
      const resChips = h("div", { class: "chips" });
      const togetherBtn = h("button", { class: "sec" }, svgIcon(ICONS.play, 13), "Ver e ouvir juntos");
      const destSel = h("select", { class: "grow" },
        h("option", { value: "abierto-solo", textContent: "Enviar para a conversa aberta" }),
        h("option", { value: "abierto", textContent: "Enviar para a conversa aberta e abrir Encaminhar" }),
        h("option", { value: "propio", textContent: "Salvar na minha conversa (Você) e abrir Encaminhar" }));
      const sendBtn = h("button", { class: "act" }, svgIcon(ICONS.send, 14), "Enviar");
      const dlBtn = h("button", { class: "sec" }, svgIcon(ICONS.download, 14), "Baixar .webp e .ogg");
      const staleNote = h("div", { class: "stale", style: "display:none" },
        "Você mudou algo depois de criar esta figurinha. Clique em «Criar figurinha com as alterações» para atualizar.");
      const resultBox = h("div", { class: "result-card" },
        h("div", { class: "result" },
          resImg,
          h("div", { class: "res-side" }, resAudio, h("div", { class: "row", style: "margin:0" }, togetherBtn), resChips)));
      const result = h("div", { style: "display:none" }, staleNote, resultBox,
        h("div", { class: "row", style: "margin-top:12px" }, destSel, sendBtn, dlBtn));
      const c = { result: null, key: null, urls: [] };
      const setStatus = (txt, frac, isErr) => {
        status.textContent = txt || "";
        status.className = "status" + (isErr ? " err" : "");
        if (frac != null) {
          bar.style.display = frac > 0 && frac < 1 ? "" : (frac >= 1 ? "" : "none");
          barIn.style.width = Math.round(frac * 100) + "%";
        }
      };
      const revoke = () => { c.urls.forEach((u) => URL.revokeObjectURL(u)); c.urls = []; };
      const clear = () => { c.result = null; c.key = null; result.style.display = "none"; revoke(); setStatus("", 0); };

      createBtn.addEventListener("click", async () => {
        if (!fmt.ready) return;
        result.style.display = "none";
        try {
          const k = fmt.fullKey();
          const res = await run("crear", async (signal) => {
            const p = await fmt.prepare(signal, (t, f) => setStatus(t, f * 0.3));
            try {
              return await WAAS.create(p.an, {
                side: p.side, fps: p.fps, audio: p.audio, ...fmt.options(),
                packName: packInput.value, publisher: authorInput.value,
                onProgress: (t, f) => setStatus(t, f), signal,
              });
            } finally {
              if (p.temp) WAAS.release(p.an);
            }
          });
          c.result = res;
          c.key = k;
          revoke();
          const u1 = URL.createObjectURL(res.webp), u2 = URL.createObjectURL(res.ogg);
          c.urls.push(u1, u2);
          resImg.src = u1; resAudio.src = u2;
          const i = res.info;
          const durTxt = Math.abs(i.duracion - i.duracionAudio) > 0.05 ? `img ${fmtT(i.duracion)} · áudio ${fmtT(i.duracionAudio)}` : fmtT(i.duracion);
          const chips = [
            durTxt,
            `${i.lado} px${i.fps ? " · " + i.fps + " fps" : ""}${i.isAnimated ? "" : " · fixa"}`,
            `qualidade ${Math.round(i.calidad * 100)}%`,
            `figurinha ${fmtB(i.webpBytes)}`,
            `áudio ${fmtB(i.oggBytes)} (${i.audioKbps} kbps)`,
          ];
          resChips.textContent = "";
          chips.forEach((txt) => resChips.append(h("span", { class: "chip" }, txt)));
          result.style.display = "";
          setStatus("Figurinha pronta! Confira a prévia abaixo e envie.", 1);
        } catch (e) {
          setStatus(e.name === "AbortError" ? "Cancelado" : "Erro: " + e.message, 0, e.name !== "AbortError");
        }
        api.onUpdate();
      });
      cancelBtn.addEventListener("click", () => { if (G.abort) G.abort.abort(); });

      togetherBtn.addEventListener("click", () => {
        if (!c.result) return;
        const u = resImg.src;
        resImg.src = "";
        resImg.src = u;
        resAudio.currentTime = 0;
        resAudio.play().catch((e) => log("warn", "ui:reproducir", e));
      });

      sendBtn.addEventListener("click", async () => {
        if (!c.result) return;
        const dest = destSel.value;
        try {
          await run("enviar", async () => {
            const i = c.result.info;
            if (packInput.value.trim() !== (i.paquete || "") || authorInput.value.trim() !== (i.autor || "")) {
              c.result.webp = await WAAS.retagWebp(c.result.webp, { packName: packInput.value, publisher: authorInput.value, soundSha: i.soundSha256 });
              i.paquete = packInput.value.trim(); i.autor = authorInput.value.trim();
              log("info", "metadatos:actualizados", { paquete: i.paquete, autor: i.autor, webpBytes: c.result.webp.size });
            }
            saveMeta();
            await WAAS.wa.publish(c.result, {
              destino: dest === "propio" ? "propio" : "abierto",
              abrirReenviar: dest !== "abierto-solo",
              onProgress: (t) => setStatus(t),
            });
          });
          setStatus(dest === "abierto-solo" ? "Enviada!" : "Enviada. Escolha na caixa de diálogo as conversas para encaminhar.", 1);
          api.onSent();
        } catch (e) {
          setStatus("Erro ao enviar: " + e.message, 0, true);
        }
      });
      dlBtn.addEventListener("click", () => {
        if (!c.result) return;
        const base = getBase();
        download(c.result.webp, base + ".webp");
        download(c.result.ogg, base + ".ogg");
        log("info", "ui:descarga-archivos", { base });
      });

      const api = {
        body: [
          h("div", { class: "muted", style: "margin-bottom:6px" }, "Dados da figurinha (opcionais): aparecem ao tocar nela no WhatsApp."),
          h("div", { class: "meta-grid" },
            h("div", { class: "field" }, h("label", null, "Nome do pacote"), packInput),
            h("div", { class: "field" }, h("label", null, "Autor"), authorInput)),
          h("div", { class: "row" }, createBtn, cancelBtn), bar, status, result,
        ],
        onSent: () => {},
        onUpdate: () => {},
        setStatus, clear, loadMeta,
        get hasResult() { return !!c.result; },
        refresh() {
          const stale = !!c.result && c.key !== fmt.fullKey();
          const done = !!c.result && !stale;
          createBtn.textContent = done ? "✓ Figurinha criada" : c.result ? "Criar figurinha com as alterações" : "Criar figurinha";
          createBtn.disabled = G.busy || !fmt.ready || done;
          staleNote.style.display = stale ? "" : "none";
          resultBox.style.opacity = stale ? ".5" : "";
          sendBtn.disabled = G.busy || !c.result;
          cancelBtn.style.display = G.busy && api.isActive() ? "" : "none";
        },
        isActive: () => true,
      };
      return api;
    }

    // Monta um formulário completo a partir das suas seções de origem.
    function makeForm({ id, title, icon, desc, sources, fmt, getBase, onShow, stop, togglePlay }) {
      const create = makeCreate({ fmt, getBase });
      let n = 0;
      const secs = sources.map((s) => section(++n, s.title, ...s.body));
      const secFmt = section(++n, "Formato e qualidade", ...fmt.body);
      const secCreate = section(++n, "Criar e enviar", ...create.body);
      const el = h("div", { style: "display:none" }, h("div", { class: "tabdesc" }, desc), ...secs, secFmt, secCreate);
      const form = {
        id, title, icon, el, create, stop, togglePlay,
        refresh() {
          sources.forEach((s, i) => {
            const off = G.busy || (s.enabled ? !s.enabled() : false);
            const done = !off && s.ready();
            setSectionState(secs[i], { off, done });
          });
          const fmtOff = !sources.every((s) => s.ready());
          setSectionState(secFmt, { off: fmtOff, done: !fmtOff && fmt.ready });
          const createOff = !fmt.ready && !create.hasResult;
          setSectionState(secCreate, { off: createOff, done: !createOff && create.hasResult });
          fmt.refresh();
          create.refresh();
        },
        show(on) { el.style.display = on ? "" : "none"; if (on) { create.loadMeta(); if (onShow) onShow(); } else stop(); },
      };
      fmt.onUpdate = () => form.refresh();
      create.onUpdate = () => form.refresh();
      create.isActive = () => el.style.display !== "none";
      create.onSent = () => close(true);
      return form;
    }

    // ============================================================ aba 1: vídeo com o próprio som
    function videoForm() {
      const picker = makePicker("Escolher vídeo…", "video/*,.mov,.mp4,.webm,.mkv", "Qualquer vídeo com som.");
      const trimmer = makeTrimmer("video", "Arraste as alças verdes para escolher o trecho. Clique na barra para mover o cursor.");
      const s = { file: null };
      const changed = () => form.refresh();
      const fmt = makeFormat({
        onVolume: (v) => trimmer.setVolume(v),
        getParams: () => (s.file && trimmer.loaded ? {
          visual: { kind: "video", file: s.file, start: trimmer.start, dur: trimmer.len },
          audio: { file: s.file, start: trimmer.start, dur: trimmer.len }, fit: "repetir",
        } : null),
      });
      picker.onPick(async (f) => {
        trimmer.stop();
        fmt.reset();
        form.create.clear();
        picker.setState("loading", "Lendo " + f.name + "…", "Extraindo metadados do vídeo…");
        await run("video", async () => {
          try {
            const meta = await WAAS.probeVideo(f);
            s.file = f;
            trimmer.load(f, meta);
            picker.setState("loaded", f.name, `${fmtT(meta.duration)} · ${meta.width}×${meta.height}`);
            log("info", "ui:video-elegido", { nombre: f.name, tipo: f.type, bytes: f.size, ...meta });
          } catch (e) {
            log("error", "ui:video-error", e);
            picker.setState("err", "Não foi possível ler " + f.name, e.message);
            s.file = null;
            trimmer.clear();
          }
        });
        changed();
      });
      trimmer.onChange(changed);
      const form = makeForm({
        id: "video", title: "Vídeo", icon: ICONS.video,
        desc: "Use um vídeo com o próprio som: corte o trecho desejado e a imagem e o áudio vão juntos.",
        sources: [
          { title: "Vídeo", body: [picker.el], ready: () => !!s.file },
          { title: "Trecho", body: [trimmer.el], ready: () => trimmer.loaded, enabled: () => trimmer.loaded },
        ],
        fmt, getBase: () => baseName(s.file), stop: () => trimmer.stop(),
        togglePlay: () => { if (trimmer.loaded) trimmer.togglePlay(); },
      });
      return form;
    }

    // ============================================================ aba 2: imagem + áudio
    function imageForm() {
      const picker = makePicker("Escolher imagem…", "image/*", "JPG, PNG, WebP… (foto, desenho ou meme).");
      const thumb = h("img", { class: "thumb", alt: "imagem escolhida", style: "display:none;margin-top:10px" });
      const animNote = h("div", { class: "note", style: "display:none" }, "Esta é uma imagem animada: aqui só o primeiro quadro é usado. Para mantê-la animada, use a aba «Vídeo/GIF + áudio».");
      const s = { file: null, url: null };
      const changed = () => form.refresh();
      const audio = makeAudioSource(changed);
      const fmt = makeFormat({
        grid: false, sync: false, still: true,
        onVolume: (v) => audio.trimmer.setVolume(v),
        getParams: () => (s.file && audio.ready ? { visual: { kind: "image", file: s.file }, audio: audio.params, fit: "repetir" } : null),
      });
      picker.onPick(async (f) => {
        form.create.clear();
        picker.setState("loading", "Lendo " + f.name + "…", "Carregando imagem…");
        await run("imagen", async () => {
          try {
            const meta = await WAAS.probeImage(f);
            s.file = f;
            if (s.url) URL.revokeObjectURL(s.url);
            s.url = URL.createObjectURL(f);
            thumb.src = s.url; thumb.style.display = "";
            animNote.style.display = meta.animated ? "" : "none";
            picker.setState("loaded", f.name, `${meta.width}×${meta.height}`);
            log("info", "ui:imagen-elegida", { nombre: f.name, tipo: f.type, bytes: f.size, ...meta });
          } catch (e) {
            log("error", "ui:imagen-error", e);
            picker.setState("err", "Não foi possível ler " + f.name, e.message);
            s.file = null; thumb.style.display = "none"; animNote.style.display = "none";
          }
        });
        changed();
      });
      const form = makeForm({
        id: "imagen", title: "Imagem + áudio", icon: ICONS.image,
        desc: "Combine uma imagem fixa com qualquer áudio. A figurinha dura o tempo do trecho de áudio.",
        sources: [
          { title: "Imagem", body: [picker.el, thumb, animNote], ready: () => !!s.file },
          { title: "Áudio", body: audio.els, ready: () => audio.ready },
        ],
        fmt, getBase: () => baseName(s.file), stop: () => audio.trimmer.stop(),
        togglePlay: () => { if (audio.ready) audio.trimmer.togglePlay(); },
      });
      return form;
    }

    // ============================================================ aba 3: vídeo ou GIF + outro áudio
    function mixForm() {
      const picker = makePicker("Escolher vídeo ou GIF…", "video/*,image/gif,image/webp,image/apng,.gif,.mov,.mp4,.webm,.mkv",
        "Um vídeo (sem o som original) ou um GIF animado.");
      const vTrim = makeTrimmer("video", "Escolha o trecho da animação. O som deste vídeo é ignorado.");
      vTrim.setMuted(true);
      const vWrap = h("div", { style: "display:none;margin-top:10px" }, vTrim.el);
      const gifImg = h("img", { class: "thumb", alt: "GIF escolhido", style: "display:none;margin-top:10px" });
      const s = { file: null, kind: null, gif: null, url: null };
      const changed = () => { updateSummary(); form.refresh(); };
      const audio = makeAudioSource(changed);

      const FIT_KEY = "waas-ajuste-duracion-v2";
      const fitSel = h("select", null,
        h("option", { value: "independiente", textContent: "Cada um dura o seu tempo" }),
        h("option", { value: "repetir", textContent: "Repetir animação até o áudio terminar" }),
        h("option", { value: "congelar", textContent: "Congelar último quadro até o áudio terminar" }));
      fitSel.value = store.get(FIT_KEY, "independiente");
      fitSel.addEventListener("change", () => { store.set(FIT_KEY, fitSel.value); changed(); });
      const summary = h("div", { class: "summary" });
      const fitRow = h("div", null, h("div", { class: "row" }, h("span", { style: "font-weight:600" }, "Se durarem diferente"), fitSel));
      const testBtn = h("button", { class: "sec" }, svgIcon(ICONS.play, 13), "Testar juntos");
      const vDur = () => (s.kind === "gif" ? s.gif.duration : vTrim.len);

      function updateSummary() {
        summary.textContent = "";
        if (!s.file || !audio.ready) { summary.append("Escolha a animação e o áudio para ver como eles serão combinados."); fitRow.style.display = "none"; return; }
        const v = vDur(), a = audio.params.dur;
        const same = Math.abs(v - a) < 0.05;
        fitRow.style.display = same ? "none" : "";
        if (same) { summary.append(`Animação e áudio têm a mesma duração: ${fmtT(a)}.`); return; }
        const fit = fitSel.value;
        let txt = `Animação ${fmtT(v)} · áudio ${fmtT(a)}. `;
        if (fit === "independiente") txt += "Cada um mantém sua duração: começam juntos e terminam separados. Mudar o áudio não exige recalcular.";
        else if (v > a) txt += `A animação é mais longa e será cortada em ${fmtT(a)}.`;
        else if (fit === "repetir") txt += `A figurinha dura ${fmtT(a)}: a animação se repete ${(a / v).toFixed(1).replace(".", ",")} vezes.`;
        else txt += `A figurinha dura ${fmtT(a)}: a animação congela no último quadro aos ${fmtT(v)}.`;
        summary.append(txt);
      }

      testBtn.addEventListener("click", () => {
        if (!s.file || !audio.ready) return;
        const a = audio.params;
        if (s.kind === "gif") { const u = gifImg.src; gifImg.src = ""; gifImg.src = u; }
        else vTrim.play(vTrim.start, vTrim.end, true);
        audio.trimmer.play(a.start, a.start + a.dur, false);
      });

      const fmt = makeFormat({
        extras: [summary, fitRow, h("div", { class: "row" }, testBtn, h("span", { class: "muted" }, "Prévia: a animação toca uma vez, como no WhatsApp."))],
        onVolume: (v) => audio.trimmer.setVolume(v),
        getParams: () => {
          if (!s.file || !audio.ready) return null;
          const visual = s.kind === "gif" ? { kind: "gif", file: s.file, start: 0, dur: s.gif.duration } : { kind: "video", file: s.file, start: vTrim.start, dur: vTrim.len };
          return { visual, audio: audio.params, fit: fitSel.value };
        },
      });

      picker.onPick(async (f) => {
        vTrim.stop();
        fmt.reset();
        form.create.clear();
        picker.setState("loading", "Lendo " + f.name + "…", "Analisando animação…");
        await run("animacion", async () => {
          try {
            if (s.url) { URL.revokeObjectURL(s.url); s.url = null; }
            if (WAAS.isAnimationFile(f) || (f.type || "").startsWith("image/")) {
              const g = await WAAS.probeAnimation(f);
              if (!g.animated) throw new Error("é uma imagem fixa. Use a aba «Imagem + áudio».");
              s.file = f; s.kind = "gif"; s.gif = g;
              s.url = URL.createObjectURL(f);
              gifImg.src = s.url; gifImg.style.display = ""; vWrap.style.display = "none";
              vTrim.clear();
              picker.setState("loaded", f.name, `${fmtT(g.duration)} · ${g.frames} quadros · ${g.width}×${g.height} · usado por inteiro`);
              log("info", "ui:gif-elegido", { nombre: f.name, tipo: f.type, bytes: f.size, cuadros: g.frames, duracion: g.duration, ancho: g.width, alto: g.height });
            } else {
              const meta = await WAAS.probeVideo(f);
              s.file = f; s.kind = "video"; s.gif = null;
              vTrim.load(f, meta);
              vWrap.style.display = ""; gifImg.style.display = "none";
              picker.setState("loaded", f.name, `${fmtT(meta.duration)} · ${meta.width}×${meta.height}`);
              log("info", "ui:video-elegido", { nombre: f.name, tipo: f.type, bytes: f.size, sinSuAudio: true, ...meta });
            }
          } catch (e) {
            log("error", "ui:animacion-error", e);
            picker.setState("err", "Não foi possível usar " + f.name, e.message);
            s.file = null; s.kind = null; s.gif = null;
            vTrim.clear(); vWrap.style.display = "none"; gifImg.style.display = "none";
          }
        });
        changed();
      });
      vTrim.onChange(changed);
      updateSummary();

      const form = makeForm({
        id: "mezcla", title: "Vídeo/GIF + áudio", icon: ICONS.mix,
        desc: "Misture qualquer animação (vídeo sem som ou GIF) com o áudio que você escolher.",
        sources: [
          { title: "Animação", body: [picker.el, vWrap, gifImg], ready: () => !!s.file },
          { title: "Áudio", body: audio.els, ready: () => audio.ready },
        ],
        fmt, getBase: () => baseName(s.file),
        stop: () => { vTrim.stop(); audio.trimmer.stop(); },
        togglePlay: () => { if (s.kind === "video" && vTrim.loaded) vTrim.togglePlay(); else if (audio.ready) audio.trimmer.togglePlay(); },
      });
      return form;
    }

    // ============================================================ painel
    G.forms = [videoForm(), imageForm(), mixForm()];
    const TAB_KEY = "waas-pestana";
    let active = Math.max(0, G.forms.findIndex((f) => f.id === store.get(TAB_KEY, "video")));
    const tabBtns = G.forms.map((f, i) => h("button", { onclick: () => selectTab(i) }, svgIcon(f.icon, 15), f.title));
    function selectTab(i) {
      if (G.busy) return;
      active = i;
      store.set(TAB_KEY, G.forms[i].id);
      G.forms.forEach((f, j) => f.show(j === i));
      G.refreshTabs();
      G.forms[i].refresh();
      log("info", "ui:pestana", { pestana: G.forms[i].id });
    }
    G.refreshTabs = () => tabBtns.forEach((b, i) => { b.classList.toggle("on", i === active); b.disabled = G.busy && i !== active; });

    const logBox = h("div", { class: "logbox" });
    const tools = h("details", null, h("summary", null, "Ferramentas de diagnóstico e registro"),
      h("div", { class: "row" },
        h("button", { class: "sec", textContent: "Diagnóstico", onclick: () => WAAS.wa.diagnose().catch((e) => log("error", "diagnostico:error", e)) }),
        h("button", { class: "sec", textContent: "Salvar registro…", onclick: () => saveLog().catch((e) => log("error", "registro:error", e)) }),
        h("button", { class: "sec", textContent: "Ver registro completo", onclick: () => window.postMessage({ __waas: "openLog" }, location.origin) })),
      logBox);

    const closeBtn = h("button", { class: "close", title: "Fechar (Esc)" }, svgIcon(ICONS.close, 18));
    const panel = h("div", { class: "panel" },
      h("header", null,
        h("div", { class: "brand" },
          h("div", { class: "brand-badge" }, svgIcon(ICONS.sticker, 20)),
          h("div", { class: "brand-txt" },
            h("div", { class: "title-row" }, h("h2", null, "Figurinhas com som"), h("span", { class: "ver-pill" }, "v" + WAAS.VERSION)),
            h("div", { class: "muted" }, "Processamento local no navegador · máx. 1 MB por figurinha"))),
        h("div", { class: "hdr-r" },
          h("a", { class: "kofi", href: "https://github.com/lhabacuc/sticker-song", target: "_blank", rel: "noopener", title: "A extensão é gratuita. Se ela for útil para você, apoie o projeto no GitHub.", textContent: "⭐ Apoiar" }),
          closeBtn)),
      h("nav", { class: "tabs" }, tabBtns),
      G.forms.map((f) => f.el), tools);
    const overlay = h("div", { class: "overlay", style: "display:none" }, panel);
    root.append(overlay);

    const showEntry = (e) => {
      logBox.append(h("div", { class: e.level === "error" ? "e" : e.level === "warn" ? "w" : "" },
        e.ts.slice(11, 19) + " " + e.event + (e.data != null ? " " + JSON.stringify(e.data).slice(0, 260) : "")));
      while (logBox.childNodes.length > 200) logBox.firstChild.remove();
      logBox.scrollTop = logBox.scrollHeight;
    };
    WAAS.entries.slice(-30).forEach(showEntry);
    WAAS.onLog(showEntry);

    const open = () => {
      panel.classList.toggle("dark", isDark());
      overlay.style.display = "";
      G.forms[active].show(true);
      log("info", "ui:abrir", null);
    };
    function close(force) {
      if (G.busy && force !== true) return;
      G.forms.forEach((f) => f.stop());
      overlay.style.display = "none";
    }
    const toggle = () => (overlay.style.display === "none" ? open() : close());
    window.addEventListener("message", (ev) => {
      if (ev.source === window && ev.data && ev.data.__waas === "togglePanel") toggle();
    });
    window.addEventListener("keydown", (ev) => {
      if (overlay.style.display === "none") return;
      if (ev.key === "Escape") { ev.preventDefault(); close(); }
      else if (ev.key === " " && !G.busy) {
        const activeEl = root.activeElement || document.activeElement;
        const tag = activeEl && activeEl.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || (activeEl && activeEl.getAttribute && activeEl.getAttribute("role") === "button")) return;
        ev.preventDefault();
        if (G.forms[active].togglePlay) G.forms[active].togglePlay();
      }
    });
    WAAS.togglePanel = toggle;
    closeBtn.addEventListener("click", close);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

    selectTab(active);
    log("info", "ui:montada", null);
    window.postMessage({ __waas: "uiReady" }, location.origin);
  }

  WAAS.mountUI = mount;
})();
