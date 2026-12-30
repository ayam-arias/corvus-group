// Sube los módulos (.html) y el material de una carpeta local al espacio privado del aula.
// Uso: node scripts/subir-contenido.mjs <carpeta> <archivo-con-el-código-de-carga>
import { readFile, readdir } from "node:fs/promises";
import { extname, join } from "node:path";
const [carpeta, clave] = process.argv.slice(2);
const cfg = await readFile(new URL("../aula/assets/js/config.js", import.meta.url), "utf8");
const [api, key] = ["api", "key"].map(k => cfg.match(new RegExp(k + ': "([^"]+)"'))[1]);
const codigo = (await readFile(clave, "utf8")).trim();
const MIME = { ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".pdf": "application/pdf", ".webp": "image/webp", ".png": "image/png" };
async function sube(datos) {
  const r = await fetch(api + "/functions/v1/corvus-cuenta", { method: "POST", headers: { "Content-Type": "application/json", apikey: key }, body: JSON.stringify({ accion: "cargar", codigo, ...datos }) });
  console.log(r.status, datos.archivo);
  if (!r.ok) { console.error(await r.text()); process.exitCode = 1; }
}
for (const f of (await readdir(carpeta)).filter(f => f.endsWith(".html"))) await sube({ tipo: "pagina", archivo: f, contenido: await readFile(join(carpeta, f), "utf8") });
// solo formatos para alumnos: las PPT no se suben
for (const f of (await readdir(join(carpeta, "material")).catch(() => [])).filter(f => MIME[extname(f)])) await sube({ tipo: "material", archivo: f, mime: MIME[extname(f)], contenido: (await readFile(join(carpeta, "material", f))).toString("base64") });
