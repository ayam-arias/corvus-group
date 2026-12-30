// Función "corvus-cuenta": crea y borra cuentas del aula de Corvus, genera enlaces para cambiar la contraseña y recibe el contenido.
// Valida por sí misma: código al crear y cargar, sesión al borrar y al pedir enlaces.
// Las cuentas (auth.users) se comparten con otra aula: por eso se consulta "perfiles" antes de borrar o de generar un enlace.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const URL_ = Deno.env.get("SUPABASE_URL")!, opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, opts);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const texto = (v: unknown) => typeof v === "string" ? v.trim() : "";
type Datos = Record<string, unknown>;

async function rolDe(codigo: unknown) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto(codigo).toUpperCase())));
  const hash = Array.from(h, (x) => x.toString(16).padStart(2, "0")).join("");
  const { data, error } = await admin.from("corvus_codigos").select("rol").eq("hash", hash).maybeSingle();
  if (error) throw error;
  return data?.rol as string | undefined;
}
async function usuario(req: Request) {
  const { data, error } = await admin.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /, ""));
  return error ? null : data.user;
}
async function enOtraAula(id: string) {
  const { data, error } = await admin.from("perfiles").select("id").eq("id", id).maybeSingle();
  if (error) throw error;
  return !!data;
}

async function crear(b: Datos) {
  const nombre = texto(b.nombre), email = texto(b.email).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  if (nombre.length < 2 || nombre.length > 60) return res(400, { error: "Escribe tu nombre, de 2 a 60 caracteres." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res(400, { error: "Revisa tu correo." });
  if (password.length < 8 || password.length > 72) return res(400, { error: "La contraseña debe tener entre 8 y 72 caracteres." });
  const rol = await rolDe(b.codigo);
  if (rol !== "alumno" && rol !== "relator") return res(403, { error: "El código del curso no es válido." });
  const u = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  let id = u.data.user?.id;
  if (u.error) {
    if (u.error.code === "weak_password") return res(400, { error: "Elige una contraseña más segura." });
    if (u.error.code !== "email_exists") throw u.error;
    // el correo ya existe: se une a este curso solo si demuestra que la cuenta es suya
    const s = await createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, opts).auth.signInWithPassword({ email, password });
    if (s.error) return res(409, { error: "Ese correo ya está registrado. Escribe la contraseña que ya usas con él." });
    id = s.data.user.id;
  }
  const p = await admin.from("corvus_perfiles").insert({ id, nombre, rol });
  if (p.error) {
    if (!u.error) await admin.auth.admin.deleteUser(id!);
    if (p.error.code === "23505") return res(409, { error: "Ya tienes una cuenta en este curso. Ingresa con tu contraseña." });
    throw p.error;
  }
  return res(201, { ok: true });
}

async function borrar(req: Request) {
  const u = await usuario(req);
  if (!u) return res(401, { error: "Tu sesión terminó. Ingresa de nuevo." });
  const d = await enOtraAula(u.id) ? await admin.from("corvus_perfiles").delete().eq("id", u.id) : await admin.auth.admin.deleteUser(u.id);
  if (d.error) throw d.error;
  return res(200, { ok: true });
}

// el relator entrega el enlace al alumno; nunca ve la contraseña
async function enlace(req: Request, b: Datos) {
  const u = await usuario(req);
  if (!u) return res(401, { error: "Tu sesión terminó. Ingresa de nuevo." });
  const { data, error } = await admin.from("corvus_perfiles").select("id,rol").in("id", [u.id, texto(b.alumno)]);
  if (error) throw error;
  if (data.find((p) => p.id === u.id)?.rol !== "relator") return res(403, { error: "Solo el relator puede generar enlaces." });
  const a = data.find((p) => p.id === b.alumno && p.rol === "alumno");
  if (!a) return res(404, { error: "No encontramos a ese alumno." });
  if (await enOtraAula(a.id)) return res(409, { error: "Esta cuenta también se usa en otro curso. Contacta al administrador del aula." });
  const c = await admin.auth.admin.getUserById(a.id);
  if (c.error) throw c.error;
  const l = await admin.auth.admin.generateLink({ type: "recovery", email: c.data.user.email! });
  if (l.error) throw l.error;
  return res(200, { token: l.data.properties.hashed_token });
}

async function cargar(b: Datos) {
  if (await rolDe(b.codigo) !== "carga") return res(403, { error: "Código de carga no válido." });
  const archivo = texto(b.archivo), contenido = texto(b.contenido);
  if (!/^[\w-]+\.\w+$/.test(archivo) || !contenido) return res(400, { error: "Archivo no válido." });
  const r = b.tipo === "pagina"
    ? await admin.from("corvus_paginas").upsert({ archivo, html: contenido, actualizado: new Date().toISOString() })
    : await admin.storage.from("corvus-material").upload(archivo, Uint8Array.from(atob(contenido), (c) => c.charCodeAt(0)), { upsert: true, contentType: texto(b.mime) || "application/octet-stream" });
  if (r.error) throw r.error;
  return res(200, { ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return res(405, { error: "Método no permitido." });
  let b: Datos;
  try { b = await req.json(); } catch { return res(400, { error: "Solicitud no válida." }); }
  try {
    if (b?.accion === "crear") return await crear(b);
    if (b?.accion === "borrar") return await borrar(req);
    if (b?.accion === "enlace") return await enlace(req, b);
    if (b?.accion === "cargar") return await cargar(b);
    return res(400, { error: "Solicitud no válida." });
  } catch (e) {
    console.error(e);
    return res(500, { error: "No pudimos completar la solicitud. Intenta de nuevo." });
  }
});
