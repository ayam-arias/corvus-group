(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const wa = t => "https://wa.me/56927292719?text=" + encodeURIComponent(t);
  const mb = $(".mb"), menu = $("#menu");
  const toggle = v => { menu.classList.toggle("on", v); mb.setAttribute("aria-expanded", v); };
  mb.addEventListener("click", () => toggle(!menu.classList.contains("on")));
  menu.addEventListener("click", e => { if (e.target.closest("a")) toggle(false); });

  document.querySelectorAll("[data-wa]").forEach(a => { a.href = wa(a.dataset.wa); a.target = "_blank"; a.rel = "noopener"; });

  const cmp = $(".cmp");
  $("input", cmp).addEventListener("input", e => cmp.style.setProperty("--p", e.target.value + "%"));

  const R = {
    vigilar: ["Vigilancia aérea perimetral", "Partimos por revisar el lugar, sus accesos y sus horarios críticos. Una prueba de intrusión física muestra qué reforzar primero."],
    inspeccionar: ["Inspección o seguimiento con drones", "Cuéntanos qué hay que revisar y cada cuánto. Con eso definimos el sensor, el vuelo y el tipo de registro."],
    trasladar: ["Escolta y protección de personas", "Conversemos la ruta, las fechas y quién viaja. La planificación previa es parte del servicio."],
    aprender: ["Capacitación con drones", "Si partes de cero, comienza con el curso para la credencial. Si ya la tienes, sigue con fotogrametría, vigilancia o vuelo nocturno."]
  };
  const f = $("#fasesor");
  function run() {
    const [t, p] = R[f.elements.obj.value];
    $("[data-r=t]", f).textContent = t; $("[data-r=p]", f).textContent = p;
    $("[data-r=a]", f).href = wa("Hola. Rubro: " + $("#rubro").value + ". Me interesa: " + t + ".");
  }
  f.addEventListener("input", run); f.addEventListener("submit", e => e.preventDefault()); run();
})();
