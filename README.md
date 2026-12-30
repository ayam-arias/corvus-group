# Corvus Group: sitio y aula virtual

Propuesta de sitio para [Corvus Group](https://corvusgroup.cl/), con un aula para el curso de fotogrametría con drones (WebODM y QGIS). HTML, CSS y JavaScript sin compilación, para GitHub Pages.

- `index.html`: portada, servicios, cursos y contacto.
- `aula/`: ingreso, panel del alumno, panel del relator, módulos y material.
- `supabase/`: tablas, reglas de acceso y función de cuentas.
- `scripts/subir-contenido.mjs`: sube los módulos y el material privado.

## Cuentas y contenido

- El alumno crea su cuenta con el código del curso. Ve solo su propio avance. El relator ve el avance de todos.
- El texto de los módulos, las guías y las láminas no están en este repositorio: se guardan en Supabase y se entregan solo a cuentas del curso. Las imágenes generales y los laboratorios sí son públicos.
- Para recuperar una contraseña, el relator crea un enlace personal de un solo uso desde su panel. Para cambiarla, el alumno usa «Mi cuenta».
- `aula/assets/js/config.js` contiene la clave publicable de Supabase, que es pública por diseño. Las reglas de la base protegen los datos.

## Actualizar el contenido

```
node scripts/subir-contenido.mjs <carpeta-privada> <archivo-con-el-código-de-carga>
```

Sube los `.html` de la carpeta y los archivos de `material/`. Nunca guardes esa carpeta, los códigos ni las presentaciones con respuestas en el repositorio.

## Límites de esta versión

- La base de datos se comparte con otra aula. Las tablas de Corvus llevan el prefijo `corvus_` y tienen reglas propias, pero el sistema de cuentas es común: un mismo correo es la misma cuenta en ambas, y borrarla desde la otra aula borra también los datos de aquí. Antes de operar con alumnos reales conviene un proyecto propio.
- No hay recuperación automática por correo; requiere un servicio de envío.

## Créditos

Tipografía Archivo (OFL). Los créditos de imágenes y fuentes del curso están en `aula/referencias.html`.
