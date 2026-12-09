import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  QueryList,
  ViewChild,
  ViewChildren,
} from '@angular/core';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';

export interface GlobeLocation {
  readonly name: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly color: string;
}

export interface CyberGlobeConfig {
  readonly colorscheme?: 'dark' | 'light';
  readonly locations: readonly GlobeLocation[];
  readonly routeMode?: 'loop' | 'ping-pong';
  readonly routeSpeed?: number;
  readonly maximumRouteSpeed?: number;
  readonly layerOrder?: number;
  readonly camera?: {
    readonly initialDistance?: number;
    readonly minimumDistance?: number;
    readonly maximumDistance?: number;
    readonly unlockDistance?: number;
  };
  readonly controls?: {
    readonly pointer?: boolean;
    /** `hover` follows pointer position without consuming pointer input. */
    readonly pointerMode?: 'drag' | 'hover';
    /** Restricts drag rotation to a modified pointer press when configured. */
    readonly dragModifier?: 'shift';
    readonly wheel?: boolean;
    /** Restricts wheel zoom to a modified wheel gesture when configured. */
    readonly wheelModifier?: 'shift';
    readonly keyboard?: boolean;
  };
  /** Hides decorative city labels while keeping their route markers active. */
  readonly showLabels?: boolean;
  readonly landDotsAssetUrl?: string;
  readonly unlockAnimation?: {
    readonly enabled?: boolean;
    readonly durationMultiplier?: number;
  };
}

@Component({
  selector: 'pos-shared-ui-cyber-globe',
  styleUrl: './cyber-globe.css',
  host: {
    '[style.z-index]': 'config().layerOrder ?? 1',
    '[attr.data-colorscheme]': 'config().colorscheme ?? "dark"',
    '[attr.data-pointer-mode]': 'config().controls?.pointerMode ?? "drag"',
  },
  template: `
    <canvas #surface class="globe-canvas" aria-hidden="true"></canvas>
    @if (config().showLabels ?? true) {
      @for (location of locations(); track location.name) {
        <span
          #locationLabel
          class="globe-location-label"
          [attr.data-city]="location.name"
          [style.--city-color]="location.color"
        >
          <span class="globe-location-dot"></span>
          {{ location.name }}
        </span>
      }
    }
  `,
})
export class CyberGlobe implements AfterViewInit, OnDestroy {
  @ViewChild('surface', { static: true })
  private readonly surface!: ElementRef<HTMLCanvasElement>;

  @ViewChildren('locationLabel')
  private readonly labels!: QueryList<ElementRef<HTMLSpanElement>>;

  readonly config = input.required<CyberGlobeConfig>();
  readonly active = input(false);
  readonly unlockWidgetsFadeStarted = output<void>();

  private readonly locations = computed(() => this.config().locations);
  private readonly cameraConfig = computed(() => ({
    initialDistance: this.config().camera?.initialDistance ?? 8.2,
    minimumDistance: this.config().camera?.minimumDistance ?? 4.7,
    maximumDistance: this.config().camera?.maximumDistance ?? 13.5,
    unlockDistance: this.config().camera?.unlockDistance ?? 3.9,
  }));
  private readonly controlsConfig = computed(() => ({
    pointer: this.config().controls?.pointer ?? true,
    pointerMode: this.config().controls?.pointerMode ?? 'drag',
    dragModifier: this.config().controls?.dragModifier,
    wheel: this.config().controls?.wheel ?? true,
    wheelModifier: this.config().controls?.wheelModifier,
    keyboard: this.config().controls?.keyboard ?? true,
  }));
  private readonly routeMode = computed(
    () => this.config().routeMode ?? 'loop',
  );
  private readonly baseRouteSpeed = computed(
    () => this.config().routeSpeed ?? 0.18,
  );
  private readonly maximumRouteSpeed = computed(
    () => this.config().maximumRouteSpeed ?? 1.8,
  );

  private readonly doc = inject(DOCUMENT);
  private renderer?: WebGLRenderer;
  private globeSurfaceMaterial?: MeshBasicMaterial;
  private readonly dotMaterials: ShaderMaterial[] = [];
  private readonly resolvedLocationColors = new Map<string, string>();
  private lastcolorscheme: 'dark' | 'light' | undefined;
  private unlockWidgetsFadeTriggered = false;
  private camera?: PerspectiveCamera;
  private scene?: Scene;
  private resizeObserver?: ResizeObserver;
  private animationFrame = 0;
  private destroyed = false;
  private earthRoot?: Group;
  private markerGroups: Group[] = [];
  private markerHalos: Mesh[] = [];
  private routeCurves: CatmullRomCurve3[] = [];
  private routeDot?: Mesh;
  private routeDotGlow?: Mesh;
  private routeProgress = 0;
  private routeDirection = 1;
  private routeSpeed = 0.18;
  private readonly heldArrowKeys = new Set<string>();
  private routeGlowStrength = 0;
  private autoFollowRouteDot = true;
  private kendariUnlockGlow = 0;
  private unlockAnimation?: {
    readonly startedAt: number;
    readonly pauseDuration: number;
    readonly recenterDuration: number;
    readonly startCameraZ: number;
    readonly endCameraZ: number;
    readonly startGlobePosition: Vector3;
    readonly endGlobePosition: Vector3;
    readonly startQuaternion: Quaternion;
    readonly routeCurve: CatmullRomCurve3;
    readonly routeDuration: number;
    readonly resolve: () => void;
    routeArrived: boolean;
    arrivalAt?: number;
  };
  private width = 1;
  private height = 1;
  private startedAt = 0;
  private lastFrameTime = 0;
  private targetRotationX = -0.12;
  private targetRotationY = 0;
  private baseRotationX = -0.12;
  private baseRotationY = 0;
  private dragPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;
  private targetCameraZ = 8.2;
  private readonly cameraPosition = new Vector3();
  private readonly globeCenter = new Vector3();
  private readonly markerPosition = new Vector3();
  private readonly projectedPosition = new Vector3();
  private readonly routeFocusNormal = new Vector3();
  private readonly routeFocusDirection = new Vector3();
  private readonly routeFocusQuaternion = new Quaternion();
  private readonly onPointerMove = (event: PointerEvent): void => {
    if (
      !this.controlsConfig().pointer ||
      event.pointerId !== this.dragPointerId
    )
      return;
    event.preventDefault();
    const deltaX = event.clientX - this.lastDragX;
    const deltaY = event.clientY - this.lastDragY;
    this.lastDragX = event.clientX;
    this.lastDragY = event.clientY;
    this.targetRotationY += deltaX * 0.007;
    this.targetRotationX = Math.max(
      -1.1,
      Math.min(1.1, this.targetRotationX + deltaY * 0.006),
    );
  };
  private readonly onHoverPointerMove = (event: PointerEvent): void => {
    if (this.controlsConfig().pointerMode !== 'hover') return;
    const view = this.doc.defaultView;
    if (view?.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    if (event.pointerId === this.dragPointerId) {
      const deltaX = event.clientX - this.lastDragX;
      const deltaY = event.clientY - this.lastDragY;
      this.lastDragX = event.clientX;
      this.lastDragY = event.clientY;
      this.targetRotationY += deltaX * 0.007;
      this.targetRotationX = Math.max(
        -1.1,
        Math.min(1.1, this.targetRotationX + deltaY * 0.006),
      );
      return;
    }

    const bounds = this.surface.nativeElement.getBoundingClientRect();
    const isInside =
      event.clientX >= bounds.left &&
      event.clientX <= bounds.right &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.bottom;
    if (!isInside || bounds.width === 0 || bounds.height === 0) {
      this.autoFollowRouteDot = true;
      return;
    }

    this.autoFollowRouteDot = false;
    const horizontalPosition =
      (event.clientX - bounds.left) / bounds.width - 0.5;
    const verticalPosition = (event.clientY - bounds.top) / bounds.height - 0.5;
    this.targetRotationY = this.baseRotationY + horizontalPosition * 0.42;
    this.targetRotationX = Math.max(
      -1.1,
      Math.min(1.1, this.baseRotationX - verticalPosition * 0.24),
    );
  };
  private readonly onHoverPointerDown = (event: PointerEvent): void => {
    const controls = this.controlsConfig();
    if (
      controls.pointerMode !== 'hover' ||
      !controls.pointer ||
      controls.dragModifier !== 'shift' ||
      !event.shiftKey ||
      event.button !== 0
    ) {
      return;
    }

    const view = this.doc.defaultView;
    if (view?.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const bounds = this.surface.nativeElement.getBoundingClientRect();
    const isInside =
      event.clientX >= bounds.left &&
      event.clientX <= bounds.right &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.bottom;
    if (!isInside) return;

    event.preventDefault();
    this.autoFollowRouteDot = false;
    this.unlockWidgetsFadeTriggered = false;
    this.dragPointerId = event.pointerId;
    this.lastDragX = event.clientX;
    this.lastDragY = event.clientY;
  };
  private readonly onPointerDown = (event: PointerEvent): void => {
    if (!this.controlsConfig().pointer || event.button !== 0) return;
    event.preventDefault();
    this.autoFollowRouteDot = false;
    this.unlockWidgetsFadeTriggered = false;
    this.dragPointerId = event.pointerId;
    this.lastDragX = event.clientX;
    this.lastDragY = event.clientY;
    this.surface.nativeElement.classList.add('is-dragging');
    this.surface.nativeElement.setPointerCapture(event.pointerId);
  };
  private readonly onPointerUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.dragPointerId) return;
    this.dragPointerId = null;
    this.surface.nativeElement.classList.remove('is-dragging');
    if (this.surface.nativeElement.hasPointerCapture(event.pointerId)) {
      this.surface.nativeElement.releasePointerCapture(event.pointerId);
    }
  };
  private readonly onWheel = (event: WheelEvent): void => {
    if (!this.controlsConfig().wheel) return;
    const controls = this.controlsConfig();
    if (controls.wheelModifier === 'shift' && !event.shiftKey) return;
    if (controls.pointerMode === 'hover') {
      const bounds = this.surface.nativeElement.getBoundingClientRect();
      const isInside =
        event.clientX >= bounds.left &&
        event.clientX <= bounds.right &&
        event.clientY >= bounds.top &&
        event.clientY <= bounds.bottom;
      if (!isInside) return;
    }
    if (
      controls.pointerMode === 'hover' &&
      this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)')
        .matches
    ) {
      return;
    }
    event.preventDefault();
    this.autoFollowRouteDot = false;
    this.targetCameraZ = Math.max(
      this.cameraConfig().minimumDistance,
      Math.min(
        this.cameraConfig().maximumDistance,
        this.targetCameraZ + event.deltaY * 0.006,
      ),
    );
  };
  private readonly onOutsidePointerDown = (event: PointerEvent): void => {
    const canvas = this.surface.nativeElement;
    if (event.target !== canvas && !canvas.contains(event.target as Node)) {
      this.autoFollowRouteDot = true;
    }
  };
  private readonly onWindowBlur = (): void => {
    this.autoFollowRouteDot = true;
    this.heldArrowKeys.clear();
  };
  private readonly onArrowKeyDown = (event: KeyboardEvent): void => {
    if (
      !this.active() ||
      !this.controlsConfig().keyboard ||
      this.unlockAnimation
    )
      return;
    if (
      !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
    ) {
      return;
    }
    event.preventDefault();
    this.heldArrowKeys.add(event.key);
    if (event.key === 'ArrowLeft') {
      this.routeDirection = -1;
      this.autoFollowRouteDot = true;
    }
    if (event.key === 'ArrowRight') {
      this.routeDirection = 1;
      this.autoFollowRouteDot = true;
    }
  };
  private readonly onArrowKeyUp = (event: KeyboardEvent): void => {
    this.heldArrowKeys.delete(event.key);
  };

  ngAfterViewInit(): void {
    const view = this.doc.defaultView;
    if (!view) return;

    try {
      this.createGlobe(view);
      const canvas = this.surface.nativeElement;
      canvas.addEventListener('pointerdown', this.onPointerDown);
      canvas.addEventListener('pointermove', this.onPointerMove);
      canvas.addEventListener('pointerup', this.onPointerUp);
      canvas.addEventListener('pointercancel', this.onPointerUp);
      canvas.addEventListener('lostpointercapture', this.onPointerUp);
      // Listen on the window so scrolling over the lock-screen UI still zooms the globe.
      view.addEventListener('wheel', this.onWheel, { passive: false });
      view.addEventListener('pointerdown', this.onOutsidePointerDown, true);
      if (this.controlsConfig().pointerMode === 'hover') {
        view.addEventListener('pointermove', this.onHoverPointerMove, {
          passive: true,
        });
        if (
          this.controlsConfig().pointer &&
          this.controlsConfig().dragModifier === 'shift'
        ) {
          view.addEventListener('pointerdown', this.onHoverPointerDown, true);
          view.addEventListener('pointerup', this.onPointerUp);
          view.addEventListener('pointercancel', this.onPointerUp);
        }
      }
      view.addEventListener('blur', this.onWindowBlur);
      view.addEventListener('keydown', this.onArrowKeyDown);
      view.addEventListener('keyup', this.onArrowKeyUp);
      this.resizeObserver = new ResizeObserver(() => this.resize());

      const parent = this.surface.nativeElement.parentElement;
      if (parent) this.resizeObserver.observe(parent);

      this.resize();
      this.startedAt = view.performance.now();
      this.lastFrameTime = this.startedAt;
      this.animationFrame = view.requestAnimationFrame(this.animate);
    } catch {
      // Keep the lock screen usable on devices where WebGL is unavailable.
      this.surface.nativeElement.hidden = true;
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    const view = this.doc.defaultView;
    if (view) {
      view.cancelAnimationFrame(this.animationFrame);
    }
    const canvas = this.surface.nativeElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointercancel', this.onPointerUp);
    canvas.removeEventListener('lostpointercapture', this.onPointerUp);
    view?.removeEventListener('wheel', this.onWheel);
    view?.removeEventListener('pointerdown', this.onOutsidePointerDown, true);
    view?.removeEventListener('pointermove', this.onHoverPointerMove);
    view?.removeEventListener('pointerdown', this.onHoverPointerDown, true);
    view?.removeEventListener('pointerup', this.onPointerUp);
    view?.removeEventListener('pointercancel', this.onPointerUp);
    view?.removeEventListener('blur', this.onWindowBlur);
    view?.removeEventListener('keydown', this.onArrowKeyDown);
    view?.removeEventListener('keyup', this.onArrowKeyUp);
    this.resizeObserver?.disconnect();
    this.scene?.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.renderer?.dispose();
  }

  playUnlockAnimation(): Promise<void> {
    const earthRoot = this.earthRoot;
    const camera = this.camera;
    const kendari = this.markerGroups[0];
    const view = this.doc.defaultView;
    if (!earthRoot || !camera || !kendari || !view) return Promise.resolve();
    if (this.unlockAnimation) return Promise.resolve();

    this.autoFollowRouteDot = false;
    this.dragPointerId = null;
    this.surface.nativeElement.classList.remove('is-dragging');
    this.surface.nativeElement.classList.add('is-unlocking');

    if (this.config().unlockAnimation?.enabled === false)
      return Promise.resolve();
    const endCameraZ = this.cameraConfig().unlockDistance;
    const endGlobePosition = new Vector3(0, 0, 0);
    const routeStart = this.routeDot?.position.clone();
    if (!routeStart || !this.routeDot) return Promise.resolve();
    const { curve: routeCurve, distanceKm } =
      this.createReturnRouteCurve(routeStart);
    const reducedMotion = view.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const pauseDuration = reducedMotion ? 0 : 120;
    const recenterDuration = reducedMotion ? 180 : 520;
    const routeDuration =
      Math.max(
        reducedMotion ? 440 : 960,
        Math.min(reducedMotion ? 840 : 2500, (distanceKm / 28) * 2),
      ) * (this.config().unlockAnimation?.durationMultiplier ?? 1);

    return new Promise<void>((resolve) => {
      this.unlockAnimation = {
        startedAt: view.performance.now(),
        pauseDuration,
        recenterDuration,
        startCameraZ: camera.position.z,
        endCameraZ,
        startGlobePosition: earthRoot.position.clone(),
        endGlobePosition,
        startQuaternion: earthRoot.quaternion.clone(),
        routeCurve,
        routeDuration,
        resolve,
        routeArrived: false,
      };
    });
  }

  private createGlobe(view: Window): void {
    if (this.locations().length < 2) {
      throw new Error('CyberGlobeConfig requires at least two locations.');
    }
    this.routeSpeed = this.baseRouteSpeed();
    const canvas = this.surface.nativeElement;
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(view.devicePixelRatio || 1, 1.75));
    this.renderer.setClearColor(0x000000, 0);

    const scene = new Scene();
    this.scene = scene;
    const camera = new PerspectiveCamera(34, 1, 0.1, 100);
    this.camera = camera;
    camera.position.set(0, 0, this.cameraConfig().initialDistance);
    this.targetCameraZ = this.cameraConfig().initialDistance;

    this.earthRoot = new Group();
    this.earthRoot.position.set(1.7, 0.03, 0);
    this.earthRoot.scale.x = -1;
    const firstLocation = this.locations()[0];
    const cameraAzimuth = Math.atan2(
      camera.position.z - this.earthRoot.position.z,
      camera.position.x - this.earthRoot.position.x,
    );
    this.earthRoot.rotation.y =
      (firstLocation.longitude * Math.PI) / 180 + cameraAzimuth - Math.PI;
    this.targetRotationY = this.earthRoot.rotation.y;
    this.baseRotationX = this.earthRoot.rotation.x;
    this.baseRotationY = this.earthRoot.rotation.y;
    scene.add(this.earthRoot);

    const radius = 2.28;
    this.globeSurfaceMaterial = new MeshBasicMaterial({ color: 0x030711 });
    const sphere = new Mesh(
      new SphereGeometry(radius, 96, 72),
      this.globeSurfaceMaterial,
    );
    this.earthRoot.add(sphere);
    this.addAtmosphere(this.earthRoot, radius);
    this.addOceanDots(this.earthRoot, radius);

    const earthRoot = this.earthRoot;
    if (earthRoot) {
      this.markerGroups = this.locations().map((location) => {
        return this.addLocationMarker(earthRoot, radius, location);
      });
    }

    const isLoop = this.routeMode() === 'loop';
    const routeSegmentCount = isLoop
      ? this.locations().length
      : this.locations().length - 1;
    for (let from = 0; from < routeSegmentCount; from++) {
      this.routeCurves.push(
        this.addLocationArc(
          this.earthRoot,
          radius,
          this.locations()[from],
          this.locations()[(from + 1) % this.locations().length],
        ),
      );
    }
    this.addRouteDot(this.earthRoot);
    scene.add(this.createStarfield());

    void fetch(
      this.config().landDotsAssetUrl ?? '/3d-assets/earth-land-dots.bin',
    )
      .then((response) => {
        if (!response.ok) throw new Error('Land dot data unavailable');
        return response.arrayBuffer();
      })
      .then((buffer) => {
        if (!this.destroyed && this.earthRoot) {
          this.addLandDots(this.earthRoot, radius, buffer);
        }
      })
      .catch(() => canvas.classList.add('land-dots-unavailable'));

    const frame = (time: number): void => {
      if (this.destroyed || !this.renderer || !this.camera || !this.earthRoot) {
        return;
      }
      const elapsed = (time - this.startedAt) / 1000;
      const delta = Math.min((time - this.lastFrameTime) / 1000, 0.05);
      this.updateColorscheme();
      this.lastFrameTime = time;
      const reducedMotion = view.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      if (!reducedMotion && !this.unlockAnimation) this.updateRouteDot(delta);
      if (this.unlockAnimation) {
        this.updateUnlockAnimation(time);
      } else {
        camera.position.z += (this.targetCameraZ - camera.position.z) * 0.18;
        if (this.autoFollowRouteDot) {
          this.focusGlobeOnRouteDot();
        } else {
          this.earthRoot.rotation.y +=
            (this.targetRotationY - this.earthRoot.rotation.y) * 0.16;
          this.earthRoot.rotation.x +=
            (this.targetRotationX - this.earthRoot.rotation.x) * 0.16;
        }
      }

      this.markerHalos.forEach((halo, index) => {
        const pulse = reducedMotion
          ? 1
          : 1 + Math.sin(elapsed * 2.1 + index * 0.9) * 0.25;
        const kendariPulse = index === 0 ? this.kendariUnlockGlow : 0;
        const arrivalWave = 1 + Math.sin(elapsed * 13) * 0.22;
        halo.scale.setScalar(pulse * (1 + kendariPulse * 2.8 * arrivalWave));
        (halo.material as MeshBasicMaterial).opacity = Math.min(
          1,
          0.24 + kendariPulse * 0.72 * arrivalWave,
        );
      });
      if (this.kendariUnlockGlow > 0 && this.routeDotGlow) {
        const glowMaterial = this.routeDotGlow.material as MeshBasicMaterial;
        glowMaterial.opacity = Math.min(1, this.kendariUnlockGlow * 0.92);
        this.routeDotGlow.scale.setScalar(1 + this.kendariUnlockGlow * 2.2);
      }
      if (this.kendariUnlockGlow > 0) {
        this.kendariUnlockGlow *= Math.exp(-delta * 0.55);
      }
      this.positionLabels();
      this.renderer.render(scene, camera);
      this.animationFrame = view.requestAnimationFrame(frame);
    };
    this.animate = frame;
  }

  private animate: FrameRequestCallback = () => {
    console.log('skip...');
  };

  private updateUnlockAnimation(time: number): void {
    const animation = this.unlockAnimation;
    const earthRoot = this.earthRoot;
    const camera = this.camera;
    if (!animation || !earthRoot || !camera) return;

    const elapsed = Math.max(0, time - animation.startedAt);
    const recenterStart = animation.pauseDuration;
    const travelStart = recenterStart + animation.recenterDuration;
    const recenterProgress = Math.min(
      Math.max((elapsed - recenterStart) / animation.recenterDuration, 0),
      1,
    );
    const recenterEase =
      recenterProgress * recenterProgress * (3 - 2 * recenterProgress);
    const routeProgress = Math.min(
      Math.max((elapsed - travelStart) / animation.routeDuration, 0),
      1,
    );
    const widgetsFadeStart = Math.max(0, 1 - 700 / animation.routeDuration);
    if (routeProgress >= widgetsFadeStart && !this.unlockWidgetsFadeTriggered) {
      this.unlockWidgetsFadeTriggered = true;
      this.unlockWidgetsFadeStarted.emit();
    }
    // Use one smooth progress curve for the dot and zoom so both arrive at the
    // target together, with a gradual start and a soft deceleration at Kendari.
    const routeEase =
      routeProgress *
      routeProgress *
      routeProgress *
      (routeProgress * (routeProgress * 6 - 15) + 10);
    const zoomEase = routeEase;
    const dotPosition = animation.routeCurve.getPoint(routeEase, new Vector3());
    if (
      !Number.isFinite(dotPosition.x) ||
      !Number.isFinite(dotPosition.y) ||
      !Number.isFinite(dotPosition.z)
    ) {
      dotPosition.copy(this.routeDot?.position ?? new Vector3());
    }
    this.routeDot?.position.copy(dotPosition);
    this.routeDotGlow?.position.copy(dotPosition);
    if (routeProgress >= 1 && !animation.routeArrived) {
      animation.routeArrived = true;
      animation.arrivalAt = time;
      dotPosition.copy(animation.routeCurve.getPoint(1, new Vector3()));
      this.routeDot?.position.copy(dotPosition);
      this.routeDotGlow?.position.copy(dotPosition);
      const kendariColor = this.resolveLocationColor(
        this.locations()[0]?.color ?? '#ffffff',
      );
      (this.routeDot?.material as MeshBasicMaterial | undefined)?.color.set(
        kendariColor,
      );
      (this.routeDotGlow?.material as MeshBasicMaterial | undefined)?.color.set(
        kendariColor,
      );
      this.routeGlowStrength = 1;
      this.kendariUnlockGlow = 1;
    }
    camera.position.z =
      animation.startCameraZ +
      (animation.endCameraZ - animation.startCameraZ) * zoomEase;
    earthRoot.position.lerpVectors(
      animation.startGlobePosition,
      animation.endGlobePosition,
      recenterEase,
    );
    // During recenter and zoom, hold on the current dot. During its flight,
    // continuously retarget the globe so the moving dot stays camera-centered.
    this.routeFocusNormal
      .set(-dotPosition.x, dotPosition.y, dotPosition.z)
      .normalize();
    this.routeFocusDirection
      .set(
        camera.position.x - earthRoot.position.x,
        camera.position.y - earthRoot.position.y,
        camera.position.z - earthRoot.position.z,
      )
      .normalize();
    this.routeFocusQuaternion.setFromUnitVectors(
      this.routeFocusNormal,
      this.routeFocusDirection,
    );
    earthRoot.quaternion
      .copy(animation.startQuaternion)
      .slerp(this.routeFocusQuaternion, recenterEase);
    this.targetCameraZ = camera.position.z;
    this.targetRotationX = earthRoot.rotation.x;
    this.targetRotationY = earthRoot.rotation.y;

    if (
      animation.routeArrived &&
      animation.arrivalAt !== undefined &&
      time - animation.arrivalAt >= 700
    ) {
      this.unlockAnimation = undefined;
      this.surface.nativeElement.classList.remove('is-unlocking');
      animation.resolve();
    }
  }

  private createReturnRouteCurve(start: Vector3): {
    curve: CatmullRomCurve3;
    distanceKm: number;
  } {
    const routeCount = this.routeCurves.length;
    const routePosition = Math.max(0, Math.min(this.routeProgress, routeCount));
    const segmentIndex = Math.min(Math.floor(routePosition), routeCount - 1);
    const segmentProgress =
      routePosition >= routeCount ? 1 : routePosition - segmentIndex;
    const samplesPerSegment = 32;

    const buildPath = (direction: -1 | 1): Vector3[] => {
      const points: Vector3[] = [start.clone()];
      const append = (point: Vector3 | undefined): void => {
        if (
          point &&
          points[points.length - 1].distanceToSquared(point) > 1e-8
        ) {
          points.push(point);
        }
      };

      if (direction < 0) {
        // Follow the connected lines backward toward Kendari.
        for (let sample = samplesPerSegment - 1; sample >= 0; sample--) {
          append(
            this.routeCurves[segmentIndex]?.getPointAt(
              (segmentProgress * sample) / samplesPerSegment,
            ),
          );
        }
        for (let segment = segmentIndex - 1; segment >= 0; segment--) {
          for (let sample = samplesPerSegment; sample >= 0; sample--) {
            append(
              this.routeCurves[segment].getPointAt(sample / samplesPerSegment),
            );
          }
        }
      } else {
        // Follow the loop forward, wrapping through the last city to Kendari.
        for (let sample = 1; sample <= samplesPerSegment; sample++) {
          append(
            this.routeCurves[segmentIndex]?.getPointAt(
              segmentProgress +
                ((1 - segmentProgress) * sample) / samplesPerSegment,
            ),
          );
        }
        for (let offset = 1; offset < routeCount - segmentIndex; offset++) {
          const segment = (segmentIndex + offset) % routeCount;
          for (let sample = 1; sample <= samplesPerSegment; sample++) {
            append(
              this.routeCurves[segment].getPointAt(sample / samplesPerSegment),
            );
          }
        }
      }

      append(this.routeCurves[0]?.getPointAt(0));
      return points;
    };

    const backwardPoints = buildPath(-1);
    const forwardPoints = buildPath(1);
    const makeCurve = (points: Vector3[]): CatmullRomCurve3 => {
      if (points.length < 2) {
        points.push(points[0].clone().add(new Vector3(0.001, 0, 0)));
      }
      return new CatmullRomCurve3(points, false, 'centripetal');
    };
    const backwardCurve = makeCurve(backwardPoints);
    if (this.routeMode() === 'ping-pong') {
      const distanceKm = (backwardCurve.getLength() / 2.3) * 6371;
      return { curve: backwardCurve, distanceKm };
    }
    const forwardCurve = makeCurve(forwardPoints);
    const curve =
      backwardCurve.getLength() <= forwardCurve.getLength()
        ? backwardCurve
        : forwardCurve;
    const distanceKm = (curve.getLength() / 2.3) * 6371;
    return { curve, distanceKm };
  }

  private focusGlobeOnRouteDot(): void {
    const earthRoot = this.earthRoot;
    const routeDot = this.routeDot;
    const camera = this.camera;
    if (!earthRoot || !routeDot || !camera) return;

    this.routeFocusNormal
      .set(-routeDot.position.x, routeDot.position.y, routeDot.position.z)
      .normalize();
    earthRoot.getWorldPosition(this.globeCenter);
    camera.getWorldPosition(this.cameraPosition);
    this.routeFocusDirection
      .copy(this.cameraPosition)
      .sub(this.globeCenter)
      .normalize();
    this.routeFocusQuaternion.setFromUnitVectors(
      this.routeFocusNormal,
      this.routeFocusDirection,
    );
    earthRoot.quaternion.slerp(this.routeFocusQuaternion, 0.12);
    this.targetRotationX = earthRoot.rotation.x;
    this.targetRotationY = earthRoot.rotation.y;
  }

  private addAtmosphere(parent: Group, radius: number): void {
    const atmosphere = new Mesh(
      new SphereGeometry(radius * 1.065, 64, 48),
      new ShaderMaterial({
        vertexShader: `
          varying vec3 vNormalView;
          varying vec3 vPositionView;
          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vPositionView = mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          varying vec3 vNormalView;
          varying vec3 vPositionView;
          void main() {
            float edge = 1.0 - max(dot(normalize(vNormalView), normalize(-vPositionView)), 0.0);
            float glow = pow(edge, 2.6);
            vec3 cyan = vec3(0.02, 0.82, 1.0);
            vec3 magenta = vec3(0.94, 0.12, 0.9);
            vec3 neon = mix(cyan, magenta, smoothstep(-2.4, 2.4, vPositionView.x));
            gl_FragColor = vec4(neon, glow * 0.9);
          }
        `,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    parent.add(atmosphere);
  }

  private addOceanDots(parent: Group, radius: number): void {
    const positions: number[] = [];
    for (let latitude = -83; latitude <= 83; latitude += 2.2) {
      for (let longitude = -180; longitude < 180; longitude += 2.2) {
        this.appendGlobePoint(positions, latitude, longitude, radius * 1.003);
      }
    }
    parent.add(
      new Points(
        this.createPointGeometry(positions),
        this.createDotMaterial(0x367dff, 0.58, 2.8, 0x496989),
      ),
    );
  }

  private addLandDots(parent: Group, radius: number, data: ArrayBuffer): void {
    const coordinates = new DataView(data);
    const positions: number[] = Array.from({
      length: (data.byteLength / 4) * 3,
    });
    let offset = 0;
    for (let i = 0; i < data.byteLength; i += 4) {
      const latitude = (coordinates.getInt16(i, true) * Math.PI) / 18000;
      const longitude = (coordinates.getInt16(i + 2, true) * Math.PI) / 18000;
      positions[offset++] =
        radius * 1.008 * Math.cos(latitude) * Math.cos(longitude);
      positions[offset++] = radius * 1.008 * Math.sin(latitude);
      positions[offset++] =
        radius * 1.008 * Math.cos(latitude) * Math.sin(longitude);
    }

    const landGeometry = this.createPointGeometry(positions);
    parent.add(
      new Points(
        landGeometry,
        this.createDotMaterial(0x00d9ff, 0.5, 7, 0x087c91),
      ),
      new Points(
        landGeometry,
        this.createDotMaterial(0xb8ffff, 1, 3.2, 0x294a63),
      ),
    );
  }

  private addLocationMarker(
    parent: Group,
    radius: number,
    location: GlobeLocation,
  ): Group {
    const latitude = (location.latitude * Math.PI) / 180;
    const longitude = (location.longitude * Math.PI) / 180;
    const normal = new Vector3(
      Math.cos(latitude) * Math.cos(longitude),
      Math.sin(latitude),
      Math.cos(latitude) * Math.sin(longitude),
    );
    const marker = new Group();
    marker.position.copy(normal).multiplyScalar(radius * 1.003);
    marker.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), normal);
    parent.add(marker);

    const pin = new Mesh(
      new SphereGeometry(0.014, 16, 16),
      new MeshBasicMaterial({
        color: this.resolveLocationColor(location.color),
        toneMapped: false,
      }),
    );
    pin.position.y = 0.014;
    marker.add(pin);
    const halo = new Mesh(
      new SphereGeometry(0.035, 16, 16),
      new MeshBasicMaterial({
        color: this.resolveLocationColor(location.color),
        transparent: true,
        opacity: 0.24,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.y = 0.014;
    marker.add(halo);
    this.markerHalos.push(halo);
    return marker;
  }

  private addLocationArc(
    parent: Group,
    radius: number,
    from: GlobeLocation,
    to: GlobeLocation,
  ): CatmullRomCurve3 {
    const toNormal = (location: GlobeLocation): Vector3 => {
      const latitude = (location.latitude * Math.PI) / 180;
      const longitude = (location.longitude * Math.PI) / 180;
      return new Vector3(
        Math.cos(latitude) * Math.cos(longitude),
        Math.sin(latitude),
        Math.cos(latitude) * Math.sin(longitude),
      );
    };
    const start = toNormal(from);
    const end = toNormal(to);
    const points: Vector3[] = [];
    const segments = 48;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const surfaceNormal = start.clone().lerp(end, t).normalize();
      const parabolaHeight = 0.32 * 4 * t * (1 - t);
      points.push(
        surfaceNormal.multiplyScalar(radius * 1.006 + parabolaHeight),
      );
    }
    const curve = new CatmullRomCurve3(points, false, 'centripetal');
    parent.add(
      new Mesh(
        new TubeGeometry(curve, segments, 0.004, 6, false),
        new MeshBasicMaterial({
          color: this.resolveLocationColor(from.color),
          transparent: true,
          opacity: 0.62,
          toneMapped: false,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    return curve;
  }

  private addRouteDot(parent: Group): void {
    const initialColor = this.resolveLocationColor(
      this.locations()[1]?.color ?? this.locations()[0]?.color ?? '#ffffff',
    );
    this.routeDotGlow = new Mesh(
      new SphereGeometry(0.052, 16, 16),
      new MeshBasicMaterial({
        color: initialColor,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.routeDot = new Mesh(
      new SphereGeometry(0.024, 12, 12),
      new MeshBasicMaterial({
        color: initialColor,
        toneMapped: false,
      }),
    );
    const startingPoint = this.routeCurves[0]?.getPointAt(0);
    if (startingPoint) {
      this.routeDot.position.copy(startingPoint);
      this.routeDotGlow.position.copy(startingPoint);
    }
    parent.add(this.routeDotGlow);
    parent.add(this.routeDot);
  }

  private updateRouteDot(delta: number): void {
    if (!this.routeDot || this.routeCurves.length === 0) return;
    const routeEnd = this.routeCurves.length;
    const movingForward = this.heldArrowKeys.has('ArrowRight');
    const movingBackward = this.heldArrowKeys.has('ArrowLeft');
    if (movingForward !== movingBackward) {
      this.routeDirection = movingForward ? 1 : -1;
      this.routeSpeed = Math.min(
        this.maximumRouteSpeed(),
        this.routeSpeed + delta * 2.2,
      );
    } else {
      this.routeSpeed +=
        (this.baseRouteSpeed() - this.routeSpeed) * (1 - Math.exp(-delta * 3));
    }
    const zoomingIn = this.heldArrowKeys.has('ArrowUp');
    const zoomingOut = this.heldArrowKeys.has('ArrowDown');
    if (zoomingIn !== zoomingOut) {
      this.targetCameraZ += (zoomingIn ? -1 : 1) * delta * 2.4;
      this.targetCameraZ = Math.max(
        this.cameraConfig().minimumDistance,
        Math.min(this.cameraConfig().maximumDistance, this.targetCameraZ),
      );
    }
    const previousProgress = this.routeProgress;
    const nextProgress =
      this.routeProgress + delta * this.routeSpeed * this.routeDirection;
    if (this.routeMode() === 'loop') {
      this.routeProgress = (nextProgress + routeEnd) % routeEnd;
    } else if (nextProgress >= routeEnd) {
      this.routeProgress = routeEnd;
      this.routeDirection = -1;
    } else if (nextProgress <= 0) {
      this.routeProgress = 0;
      this.routeDirection = 1;
    } else {
      this.routeProgress = nextProgress;
    }

    const segment = Math.min(Math.floor(this.routeProgress), routeEnd - 1);
    const segmentProgress = this.routeProgress - segment;
    const point = this.routeCurves[segment].getPointAt(segmentProgress);
    this.routeDot.position.copy(point);
    this.routeDotGlow?.position.copy(point);
    const reachedCity =
      Math.floor(previousProgress) !== Math.floor(this.routeProgress) ||
      (this.routeDirection > 0 && this.routeProgress < previousProgress) ||
      (this.routeDirection < 0 && this.routeProgress > previousProgress);
    if (reachedCity) {
      const arrivalIndex =
        this.routeDirection > 0
          ? (segment + 1) % this.locations().length
          : segment;
      this.routeGlowStrength = 1;
      (this.routeDotGlow?.material as MeshBasicMaterial | undefined)?.color.set(
        this.resolveLocationColor(this.locations()[arrivalIndex].color),
      );
    } else {
      this.routeGlowStrength *= Math.exp(-delta * 3.2);
    }
    if (this.routeDotGlow) {
      (this.routeDotGlow.material as MeshBasicMaterial).opacity =
        this.routeGlowStrength * 0.52;
      this.routeDotGlow.scale.setScalar(1 + this.routeGlowStrength * 1.25);
    }
    this.routeDot.scale.setScalar(1 + this.routeGlowStrength * 0.3);
    const destinationIndex =
      this.routeDirection > 0
        ? (segment + 1) % this.locations().length
        : segment;
    const routeDotMaterial = this.routeDot.material as MeshBasicMaterial;
    // console.log(this.resolveLocationColor(this.locations()[destinationIndex].color));
    routeDotMaterial.color.set(
      this.resolveLocationColor(this.locations()[destinationIndex].color),
    );
  }

  private resolveLocationColor(color: string): string {
    const cachedColor = this.resolvedLocationColors.get(color);
    if (cachedColor) return cachedColor;

    const surface = this.surface.nativeElement;
    const previousColor = surface.style.getPropertyValue('color');
    surface.style.setProperty('color', color);
    const resolvedColor = this.doc.defaultView
      ?.getComputedStyle(surface)
      .getPropertyValue('color')
      .trim();
    if (previousColor) {
      surface.style.setProperty('color', previousColor);
    } else {
      surface.style.removeProperty('color');
    }
    const result = resolvedColor || '#ffffff';
    this.resolvedLocationColors.set(color, result);
    return result;
  }

  private createPointGeometry(positions: number[]): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(positions), 3),
    );
    return geometry;
  }

  private createDotMaterial(
    color: number,
    opacity: number,
    size: number,
    lightColor: number,
  ): ShaderMaterial {
    const material = new ShaderMaterial({
      uniforms: {
        dotColor: { value: new Color(color) },
        dotOpacity: { value: opacity },
        dotSize: { value: size },
      },
      vertexShader: `
        uniform float dotSize;
        varying float lightAmount;
        void main() {
          vec3 normalView = normalize(normalMatrix * normalize(position));
          vec3 lightDirection = normalize(vec3(-0.35, 0.4, 0.85));
          lightAmount = 0.35 + 0.65 * max(dot(normalView, lightDirection), 0.0);
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = dotSize;
          gl_Position = projectionMatrix * viewPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 dotColor;
        uniform float dotOpacity;
        varying float lightAmount;
        void main() {
          float distanceFromCenter = length(gl_PointCoord - vec2(0.5));
          if (distanceFromCenter > 0.5) discard;
          float edge = 1.0 - smoothstep(0.36, 0.5, distanceFromCenter);
          gl_FragColor = vec4(dotColor * lightAmount, dotOpacity * edge);
        }
      `,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    material.userData['darkColor'] = new Color(color);
    material.userData['lightColor'] = new Color(lightColor);
    material.userData['darkOpacity'] = opacity;
    this.dotMaterials.push(material);
    return material;
  }

  private updateColorscheme(): void {
    const colorscheme = this.config().colorscheme ?? 'dark';
    if (colorscheme === this.lastcolorscheme) return;
    this.lastcolorscheme = colorscheme;
    const isLight = colorscheme === 'light';
    this.globeSurfaceMaterial?.color.set(isLight ? 0xcbd9e9 : 0x030711);
    for (const material of this.dotMaterials) {
      const baseColor = material.userData['darkColor'] as Color | undefined;
      const lightColor = material.userData['lightColor'] as Color | undefined;
      if (baseColor && lightColor) {
        (material.uniforms['dotColor'].value as Color).copy(
          isLight ? lightColor : baseColor,
        );
        material.uniforms['dotOpacity'].value = isLight
          ? 0.78
          : material.userData['darkOpacity'];
      }
    }
  }

  private appendGlobePoint(
    positions: number[],
    latitude: number,
    longitude: number,
    radius: number,
  ): void {
    const lat = (latitude * Math.PI) / 180;
    const lon = (longitude * Math.PI) / 180;
    positions.push(
      radius * Math.cos(lat) * Math.cos(lon),
      radius * Math.sin(lat),
      radius * Math.cos(lat) * Math.sin(lon),
    );
  }

  private createStarfield(): Points {
    const positions = new Float32Array(650 * 3);
    for (let i = 0; i < positions.length; i += 3) {
      const angle = Math.random() * Math.PI * 2;
      const vertical = (Math.random() * 2 - 1) * 10;
      const ring = Math.sqrt(100 - vertical * vertical);
      positions[i] = Math.cos(angle) * ring;
      positions[i + 1] = vertical;
      positions[i + 2] = Math.sin(angle) * ring - 7;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const material = new ShaderMaterial({
      uniforms: {
        dotColor: { value: new Color(0xb8d6ff) },
        dotOpacity: { value: 0.5 },
        dotSize: { value: 1.4 },
      },
      vertexShader:
        'uniform float dotSize; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = dotSize; }',
      fragmentShader:
        'uniform vec3 dotColor; uniform float dotOpacity; void main() { if (length(gl_PointCoord - vec2(0.5)) > 0.5) discard; gl_FragColor = vec4(dotColor, dotOpacity); }',
      transparent: true,
      depthWrite: false,
    });
    return new Points(geometry, material);
  }

  private positionLabels(): void {
    const camera = this.camera;
    const earthRoot = this.earthRoot;
    if (!camera || !earthRoot) return;

    earthRoot.updateMatrixWorld(true);
    earthRoot.getWorldPosition(this.globeCenter);
    camera.getWorldPosition(this.cameraPosition);
    const toCamera = this.cameraPosition.clone().sub(this.globeCenter);
    const labels = this.labels.toArray();

    this.markerGroups.forEach((marker, index) => {
      const label = labels[index]?.nativeElement;
      if (!label) return;
      marker.getWorldPosition(this.markerPosition);
      const facingCamera =
        this.markerPosition
          .clone()
          .sub(this.globeCenter)
          .normalize()
          .dot(toCamera.clone().normalize()) > 0.08;
      if (!facingCamera) {
        label.style.opacity = '0';
        return;
      }

      this.projectedPosition.copy(this.markerPosition).project(camera);
      const labelOffset = index === 0 ? 56 : -56;
      const verticalOffset = index === 0 ? 16 : -16;
      label.style.left = `${((this.projectedPosition.x + 1) / 2) * this.width + labelOffset}px`;
      label.style.top = `${((1 - this.projectedPosition.y) / 2) * this.height + verticalOffset}px`;
      label.style.opacity = '1';
    });
  }

  private resize(): void {
    const renderer = this.renderer;
    const parent = this.surface.nativeElement.parentElement;
    if (!renderer || !parent) return;
    this.width = Math.max(parent.clientWidth, 1);
    this.height = Math.max(parent.clientHeight, 1);
    renderer.setSize(this.width, this.height, false);
    if (this.camera) {
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
    }
  }
}
