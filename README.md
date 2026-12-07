# WearWhere — Tu Armario Digital Inteligente

**WearWhere** es una aplicación web progresiva (**PWA**) de gestión inteligente de vestuario (*Virtual Closet*) que combina inventario geolocalizado de prendas, estudio visual de combinaciones, probador virtual con IA, planificación de maletas con previsión meteorológica, calendario sincronizado y analítica de rentabilidad del armario.

La interfaz está disponible en **Español (`es`)**, **Inglés (`en`)** e **Italiano (`it`)**.

---

## ¿Para qué sirve WearWhere?

WearWhere centraliza todo el ciclo de vida de tu ropa en una sola aplicación móvil-first (instalable como app en escritorio o teléfono):

1. **Inicio y Clima en Tiempo Real (`HomeScreen`)**
   - Consulta la temperatura, sensación térmica y condiciones meteorológicas de tu ciudad o ubicación actual mediante `/api/weather` (Google Maps Platform Weather/Geocoding con respaldo automático en Open-Meteo).
   - Muestra recomendaciones diarias adaptadas al clima y a las prendas disponibles.

2. **Armario Digital y Ubicación Física de Prendas (`WardrobeScreen`)**
   - Organiza tus prendas por categoría (`Tops`, `Inferiores`, `Vestidos`, `Abrigos`, `Calzado`, `Accesorios`), color, tejido, temporada y precio.
   - Controla exactamente **dónde está cada prenda** mediante zonas de ubicación (`Armario Principal`, `Caja Temporada`, `Lavandería`, `Tintorería`, `Prestado` o zonas personalizadas), excluyendo automáticamente de las recomendaciones las prendas que no están listas para usar.
   - Permite registrar la retirada de prendas (`sold`, `donated`, `discarded`) y restaurarlas si vuelven al armario.

3. **Escáner de Prendas con IA (`ScannerScreen`)**
   - Fotografía o sube imágenes de tus prendas para analizarlas con **Google Gemini** (`/api/gemini/analyze-garment`).
   - Detecta automáticamente nombre, marca visible, tejido, categoría, color principal, temporada, precio estimado y etiqueta visual descriptiva, con guardado por lotes.

4. **Estudio de Combinaciones (`StudioScreen`)**
   - Lienzo interactivo para componer y guardar *looks* completos a partir de las prendas de tu armario.
   - Asistente de IA (`/api/complete-look`) que sugiere qué prendas añadir para completar un conjunto según la ocasión y la temporada.

5. **Probador Virtual IA (`VirtualTryOnScreen` / `VirtualTryOnStudio`)**
   - Sube fotos de cuerpo entero y prueba cómo quedan tus prendas o conjuntos completos mediante generación de imagen con **Gemini Nano Banana** (`gemini-nano-banana-2.1` en `/api/tryon`).
   - Incluye análisis de ajuste del look (`/api/tryon-look-fit`) y comparación entre dos looks probados (`/api/compare-tryon-looks`).

6. **Calendario de Outfits y Google Calendar (`CalendarScreen`)**
   - Planifica qué te vas a poner cada día y confirma el uso real de las prendas para mantener actualizado el conteo de puestas.
   - Integración opcional con **Google Calendar** (`src/services/googleCalendar.ts`) para leer eventos y asociar conjuntos.

7. **Modo Maleta (`SuitcaseScreen`)**
   - Planifica viajes indicando destino y fechas.
   - Evalúa automáticamente el clima del viaje (`/api/trip-weather`) usando pronóstico meteorológico o datos históricos estacionales para fechas lejanas, y genera recomendaciones de equipaje vinculadas a tu armario.

8. **Analítica de Rentabilidad (`AnalyticsScreen`)**
   - Visualiza qué prendas usas más, cuáles están infrautilizadas, el **coste por puesta**, el valor recuperado al vender/donar prendas e ideas de nuevos conjuntos generadas con IA (`/api/analytics-look-ideas`).

9. **Sincronización Segura y Soporte Offline**
   - Autenticación con Google (Firebase Auth) o acceso local/modo invitado con límite de prueba.
   - Persistencia en **Cloud Firestore** con reglas estrictas de aislamiento por usuario (`firestore.rules` y `security_spec.md`).
   - Funcionalidad **PWA** configurable con caché de activos estáticos mediante Workbox (`vite-plugin-pwa`) e indicador de estado sin conexión (`OfflineIndicator`).

---

## Stack Tecnológico

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react`, `motion`, `vite-plugin-pwa`.
- **Backend:** Node.js, Express 4 (`server.ts`), `tsx`, `cors`, `helmet`, `express-rate-limit`.
- **Base de datos y Auth:** Firebase Authentication + Cloud Firestore (`firebase`, `firebase-admin`).
- **Inteligencia Artificial y APIs:** `@google/genai` (Google Gemini API), Google Maps Platform Weather & Geocoding (opcional), Open-Meteo (respaldo meteorológico), Google Calendar API, `@gradio/client`.

---

## Requisitos Previos

- **Node.js** v20 o superior (recomendado v22 LTS).
- **npm** (incluido con Node.js) o **Bun** (el repositorio incluye `bun.lock`).
- *(Opcional)* Una clave de **Google Gemini API** (`GEMINI_API_KEY`) para habilitar las funciones de inteligencia artificial.
- *(Opcional)* Una clave de **Google Maps Platform** (`GOOGLE_MAPS_API_KEY`) para clima y geocodificación con Google (si no se configura, se usa Open-Meteo automáticamente).

---

## Instalación y Puesta en Marcha

### 1. Clonar o descargar el repositorio

```bash
git clone https://github.com/mogdar75-carver/WearWhere.git
cd WearWhere
```

### 2. Instalar las dependencias

Si usas **Bun**:

```bash
bun install
```

Si usas **npm**:

```bash
npm install --legacy-peer-deps
```

> **Nota sobre `--legacy-peer-deps`:** `package.json` especifica `esbuild@^0.25.0`, mientras que `vite@^8.3.0` declara una dependencia *peer* opcional de `esbuild@^0.27.0 || ^0.28.0`. Usar `--legacy-peer-deps` con `npm` evita el conflicto de resolución sin modificar `package.json`.  
> **Nota para Windows PowerShell:** Si la política de ejecución bloquea `npm.ps1`, ejecuta `npm.cmd install --legacy-peer-deps`.

### 3. Configurar las variables de entorno

Copia la plantilla `.env.example` a un nuevo archivo `.env` en la raíz del proyecto:

```bash
cp .env.example .env
```

*(En Windows PowerShell: `Copy-Item .env.example .env`)*

Edita `.env` con tus valores:

```env
# Clave de Google Gemini API (solo en servidor, nunca con prefijo VITE_)
GEMINI_API_KEY="TU_GEMINI_API_KEY"

# Orígenes permitidos para CORS dinámico
APP_URL="http://localhost:3000"
FRONTEND_ORIGIN="https://wearwhere.ai.studio"
ALLOWED_ORIGINS="https://wearwhere.ai.studio,http://localhost:5173,http://localhost:3000"

# Opcional: Google Maps Platform (Weather & Geocoding API)
GOOGLE_MAPS_API_KEY=""

# Opcional: Token de Hugging Face para prioridad en colas ZeroGPU (CatVTON)
HF_TOKEN=""

# Opcional: Puerto del servidor (por defecto: 3000)
PORT="3000"
```

> **Importante de seguridad:** Nunca añadas el prefijo `VITE_` a claves privadas como `GEMINI_API_KEY`, `GOOGLE_MAPS_API_KEY` o `HF_TOKEN`, ya que Vite incrusta las variables `VITE_*` en el código público del navegador.

### 4. Configuración de Firebase

El proyecto ya incluye `firebase-applet-config.json` para conectarse a Firebase Auth y Firestore, junto con las reglas de seguridad en `firestore.rules`.

Si deseas usar tu propio proyecto de Firebase:
1. Crea un proyecto en la consola de Firebase con **Authentication** (proveedor Google) y **Cloud Firestore**.
2. Reemplaza los valores en `firebase-applet-config.json`.
3. Despliega las reglas de `firestore.rules` en tu proyecto.

### 5. Ejecutar la aplicación

#### Modo desarrollo

Inicia el servidor Express junto con el middleware de Vite (puerto `3000` por defecto):

```bash
npm run dev
```

Abre en tu navegador:

```text
http://localhost:3000
```

#### Compilar y ejecutar en producción

1. Compila el frontend en `dist/`:

```bash
npm run build
```

2. Arranca el servidor en modo producción:

- En Linux / macOS:
  ```bash
  NODE_ENV=production npm start
  ```
- En Windows PowerShell:
  ```powershell
  $env:NODE_ENV="production"; npm.cmd start
  ```

---

## Scripts Disponibles

Definidos en `package.json`:

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor de desarrollo (`tsx server.ts`) con Vite integrado en el puerto `3000`. |
| `npm run build` | Genera el bundle de producción del frontend y el Service Worker PWA en `dist/`. |
| `npm run preview` | Previsualiza el build de Vite (`vite preview`). |
| `npm start` | Ejecuta `node server.ts` (pensado para producción tras `npm run build`). |
| `npm run lint` | Comprueba los tipos de TypeScript sin emitir archivos (`tsc --noEmit`). |
| `npm run clean` | Elimina `dist` y `server.js`. |

---

## Endpoints Principales de la API (`server.ts`)

- `GET /api/health` — Comprobación de estado del servidor.
- `POST /api/gemini/analyze-garment` y `POST /api/analyze-garment` — Análisis visual de prendas con Gemini (requiere token Bearer de Firebase Auth).
- `POST /api/complete-look` — Sugerencias de IA para completar un conjunto en el estudio.
- `POST /api/analytics-look-ideas` — Generación de ideas de conjuntos desde analítica.
- `POST /api/tryon` — Probador virtual IA (`src/server/nano-banana-tryon.ts`).
- `POST /api/tryon-look-fit` — Evaluación de ajuste de un look probado.
- `POST /api/compare-tryon-looks` — Comparativa IA entre dos looks probados.
- `GET /api/weather` — Clima actual por coordenadas o ciudad.
- `GET /api/trip-weather` — Previsión meteorológica o histórico estacional para viajes.

---

## Estructura del Proyecto

```text
WearWhere/
├── public/                        # Iconos PWA y recursos estáticos
├── src/
│   ├── components/                # Pantallas y componentes UI (Home, Armario, Escáner, Estudio, Probador, Maleta, etc.)
│   ├── data/                      # Datos iniciales de ejemplo (seedData.ts)
│   ├── hooks/                     # Hooks (estado online, paginación, instalación PWA)
│   ├── server/                    # Servicios de backend para Virtual Try-On y tests
│   ├── services/                  # Cliente Firebase, sincronización Firestore y Google Calendar
│   ├── types/                     # Tipos TypeScript (wardrobe.ts, tryon.ts)
│   ├── utils/                     # Lógica de armario, clima, i18n, compresión de imágenes y PWA
│   ├── App.tsx                    # Orquestador principal de vistas y estado
│   └── main.tsx                   # Punto de entrada React
├── server.ts                      # Servidor Express, API de IA/Clima y middleware de Vite
├── firebase-applet-config.json    # Configuración del cliente Firebase
├── firebase-blueprint.json        # Esquema de datos Firestore
├── firestore.rules                # Reglas de seguridad de Cloud Firestore
├── firestore.rules.test.ts        # Tests unitarios para reglas de Firestore
├── security_spec.md               # Especificación de invariantes de seguridad
├── vite.config.ts                 # Configuración de Vite y VitePWA
└── .env.example                   # Plantilla de variables de entorno
```
