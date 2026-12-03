# mariosanzsancho.github.io

Portfolio de **Mario Sanz Sancho**, Game Designer & Developer (Unity · C# · C++).
Web estática para GitHub Pages: HTML, CSS y JS a mano, sin frameworks ni paso de build.

**Diseño:** cartel suizo con estética de montaña (el Cervino del hero, curvas de nivel, crestas y el amanecer del contacto),
sin que la temática se meta en los textos: el contenido habla de proyectos, no de alpinismo.

## Estructura

| Ruta | Qué es |
| --- | --- |
| `index.html` | Portada en inglés (la versión por defecto): inicio, proyectos, herramientas, trayectoria, sobre mí y contacto |
| `projects/*.html` | Una página por proyecto, en inglés (misma plantilla) |
| `es/index.html`, `es/projects/*.html` | Versión en español de la portada y de cada proyecto, con la misma estructura |
| `cv.html` | CV en inglés, imprimible en A4 (independiente del resto del diseño; lo enlazan las dos versiones) |
| `404.html` | Página «no encontrada» (en inglés, con enlace a la portada en español) |
| `assets/css/alpine.css` | Sistema de diseño: colores, tipografía, retícula y componentes |
| `assets/css/project.css` | Estilos propios de las páginas de proyecto |
| `assets/js/alpine.js` | Interacción: parallax, menú móvil, índice de cada proyecto, animaciones, modo dev… |
| `assets/img/` | Escena del hero, texturas (curvas de nivel, cresta) y favicon |

## Idiomas

- **Inglés por defecto** en la raíz y **español en `/es/`**. El botón de la cabecera (`ES` / `EN`, junto al CV) lleva a la
  misma página en el otro idioma; en la portada conserva la sección en la que estás (`#projects` ↔ `#proyectos`, etc.).
- Cada página declara su versión en el otro idioma (`hreflang`), su `canonical` y su `og:locale`.
- **Al cambiar un texto, cámbialo en las dos versiones** (p. ej. `projects/anima.html` y `es/projects/anima.html`).
  Las páginas de `/es/` enlazan los recursos un nivel más arriba (`../../images/…`, `../../assets/…`, `../../cv.html`).
- **Imágenes con texto** (gráficas y diagramas): la versión inglesa lleva el sufijo `-en`
  (`vrs-tool-modos-en.jpg`, miniatura `vrs-tool-modos-en-800.jpg`); las páginas en español usan la original.
- Los textos que genera el JavaScript (pausar animaciones, visor de imágenes, modo dev…) están en el objeto `T`
  de `assets/js/alpine.js` y se eligen según el `<html lang>` de la página.

## Cómo rellenar el contenido

Todo lo pendiente está marcado con comentarios `<!-- TODO: … -->`. Búscalos en los `.html`.

- **Textos:** edita directamente el HTML; las etiquetas `TODO` indican qué falta.
- **Capturas de proyectos:** dentro de cada `<figure class="media">` hay una ilustración SVG provisional (el «bioma»).
  Añade tu imagen debajo del SVG y bórralo:
  ```html
  <img src="images/projects/exilium-portada.jpg" alt="Exilium: la protagonista…" width="1600" height="1000" loading="lazy" decoding="async">
  ```
  Proporciones: 16:10 en los destacados, 4:3 en las tarjetas y 16:9 en la portada de cada página de proyecto.
- **Tus fotos (escalada, esquí, montaña):** en «Fuera del editor», sustituye cada SVG de `.photo-slot` por un `<img>`.
  Se colorean solas con la paleta de la web (`.graded`) y recuperan su color al pasar el ratón.
- **Retrato:** `images/CV.jpg` mide 400×400. Uno más grande (mín. 800×1000) se verá más nítido.
- **Páginas de proyecto:** lo que todavía sería relleno está oculto al público con la clase `todo-block`
  (retos, «Mi rol» o la galería en algunos proyectos). Se ve en Modo dev. Para publicarlo, quita la clase,
  añade la sección al índice lateral (`.route`) y a la barra móvil (`.pp-routebar`) y renumera las secciones 01…0n.
- **Botones y enlaces de cada proyecto** (tienda, repositorio, tráiler, memoria del TFG): no se muestran hasta tener URL.
  El `TODO` de cada uno trae el HTML listo para pegar.
- **Galería de un proyecto:** `<a class="media g-item" href="grande.jpg" data-lightbox><img src="mini.jpg" alt="…"></a>` abre un visor a pantalla completa.
- **Vídeo:** `<button class="yt-facade" data-yt="ID_DE_YOUTUBE" data-title="Tráiler">…</button>` carga YouTube solo al pulsar
  (el `TODO` de la galería trae el bloque completo).
- **Imagen al compartir** (LinkedIn, Slack…): `assets/img/og-card.jpg`, 1200×630.

## Modo dev

Pulsa la tecla <kbd>`</kbd> (o «v1.0 · dev mode» / «v1.0 · modo dev» en el pie) para ver la retícula de 12 columnas,
los huecos pendientes (`TODO`), un panel de rendimiento y el Cervino en *wireframe*.

## Probar en local

```bash
python -m http.server 4321
```

y abre <http://localhost:4321>. (Los módulos JS no funcionan abriendo el archivo con doble clic.)

## Accesibilidad y rendimiento

- Respeta `prefers-reduced-motion` y tiene un botón «Pausar animaciones» en el pie.
- La web mide su propio rendimiento y reduce efectos si el dispositivo va justo (calidad ALTA / MEDIA / BAJA),
  como el sistema de calidad adaptativa de mi TFG.
- Sin JavaScript todo el contenido sigue visible.
