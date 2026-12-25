# Foodies · Front

**Español** · [English](README.en.md)

Front-end de **Foodies**, una plataforma de reservas y reseñas de restaurantes de Mar del Plata. Clientes, restaurantes y administradores usan la misma aplicación, cada uno en su propio portal y con su propia sesión.

Hecho con **Angular 22** sin zone.js, **signals**, **Signal Forms** y **Tailwind CSS v4**, y probado con **520 tests** en Vitest.

[![CI](https://github.com/Romma711/foodies-front/actions/workflows/ci.yml/badge.svg)](https://github.com/Romma711/foodies-front/actions/workflows/ci.yml)

## Qué hace

| Rol | Qué puede hacer |
|---|---|
| Visitante | Ver el catálogo en lista o en mapa, buscar por nombre, filtrar por especialidad, ver fotos, carta, horarios y reseñas |
| Cliente | Reservar mesa, modificar o cancelar la reserva, escribir y editar reseñas, gestionar su perfil |
| Restaurante | Aceptar o cancelar reservas, configurar el horario de atención, definir cupos especiales por fecha, subir fotos y carta |
| Administrador | Aprobar restaurantes, moderar reseñas, aplicar strikes y ver métricas en un dashboard propio |

El back-end es una API REST en Spring Boot: [Romma711/foodies](https://github.com/Romma711/foodies).

## Stack

| Área | Tecnología |
|---|---|
| Framework | Angular 22.2, componentes standalone, sin zone.js |
| Estado | Signals (`signal`, `computed`, `linkedSignal`) en servicios |
| Formularios | Signal Forms (`@angular/forms/signals`) |
| Estilos | Tailwind CSS 4.3 con tokens en `@theme` |
| Mapas y gráficos | Leaflet 1.9 y Chart.js 4.6 |
| Tests | Vitest 5 + jsdom, TestBed, `HttpTestingController`, axe-core |
| Calidad | Prettier y GitHub Actions (formato, tests y build en cada push y PR) |

## Levantarlo con Docker

Solo necesitás Git y Docker con Compose. El back-end se descarga y compila solo desde su repo: no hace falta clonarlo.

```bash
git clone https://github.com/Romma711/foodies-front.git
cd foodies-front
```

**1. Levantar la app.** Arranca MySQL, la API y el front. La primera vez tarda unos minutos, porque compila todo:

```bash
docker compose up -d --build --wait
```

**2. Cargar los datos de la demo.** Se puede repetir para volver al estado inicial. Los avisos `403` de las reseñas son normales: se cargan en el paso siguiente del mismo comando.

```bash
docker compose run --rm seed
```

**3. Entrar con una de las cuentas de demo:**

| Portal | Dirección | Email | Clave |
|---|---|---|---|
| Cliente | http://localhost:4200 | `lucia.fernandez@demo.foodies.com` | `demo1234` |
| Restaurante | http://dashboard.localhost:4200/restaurante/login | `labrasadeguemes@demo.foodies.com` | `demo1234` |
| Administrador | http://dashboard.localhost:4200/admin/login | `admin@foodies.com` | `admin123` |

Para apagarla sin perder los datos usá `docker compose down`; con `docker compose down -v` también se borran.

Es un entorno local: solo se puede abrir desde tu máquina, usa claves fijas y no envía emails. No lo publiques en internet.

## Cómo correrlo sin Docker

Necesitás **Node 24** y el back-end corriendo en `http://localhost:8080`.

```bash
npm ci
npm start
```

Abrí `http://localhost:4200`. El servidor de desarrollo reenvía `/api` al back-end (ver `proxy.conf.json`).

El panel de administración se sirve en otro host: `http://dashboard.localhost:4200`.

Para tener datos de prueba, corré el seed del back-end (`node docs/db/seed-demo.mjs` en el repo `foodies`). Las cuentas de demo y el recorrido completo están en [DEMO.md](DEMO.md).

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo con recarga en caliente |
| `npm test` | Tests en modo watch |
| `npm run test:ci` | Toda la suite una vez, como en CI |
| `npm run format:check` | Revisa el formato con Prettier |
| `npm run build` | Build de producción en `dist/` |

## Arquitectura

### Estructura por dominios

```text
src/app/
├─ auth/               login y registro
├─ home/               página de inicio
├─ restaurantes/       catálogo, búsqueda y detalle
├─ reservas/           reservar, modificar y cancelar
├─ resenas/            reseñas y calificaciones
├─ mapa/               catálogo en el mapa
├─ perfil/             perfil del cliente
├─ panel-restaurante/  reservas, horarios, cupos, fotos y carta del local
├─ admin/              dashboard de moderación y métricas
├─ core/               sesión, interceptor, guards, hosts y layout
└─ shared/             a11y, gráficos y componentes de UI
```

Es Screaming Architecture: al abrir `src/app` se ve de qué trata el sistema (restaurantes, reservas, reseñas) antes que el framework que usa. Cada dominio agrupa sus páginas, componentes, servicios, modelos, utilidades y tests, y un cambio en reservas vive en una sola carpeta.

Cada dominio tiene su alias de importación (`@reservas/*`, `@resenas/*`, `@core/*`, `@shared/*`, …), así que un import dice de qué dominio viene sin contar `../`.

`shared/` solo recibe código que ya usan dos dominios. El toast y la fábrica de gráficos nacieron en reseñas y se movieron cuando el panel de administración los necesitó.

### Estado con signals

Cada servicio guarda su estado en signals privados y los expone en solo lectura:

```ts
private readonly _resenas = signal<ResenaListDTO[]>([]);
readonly resenas = this._resenas.asReadonly();
readonly totalResenas = computed(() => this._resenas().length);
```

Los valores derivados, como el promedio o la distribución de estrellas, se calculan con `computed` y nunca se guardan dos veces. Para el tamaño de esta app, este patrón cubre lo mismo que un store global con menos piezas.

Sin zone.js, Angular vuelve a renderizar solo lo que depende de un signal que cambió.

### Formularios

Las reglas de validación se escriben una vez como schema de Signal Forms y las comparten varios formularios. Por ejemplo, `reglasReserva` valida tanto la creación como la modificación de una reserva. El front valida para responder al instante; el back-end vuelve a validar todo.

### Autenticación por rol

- Cada rol guarda su token en su propia clave (`foodies.token.CLIENTE`, `.RESTAURANTE`, `.ADMIN`), así que las sesiones no se pisan.
- El servicio indica con qué rol viaja cada pedido: `http.get(url, { context: withRole('CLIENTE') })`.
- El interceptor agrega el token solo si el pedido trae un rol. Ante un 401 cierra únicamente esa sesión.
- Los guards son funcionales: `roleGuard(rol)` redirige al login de ese rol y vuelve a la página pedida.

### Dos hosts, un build

Al arrancar, la app mira el hostname. Si empieza con `dashboard.` carga las rutas de administración; si no, las públicas. Así el panel queda en otro origen, sin header ni footer públicos, y se mantiene un solo proyecto y un solo deploy.

### Rutas

Las 37 rutas usan carga diferida (`loadComponent` o `loadChildren`) y tienen su propio `title`. El bundle inicial tiene un presupuesto: el build avisa en 550 kB y falla en 1 MB.

## Idiomas

La app pública y los dos paneles se usan en español (idioma por defecto y de origen de todos los textos), inglés y portugués de Brasil. El selector está en el header de la app y en la barra lateral de cada panel. El cambio es inmediato, sin recargar: la elección se guarda en `localStorage` (`foodies.idioma`) y actualiza `<html lang>`. Fechas y números usan el formato del idioma (`es-AR`, `en-US`, `pt-BR`).

Todo vive en `src/app/core/i18n/`:

| Pieza | Para qué |
|---|---|
| `traducciones/es.ts`, `en.ts`, `pt.ts` | Un diccionario por idioma, con claves planas `<área>.<pantalla>.<texto>` |
| `I18n` (servicio) | `idioma()`, `usar(idioma)`, `t(clave, parámetros)`, `fecha()`, `numero()` y `locale()` |
| pipe `t` | `{{ 'nav.restaurantes' \| t }}` o `{{ 'reserva.personas' \| t: { n: 4 } }}` en los templates |
| `Mensaje` | Un texto para mostrar más tarde: `{ clave }` se traduce al mostrarlo; `{ texto }` es un mensaje del back y se muestra tal cual |
| pipe `tClave`, `clave()` y `claveConParametros()` | Mensajes de los validadores de Signal Forms, que solo aceptan `string` |
| `TituloTraducido` | El `title` de cada ruta es una clave; el título de la pestaña sigue al idioma |

Para agregar un texto:

1. Sumá la clave en `es.ts`, con el texto en español, dentro del grupo de su pantalla. Los valores variables van entre llaves: `'Reserva #{id}'`.
2. Sumá la misma clave, en el mismo lugar, en `en.ts` y `pt.ts`.
3. Usala con el pipe `t` en el template, o con `inject(I18n).t('clave')` en TypeScript (dentro de un `computed` se actualiza sola al cambiar de idioma).

El tipo `Clave` sale de `es.ts`, así que una clave mal escrita no compila. Si a `en.ts` o `pt.ts` le falta una clave, la app muestra el español y el test `traducciones/paridad.spec.ts` falla con la lista de claves faltantes, sobrantes, vacías o con marcadores `{…}` distintos. No se traducen los nombres de restaurantes, los datos de las personas ni los mensajes de error que manda el back.

## Estilos

Tailwind CSS v4 lee los tokens del bloque `@theme` de `src/styles.css` y genera las clases (`bg-brand-500`, `text-ink-900`). No hay archivo de configuración: los tokens son CSS. El estilo queda en el template, junto al componente.

## Accesibilidad

El objetivo es WCAG 2.2 AA:

- foco visible en todos los controles;
- regiones `role="status"` y `role="alert"` que anuncian reservas enviadas, cambios guardados y errores;
- el foco no se pierde al abrir o cerrar un formulario (helper `enfocarTrasRender`);
- enlace para saltar al contenido, y Escape para cerrar el menú móvil;
- contraste medido en cada token de color.

axe-core no reporta violaciones en las páginas del cliente, en escritorio ni en celular.

## Tests

| Tipo | Archivos | Qué prueban |
|---|---|---|
| Componentes (TestBed) | 42 | Render, interacción y DOM resultante |
| Servicios (`HttpTestingController`) | 28 | URL, método, cuerpo y rol de cada pedido |
| Accesibilidad (axe-core) | 13 | Violaciones WCAG dentro de los tests |

Son 520 tests en 79 archivos, y la suite completa tarda unos 25 segundos. Los nombres de los tests están en español y describen la regla que prueban. Las dependencias que jsdom no puede ejecutar, como el canvas de Chart.js, entran por un `InjectionToken` y en los tests se reemplazan por dobles.

## Equipo

- Juan Estavillo
- Ramiro Sacchetta
- Andrés Roma

Trabajo final de Programación, UTN FRMDP, 2026.
