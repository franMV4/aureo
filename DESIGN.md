---
name: Aureo
description: Mesa de análisis del oro en vidrio oscuro sobre negro
colors:
  negro: "#000000"
  vidrio: "rgba(28, 28, 30, 0.62)"
  vidrio-plano: "#1c1c1e"
  cromo: "rgba(22, 22, 24, 0.7)"
  relleno: "rgba(118, 118, 128, 0.2)"
  linea: "rgba(255, 255, 255, 0.09)"
  tinta: "#ffffff"
  tinta-2: "rgba(235, 235, 245, 0.66)"
  oro: "#e6b450"
  oro-tinta: "#1d1505"
  accion: "#0071e3"
  tuyo: "#409cff"
  sube: "#30d158"
  baja: "#ff5147"
  ojo: "#ff9f0a"
  serie-oro: "#c2852a"
  serie-azul: "#2f7fe0"
  serie-rosa: "#c9508f"
typography:
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(2rem, 1.3rem + 2.2vw, 3.25rem)"
    fontWeight: 700
    letterSpacing: "-0.035em"
  chapter:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(1.375rem, 1.2rem + 0.7vw, 1.75rem)"
    fontWeight: 700
    letterSpacing: "-0.022em"
  figure:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 650
    letterSpacing: "-0.02em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
rounded:
  inner: "12px"
  panel: "20px"
  chrome: "24px"
  capsule: "999px"
---

# Design System: Aureo

## Overview

**Creative North Star: «El lingote sobre cristal negro»**

Lienzo negro puro y láminas de vidrio gris translúcido encima, con un canto fino que recoge la luz. Lo único que brilla es el oro: el lingote del logo, la mancha del mapa, las pesas de la balanza y los niveles.

Es siempre oscuro. El usuario probó una versión clara por capítulos de color el 4-12-2026 y pidió volver a esta: no reintroducir fondos claros ni secciones de colores.

## Colors

Una sola paleta en `:root` de `styles.css`. Los gráficos, los lienzos y las tablas leen esas variables, así que se escriben en hexadecimal de 6 u 8 cifras, nunca en `rgba()`.

### Significados fijos
- `--oro` marca y niveles calculados.
- `--mio` y `--accion` (azul) lo tuyo: el plan, lo elegido, el foco y el botón principal.
- `--up` sube, `--down` baja, `--ojo` precaución.
- `--s1 --s2 --s3` series de gráficos, en orden fijo y pasadas por el validador de dataviz sobre `#1c1c1e`.

### Variantes
- **Daltonismo** (`data-palette="cvd"`): sube en celeste, baja en naranja.
- **Más contraste** del sistema: cantos, líneas y texto secundario más fuertes.
- **Menos transparencia** del sistema, o un navegador sin `backdrop-filter`: los vidrios que desenfocan pasan a `#1c1c1e` macizo.
- Contraste medido en todas las páginas, normal y daltonismo, contra el punto más claro del vidrio: texto ≥ 4,5:1.

## Typography

La letra del propio sistema (SF Pro en Apple, Segoe UI Variable en Windows, Roboto en Android), como las apps nativas. Nada que descargar. Cifras tabulares. Sin mayúsculas decorativas ni cejillas.

## Layout

- Contenido de hasta 1440px, margen lateral `clamp(12px, 2.4vw, 32px)`, rejilla de 12 columnas con 16px entre láminas.
- `.pila` apila dos láminas en una columna y la segunda estira hasta igualar a la de al lado.
- Hasta 1100px, una columna. Hasta 900px, barra de pestañas flotante abajo. En el móvil las tablas anchas se deslizan con la primera columna fija.

## Elevation

Dos materiales, y ninguno dentro de otro igual:
- **Contenido** (`.panel`): `--vidrio` con un brillo diagonal y el canto `--canto`. Detrás solo hay negro, así que no lleva desenfoque: se ve igual y el móvil no trabaja.
- **Marco** (barra, pestañas y globo de datos): `--cromo` con `--velo`, porque el contenido pasa por debajo y se ve borroso.

Sobre negro las sombras no se ven: no se usan.

## Shapes

20px en láminas, 24px en la barra, 12px en campos y cajas interiores, cápsula en botones, filtros y etiquetas.

## Components

- **Mapa de la sesión** (Hoy): velas hechas a la izquierda y, a la derecha, la mancha dorada de dónde puede estar el precio hasta el cierre. Los niveles llevan su probabilidad de tocarse hoy. Se recorre con el ratón o con las flechas.
- **Balanza** (Hoy): cada pesa es un factor, y las grandes valen 2. Usa el degradado del lingote. El brazo arranca donde estaba ayer y cae hasta donde está hoy. Tiene geometría propia en el móvil (`balG`).
- **Contraste** (`contraste()`): cápsula con el acierto medido y el del azar, juntos. Solo se pone verde si gana.
- **Caminos** (`.legs`): activación, objetivo e invalidación con una regla de color al lado.
- **Bosque** (`forest()`): punto con su margen de error frente a la moneda al aire.
- **Lectura** (`ro()`): etiqueta, cifra y nota.

## Motion

- Curva única `cubic-bezier(0.2, 0, 0, 1)`.
- Se mueven solas tres cosas: la mancha del mapa al cargar, la balanza al entrar en pantalla y la aguja de la fuerza propia. El resto responde a lo que haces.
- Con movimiento reducido no se mueve nada y todo está en su sitio final.

## Do's and Don'ts

### Do
- **Do** poner al lado de cada cifra que invite a actuar lo que ha acertado y lo que acierta el azar.
- **Do** usar `tramo(…)` y `panel(…)` para todo lo nuevo, y medir el contraste si se toca una variable.
- **Do** dar a cada gráfico su tabla oculta y su recorrido con flechas (`chart()` ya lo hace).

### Don't
- **Don't** meter fondos claros, secciones de colores ni un panel dentro de otro.
- **Don't** usar azul para algo que no haya elegido el usuario, salvo la serie azul de los gráficos.
- **Don't** escribir «compra» o «vende» como consejo.
