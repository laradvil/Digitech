import {
  CdkPortalOutlet,
  ComponentPortal,
  TemplatePortal,
} from '@angular/cdk/portal';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  TemplateRef,
  viewChild,
  ViewContainerRef,
} from '@angular/core';

import type {
  PosPopoverContent,
  PosPopoverPlacement,
  PosPopoverResizeDirection,
  PosPopoverRole,
  PosPopoverSize,
  PosPopoverTheme,
} from '../models/popover.models';

interface ResizeHandleDescriptor {
  readonly direction: PosPopoverResizeDirection;
  readonly className: string;
}

const RESIZE_HANDLES: readonly ResizeHandleDescriptor[] = [
  { direction: 'n', className: 'pos-popover-handle pos-popover-handle--n' },
  { direction: 'e', className: 'pos-popover-handle pos-popover-handle--e' },
  { direction: 's', className: 'pos-popover-handle pos-popover-handle--s' },
  { direction: 'w', className: 'pos-popover-handle pos-popover-handle--w' },
  { direction: 'ne', className: 'pos-popover-handle pos-popover-handle--ne' },
  { direction: 'se', className: 'pos-popover-handle pos-popover-handle--se' },
  { direction: 'sw', className: 'pos-popover-handle pos-popover-handle--sw' },
  { direction: 'nw', className: 'pos-popover-handle pos-popover-handle--nw' },
];

const VIEWPORT_RESIZE_MARGIN = 16;
const DEFAULT_MIN_WIDTH = 160;
const DEFAULT_MAX_WIDTH = 560;
const DEFAULT_MIN_HEIGHT = 64;
const DEFAULT_MAX_HEIGHT = 440;

/**
 * Standalone CDK-hosted popover surface supporting dynamic text/template/component
 * portals, light/dark/system themes, custom color accents, and pointer-driven resizing.
 */
@Component({
  selector: 'pos-popover-surface',
  templateUrl: './popover-surface.html',
  styleUrl: './popover-surface.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkPortalOutlet],
  host: {
    class: 'pos-popover-surface',
    '[attr.id]': 'panelId() || null',
    '[attr.role]': 'ariaRole()',
    '[attr.aria-modal]': "ariaRole() === 'dialog' ? 'false' : null",
    '[attr.aria-label]': 'ariaLabel() || null',
    '[attr.data-theme]': 'normalizedTheme()',
    '[attr.data-placement]': 'placement()',
    '[attr.data-resizable]': "resizable() ? 'true' : null",
    '[attr.data-resizing]': "isResizing() ? 'true' : null",
    '[attr.data-interactive]': "interactive() ? 'true' : 'false'",
    '[style.--pos-popover-accent-input]': 'resolvedAccent()',
    '[style.width.px]': 'customWidth()',
    '[style.height.px]': 'customHeight()',
    '(pointerenter)': 'pointerEntered.emit()',
    '(pointerleave)': 'pointerLeft.emit()',
  },
})
export class PosPopoverSurfaceComponent {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly portalOutlet = viewChild.required(CdkPortalOutlet);

  readonly content = input<PosPopoverContent>(null);
  readonly hostViewContainerRef = input<ViewContainerRef | null>(null);
  readonly hostInjector = input<Injector | null>(null);
  readonly theme = input<PosPopoverTheme>('auto');
  readonly accentColor = input<string | undefined>(undefined);
  readonly placement = input<PosPopoverPlacement>('bottom');
  readonly resizable = input(false, { transform: booleanAttribute });
  readonly panelId = input('');
  readonly ariaRole = input<PosPopoverRole>('dialog');
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly interactive = input(true, { transform: booleanAttribute });

  readonly resized = output<PosPopoverSize>();
  readonly resizeRequestedPositionUpdate = output<void>();
  readonly contentRendered = output<void>();
  readonly pointerEntered = output<void>();
  readonly pointerLeft = output<void>();

  protected readonly resizeHandles = RESIZE_HANDLES;
  protected readonly isResizing = signal(false);
  protected readonly customWidth = signal<number | null>(null);
  protected readonly customHeight = signal<number | null>(null);

  protected readonly normalizedTheme = computed<'light' | 'dark' | 'system'>(
    () => {
      const value = this.theme();
      return value === 'auto' ? 'system' : value;
    },
  );

  protected readonly resolvedAccent = computed<string | null>(() => {
    const trimmed = this.accentColor()?.trim();
    return trimmed ? trimmed : null;
  });

  protected readonly textContent = computed<string | null>(() => {
    const value = this.content();
    return typeof value === 'string' && value.length > 0 ? value : null;
  });

  private activeDragCleanup: (() => void) | null = null;

  constructor() {
    effect((onCleanup) => {
      const value = this.content();
      const outlet = this.portalOutlet();
      const vcr = this.hostViewContainerRef() ?? this.viewContainerRef;
      const parentInjector = this.hostInjector() ?? this.injector;

      if (outlet.hasAttached()) {
        outlet.detach();
      }

      if (value instanceof TemplateRef) {
        outlet.attachTemplatePortal(new TemplatePortal(value, vcr));
      } else if (typeof value === 'function') {
        outlet.attachComponentPortal(
          new ComponentPortal(value, vcr, parentInjector),
        );
      }

      queueMicrotask(() => this.contentRendered.emit());

      onCleanup(() => {
        if (outlet.hasAttached()) {
          outlet.detach();
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      this.cleanupActiveDrag();
    });
  }

  /**
   * Resets any manually dragged panel dimensions back to content-driven sizing.
   */
  resetSize(): void {
    this.customWidth.set(null);
    this.customHeight.set(null);
  }

  protected startResize(
    event: PointerEvent,
    direction: PosPopoverResizeDirection,
  ): void {
    if (!this.resizable()) {
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    this.cleanupActiveDrag();

    const surfaceEl = this.elementRef.nativeElement;
    const computedStyle = getComputedStyle(surfaceEl);

    const viewportMaxWidth = Math.max(
      DEFAULT_MIN_WIDTH,
      window.innerWidth - VIEWPORT_RESIZE_MARGIN,
    );
    const viewportMaxHeight = Math.max(
      DEFAULT_MIN_HEIGHT,
      window.innerHeight - VIEWPORT_RESIZE_MARGIN,
    );

    const minWidth = parseCssPixelBound(
      computedStyle.minWidth,
      DEFAULT_MIN_WIDTH,
    );
    const maxWidth = Math.min(
      viewportMaxWidth,
      parseCssPixelBound(computedStyle.maxWidth, DEFAULT_MAX_WIDTH),
    );
    const minHeight = parseCssPixelBound(
      computedStyle.minHeight,
      DEFAULT_MIN_HEIGHT,
    );
    const maxHeight = Math.min(
      viewportMaxHeight,
      parseCssPixelBound(computedStyle.maxHeight, DEFAULT_MAX_HEIGHT),
    );

    const effectiveMaxWidth = Math.max(minWidth, maxWidth);
    const effectiveMaxHeight = Math.max(minHeight, maxHeight);

    const startRect = surfaceEl.getBoundingClientRect();
    const startWidth = startRect.width;
    const startHeight = startRect.height;
    const startX = event.clientX;
    const startY = event.clientY;

    const targetEl =
      event.currentTarget instanceof Element ? event.currentTarget : null;
    try {
      targetEl?.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support pointer capture.
    }

    this.isResizing.set(true);

    const onPointerMove = (moveEvent: PointerEvent): void => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      let nextWidth = startWidth;
      let nextHeight = startHeight;

      if (direction.includes('e')) {
        nextWidth = startWidth + dx;
      } else if (direction.includes('w')) {
        nextWidth = startWidth - dx;
      }

      if (direction.includes('s')) {
        nextHeight = startHeight + dy;
      } else if (direction.includes('n')) {
        nextHeight = startHeight - dy;
      }

      const clampedWidth = Math.round(
        clamp(nextWidth, minWidth, effectiveMaxWidth),
      );
      const clampedHeight = Math.round(
        clamp(nextHeight, minHeight, effectiveMaxHeight),
      );

      this.customWidth.set(clampedWidth);
      this.customHeight.set(clampedHeight);
      this.resizeRequestedPositionUpdate.emit();
      this.resized.emit({ width: clampedWidth, height: clampedHeight });
    };

    const onPointerEnd = (): void => {
      this.cleanupActiveDrag();
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);

    this.activeDragCleanup = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      try {
        targetEl?.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if capture was already released or unsupported.
      }
      this.isResizing.set(false);
      this.activeDragCleanup = null;
    };
  }

  private cleanupActiveDrag(): void {
    this.activeDragCleanup?.();
  }
}

function parseCssPixelBound(value: string, fallback: number): number {
  if (!value || value === 'none' || value === 'auto') {
    return fallback;
  }
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
