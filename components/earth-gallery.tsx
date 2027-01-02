"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  Euler,
  FrontSide,
  MathUtils,
  Mesh,
  MeshPhongMaterial,
  PerspectiveCamera,
  Points,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import BackArrowIcon from "@/components/back-arrow-icon";
import FavoriteButton from "@/components/favorite-button";
import { matchesWallpaperShortcut } from "@/lib/wallpaper-shortcuts";
import { decodeEarthPayload, type CompactEarthPayload, type EarthAlbum } from "@/lib/earth-payload";
import { localizePath, type Locale } from "@/lib/i18n";
import { earthInitialView, visitorCountryCookieName, type EarthInitialView } from "@/lib/earth-initial-view";
import { resizeBingImage } from "@/lib/bing-image";
import { createEarthZoomNavigation, EARTH_MIN_DISTANCE, EARTH_MAX_DISTANCE, type EarthZoomAnchor } from "@/lib/earth-navigation";
import { earthRenderQuality } from "@/lib/earth-render-quality";
import { createEarthInertia } from "@/lib/earth-inertia";
import { useIsomorphicLayoutEffect } from "@/lib/isomorphic-effect";
import { animateSharedImage, type CornerRadii } from "@/lib/shared-image-transition";
import { createStarfield } from "@/lib/starfield";
import { loadEarthSurface } from "@/lib/earth-surface";
import { spaceOrbitLayout } from "@/lib/space-orbit-layout";
import "./earth-gallery.css";

type Album = EarthAlbum;

function location(longitude: number, latitude: number) {
  const lon = MathUtils.degToRad(longitude);
  const lat = MathUtils.degToRad(latitude);
  return new Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
}

function realTimeSunDirection(date = new Date()) {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = (date.getTime() - startOfYear) / 86_400_000;
  const declination = -23.44 * Math.cos((2 * Math.PI / 365) * (dayOfYear + 10));
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const subSolarLon = (12 - utcHours) * 15;
  return location(subSolarLon, declination);
}

function findAlbumForImage(imageId: string, albums: Album[], spaceAlbums: Album[]) {
  return albums.find(album => album.coordinateType === "precise" && album.images.some(image => image.id === imageId))
    ?? spaceAlbums.find(album => album.images.some(image => image.id === imageId))
    ?? albums.find(album => album.coordinateType === "country" && album.images.some(image => image.id === imageId))
    ?? null;
}

function findAlbumById(id: string | undefined, albums: Album[], spaceAlbums: Album[]) {
  if (!id) return null;
  return albums.find(album => album.id === id) ?? spaceAlbums.find(album => album.id === id) ?? null;
}

type EarthFlight = {
  kind: "entering" | "leaving";
  from: EarthInitialView;
  to: EarthInitialView;
  startedAt: number | null;
  duration: number;
  href?: string;
  back?: boolean;
  navigated?: boolean;
};

type ReturnImageOrigin = {
  pathname: string;
  imageId: string;
  src: string;
  left: number;
  top: number;
  width: number;
  height: number;
  radius?: number | CornerRadii;
  createdAt: number;
};

const EARTH_UI_COPY: Record<Locale, {
  stageLabel: string;
  wallpapersUnit: string;
  exactLocation: string;
  countryOverview: string;
  closeImage: string;
  previousImage: string;
  nextImage: string;
  viewDetails: string;
  loadErrorRetry: string;
  spaceCollectionBadge: string;
  regionCollectionBadge: string;
  closeCollection: string;
  viewImagePrefix: string;
  recentImages: string;
  viewAllTemplate: string;
}> = {
  en: {
    stageLabel: "Wallpaper Earth: drag to rotate, scroll or pinch to zoom, select a collection",
    wallpapersUnit: "wallpapers",
    exactLocation: "Exact location",
    countryOverview: "Country overview",
    closeImage: "Close image",
    previousImage: "Previous image",
    nextImage: "Next image",
    viewDetails: "View details",
    loadErrorRetry: "Unable to load Earth. Retry",
    spaceCollectionBadge: "SPACE COLLECTION",
    regionCollectionBadge: "COLLECTION",
    closeCollection: "Close collection",
    viewImagePrefix: "View image: ",
    recentImages: "RECENT IMAGES",
    viewAllTemplate: "View all {count} wallpapers",
  },
  zh: {
    stageLabel: "地球图集：拖动旋转，滚轮或双指缩放，点击图集查看壁纸",
    wallpapersUnit: "张壁纸",
    exactLocation: "精确地点",
    countryOverview: "国家概览",
    closeImage: "关闭大图",
    previousImage: "上一张",
    nextImage: "下一张",
    viewDetails: "查看详情",
    loadErrorRetry: "地球加载失败，点击重试",
    spaceCollectionBadge: "太空图集",
    regionCollectionBadge: "地区图集",
    closeCollection: "关闭图集",
    viewImagePrefix: "查看大图：",
    recentImages: "近期收录",
    viewAllTemplate: "查看全部 {count} 张",
  },
  es: {
    stageLabel: "Atlas terrestre: arrastra para girar, desplaza o pellizca para acercar y elige una colección",
    wallpapersUnit: "fondos",
    exactLocation: "Ubicación exacta",
    countryOverview: "Resumen del país",
    closeImage: "Cerrar imagen",
    previousImage: "Imagen anterior",
    nextImage: "Imagen siguiente",
    viewDetails: "Ver detalles",
    loadErrorRetry: "No se pudo cargar el globo. Reintentar",
    spaceCollectionBadge: "COLECCIÓN ESPACIAL",
    regionCollectionBadge: "COLECCIÓN",
    closeCollection: "Cerrar colección",
    viewImagePrefix: "Ver imagen: ",
    recentImages: "IMÁGENES RECIENTES",
    viewAllTemplate: "Ver los {count} fondos",
  },
  fr: {
    stageLabel: "Atlas terrestre : faites glisser pour tourner, zoomez et sélectionnez une collection",
    wallpapersUnit: "fonds",
    exactLocation: "Lieu exact",
    countryOverview: "Aperçu du pays",
    closeImage: "Fermer l’image",
    previousImage: "Image précédente",
    nextImage: "Image suivante",
    viewDetails: "Voir les détails",
    loadErrorRetry: "Impossible de charger le globe. Réessayer",
    spaceCollectionBadge: "COLLECTION SPATIALE",
    regionCollectionBadge: "COLLECTION",
    closeCollection: "Fermer la collection",
    viewImagePrefix: "Voir l’image : ",
    recentImages: "IMAGES RÉCENTES",
    viewAllTemplate: "Voir les {count} fonds",
  },
  de: {
    stageLabel: "Weltkugel-Galerie: ziehen zum Drehen, scrollen zum Zoomen, Sammlung auswählen",
    wallpapersUnit: "Hintergründe",
    exactLocation: "Genauer Ort",
    countryOverview: "Länderübersicht",
    closeImage: "Bild schließen",
    previousImage: "Vorheriges Bild",
    nextImage: "Nächstes Bild",
    viewDetails: "Details ansehen",
    loadErrorRetry: "Globus konnte nicht geladen werden. Erneut versuchen",
    spaceCollectionBadge: "WELTRAUMSAMMLUNG",
    regionCollectionBadge: "SAMMLUNG",
    closeCollection: "Sammlung schließen",
    viewImagePrefix: "Bild ansehen: ",
    recentImages: "NEUESTE BILDER",
    viewAllTemplate: "Alle {count} Hintergründe ansehen",
  },
  ja: {
    stageLabel: "地球の写真集：ドラッグで回転、スクロールやピンチで拡大縮小、写真集を選択",
    wallpapersUnit: "枚の壁紙",
    exactLocation: "正確な場所",
    countryOverview: "国・地域の概要",
    closeImage: "画像を閉じる",
    previousImage: "前の画像",
    nextImage: "次の画像",
    viewDetails: "詳細を見る",
    loadErrorRetry: "地球を読み込めませんでした。再試行",
    spaceCollectionBadge: "宇宙コレクション",
    regionCollectionBadge: "コレクション",
    closeCollection: "コレクションを閉じる",
    viewImagePrefix: "画像を表示：",
    recentImages: "最近の壁紙",
    viewAllTemplate: "全 {count} 枚を見る",
  },
  ko: {
    stageLabel: "지구 사진집: 드래그하여 회전, 스크롤·핀치로 확대/축소, 사진집 선택",
    wallpapersUnit: "장의 배경화면",
    exactLocation: "정확한 위치",
    countryOverview: "국가 개요",
    closeImage: "이미지 닫기",
    previousImage: "이전 이미지",
    nextImage: "다음 이미지",
    viewDetails: "상세 보기",
    loadErrorRetry: "지구를 불러오지 못했습니다. 다시 시도",
    spaceCollectionBadge: "우주 컬렉션",
    regionCollectionBadge: "컬렉션",
    closeCollection: "컬렉션 닫기",
    viewImagePrefix: "이미지 보기: ",
    recentImages: "최근 배경화면",
    viewAllTemplate: "{count}장 모두 보기",
  },
};

export default function EarthGallery({ payload, locale, initialView }: { payload: CompactEarthPayload; locale: Locale; initialView: EarthInitialView }) {
  const { albums, spaceAlbums } = useMemo(() => decodeEarthPayload(payload, locale), [payload, locale]);
  const copy = EARTH_UI_COPY[locale];
  const router = useRouter();
  const canReturn = useRef(false);
  const returnHref = useRef<string | null>(null);
  const backPrefetched = useRef(false);
  const orbitCards = useRef(new Map<string, HTMLButtonElement>());
  const spaceLabel = { zh: "太空图集", en: "Space collections", es: "Colecciones del espacio", fr: "Collections spatiales", de: "Weltraumgalerien", ja: "宇宙の写真集", ko: "우주 사진집" }[locale];
  const controlLabels = {
    zh: { group: "地球视图控制", zoomIn: "放大", zoomOut: "缩小", reset: "重置视角", realTimeSun: "实时昼夜光照" },
    en: { group: "Earth view controls", zoomIn: "Zoom in", zoomOut: "Zoom out", reset: "Reset view", realTimeSun: "Real-time day & night" },
    es: { group: "Controles de vista", zoomIn: "Acercar", zoomOut: "Alejar", reset: "Restablecer vista", realTimeSun: "Día y noche en tiempo real" },
    fr: { group: "Contrôles de la vue", zoomIn: "Zoomer", zoomOut: "Dézoomer", reset: "Réinitialiser la vue", realTimeSun: "Jour et nuit en temps réel" },
    de: { group: "Ansichtssteuerung", zoomIn: "Vergrößern", zoomOut: "Verkleinern", reset: "Ansicht zurücksetzen", realTimeSun: "Echtzeit-Tag & Nacht" },
    ja: { group: "地球ビュー操作", zoomIn: "拡大", zoomOut: "縮小", reset: "視点をリセット", realTimeSun: "リアルタイム昼夜" },
    ko: { group: "지구 보기 제어", zoomIn: "확대", zoomOut: "축소", reset: "시점 초기화", realTimeSun: "실시간 낮과 밤" },
  }[locale];
  const [realTimeSun, setRealTimeSun] = useState(false);
  const realTimeSunRef = useRef(false);
  const requestRedrawRef = useRef<(() => void) | null>(null);
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const markers = useRef(new Map<string, HTMLButtonElement>());
  const defaultView = useRef({ ...initialView });
  const view = useRef({ ...initialView });
  const renderedView = useRef({ ...initialView });
  const flight = useRef<EarthFlight | null>(null);
  const [transitionPhase, setTransitionPhase] = useState<"entering" | "ready" | "leaving">("entering");
  const selectedId = useRef<string | null>(null);
  const zoomAnchor = useRef<EarthZoomAnchor | null>(null);
  const lastActivity = useRef(0);
  const hoveringCollection = useRef(false);
  const focusingCollection = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number; time: number }>());
  const inertia = useRef(createEarthInertia());
  const [selected, setSelected] = useState<Album | null>(null);
  const [lightbox, setLightbox] = useState<{ album: Album; index: number; markerId: string } | null>(null);
  const [returnImageOrigin, setReturnImageOrigin] = useState<ReturnImageOrigin | null>(null);
  const lightboxReturnFocus = useRef<HTMLElement | null>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement | null>(null);
  const lightboxDetailsRef = useRef<HTMLAnchorElement | null>(null);
  const lightboxPointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const lightboxOpen = Boolean(lightbox);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useIsomorphicLayoutEffect(() => {
    try {
      const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${visitorCountryCookieName}=([A-Z]{2})(?:;|$)`));
      if (match) {
        const visitorView = earthInitialView(match[1]);
        defaultView.current = visitorView;
        Object.assign(view.current, visitorView);
        Object.assign(renderedView.current, visitorView);
      }
    } catch { /* Fall back to the default view when cookies are inaccessible. */ }
    try {
      const source = sessionStorage.getItem("earth-return-path");
      sessionStorage.removeItem("earth-return-path");
      if (source) {
        const url = new URL(source);
        if (url.origin === window.location.origin) {
          returnHref.current = url.pathname + url.search;
          canReturn.current = window.history.length > 1;
        }
      }
    } catch { /* Direct visits and disabled storage fall back to the home page. */ }
    let imageOrigin: ReturnImageOrigin | undefined;
    try {
      const value = sessionStorage.getItem("earth-return-image-transition");
      sessionStorage.removeItem("earth-return-image-transition");
      if (value) imageOrigin = JSON.parse(value) as ReturnImageOrigin;
    } catch { /* The Earth page still restores without the image animation. */ }
    // Keep the image origin independently of gallery-state restoration. In a
    // production navigation the gallery state can be absent (for example when
    // the browser restores a cached route), while the image transition payload
    // is still valid and the lightbox may already be present.
    const initialParams = new URLSearchParams(window.location.search);
    const hasTargetParam = initialParams.has("image") || initialParams.has("album");
    if (!hasTargetParam && imageOrigin && imageOrigin.pathname === window.location.pathname && Date.now() - imageOrigin.createdAt < 10_000) {
      setReturnImageOrigin(imageOrigin);
    }
    try {
      const value = sessionStorage.getItem("earth-gallery-return-state");
      if (!value) return;
      sessionStorage.removeItem("earth-gallery-return-state");
      const saved = JSON.parse(value) as {
        pathname?: string;
        createdAt?: number;
        view?: { lon: number; lat: number; distance: number };
        selectedAlbumId?: string;
        lightboxAlbumId?: string;
        lightboxImageId?: string;
        lightboxIndex?: number;
        markerId?: string;
      };
      if (saved.pathname !== window.location.pathname || !saved.createdAt || Date.now() - saved.createdAt > 30 * 60 * 1000) return;
      if (saved.view && [saved.view.lon, saved.view.lat, saved.view.distance].every(Number.isFinite)) {
        Object.assign(view.current, saved.view);
      }
      const selectedAlbum = findAlbumById(saved.selectedAlbumId, albums, spaceAlbums);
      const lightboxAlbum = findAlbumById(saved.lightboxAlbumId, albums, spaceAlbums);
      const imageIndex = lightboxAlbum?.images.findIndex(image => image.id === saved.lightboxImageId) ?? -1;
      setSelected(selectedAlbum);
      if (lightboxAlbum && imageIndex >= 0) {
        setLightbox({ album: lightboxAlbum, index: imageIndex, markerId: saved.markerId ?? lightboxAlbum.id });
        selectedId.current = saved.markerId ?? selectedAlbum?.id ?? lightboxAlbum.id;
      } else selectedId.current = selectedAlbum?.id ?? null;
      lastActivity.current = performance.now();
    } catch { /* Returning to the Earth page still works if storage is unavailable. */ }
  }, []);

  useIsomorphicLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const imageId = params.get("image");
    const albumId = params.get("album");
    if (!imageId && !albumId) return;
    const target = imageId
      ? findAlbumForImage(imageId, albums, spaceAlbums)
      : findAlbumById(albumId ?? undefined, albums, spaceAlbums);
    if (!target) return;
    view.current.lon = target.coordinates?.[0] ?? view.current.lon;
    view.current.lat = target.coordinates?.[1] ?? view.current.lat;
    setLightbox(null);
    selectedId.current = target.id;
    setSelected(target);
    lastActivity.current = performance.now();
  }, [albums, spaceAlbums]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const frame = requestAnimationFrame(() => {
      lightboxCloseRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [lightboxOpen]);

  const consumedReturnImageOrigin = useRef<ReturnImageOrigin | null>(null);

  useIsomorphicLayoutEffect(() => {
    const image = lightbox?.album.images[lightbox.index];
    if (!returnImageOrigin || consumedReturnImageOrigin.current === returnImageOrigin) return;
    if (!image || image.id !== returnImageOrigin.imageId) return;
    const target = stage.current?.querySelector<HTMLImageElement>(".earth-lightbox-image");
    if (!target) return;
    consumedReturnImageOrigin.current = returnImageOrigin;
    return animateSharedImage(target, returnImageOrigin, { targetRadius: 9 });
  }, [lightbox, returnImageOrigin]);

  useEffect(() => {
    const rotationInertia = inertia.current;
    const container = stage.current;
    const canvasElement = canvas.current;
    if (!container || !canvasElement) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas: canvasElement, antialias: true, alpha: true });
    } catch {
      setError(true);
      setTransitionPhase("ready");
      return;
    }
    container.removeAttribute("data-render-ready");
    container.removeAttribute("data-surface-quality");
    container.removeAttribute("data-clouds-ready");
    container.removeAttribute("data-sky-ready");
    canvasElement.style.removeProperty("opacity");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!reducedMotion.matches) {
      setTransitionPhase("entering");
      const portraitScale = Math.max(1, container.clientHeight / Math.max(container.clientWidth, 1));
      flight.current = {
        kind: "entering", from: { ...view.current, distance: 1.8 / portraitScale },
        to: { ...view.current }, startedAt: null, duration: 650,
      };
    } else {
      flight.current = null;
      setTransitionPhase("ready");
    }
    let surfaceReady = false;
    let disposed = false;
    let contextLost = false;
    let frame = 0;
    let dirty = true;
    let width = 1;
    let height = 1;
    const scene = new Scene();
    const camera = new PerspectiveCamera(38, 1, .01, 100);
    const zoomNavigation = createEarthZoomNavigation(camera);
    const initialQuality = earthRenderQuality(container.clientWidth, container.clientHeight, window.devicePixelRatio);
    let restingPixelRatio = initialQuality.resting;
    let interactionPixelRatio = initialQuality.interacting;
    renderer.setPixelRatio(restingPixelRatio);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.setClearColor(0x020408, 1);

    // Distant stars surround the camera, so zooming keeps them in the background.
    const { positions: starPositions, colors: starColors, sizes: starSizes } = createStarfield();
    const starGeometry = new BufferGeometry();
    starGeometry.setAttribute("position", new BufferAttribute(starPositions, 3));
    starGeometry.setAttribute("color", new BufferAttribute(starColors, 3));
    starGeometry.setAttribute("pointSize", new BufferAttribute(starSizes, 1));
    const starMaterial = new ShaderMaterial({
      uniforms: { pixelRatio: { value: restingPixelRatio }, starOpacity: { value: 1 } },
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      blending: AdditiveBlending,
      vertexShader: `uniform float pixelRatio; attribute float pointSize; varying vec3 starColor;
        void main() {
          starColor = color;
          gl_PointSize = pointSize * pixelRatio;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `uniform float starOpacity; varying vec3 starColor;
        void main() {
          vec2 point = (gl_PointCoord - 0.5) * 2.0;
          float radiusSquared = dot(point, point);
          float core = exp(-radiusSquared * 7.0);
          float halo = exp(-radiusSquared * 2.5) * 0.08;
          float edge = 1.0 - smoothstep(0.65, 1.0, radiusSquared);
          gl_FragColor = vec4(starColor, (core + halo) * edge * starOpacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const stars = new Points(starGeometry, starMaterial);
    scene.add(stars);
    const previousSkyView = { lon: view.current.lon, lat: view.current.lat };
    const skyEuler = new Euler(-.3, .3, -.25);
    const skyRotation = new Quaternion();
    const skyGeometry = new SphereGeometry(44, 48, 24);
    const skyMaterial = new ShaderMaterial({
      uniforms: { skyMap: { value: null }, skyOpacity: { value: 0 } },
      side: BackSide,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 skyUv;
        void main() {
          skyUv = uv;
          vec4 projected = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          // Widen only the sky projection so stars appear smaller behind the globe.
          projected.xy *= 0.55;
          gl_Position = projected;
        }`,
      fragmentShader: `uniform sampler2D skyMap; uniform float skyOpacity; varying vec2 skyUv;
        void main() {
          // NASA's complete 2:1 celestial map wraps seamlessly around the viewer.
          vec3 starlight = texture2D(skyMap, skyUv).rgb;
          vec3 graded = pow(max(starlight, vec3(0.0)), vec3(1.06)) * 0.28;
          gl_FragColor = vec4(graded * pow(skyOpacity, 2.2), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sky = new Mesh(skyGeometry, skyMaterial);
    sky.visible = false;
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    scene.add(sky);
    let skyTexture: Texture | null = null;
    let skyFadeStarted: number | null = null;
    const geometry = new SphereGeometry(1, 128, 96);
    const shellGeometry = new SphereGeometry(1, 64, 48);
    // Keep ocean glints crisp and contained, paired with grazing sky Fresnel below.
    const material = new MeshPhongMaterial({ color: 0xffffff, shininess: 68, specular: 0x1b2838 });
    scene.add(new Mesh(geometry, material));
    scene.add(new AmbientLight(0xb6c7e0, 0.14));
    const sunlight = new DirectionalLight(0xfff8ee, 2.5);
    sunlight.position.copy(location(view.current.lon, view.current.lat)).multiplyScalar(12);
    scene.add(sunlight);

    // Integrate density along the view ray through a thin spherical atmosphere.
    // Rayleigh scattering gives the blue limb; aerosols add subtle forward haze.
    const atmosphereMaterial = new ShaderMaterial({
      uniforms: {
        sunDirection: { value: new Vector3() },
        viewSamples: { value: 12 },
        sunSamples: { value: 4 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: FrontSide,
      vertexShader: `varying vec3 worldPosition;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          worldPosition = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform vec3 sunDirection;
        uniform int viewSamples;
        uniform int sunSamples;
        varying vec3 worldPosition;
        const float planetRadius = 1.0;
        const float atmosphereRadius = 1.025;
        const vec3 rayleigh = vec3(17.4, 40.5, 99.3);
        const vec3 mie = vec3(3.0);

        vec2 sphereHit(vec3 origin, vec3 direction, float radius) {
          float b = dot(origin, direction);
          float d = b * b - dot(origin, origin) + radius * radius;
          if (d < 0.0) return vec2(1e5, -1e5);
          float root = sqrt(d);
          return vec2(-b - root, -b + root);
        }
        vec2 density(vec3 point) {
          float altitude = max(length(point) - planetRadius, 0.0);
          return exp(-altitude / vec2(0.0015, 0.00065));
        }
        void main() {
          vec3 ray = normalize(worldPosition - cameraPosition);
          vec2 air = sphereHit(cameraPosition, ray, atmosphereRadius);
          float start = max(air.x, 0.0);
          float finish = air.y;
          vec2 ground = sphereHit(cameraPosition, ray, planetRadius);
          if (ground.x > 0.0 && ground.x < finish) finish = ground.x;
          if (finish <= start) discard;

          float stepSize = (finish - start) / float(viewSamples);
          vec2 opticalDepth = vec2(0.0);
          vec3 scatteringR = vec3(0.0);
          vec3 scatteringM = vec3(0.0);
          for (int i = 0; i < 12; i++) {
            if (i >= viewSamples) break;
            vec3 point = cameraPosition + ray * (start + (float(i) + 0.5) * stepSize);
            vec2 localDensity = density(point);
            vec2 halfDepth = opticalDepth + localDensity * stepSize * 0.5;
            opticalDepth += localDensity * stepSize;
            vec2 sunGround = sphereHit(point, sunDirection, planetRadius);
            if (sunGround.x > 0.0 && sunGround.y > 0.0) continue;
            float sunStep = sphereHit(point, sunDirection, atmosphereRadius).y / float(sunSamples);
            vec2 sunDepth = vec2(0.0);
            for (int j = 0; j < 4; j++) {
              if (j >= sunSamples) break;
              sunDepth += density(point + sunDirection * (float(j) + 0.5) * sunStep) * sunStep;
            }
            vec2 totalDepth = halfDepth + sunDepth;
            vec3 transmission = exp(-(rayleigh * totalDepth.x + mie * totalDepth.y));
            scatteringR += transmission * localDensity.x * stepSize;
            scatteringM += transmission * localDensity.y * stepSize;
          }
          float mu = dot(ray, sunDirection);
          float phaseR = 0.0596831 * (1.0 + mu * mu);
          float g = 0.76;
          float phaseM = (1.0 - g * g) / (12.56637 * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
          vec3 scattered = 12.0 * (scatteringR * rayleigh * phaseR + scatteringM * mie * phaseM);
          float alpha = clamp(1.0 - exp(-opticalDepth.x * 40.5 - opticalDepth.y * 3.0), 0.0, 0.72);
          gl_FragColor = vec4(scattered / max(alpha, 0.001), alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const atmosphere = new Mesh(shellGeometry, atmosphereMaterial);
    atmosphere.scale.setScalar(1.025);
    atmosphere.renderOrder = 2;
    scene.add(atmosphere);
    // Soft outer Rayleigh limb halo that wraps the lit horizon and fades cleanly into space.
    const outerGlowMaterial = new ShaderMaterial({
      uniforms: { sunDirection: { value: new Vector3() } },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: BackSide,
      blending: AdditiveBlending,
      vertexShader: `varying vec3 glowNormal; varying vec3 glowWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          glowWorld = world.xyz;
          glowNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `uniform vec3 sunDirection; varying vec3 glowNormal; varying vec3 glowWorld;
        void main() {
          vec3 n = normalize(glowNormal);
          vec3 viewDir = normalize(cameraPosition - glowWorld);
          float rim = clamp(dot(-n, viewDir) / 0.37, 0.0, 1.0);
          float falloff = pow(rim, 3.0);
          float sunLit = smoothstep(-0.26, 0.45, dot(n, sunDirection));
          vec3 skyBlue = vec3(0.24, 0.56, 0.98);
          float intensity = falloff * sunLit * 0.36;
          gl_FragColor = vec4(skyBlue * intensity, intensity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const outerGlow = new Mesh(shellGeometry, outerGlowMaterial);
    outerGlow.scale.setScalar(1.075);
    outerGlow.renderOrder = 3;
    scene.add(outerGlow);
    const texturePath = renderer.capabilities.maxTextureSize >= 8192 && window.innerWidth >= 768
      ? "/maps/earth-day-8k.jpg"
      : "/maps/earth-day-4k.jpg";
    const detailTextures: Texture[] = [];
    const detailTasks: (() => void)[] = [];
    const detailLoader = new TextureLoader().setPriority("low");
    const prepareSurface = (texture: Texture) => {
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      material.map = texture;
      material.needsUpdate = true;
      dirty = true;
    };
    const surfaceLoader = new TextureLoader().setPriority("high");
    const surface = loadEarthSurface(surfaceLoader, texturePath, {
      onSurface: texture => {
        prepareSurface(texture);
        surfaceReady = true;
        container.dataset.surfaceQuality = texture.image instanceof HTMLImageElement && texture.image.naturalWidth >= 4096 ? "full" : "preview";
        surfaceLoader.setPriority("low");
        container.setAttribute("data-render-ready", "true");
        setError(false);
      },
      onUpgrade: texture => { prepareSurface(texture); container.dataset.surfaceQuality = "full"; },
      onEnhance: () => {
        for (const task of detailTasks) task();
        skyTexture = new TextureLoader().setPriority("low").load(window.innerWidth >= 768 ? "/maps/nasa-starmap-4k.webp" : "/maps/nasa-starmap-2k.webp", loaded => {
          if (disposed) { loaded.dispose(); return; }
          loaded.colorSpace = SRGBColorSpace;
          loaded.wrapS = RepeatWrapping;
          loaded.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
          skyMaterial.uniforms.skyMap.value = loaded;
          sky.visible = true;
          skyFadeStarted = performance.now();
          container.dataset.skyReady = "true";
          dirty = true;
        }, undefined, () => { /* Keep the generated stars if the sky map is unavailable. */ });
      },
      onError: () => {
        flight.current = null;
        setTransitionPhase("ready");
        setError(true);
      },
    });
    surface.texture.colorSpace = SRGBColorSpace;
    material.map = surface.texture;

    const loadDetail = (path: string, onLoad?: () => void) => {
      // Neutral texels keep shaders stable while detail downloads are deferred.
      const pixel = document.createElement("canvas");
      pixel.width = pixel.height = 1;
      const context = pixel.getContext("2d");
      if (context) {
        context.fillStyle = path.includes("normal") ? "rgb(128,128,255)" : "#000";
        context.fillRect(0, 0, 1, 1);
      }
      const detail = new Texture<HTMLImageElement | HTMLCanvasElement>(pixel);
      detail.needsUpdate = true;
      detail.anisotropy = renderer.capabilities.getMaxAnisotropy();
      detailTextures.push(detail);
      detailTasks.push(() => {
        detailLoader.load(path, loaded => {
          if (!disposed) {
            // Reallocate GPU storage when replacing the 1px neutral texture.
            detail.dispose();
            detail.image = loaded.image;
            detail.needsUpdate = true;
            onLoad?.();
            dirty = true;
          }
          loaded.dispose();
        }, undefined, () => { /* Optional details never block browsing. */ });
      });
      return detail;
    };
    material.normalMap = loadDetail("/maps/earth-normal.jpg");
    material.normalScale.set(.65, .65);
    material.specularMap = loadDetail("/maps/earth-specular.jpg");

    const cloudRadius = 1.004;
    const cloudReady = { value: 0 };
    const nightReady = { value: 0 };
    const cloudTexture = loadDetail("/maps/earth-clouds.webp", () => {
      clouds.visible = true;
      cloudReady.value = 1;
      container.dataset.cloudsReady = "true";
    });
    cloudTexture.wrapS = RepeatWrapping;
    const nightTexture = loadDetail("/maps/earth-night-4k.jpg", () => {
      nightTexture.colorSpace = SRGBColorSpace;
      nightReady.value = 1;
    });
    nightTexture.colorSpace = SRGBColorSpace;
    const cloudMaterial = new MeshPhongMaterial({
      color: 0xffffff,
      alphaMap: cloudTexture,
      opacity: .92,
      transparent: true,
      depthWrite: false,
      shininess: 0,
      specular: 0x000000,
    });
    const clouds = new Mesh(shellGeometry, cloudMaterial);
    clouds.visible = false;
    clouds.scale.setScalar(cloudRadius);
    clouds.renderOrder = 1;
    scene.add(clouds);

    // Sample the same drifting cloud mask along the sun ray to cast cloud shadows.
    const cloudUniforms = {
      cloudMap: { value: cloudTexture },
      cloudReady,
      cloudOffset: { value: 0 },
      cloudSun: { value: sunlight.position.clone().normalize() },
      nightMap: { value: nightTexture },
      nightReady,
    };
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, cloudUniforms);
      shader.vertexShader = `varying vec3 earthWorldPosition;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace("#include <worldpos_vertex>", `
        #include <worldpos_vertex>
        earthWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
      `);
      shader.fragmentShader = `
        uniform sampler2D cloudMap;
        uniform float cloudReady;
        uniform float cloudOffset;
        uniform vec3 cloudSun;
        uniform sampler2D nightMap;
        uniform float nightReady;
        varying vec3 earthWorldPosition;
      ` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_end>", `
        #include <lights_fragment_end>
        vec3 surfacePoint = normalize(earthWorldPosition);
        float sunHeight = dot(surfacePoint, cloudSun);
        float transmission = 1.0;
        if (sunHeight > 0.0) {
          float travel = -sunHeight + sqrt(sunHeight * sunHeight + ${cloudRadius * cloudRadius - 1});
          vec3 cloudPoint = normalize(surfacePoint + cloudSun * travel);
          vec2 cloudUv = vec2(
            fract(0.5 + atan(-cloudPoint.z, cloudPoint.x) / 6.2831853 - cloudOffset),
            0.5 + asin(clamp(cloudPoint.y, -1.0, 1.0)) / 3.14159265
          );
          float shadow = texture2D(cloudMap, cloudUv).g * cloudReady;
          transmission = 1.0 - smoothstep(0.06, 0.85, shadow) * 0.42;
          reflectedLight.directDiffuse *= transmission;
          reflectedLight.directSpecular *= transmission;
        }
        float nightMask = smoothstep(0.06, -0.22, sunHeight) * nightReady;
        if (nightMask > 0.001) {
          vec3 cityLights = texture2D(nightMap, vMapUv).rgb;
          vec2 nightCloudUv = vec2(
            fract(0.5 + atan(-surfacePoint.z, surfacePoint.x) / 6.2831853 - cloudOffset),
            0.5 + asin(clamp(surfacePoint.y, -1.0, 1.0)) / 3.14159265
          );
          float nightCloud = texture2D(cloudMap, nightCloudUv).g * cloudReady;
          float cloudVeil = 1.0 - smoothstep(0.15, 0.9, nightCloud) * 0.55;
          totalEmissiveRadiance += cityLights * vec3(1.12, 0.94, 0.72) * nightMask * cloudVeil * 1.15;
        }
        vec3 earthViewDir = normalize(cameraPosition - earthWorldPosition);
        float fresnel = pow(1.0 - clamp(dot(surfacePoint, earthViewDir), 0.0, 1.0), 3.2);
        float dayMask = smoothstep(-0.08, 0.32, sunHeight);
        reflectedLight.indirectDiffuse += vec3(0.075, 0.165, 0.29) * fresnel * specularStrength * dayMask * transmission;
      `);
    };
    material.customProgramCacheKey = () => "earth-cloud-shadows-night-v1";
    let lastCloudFrame = performance.now();

    const points = albums.filter(a => a.coordinates).map(album => ({
      album,
      point: location(album.coordinates![0], album.coordinates![1]),
    })).sort((a, b) => b.album.count - a.album.count);
    const actual = { ...(flight.current?.from ?? view.current) };
    const projected = new Vector3();
    const direction = new Vector3();
    let previousFrame = performance.now();
    lastActivity.current = previousFrame;
    let lastAutoRotation = previousFrame;
    let lastMotion = previousFrame;
    let lastMarkerSelection: string | null = null;
    let sortedPoints = points;
    let coverIds = new Set<string>();
    const orderPoints = () => [...points].sort((a, b) =>
      Number(b.album.id === selectedId.current) - Number(a.album.id === selectedId.current)
      || Number(b.album.coordinateType === "country") - Number(a.album.coordinateType === "country")
      || Number(coverIds.has(b.album.id)) - Number(coverIds.has(a.album.id))
      || b.album.count - a.album.count);
    sortedPoints = orderPoints();
    let interacting = false;
    let lastSkyReport = -Infinity;
    let hiddenAt: number | null = null;
    let lastWheelTime = -Infinity;
    const wheelPointer = new Vector2();
    const lastWheelPointer = new Vector2(Infinity, Infinity);
    const resize = new ResizeObserver(() => {
      width = container.clientWidth;
      height = container.clientHeight;
      zoomAnchor.current = null;
      const quality = earthRenderQuality(width, height, window.devicePixelRatio);
      restingPixelRatio = quality.resting;
      interactionPixelRatio = quality.interacting;
      const pixelRatio = interacting ? interactionPixelRatio : restingPixelRatio;
      renderer.setPixelRatio(pixelRatio);
      starMaterial.uniforms.pixelRatio.value = pixelRatio;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
      dirty = true;
    });
    resize.observe(container);
    requestRedrawRef.current = () => { dirty = true; };

    function draw(time: number) {
      frame = 0;
      if (disposed || contextLost || document.hidden) return;
      const deltaSeconds = Math.min((time - previousFrame) / 1000, .05);
      previousFrame = time;
      const target = view.current;
      const currentFlight = flight.current;
      const isLeaving = currentFlight?.kind === "leaving";
      if (currentFlight && surfaceReady) {
        currentFlight.startedAt ??= time;
        const progress = reducedMotion.matches ? 1 : Math.min(1, (time - currentFlight.startedAt) / currentFlight.duration);
        const lonTravel = (((currentFlight.to.lon - currentFlight.from.lon) % 360 + 540) % 360) - 180;
        const hasFlightMotion = Math.abs(lonTravel) > .001
          || Math.abs(currentFlight.to.lat - currentFlight.from.lat) > .001
          || Math.abs(currentFlight.to.distance - currentFlight.from.distance) > .0001;
        if (hasFlightMotion) {
          const eased = progress < .5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
          actual.lon = target.lon = currentFlight.from.lon + lonTravel * eased;
          actual.lat = target.lat = MathUtils.lerp(currentFlight.from.lat, currentFlight.to.lat, eased);
          actual.distance = target.distance = Math.exp(MathUtils.lerp(Math.log(currentFlight.from.distance), Math.log(currentFlight.to.distance), eased));
          dirty = true;
        }
        if (isLeaving) {
          // Fade on the canvas compositor layer without invalidating subtree styles;
          // stationary exits skip WebGL redraws and fade out immediately.
          const opacity = 1 - MathUtils.smoothstep(progress, hasFlightMotion ? .2 : 0, 1);
          canvasElement?.style.setProperty("opacity", String(opacity));
        }
        if (progress === 1) {
          lastActivity.current = time;
          if (currentFlight.kind === "entering") {
            flight.current = null;
            setTransitionPhase("ready");
          } else if (currentFlight.href && !currentFlight.navigated) {
            currentFlight.navigated = true;
            if (currentFlight.back) router.back();
            else router.push(currentFlight.href);
          }
        }
      }
      if (flight.current || selectedId.current || reducedMotion.matches || document.hidden) rotationInertia.reset();
      else if (pointers.current.size === 0) {
        const coast = rotationInertia.step(deltaSeconds, target.lat);
        if (coast.active) {
          zoomAnchor.current = null;
          target.lon += coast.longitude;
          target.lat = coast.latitude;
        }
      }
      const lonDelta = (((target.lon - actual.lon) % 360 + 540) % 360) - 180;
      const moving = Math.abs(lonDelta) + Math.abs(target.lat - actual.lat) > .001 || Math.abs(target.distance - actual.distance) > .0001;
      if (moving || pointers.current.size > 0) {
        lastMotion = time;
        lastActivity.current = time;
      }
      const canAutoRotate = !flight.current && !reducedMotion.matches && !document.hidden
        && !selectedId.current && !hoveringCollection.current && !focusingCollection.current
        && pointers.current.size === 0 && !moving && time - lastActivity.current >= 5000;
      if (!canAutoRotate) lastAutoRotation = time;
      const autoRotating = canAutoRotate && time - lastAutoRotation >= 50;
      if (autoRotating) {
        // About 7.5 minutes per revolution, without forcing interaction quality.
        const rotation = Math.min((time - lastAutoRotation) / 1000, .1) * .8;
        zoomAnchor.current = null;
        target.lon -= rotation;
        actual.lon -= rotation;
        // Advance the sky directly on idle ticks, independently of camera cancellation.
        // One sky revolution takes roughly 37.5 minutes (five times slower than Earth).
        skyEuler.y -= MathUtils.degToRad(rotation * .2);
        lastAutoRotation = time;
      }
      const nextInteracting = isLeaving ? interacting : Boolean(currentFlight) || time - lastMotion < 180;
      if (nextInteracting !== interacting) {
        interacting = nextInteracting;
        container?.setAttribute("data-interacting", String(interacting));
        // Resize only at interaction boundaries; keep the 8K surface texture intact.
        const pixelRatio = interacting ? interactionPixelRatio : restingPixelRatio;
        renderer.setPixelRatio(pixelRatio);
        starMaterial.uniforms.pixelRatio.value = pixelRatio;
        atmosphereMaterial.uniforms.viewSamples.value = interacting ? 8 : 12;
        atmosphereMaterial.uniforms.sunSamples.value = interacting ? 2 : 4;
        dirty = true;
      }
      const selectionChanged = lastMarkerSelection !== selectedId.current;
      if (selectionChanged) {
        lastMarkerSelection = selectedId.current;
        sortedPoints = orderPoints();
      }
      // Screen-space markers must follow every rendered camera frame to avoid judder.
      const updateMarkers = !isLeaving && (moving || autoRotating || dirty || selectionChanged);
      const animateClouds = !isLeaving && !reducedMotion.matches && !document.hidden && time - lastCloudFrame >= 100;
      if (animateClouds) {
        clouds.rotation.y += Math.min((time - lastCloudFrame) / 1000, .2) * .0005;
        cloudUniforms.cloudOffset.value = clouds.rotation.y / (Math.PI * 2);
        lastCloudFrame = time;
      }
      const skyFading = skyFadeStarted !== null && skyMaterial.uniforms.skyOpacity.value < 1;
      if (skyFading) {
        const progress = reducedMotion.matches ? 1 : Math.min(1, Math.max(0, (time - skyFadeStarted!) / 1000));
        const opacity = progress * progress * (3 - 2 * progress);
        skyMaterial.uniforms.skyOpacity.value = opacity;
        starMaterial.uniforms.starOpacity.value = 1 - opacity;
        if (progress === 1) stars.visible = false;
      }
      if (moving || autoRotating || dirty || animateClouds || selectionChanged || skyFading || updateMarkers) {
        // Time-based damping gives the same response at different display refresh rates.
        const damping = 1 - Math.exp(-22 * deltaSeconds);
        const zoomDamping = 1 - Math.exp(-12 * deltaSeconds);
        if (moving) {
          actual.lon += lonDelta * damping;
          actual.lat += (target.lat - actual.lat) * damping;
          actual.distance = Math.exp(MathUtils.lerp(Math.log(actual.distance), Math.log(target.distance), zoomDamping));
        } else {
          actual.lon = target.lon;
          actual.lat = target.lat;
          actual.distance = target.distance;
        }
        // Pull back on portrait screens so the whole globe initially fits.
        const distance = actual.distance * Math.max(1, 1 / camera.aspect);
        if (zoomAnchor.current) {
          const orientation = zoomNavigation.orient(zoomAnchor.current, distance, actual.lon, actual.lat);
          actual.lon = target.lon = orientation.lon;
          actual.lat = target.lat = orientation.lat;
        }
        renderedView.current.lon = actual.lon;
        renderedView.current.lat = actual.lat;
        renderedView.current.distance = actual.distance;
        direction.copy(location(actual.lon, actual.lat));
        camera.position.copy(direction).multiplyScalar(distance);
        stars.position.copy(camera.position);
        sky.position.copy(camera.position);
        // Manual movement stays subtle; idle sky motion is advanced by time above.
        const skyLonTravel = (((actual.lon - previousSkyView.lon) % 360 + 540) % 360) - 180;
        if (!autoRotating) skyEuler.y += MathUtils.degToRad(skyLonTravel) * .008;
        skyEuler.x += MathUtils.degToRad(actual.lat - previousSkyView.lat) * .006;
        previousSkyView.lon = actual.lon;
        previousSkyView.lat = actual.lat;
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();
        skyRotation.setFromEuler(skyEuler);
        sky.quaternion.copy(camera.quaternion).multiply(skyRotation);
        if (time - lastSkyReport >= 250) {
          container?.setAttribute("data-sky-rotation", skyEuler.y.toFixed(6));
          lastSkyReport = time;
        }
        if (realTimeSunRef.current) {
          sunlight.position.copy(realTimeSunDirection()).multiplyScalar(12);
        } else {
          // Side lighting leaves a shaded crescent at screen lower-right.
          // Keep this direction relative to the camera throughout globe rotation.
          sunlight.position.set(-.7, .8, 1).normalize()
            .applyQuaternion(camera.quaternion).multiplyScalar(12);
        }
        cloudUniforms.cloudSun.value.copy(sunlight.position).normalize();
        atmosphereMaterial.uniforms.sunDirection.value.copy(cloudUniforms.cloudSun.value);
        outerGlowMaterial.uniforms.sunDirection.value.copy(cloudUniforms.cloudSun.value);
        renderer.render(scene, camera);
        if (updateMarkers) {
          const orbitLayout = spaceOrbitLayout(width, height, actual.distance);
          const visibleOrbitBounds: { x: number; y: number; width: number; height: number }[] = [];
          spaceAlbums.forEach((album, index) => {
            const card = orbitCards.current.get(album.id);
            const layout = orbitLayout[index];
            if (!card || !layout) return;
            const panelOverlap = selectedId.current && width > 640 && layout.x + layout.width > width - 408;
            const bottomOverlap = selectedId.current && width <= 640 && layout.y + layout.height > height * .45 - 24;
            const opacity = panelOverlap || bottomOverlap || flight.current?.kind === "entering" ? 0 : layout.opacity;
            if (card.hidden !== (opacity <= .01)) card.hidden = opacity <= .01;
            if (card.inert !== (opacity < .25)) card.inert = opacity < .25;
            const alpha = String(Math.round(opacity * 1000) / 1000);
            const hitTarget = opacity >= .25 ? "auto" : "none";
            const transform = `translate(${Math.round(layout.x * 10) / 10}px, ${Math.round(layout.y * 10) / 10}px)`;
            if (card.style.opacity !== alpha) card.style.opacity = alpha;
            if (card.style.pointerEvents !== hitTarget) card.style.pointerEvents = hitTarget;
            if (card.style.transform !== transform) card.style.transform = transform;
            if (opacity >= .25) visibleOrbitBounds.push(layout);
          });
          const covers: { x: number; y: number }[] = [];
          const markerPositions: { x: number; y: number }[] = [];
          const nextCoverIds = new Set<string>();
          for (const { album, point } of sortedPoints) {
            const marker = markers.current.get(album.id);
            if (!marker) continue;
            projected.copy(point).multiplyScalar(1.008).project(camera);
            const x = (projected.x + 1) * width / 2;
            const y = (1 - projected.y) * height / 2;
            const horizonDepth = point.dot(direction) - 1 / distance;
            const screenMargin = Math.min(x, width - x, y, height - y);
            const compact = width <= 640;
            // Enter and exit at different thresholds, fading out before occlusion.
            const visible = horizonDepth > (marker.hidden ? .05 : .025)
              && screenMargin > (marker.hidden ? 20 : 8);
            if (marker.hidden === visible) marker.hidden = !visible;
            if (!visible) continue;
            const selectedMarker = album.id === selectedId.current;
            const closeToMarker = markerPositions.some(p => Math.hypot(p.x - x, p.y - y) < (compact ? 48 : 62));
            const crowded = !selectedMarker && closeToMarker;
            const transform = `translate(${Math.round(x * 10) / 10}px, ${Math.round(y * 10) / 10}px)`;
            if (marker.style.transform !== transform) marker.style.transform = transform;
            const baseOpacity = MathUtils.smoothstep(horizonDepth, .06, .15)
              * MathUtils.smoothstep(screenMargin, 24, 48);
            if (!crowded && baseOpacity > .1) markerPositions.push({ x, y });
            const opacity = crowded ? 0 : baseOpacity * .72;
            const alpha = String(Math.round(opacity * 1000) / 1000);
            const hitTarget = opacity > .1 ? "auto" : "none";
            if (marker.style.opacity !== alpha) marker.style.opacity = alpha;
            if (marker.style.pointerEvents !== hitTarget) marker.style.pointerEvents = hitTarget;
            if (marker.inert !== (opacity <= .1)) marker.inert = opacity <= .1;
            const coverWidth = compact ? 112 : 128;
            const coverTop = y - 31 - (compact ? 76 : 86) - 12;
            const spaceBlocked = visibleOrbitBounds.some(rect => x + coverWidth / 2 + 16 > rect.x && x - coverWidth / 2 - 6 < rect.x + rect.width && y - 25 > rect.y && coverTop < rect.y + rect.height);
            if (marker.dataset.spaceBlocked !== String(spaceBlocked)) marker.dataset.spaceBlocked = String(spaceBlocked);
            const spacing = compact ? 136 : 152;
            const panelOverlap = selectedId.current && !compact && x > width - 420;
            const incumbent = coverIds.has(album.id);
            const edgeMargin = incumbent ? 56 : 68;
            const cover = !crowded && !spaceBlocked && !panelOverlap && y > (incumbent ? 104 : 120)
              && x > edgeMargin && x < width - edgeMargin
              && covers.length < (compact ? 2 : 4)
              && covers.every(p => Math.hypot(p.x - x, p.y - y) > spacing + (incumbent ? 0 : 14));
            if (marker.dataset.cover !== String(cover)) marker.dataset.cover = String(cover);
            const zIndex = album.id === selectedId.current ? "4" : cover ? "3" : "2";
            if (marker.style.zIndex !== zIndex) marker.style.zIndex = zIndex;
            if (cover) {
              covers.push({ x, y });
              nextCoverIds.add(album.id);
            }
          }
          if ((coverIds.size !== nextCoverIds.size || [...coverIds].some(id => !nextCoverIds.has(id)))) {
            coverIds = nextCoverIds;
            sortedPoints = orderPoints();
          }
        }
        dirty = false;
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    const wheel = (event: WheelEvent) => {
      lastActivity.current = performance.now();
      if (flight.current || (event.target as Element).closest("aside")) return;
      event.preventDefault();
      rotationInertia.reset();
      // Normalize mouse-wheel lines/pages and trackpad pixels before applying zoom.
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? height : 1;
      const delta = MathUtils.clamp(event.deltaY * unit, -120, 120);
      const now = performance.now();
      const sameGesture = zoomAnchor.current && now - lastWheelTime < 280
        && Math.hypot(event.clientX - lastWheelPointer.x, event.clientY - lastWheelPointer.y) < 8;
      if (!sameGesture) {
        zoomAnchor.current = zoomNavigation.capture(wheelPointer.set(
          event.clientX / width * 2 - 1,
          1 - event.clientY / height * 2,
        ));
        lastWheelPointer.set(event.clientX, event.clientY);
      }
      lastWheelTime = now;
      view.current.distance = MathUtils.clamp(view.current.distance * Math.exp(delta * .0012), EARTH_MIN_DISTANCE, EARTH_MAX_DISTANCE);
      lastMotion = performance.now();
    };
    const resetIdle = () => { lastActivity.current = performance.now(); };
    const visibilityChanged = () => {
      const now = performance.now();
      rotationInertia.reset();
      pointers.current.clear();
      container.removeAttribute("data-dragging");
      if (document.hidden) {
        hiddenAt = now;
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        const paused = hiddenAt === null ? 0 : now - hiddenAt;
        if (flight.current?.startedAt != null) flight.current.startedAt += paused;
        if (skyFadeStarted !== null) skyFadeStarted += paused;
        hiddenAt = null;
        previousFrame = lastAutoRotation = lastCloudFrame = now;
        resetIdle();
        dirty = true;
        if (!frame && !disposed) frame = requestAnimationFrame(draw);
      }
    };
    document.addEventListener("visibilitychange", visibilityChanged);
    reducedMotion.addEventListener("change", resetIdle);
    const lost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      rotationInertia.reset();
      cancelAnimationFrame(frame);
      frame = 0;
      flight.current = null;
      setTransitionPhase("ready");
      setError(true);
    };
    container.addEventListener("wheel", wheel, { passive: false });
    canvasElement.addEventListener("webglcontextlost", lost);
    return () => {
      disposed = true;
      rotationInertia.reset();
      zoomAnchor.current = null;
      flight.current = null;
      cancelAnimationFrame(frame);
      resize.disconnect();
      container.removeEventListener("wheel", wheel);
      document.removeEventListener("visibilitychange", visibilityChanged);
      reducedMotion.removeEventListener("change", resetIdle);
      canvasElement.removeEventListener("webglcontextlost", lost);
      surface.dispose();
      geometry.dispose();
      shellGeometry.dispose();
      material.dispose();
      atmosphereMaterial.dispose();
      cloudMaterial.dispose();
      outerGlowMaterial.dispose();
      for (const detail of detailTextures) detail.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
      skyTexture?.dispose();
      skyGeometry.dispose();
      skyMaterial.dispose();
      renderer.dispose();
      requestRedrawRef.current = null;
    };
  }, [albums, spaceAlbums, retry, router]);

  function closeCollection(restoreFocus = true) {
    lastActivity.current = performance.now();
    const id = selectedId.current;
    selectedId.current = null;
    setSelected(null);
    if (restoreFocus && id) {
      const source = markers.current.get(id) ?? orbitCards.current.get(id);
      requestAnimationFrame(() => source?.focus({ preventScroll: true }));
    }
  }

  function choose(album: Album) {
    inertia.current.reset();
    lastActivity.current = performance.now();
    zoomAnchor.current = null;
    selectedId.current = album.id;
    setSelected(album);
    if (album.coordinates) {
      view.current.lon = album.coordinates[0];
      view.current.lat = album.coordinates[1];
    }
  }

  function openAlbumImage(album: Album, index: number, source: HTMLElement, options: {
    images?: Album["images"];
    markerId?: string;
    focusCoordinates?: number[] | null;
  } = {}) {
    inertia.current.reset();
    lastActivity.current = performance.now();
    zoomAnchor.current = null;
    const markerId = options.markerId ?? album.id;
    selectedId.current = markerId;
    lightboxReturnFocus.current = source;
    const images = options.images ?? album.images;
    setLightbox({ album: { ...album, images, count: images.length }, index, markerId });
    const focusCoordinates = options.focusCoordinates ?? album.coordinates;
    if (focusCoordinates) {
      view.current.lon = focusCoordinates[0];
      view.current.lat = focusCoordinates[1];
    }
  }

  function closeLightbox(restoreFocus = true) {
    setLightbox(null);
    selectedId.current = selected?.id ?? null;
    lastActivity.current = performance.now();
    const target = lightboxReturnFocus.current;
    lightboxReturnFocus.current = null;
    if (restoreFocus) requestAnimationFrame(() => target?.focus({ preventScroll: true }));
  }

  function stepLightbox(delta: number) {
    setLightbox(current => current ? {
      ...current,
      index: (current.index + delta + current.album.images.length) % current.album.images.length,
    } : current);
  }


  function movePointer(pointerId: number, x: number, y: number, time: number) {
    const old = pointers.current.get(pointerId);
    if (!old) return;
    const next = { x, y, time };
    const other = [...pointers.current].find(([id]) => id !== pointerId)?.[1];
    if (other) {
      inertia.current.reset();
      const before = Math.hypot(old.x - other.x, old.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      if (after > 0) view.current.distance = MathUtils.clamp(view.current.distance * before / after, EARTH_MIN_DISTANCE, EARTH_MAX_DISTANCE);
    } else {
      const sensitivity = .16 * view.current.distance / 3;
      const longitude = -(next.x - old.x) * sensitivity;
      const latitude = MathUtils.clamp(view.current.lat + (next.y - old.y) * sensitivity, -85, 85);
      inertia.current.record(longitude, latitude - view.current.lat, next.time - old.time, next.time);
      view.current.lon += longitude;
      view.current.lat = latitude;
    }
    pointers.current.set(pointerId, next);
  }

  return <main ref={stage} className="earth-page" data-transition={transitionPhase} onClickCapture={event => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
      || link.target === "_blank" || link.hasAttribute("download")) return;
    const destination = new URL(link.href, window.location.href);
    if (destination.origin !== window.location.origin) return;
    if (link.classList.contains("earth-lightbox-details")) {
      const image = stage.current?.querySelector<HTMLImageElement>(".earth-lightbox-image");
      if (image) {
        const rect = image.getBoundingClientRect();
        try {
          sessionStorage.setItem("earth-detail-image-transition", JSON.stringify({
            pathname: destination.pathname,
            src: image.currentSrc || image.src,
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            radius: 9,
            createdAt: Date.now(),
          }));
          sessionStorage.setItem("earth-gallery-return-state", JSON.stringify({
            pathname: window.location.pathname,
            createdAt: Date.now(),
            view: { ...renderedView.current },
            selectedAlbumId: selected?.id,
            lightboxAlbumId: lightbox?.album.id,
            lightboxImageId: lightbox?.album.images[lightbox.index]?.id,
            lightboxIndex: lightbox?.index,
            markerId: lightbox?.markerId,
          }));
        } catch { /* Storage can be disabled; detail navigation still works. */ }
      }
      // The lightbox covers the globe and hands off directly to the shared-image
      // transition on the detail page, so skip the background globe zoom flight.
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || error) return;
    event.preventDefault();
    if (flight.current?.kind === "leaving") return;
    const bounds = stage.current!.getBoundingClientRect();
    const portraitScale = Math.max(1, bounds.height / bounds.width);
    const destinationView = selected?.coordinates;
    const isSpaceCollection = Boolean(selected && !selected.coordinates);
    zoomAnchor.current = null;
    pointers.current.clear();
    router.prefetch(destination.pathname + destination.search);
    flight.current = {
      kind: "leaving", from: { ...renderedView.current },
      to: isSpaceCollection ? { ...renderedView.current } : { lon: destinationView?.[0] ?? renderedView.current.lon, lat: destinationView?.[1] ?? renderedView.current.lat, distance: 1.6 / portraitScale },
      startedAt: performance.now(), duration: isSpaceCollection ? 360 : 700, href: destination.pathname + destination.search + destination.hash,
    };
    setTransitionPhase("leaving");
  }} data-collection-open={selected ? "true" : undefined} tabIndex={0}
    aria-label={copy.stageLabel}
    onFocusCapture={event => {
      focusingCollection.current = Boolean((event.target as Element).closest(".earth-location"));
      lastActivity.current = performance.now();
    }}
    onBlurCapture={() => { focusingCollection.current = false; lastActivity.current = performance.now(); }}
    onPointerOver={event => {
      if (event.pointerType === "mouse") hoveringCollection.current = Boolean((event.target as Element).closest(".earth-location"));
    }}
    onPointerOut={event => {
      if (event.pointerType === "mouse") {
        hoveringCollection.current = event.relatedTarget instanceof Element && Boolean(event.relatedTarget.closest(".earth-location"));
        lastActivity.current = performance.now();
      }
    }}
    onPointerLeave={() => { hoveringCollection.current = false; lastActivity.current = performance.now(); }}
    onKeyDown={event => {
      if ((event.target as Element).closest(".earth-back")) return;
      if (flight.current) { event.preventDefault(); return; }
      lastActivity.current = performance.now();
      inertia.current.reset();
      if (lightbox) {
        if (event.key === "Escape" || matchesWallpaperShortcut(event.nativeEvent, "backspace")) {
          event.preventDefault();
          closeLightbox();
          return;
        }
        if (matchesWallpaperShortcut(event.nativeEvent, "o")) {
          event.preventDefault();
          lightboxDetailsRef.current?.click();
          return;
        }
        if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
          if (event.key === "ArrowLeft") { event.preventDefault(); stepLightbox(-1); return; }
          if (event.key === "ArrowRight") { event.preventDefault(); stepLightbox(1); return; }
        }
        return;
      }
      if (event.key === "Escape" && selected) {
        event.preventDefault();
        closeCollection();
        return;
      }
      if ((event.target as Element).closest("button, a")) return;
      const delta = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[event.key];
      if (delta) {
        event.preventDefault();
        zoomAnchor.current = null;
        view.current.lon += delta[0];
        view.current.lat = MathUtils.clamp(view.current.lat + delta[1], -85, 85);
      }
      if (event.key === "+" || event.key === "-") {
        event.preventDefault();
        zoomAnchor.current = null;
        view.current.distance = MathUtils.clamp(view.current.distance * (event.key === "+" ? .85 : 1.15), EARTH_MIN_DISTANCE, EARTH_MAX_DISTANCE);
      }
    }}
    onPointerDown={event => {
      if (flight.current) return;
      lastActivity.current = performance.now();
      if ((event.target as Element).closest("button, a, aside, .earth-lightbox")) return;
      inertia.current.reset();
      if (pointers.current.size === 0) Object.assign(view.current, renderedView.current);
      zoomAnchor.current = null;
      event.currentTarget.setAttribute("data-dragging", "true");
      event.currentTarget.focus();
      event.currentTarget.setPointerCapture(event.pointerId);
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp });
      setSelected(null);
      selectedId.current = null;
    }}
    onPointerMove={event => {
      lastActivity.current = performance.now();
      movePointer(event.pointerId, event.clientX, event.clientY, event.timeStamp);
    }}
    onPointerUp={event => {
      if (!pointers.current.has(event.pointerId)) return;
      if (pointers.current.size === 1) movePointer(event.pointerId, event.clientX, event.clientY, event.timeStamp);
      pointers.current.delete(event.pointerId);
      if (pointers.current.size === 0) {
        event.currentTarget.removeAttribute("data-dragging");
        inertia.current.release(event.timeStamp);
      } else inertia.current.reset();
    }}
    onPointerCancel={event => {
      if (pointers.current.delete(event.pointerId)) inertia.current.reset();
      if (!pointers.current.size) event.currentTarget.removeAttribute("data-dragging");
    }}
    onLostPointerCapture={event => {
      if (pointers.current.delete(event.pointerId)) inertia.current.reset();
      if (!pointers.current.size) event.currentTarget.removeAttribute("data-dragging");
    }}>
    <canvas ref={canvas} className="earth-canvas" aria-hidden="true" />
    <button type="button" className="earth-back" inert={lightboxOpen || undefined}
      onPointerEnter={() => {
        if (backPrefetched.current) return;
        backPrefetched.current = true;
        router.prefetch(returnHref.current ?? localizePath(locale, ""));
      }}
      onFocus={() => {
        if (backPrefetched.current) return;
        backPrefetched.current = true;
        router.prefetch(returnHref.current ?? localizePath(locale, ""));
      }}
      onClick={() => {
        if (flight.current?.kind === "leaving") return;
        const home = localizePath(locale, "");
        if (!backPrefetched.current) {
          backPrefetched.current = true;
          router.prefetch(returnHref.current ?? home);
        }
        if (error || !stage.current?.hasAttribute("data-render-ready") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          if (canReturn.current) router.back();
          else router.push(home);
          return;
        }
        pointers.current.clear();
        zoomAnchor.current = null;
        flight.current = {
          kind: "leaving", from: { ...renderedView.current }, to: { ...renderedView.current },
          startedAt: performance.now(), duration: 180, href: home, back: canReturn.current,
        };
        setTransitionPhase("leaving");
      }}>
      <BackArrowIcon />
      {{ zh: "返回", en: "Back", es: "Volver", fr: "Retour", de: "Zurück", ja: "戻る", ko: "뒤로" }[locale]}
    </button>
    {!lightbox && !error && <div className="earth-controls" role="group" aria-label={controlLabels.group}>
      <button type="button" aria-label={controlLabels.zoomIn} title={`${controlLabels.zoomIn} (+)`} onClick={() => {
        if (flight.current) return;
        lastActivity.current = performance.now();
        inertia.current.reset();
        zoomAnchor.current = null;
        view.current.distance = MathUtils.clamp(view.current.distance * 0.82, EARTH_MIN_DISTANCE, EARTH_MAX_DISTANCE);
      }}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" /></svg>
      </button>
      <button type="button" aria-label={controlLabels.zoomOut} title={`${controlLabels.zoomOut} (-)`} onClick={() => {
        if (flight.current) return;
        lastActivity.current = performance.now();
        inertia.current.reset();
        zoomAnchor.current = null;
        view.current.distance = MathUtils.clamp(view.current.distance * 1.22, EARTH_MIN_DISTANCE, EARTH_MAX_DISTANCE);
      }}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h9" /></svg>
      </button>
      <span className="earth-controls-divider" aria-hidden="true" />
      <button type="button" aria-label={controlLabels.reset} title={controlLabels.reset} onClick={() => {
        if (flight.current) return;
        lastActivity.current = performance.now();
        inertia.current.reset();
        zoomAnchor.current = null;
        Object.assign(view.current, defaultView.current);
      }}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8a4.5 4.5 0 1 0 1.3-3.2L3.5 6m0-2.5V6H6" /></svg>
      </button>
      <span className="earth-controls-divider" aria-hidden="true" />
      <button type="button" aria-pressed={realTimeSun} aria-label={controlLabels.realTimeSun} title={controlLabels.realTimeSun} onClick={() => {
        const next = !realTimeSunRef.current;
        realTimeSunRef.current = next;
        setRealTimeSun(next);
        lastActivity.current = performance.now();
        requestRedrawRef.current?.();
      }}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M10.8 2.4a5.6 5.6 0 1 0 2.8 10.3A6 6 0 0 1 10.8 2.4Z" />
        </svg>
      </button>
    </div>}
    <div className="earth-orbit" aria-label={spaceLabel} inert={lightboxOpen || undefined}>
      {spaceAlbums.map(album => <button type="button" hidden key={album.id} className="earth-orbit-card"
        ref={element => { if (element) orbitCards.current.set(album.id, element); else orbitCards.current.delete(album.id); }}
        aria-label={`${album.label} · ${album.count} ${copy.wallpapersUnit}`} aria-pressed={selected?.id === album.id}
        aria-controls={selected?.id === album.id ? "earth-collection" : undefined} onClick={() => choose(album)}>
        <span className="earth-orbit-cover"><Image src={resizeBingImage(album.images[0].image, 256, 176)} alt="" width={256} height={176} sizes="(max-width:640px) 64px, 88px" draggable={false} loading="lazy" /></span>
        <span className="earth-orbit-caption"><span>{album.label}</span><span>{album.count}</span></span>
      </button>)}
    </div>
    <div className="earth-locations" inert={lightboxOpen || undefined}>{albums.filter(a => a.coordinates).map(album => <button
      key={album.id} hidden ref={element => { if (element) markers.current.set(album.id, element); else markers.current.delete(album.id); }}
      className="earth-location" data-coordinate-type={album.coordinateType ?? "country"}
      aria-label={`${album.label} · ${album.coordinateType === "precise" ? copy.exactLocation : copy.countryOverview} · ${album.count} ${copy.wallpapersUnit}`}
      aria-pressed={selected?.id === album.id || lightbox?.markerId === album.id}
      aria-controls={selected?.id === album.id ? "earth-collection" : undefined}
      onClick={event => {
        if (album.coordinateType === "precise") {
          setSelected(null);
          const countryAlbum = albums.find(candidate => candidate.coordinateType === "country" && candidate.countryId === album.countryId);
          const photo = album.images[0];
          const countryIndex = countryAlbum?.images.findIndex(image => image.id === photo.id) ?? -1;
          if (countryAlbum && countryIndex >= 0) {
            openAlbumImage(countryAlbum, countryIndex, event.currentTarget, {
              markerId: album.id,
              focusCoordinates: album.coordinates,
            });
          } else openAlbumImage(album, 0, event.currentTarget, {
            images: album.images.slice(0, 1),
            markerId: album.id,
          });
        } else choose(album);
      }}>
      <span className="earth-location-dot" />
      {album.coordinateType === "precise" ? <span className="earth-location-precise-label">{album.label}</span> : <span className="earth-location-cover" data-depth={album.count === 1 ? "single" : album.count < 10 ? "double" : "triple"}>
        {album.count >= 10 && album.images[2] && <span className="earth-location-stack earth-location-stack-back" aria-hidden="true">
          <Image src={resizeBingImage(album.images[2].image, 192, 136)} alt="" width={192} height={136} sizes="(max-width:640px) 80px, 96px" draggable={false} loading="lazy" />
        </span>}
        {album.count > 1 && album.images[1] && <span className="earth-location-stack earth-location-stack-middle" aria-hidden="true">
          <Image src={resizeBingImage(album.images[1].image, 192, 136)} alt="" width={192} height={136} sizes="(max-width:640px) 80px, 96px" draggable={false} loading="lazy" />
        </span>}
        <Image src={resizeBingImage(album.images[0].image, 192, 136)} alt="" width={192} height={136} sizes="(max-width:640px) 80px, 96px" draggable={false} loading="lazy" />
        <span className="earth-location-count"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="2" width="9" height="9" rx="2"/>{album.count > 1 && <path d="M11 14H4a2 2 0 0 1-2-2V5"/>}</svg>{album.count}</span>
        <span className="earth-location-label">{album.label}</span>
      </span>}
    </button>)}</div>
    {lightbox && <div className="earth-lightbox" role="dialog" aria-modal="true" aria-label={lightbox.album.label}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest("button, a")) {
          lightboxPointer.current = null;
          return;
        }
        lightboxPointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerCancel={() => { lightboxPointer.current = null; }}
      onPointerUp={event => {
        const start = lightboxPointer.current;
        lightboxPointer.current = null;
        if (!start || start.id !== event.pointerId || lightbox.album.images.length <= 1) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (event.pointerType === "touch" && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          stepLightbox(dx > 0 ? -1 : 1);
        }
      }}
      onClick={event => { if (event.target === event.currentTarget) closeLightbox(); }}>
      <button ref={lightboxCloseRef} type="button" className="earth-lightbox-close" aria-keyshortcuts="Escape Backspace" aria-label={copy.closeImage} title={copy.closeImage} onClick={() => closeLightbox()}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>
      </button>
      {lightbox.album.images.length > 1 && <>
        <button type="button" className="earth-lightbox-nav earth-lightbox-prev" aria-label={copy.previousImage} title={copy.previousImage} onClick={() => stepLightbox(-1)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.5 4-6 6 6 6"/></svg>
        </button>
        <button type="button" className="earth-lightbox-nav earth-lightbox-next" aria-label={copy.nextImage} title={copy.nextImage} onClick={() => stepLightbox(1)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6"/></svg>
        </button>
      </>}
      <Image className="earth-lightbox-image" src={lightbox.album.images[lightbox.index].image} alt={lightbox.album.images[lightbox.index].title}
        width={1280} height={800} sizes="(max-width: 640px) 92vw, 78vw" priority />
      <div className="earth-lightbox-caption">
        <span className="earth-lightbox-title">{lightbox.album.images[lightbox.index].title}</span>
        <span className="earth-lightbox-meta">{lightbox.album.label} · {lightbox.index + 1} / {lightbox.album.count}</span>
        <div className="earth-lightbox-actions">
          <FavoriteButton
            wallpaper={{
              ssd: lightbox.album.images[lightbox.index].id,
              title: lightbox.album.images[lightbox.index].title,
              previewUrl: lightbox.album.images[lightbox.index].image,
            }}
            locale={locale}
            controlClass="earth-lightbox-favorite"
          />
          <Link ref={lightboxDetailsRef} aria-keyshortcuts="O" title={`${copy.viewDetails} (O)`} className="earth-lightbox-details" href={`${lightbox.album.images[lightbox.index].href}?from=earth`}>
            {copy.viewDetails}
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9m-3.5-3.5L12 8l-3.5 3.5"/></svg>
          </Link>
        </div>
      </div>
    </div>}
    {error && <button className="earth-retry" onClick={() => { setError(false); setRetry(n => n + 1); }}>{copy.loadErrorRetry}</button>}
    {selected && <aside id="earth-collection" className="earth-album" aria-label={selected.label} key={selected.id} inert={lightboxOpen || undefined}>
      <div className="earth-album-topbar">
        <span>{!selected.coordinates ? copy.spaceCollectionBadge : copy.regionCollectionBadge}{selected.coordinates && <span className="earth-album-code">/ {selected.id}</span>}</span>
        <button className="earth-album-close" aria-label={copy.closeCollection} onClick={() => closeCollection()}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>
        </button>
      </div>
      <div className="earth-album-scroll">
        <button type="button" className="earth-album-hero" aria-label={`${copy.viewImagePrefix}${selected.images[0].title}`}
          onClick={event => openAlbumImage(selected, 0, event.currentTarget)}>
          <Image src={resizeBingImage(selected.images[0].image, 720, 480)} alt={selected.images[0].title} width={720} height={480} sizes="(max-width: 640px) 90vw, 360px" />
          <span className="earth-album-hero-title">{selected.images[0].title}</span>
        </button>
        <div className="earth-album-body">
          <div className="earth-album-heading"><h2>{selected.label}</h2><span>{selected.count.toLocaleString(locale)} {copy.wallpapersUnit}</span></div>
          {selected.images.length > 1 && <>
            <div className="earth-album-section-label"><span>{copy.recentImages}</span></div>
            <div className="earth-album-images">{selected.images.slice(1, 7).map((image, index) => <button type="button" key={image.id} className="earth-album-tile"
              aria-label={`${copy.viewImagePrefix}${image.title}`}
              onClick={event => openAlbumImage(selected, index + 1, event.currentTarget)}>
              <span className="earth-album-tile-image"><Image src={resizeBingImage(image.image, 320, 210)} alt="" width={320} height={210} sizes="(max-width: 640px) 44vw, 160px" loading="lazy" /><span aria-hidden="true">{String(index + 2).padStart(2, "0")}</span></span>
              <span className="earth-album-tile-title">{image.title}</span>
            </button>)}</div>
          </>}
        </div>
      </div>
      <div className="earth-album-footer"><Link href={selected.href}>{copy.viewAllTemplate.replace("{count}", selected.count.toLocaleString(locale))}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5"/></svg></Link></div>
    </aside>}
  </main>;
}
