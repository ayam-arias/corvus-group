/* Aula virtual de Corvus Group: Supabase guarda perfiles, avance, avisos y el contenido de los módulos. */
(async function () {
  "use strict";
  const { api: API, key: KEY } = window.AULA;
  const UID = "corvus-aula-uid";
  const MODS = [
    ["preparacion.html", "0", "Prepara tu computador", "Requisitos e instalación"],
    ["modulo-1.html", "I", "Fundamentos", "GSD, huella, traslapes y SfM"],
    ["modulo-2.html", "II", "Drones, sensores y norma", "Plataformas, RTK y DAN 151"],
    ["modulo-3.html", "III", "Planificación del vuelo", "Misión, dianas y lista prevuelo"],
    ["modulo-4.html", "IV", "Procesamiento en WebODM", "Etapas, opciones y productos"],
    ["modulo-5.html", "V", "Calidad y entrega", "RMSE, informe y propuesta"],
    ["practica.html", "VI", "Práctica y QGIS", "Vuelo, proceso y evaluación"]
  ];
  const QUIZ = MODS.slice(1, 6).map(m => m[0]);
  const PASS = 0.6;
  const file = location.pathname.split("/").pop() || "index.html";
  const isMod = f => MODS.some(m => m[0] === f);
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };
  const done = (u, f) => QUIZ.includes(f) ? (u.quiz[f] || 0) >= PASS : u.seen.includes(f);
  const pct = u => Math.round(MODS.filter(m => done(u, m[0])).length / MODS.length * 100);
  const avg = u => { const v = Object.values(u.quiz); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) + " %" : "—"; };

  const guarda = v => { try { if (v) localStorage.setItem(UID, v); else localStorage.removeItem(UID); } catch (e) { /* sin almacenamiento */ } };
  const lee = () => { try { return localStorage.getItem(UID); } catch (e) { return null; } };
  const falla = t => { const n = el("p", { className: "toast", textContent: t }); n.setAttribute("role", "alert"); document.body.append(n); setTimeout(() => n.remove(), 7000); };
  const ok = r => { if (r.error) throw r.error; return r.data; };

  const root = document.getElementById("aula");
  const box = document.querySelector("[data-user]");
  let u = null, avisos = [], listo = null;

  /* app.js usa estas funciones apenas carga la página */
  window.Aula = {
    uid: () => lee() || "x",
    async quiz(right, total) {
      try {
        await listo;
        if (!u || !QUIZ.includes(file)) return;
        ok(await sb.from("corvus_progreso").upsert({ modulo: file, puntaje: right / total }, { onConflict: "user_id,modulo" }));
      } catch (e) { falla("No pudimos guardar tu resultado. Revisa tu conexión y responde de nuevo."); }
    }
  };
  // la sesión lleva nombre propio: otra aula usa el mismo dominio y la misma base
  const sb = window.supabase.createClient(API, KEY, { auth: { storageKey: "corvus-aula" } });
  async function pedir(datos, conSesion) {
    const h = { "Content-Type": "application/json", apikey: KEY };
    if (conSesion) h.Authorization = "Bearer " + ok(await sb.auth.getSession()).session.access_token;
    const r = await fetch(API + "/functions/v1/corvus-cuenta", { method: "POST", headers: h, body: JSON.stringify(datos) });
    return [r.ok, await r.json()];
  }

  const alumnoDe = (p, filas) => ({ id: p.id, name: p.nombre, role: p.rol, seen: filas.map(f => f.modulo), quiz: Object.fromEntries(filas.filter(f => f.puntaje != null).map(f => [f.modulo, Number(f.puntaje)])) });
  async function cargar() {
    const { session } = ok(await sb.auth.getSession());
    if (!session) { guarda(null); return; }
    const id = session.user.id;
    const [p, pr, av] = await Promise.all([
      sb.from("corvus_perfiles").select("id,nombre,rol").eq("id", id).maybeSingle(),
      sb.from("corvus_progreso").select("modulo,puntaje").eq("user_id", id),
      sb.from("corvus_avisos").select("id,texto,creado").order("creado", { ascending: false }).limit(20)
    ]);
    if (!ok(p)) { await sb.auth.signOut({ scope: "local" }); guarda(null); return; }
    guarda(id); u = alumnoDe(p.data, ok(pr)); avisos = ok(av);
  }
  async function salir() { await sb.auth.signOut({ scope: "local" }); guarda(null); location.href = "index.html"; }

  const panel = (title, ...kids) => el("section", { className: "panel" }, el("h2", { textContent: title }), ...kids);
  const fecha = d => new Date(d).toLocaleDateString("es-CL", { day: "numeric", month: "long" });
  const verAvisos = borrar => avisos.length
    ? avisos.map(a => el("div", { className: "av-item" }, el("div", { textContent: a.texto }), el("small", { textContent: fecha(a.creado) }), borrar ? el("button", { type: "button", className: "lnk", textContent: "Borrar", onclick: () => borrar(a.id) }) : ""))
    : [el("p", { textContent: "No hay avisos." })];

  const campo = (id, label, props) => { const i = el("input", Object.assign({ id, required: true }, props)); return [i, el("div", { className: "fld" }, el("label", { htmlFor: id, textContent: label }), i)]; };
  const marco = (titulo, ...kids) => root.replaceChildren(el("div", { className: "login" },
    el("div", { className: "pic" }, el("h1", { textContent: "Aula virtual" }), el("p", { textContent: "Material, laboratorios y autoevaluaciones del curso de fotogrametría con drones." })),
    el("div", { className: "f" }, el("h2", { textContent: titulo }), ...kids)));

  /* Contraseña nueva. "previo" valida a la persona: enlace del relator o contraseña actual */
  function formClave(previo, listo, extra) {
    const [n1, f1] = campo("nueva", "Contraseña nueva, mínimo 8 caracteres", { type: "password", minLength: 8, maxLength: 72, autocomplete: "new-password" });
    const [n2, f2] = campo("repite", "Repite la contraseña nueva", { type: "password", minLength: 8, maxLength: 72, autocomplete: "new-password" });
    const msg = el("p", { className: "err" }); msg.setAttribute("role", "alert");
    const btn = el("button", { className: "btn n", type: "submit", textContent: "Guardar contraseña" });
    const form = el("form", {}, ...(extra ? [extra] : []), f1, f2, msg, btn);
    form.onsubmit = async e => {
      e.preventDefault(); msg.textContent = "";
      if (n1.value !== n2.value) { msg.textContent = "Las contraseñas nuevas no coinciden."; return; }
      btn.disabled = true;
      try {
        const falta = await previo();
        if (falta) { msg.textContent = falta; return; }
        const { error } = await sb.auth.updateUser({ password: n1.value });
        if (error) { msg.textContent = error.code === "same_password" ? "Elige una contraseña distinta de la actual." : error.code === "weak_password" ? "Elige una contraseña más segura." : "No pudimos guardar la contraseña. Intenta de nuevo."; return; }
        await sb.auth.signOut({ scope: "others" });
        listo(form);
      } catch (x) { msg.textContent = "No hay conexión con el aula. Intenta de nuevo."; }
      finally { btn.disabled = false; }
    };
    return form;
  }
  function recuperar(token) {
    let usado = false; // el enlace sirve una vez; si falla la contraseña, no se vuelve a canjear
    marco("Crea una contraseña nueva", formClave(async () => {
      if (usado) return "";
      const { error } = await sb.auth.verifyOtp({ type: "recovery", token_hash: token });
      if (error) return "El enlace venció o ya se usó. Pide otro al relator.";
      usado = true; return "";
    }, () => { location.replace("index.html"); }));
  }
  function olvido() {
    marco("Recupera tu contraseña", el("p", { textContent: "Pide al relator un enlace para crear una contraseña nueva. El enlace es personal y sirve una sola vez." }),
      el("a", { className: "btn n", target: "_blank", rel: "noopener", href: "https://wa.me/56927292719?text=" + encodeURIComponent("Hola, olvidé mi contraseña del aula virtual y necesito un enlace para cambiarla."), textContent: "Pedirlo por WhatsApp" }),
      el("p", { className: "note" }, el("button", { type: "button", className: "lnk", textContent: "Volver a ingresar", onclick: () => login(false) })));
  }

  function login(crear) {
    const [nombre, fN] = campo("nombre", "Tu nombre", { minLength: 2, maxLength: 60, autocomplete: "name" });
    const [correo, fC] = campo("correo", "Correo", { type: "email", autocomplete: "username" });
    const [clave, fP] = campo("clave", crear ? "Contraseña, mínimo 8 caracteres" : "Contraseña", { type: "password", minLength: crear ? 8 : 1, maxLength: 72, autocomplete: crear ? "new-password" : "current-password" });
    const [codigo, fK] = campo("codigo", "Código del curso", { autocomplete: "off" });
    const msg = el("p", { className: "err" }); msg.setAttribute("role", "alert");
    const btn = el("button", { className: "btn n", type: "submit", textContent: crear ? "Crear mi cuenta" : "Ingresar" });
    const form = el("form", {}, ...(crear ? [fN] : []), fC, fP, ...(crear ? [fK] : []), msg, btn);
    form.onsubmit = async e => {
      e.preventDefault(); msg.textContent = ""; btn.disabled = true;
      try {
        if (crear) {
          const [bien, d] = await pedir({ accion: "crear", nombre: nombre.value, email: correo.value, password: clave.value, codigo: codigo.value });
          if (!bien) { msg.textContent = d.error || "No pudimos crear la cuenta. Intenta de nuevo."; return; }
        }
        const { data, error } = await sb.auth.signInWithPassword({ email: correo.value.trim(), password: clave.value });
        if (error) { msg.textContent = error.code === "invalid_credentials" ? "El correo o la contraseña no coinciden." : "No pudimos ingresar. Intenta de nuevo en un momento."; return; }
        guarda(data.user.id);
        const next = new URLSearchParams(location.search).get("ir");
        location.href = isMod(next) || next === "material.html" ? next : "index.html";
      } catch (x) { msg.textContent = "No hay conexión con el aula. Intenta de nuevo."; }
      finally { btn.disabled = false; }
    };
    marco(crear ? "Crea tu cuenta" : "Ingresa a tu curso", form,
      crear ? el("p", { className: "note", textContent: "Guardamos tu nombre, correo y avance solo para gestionar el curso. El relator puede ver tu nombre y tu avance. Puedes borrar tu cuenta y tus datos cuando quieras." })
        : el("p", { className: "note" }, el("button", { type: "button", className: "lnk", textContent: "Olvidé mi contraseña", onclick: olvido })),
      el("p", { className: "note" }, crear ? "¿Ya tienes cuenta? " : "¿Primera vez? ", el("button", { type: "button", className: "lnk", textContent: crear ? "Ingresar" : "Crear cuenta con el código del curso", onclick: () => login(!crear) })),
      el("p", { className: "note" }, "¿Aún no te inscribes? ", el("a", { href: "curso.html", textContent: "Conoce el curso" })));
  }

  function cuenta() {
    const [actual, fA] = campo("actual", "Contraseña actual", { type: "password", autocomplete: "current-password" });
    const cambio = el("details", {}, el("summary", { textContent: "Cambiar mi contraseña" }), formClave(async () => {
      const { session } = ok(await sb.auth.getSession());
      const { error } = await sb.auth.signInWithPassword({ email: session.user.email, password: actual.value });
      return error ? (error.code === "invalid_credentials" ? "La contraseña actual no es correcta." : "No pudimos comprobar tu contraseña. Intenta de nuevo.") : "";
    }, form => { const p = el("p", { className: "oktxt", textContent: "Tu contraseña cambió." }); p.setAttribute("role", "status"); form.replaceWith(p); }, fA));
    return panel("Mi cuenta", cambio, el("p", { style: "margin-top:14px", textContent: "También puedes borrar tu cuenta y todo tu avance. No se puede deshacer." }), el("button", {
      type: "button", className: "lnk", textContent: "Borrar mi cuenta", onclick: async e => {
        if (!confirm("¿Borrar tu cuenta y todo tu avance? No se puede deshacer.")) return;
        const b = e.target; b.disabled = true;
        try { if (!(await pedir({ accion: "borrar" }, true))[0]) throw new Error("borrar"); await salir(); }
        catch (x) { b.disabled = false; falla("No pudimos borrar la cuenta. Intenta de nuevo."); }
      }
    }));
  }

  function alumno(u) {
    const p = pct(u), next = MODS.find(m => !done(u, m[0]));
    root.replaceChildren(
      el("div", { className: "ahead" }, el("div", {}, el("h1", { textContent: "Hola, " + u.name.split(" ")[0] }), el("p", { textContent: next ? "Tu siguiente paso: " + next[2] : "Completaste todos los módulos." })),
        next ? el("a", { className: "btn n", href: next[0], textContent: "Continuar" }) : ""),
      el("div", { className: "dash" },
        panel("Mis módulos", ...MODS.map(m => {
          const hecho = done(u, m[0]), q = u.quiz[m[0]];
          const st = hecho ? (q != null ? Math.round(q * 100) + " %" : "Visto") : q != null ? "Repasar · " + Math.round(q * 100) + " %" : u.seen.includes(m[0]) ? "En curso" : "Pendiente";
          return el("a", { className: "mrow" + (hecho ? " done" : ""), href: m[0] }, el("span", { className: "n", textContent: hecho ? "✓" : m[1] }), el("div", {}, el("h3", { textContent: m[2] }), el("p", { textContent: m[3] })), el("span", { className: "st", textContent: st }));
        }), el("p", { className: "note", textContent: "Los módulos I a V se completan con 60 % o más en la autoevaluación." })),
        el("div", {},
          panel("Mi avance", (() => { const i = el("i"); i.style.width = p + "%"; const b = el("div", { className: "pbar" }, i); b.setAttribute("role", "progressbar"); b.setAttribute("aria-valuenow", p); b.setAttribute("aria-valuemin", 0); b.setAttribute("aria-valuemax", 100); b.setAttribute("aria-label", "Avance del curso"); return b; })(), el("p", { style: "margin:10px 0 0", textContent: p + " % completado · promedio " + avg(u) })),
          panel("Próxima clase", el("p", { textContent: "Fecha por confirmar. El relator la publicará en los avisos." })),
          panel("Avisos del relator", ...verAvisos()), cuenta())));
  }

  async function darEnlace(x, b) {
    b.disabled = true;
    try {
      const [bien, d] = await pedir({ accion: "enlace", alumno: x.id }, true);
      if (!bien) { falla(d.error || "No pudimos generar el enlace."); return; }
      const i = el("input", { className: "enlace", readOnly: true, value: new URL("index.html#clave=" + d.token, location.href).href, onfocus: e => e.target.select() });
      i.setAttribute("aria-label", "Enlace para " + x.name);
      const caja = document.getElementById("enlace");
      caja.replaceChildren(el("p", { textContent: "Envía este enlace solo a " + x.name + ". Sirve una vez para crear una contraseña nueva." }), i);
      i.focus();
    } catch (e) { falla("No pudimos generar el enlace. Intenta de nuevo."); }
    finally { b.disabled = false; }
  }

  async function relator() {
    const [ps, pr] = await Promise.all([sb.from("corvus_perfiles").select("id,nombre,rol").eq("rol", "alumno").order("nombre"), sb.from("corvus_progreso").select("user_id,modulo,puntaje")]);
    const filas = ok(pr), al = ok(ps).map(p => alumnoDe(p, filas.filter(f => f.user_id === p.id)));
    const prom = al.length ? Math.round(al.reduce((a, x) => a + pct(x), 0) / al.length) : 0;
    const recargar = async () => { avisos = ok(await sb.from("corvus_avisos").select("id,texto,creado").order("creado", { ascending: false }).limit(20)); await relator(); };
    const t = el("textarea", { rows: 3, maxLength: 300, id: "aviso", required: true });
    const f = el("form", {}, el("label", { htmlFor: "aviso", textContent: "Nuevo aviso para los alumnos" }), t, el("button", { className: "btn n", type: "submit", textContent: "Publicar aviso", style: "margin-top:8px" }));
    f.onsubmit = async e => { e.preventDefault(); const v = t.value.trim(); if (!v) return; const b = f.querySelector("button"); b.disabled = true; try { ok(await sb.from("corvus_avisos").insert({ texto: v })); await recargar(); } catch (x) { b.disabled = false; falla("No pudimos publicar el aviso. Intenta de nuevo."); } };
    const borrar = async id => { if (!confirm("¿Borrar este aviso?")) return; try { ok(await sb.from("corvus_avisos").delete().eq("id", id)); await recargar(); } catch (x) { falla("No pudimos borrar el aviso. Intenta de nuevo."); } };
    const body = el("tbody"); al.forEach(x => body.append(el("tr", {}, el("td", { textContent: x.name }), el("td", { textContent: pct(x) + " %" }), el("td", { textContent: avg(x) }), el("td", { textContent: (MODS.find(m => !done(x, m[0])) || [, , "Curso completo"])[2] }), el("td", {}, el("button", { type: "button", className: "lnk", textContent: "Crear enlace", onclick: e => darEnlace(x, e.target) })))));
    const head = el("tr"); ["Alumno", "Avance", "Promedio", "Siguiente módulo", "Contraseña"].forEach(h => head.append(el("th", { textContent: h })));
    root.replaceChildren(
      el("div", { className: "ahead" }, el("div", {}, el("h1", { textContent: "Panel del relator" }), el("p", { textContent: al.length + (al.length === 1 ? " alumno" : " alumnos") + " · avance promedio " + prom + " %" }))),
      el("div", { className: "dash" },
        panel("Alumnos", al.length ? el("div", { className: "tscroll" }, el("table", { className: "t" }, el("thead", {}, head), body)) : el("p", { textContent: "Todavía no hay alumnos. Aparecerán aquí cuando creen su cuenta con el código del curso." }), el("div", { id: "enlace" })),
        el("div", {}, panel("Avisos", f, ...verAvisos(borrar)), panel("Material", ...MODS.map(m => el("div", { className: "av-item" }, el("a", { href: m[0], textContent: m[2] })))), cuenta())));
  }

  /* Contenido privado: solo llega con una cuenta del curso */
  async function bajar(nombre) {
    try { location.href = ok(await sb.storage.from("corvus-material").createSignedUrl(nombre, 60, { download: true })).signedUrl; }
    catch (e) { falla("Ese material todavía no está disponible."); }
  }
  document.addEventListener("click", e => { const a = e.target.closest("[data-material]"); if (a) { e.preventDefault(); bajar(a.dataset.material); } });
  const guion = src => new Promise((si, no) => document.body.append(el("script", { src, onload: si, onerror: no })));
  async function pintarModulo() {
    const p = ok(await sb.from("corvus_paginas").select("html").eq("archivo", file).maybeSingle()), c = document.getElementById("contenido");
    if (!p) { c.replaceChildren(el("p", { textContent: "Este módulo todavía no está publicado." })); return; }
    const caja = el("div", { innerHTML: p.html }); c.replaceWith(caja);
    await guion("assets/js/app.js"); if (caja.querySelector("[data-lab3d]")) await guion("assets/js/labs3d.js");
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  async function pintarMaterial(c) {
    const fs = ok(await sb.storage.from("corvus-material").list("", { limit: 200, sortBy: { column: "name", order: "asc" } })).filter(f => f.id);
    c.replaceChildren(...(fs.length ? fs.map(f => { const b = el("button", { type: "button", className: "btn n", textContent: "Descargar" }); b.dataset.material = f.name; const n = f.name.replace(/\.\w+$/, "").replace(/[_-]+/g, " "); b.setAttribute("aria-label", "Descargar " + n); return el("div", { className: "mat" }, el("div", {}, el("h3", { textContent: n }), el("p", { className: "note", style: "margin:0", textContent: f.name.split(".").pop().toUpperCase() + " · " + (f.metadata.size / 1048576).toLocaleString("es-CL", { maximumFractionDigits: 1 }) + " MB" })), b); })
      : [el("p", { textContent: "Todavía no hay material publicado." })]));
  }

  const mat = document.getElementById("material");
  const token = root && new URLSearchParams(location.hash.slice(1)).get("clave");
  if (token) { history.replaceState(null, "", "index.html"); listo = Promise.resolve(); await guion("assets/js/app.js"); recuperar(token); return; }
  listo = cargar();
  try {
    await listo;
    if (isMod(file) || mat) {
      if (!u) { location.replace("index.html?ir=" + encodeURIComponent(file)); return; }
      if (isMod(file) && !u.seen.includes(file)) sb.from("corvus_progreso").upsert({ modulo: file }, { onConflict: "user_id,modulo", ignoreDuplicates: true }).then(r => { if (r.error) falla("No pudimos guardar tu avance. Recarga la página."); });
    }
    if (box) {
      if (u) box.append(el("span", { textContent: u.name, title: u.name }), el("button", { type: "button", textContent: "Salir", onclick: salir }));
      else if (file !== "index.html") box.append(el("button", { type: "button", textContent: "Entrar", onclick: () => { location.href = "index.html"; } }));
    }
    if (mat) await pintarMaterial(mat);
    if (isMod(file)) { await pintarModulo(); return; }
    await guion("assets/js/app.js");
    if (!root) return;
    if (!u) login(false); else if (u.role === "relator") await relator(); else alumno(u);
  } catch (e) {
    console.error(e);
    const c = root || mat || document.getElementById("contenido");
    if (c) c.replaceChildren(el("p", { className: "demo", textContent: "No pudimos conectar con el aula. Revisa tu conexión y recarga la página." }));
    else falla("No pudimos conectar con el aula. Tu avance no se está guardando.");
  }
})();
