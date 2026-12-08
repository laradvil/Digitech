import {
  type FlexibleConnectedPositionStrategy,
  Overlay,
  type OverlayRef,
} from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import {
  booleanAttribute,
  type ComponentRef,
  computed,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  numberAttribute,
  output,
  type OutputRefSubscription,
  signal,
  untracked,
  ViewContainerRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { PosPopoverSurfaceComponent } from '../components/popover-surface';
import {
  POS_POPOVER_CSS_TOKENS,
  type PosPopoverContent,
  type PosPopoverPlacement,
  type PosPopoverRole,
  type PosPopoverSize,
  type PosPopoverTheme,
  type PosPopoverTrigger,
} from '../models/popover.models';
import {
  buildConnectedPositions,
  resolvePlacementFromOrigin,
} from '../utils/popover-positioning';

let nextPopoverId = 0;

/**
 * Anchors a standalone, theme-aware, optionally resizable popover overlay to a host element.
 */
@Directive({
  selector: '[posPopover]',
  exportAs: 'posPopover',
  host: {
    '[attr.aria-expanded]': 'isHintTrigger() ? null : isOpen()',
    '[attr.aria-controls]': '!isHintTrigger() && isOpen() ? panelId : null',
    '[attr.aria-describedby]': 'isHintTrigger() && isOpen() ? panelId : null',
    '(click)': 'onHostClick()',
    '(pointerenter)': 'onHostPointerEnter()',
    '(pointerleave)': 'onHostPointerLeave()',
    '(focusin)': 'onHostFocusIn()',
    '(focusout)': 'onHostFocusOut($event)',
    '(keydown.escape)': 'onHostEscape($event)',
  },
})
export class PosPopoverDirective {
  private readonly overlay = inject(Overlay);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  readonly posPopover = input<PosPopoverContent>(null);
  readonly posPopoverPlacement = input<PosPopoverPlacement>('bottom');
  readonly posPopoverTrigger = input<PosPopoverTrigger>('click');
  readonly posPopoverTheme = input<PosPopoverTheme>('auto');
  readonly posPopoverAccent = input<string | undefined>(undefined);
  readonly posPopoverResizable = input(false, { transform: booleanAttribute });
  readonly posPopoverDisabled = input(false, { transform: booleanAttribute });
  readonly posPopoverOffset = input(8, { transform: numberAttribute });
  readonly posPopoverOpenDelay = input(120, { transform: numberAttribute });
  readonly posPopoverCloseDelay = input(150, { transform: numberAttribute });
  readonly posPopoverCloseOnEscape = input(true, {
    transform: booleanAttribute,
  });
  readonly posPopoverRole = input<PosPopoverRole | undefined>(undefined);
  readonly posPopoverAriaLabel = input<string | undefined>(undefined);

  readonly posPopoverOpened = output<void>();
  readonly posPopoverClosed = output<void>();
  readonly posPopoverOpenChange = output<boolean>();
  readonly posPopoverResized = output<PosPopoverSize>();

  private readonly _isOpen = signal(false);
  readonly isOpen = this._isOpen.asReadonly();

  private readonly _currentSize = signal<PosPopoverSize | null>(null);
  readonly currentSize = this._currentSize.asReadonly();

  private readonly resolvedPlacement = signal<PosPopoverPlacement>('bottom');
  protected readonly isHintTrigger = computed(
    () => this.posPopoverTrigger() === 'hint',
  );
  private readonly effectiveRole = computed<PosPopoverRole>(() => {
    const explicit = this.posPopoverRole();
    if (explicit) {
      return explicit;
    }
    return this.isHintTrigger() ? 'tooltip' : 'dialog';
  });

  protected readonly panelId = `pos-popover-panel-${++nextPopoverId}`;

  private overlayRef: OverlayRef | null = null;
  private positionStrategy: FlexibleConnectedPositionStrategy | null = null;
  private surfaceRef: ComponentRef<PosPopoverSurfaceComponent> | null = null;
  private surfaceSubscriptions: OutputRefSubscription[] = [];

  private openTimer: ReturnType<typeof setTimeout> | null = null;
  private closeTimer: ReturnType<typeof setTimeout> | null = null;
  private pointerInsideHost = false;
  private pointerInsideSurface = false;

  constructor() {
    effect(() => {
      const content = this.posPopover();
      const disabled = this.posPopoverDisabled();
      const placement = this.posPopoverPlacement();
      const offset = this.posPopoverOffset();
      const theme = this.posPopoverTheme();
      const accent = this.posPopoverAccent();
      const resizable = this.posPopoverResizable();
      const role = this.effectiveRole();
      const ariaLabel = this.posPopoverAriaLabel();
      const trigger = this.posPopoverTrigger();

      if (untracked(() => !this._isOpen())) {
        return;
      }

      if (disabled || !hasRenderableContent(content)) {
        untracked(() => this.close());
        return;
      }

      this.syncSurfaceInputs({
        content,
        theme,
        accent,
        placement: this.resolvedPlacement(),
        resizable,
        role,
        ariaLabel,
        interactive: trigger !== 'hint',
      });
      this.syncHostCustomProperties();

      if (this.positionStrategy) {
        this.positionStrategy.withPositions(
          buildConnectedPositions(placement, offset),
        );
        this.overlayRef?.updatePosition();
      }
    });

    effect(() => {
      this.posPopoverTrigger();
      this.clearTimers();
    });

    this.destroyRef.onDestroy(() => {
      this.clearTimers();
      this.disposeOverlay();
    });
  }

  /**
   * Opens the popover overlay if enabled and content is present.
   */
  open(): void {
    this.clearTimers();

    if (this.posPopoverDisabled() || !hasRenderableContent(this.posPopover())) {
      return;
    }

    if (this._isOpen() && this.overlayRef?.hasAttached()) {
      this.syncHostCustomProperties();
      this.overlayRef.updatePosition();
      return;
    }

    this.resolvedPlacement.set(this.posPopoverPlacement());
    const overlayRef = this.ensureOverlay();

    if (!overlayRef.hasAttached()) {
      const portal = new ComponentPortal(
        PosPopoverSurfaceComponent,
        this.viewContainerRef,
        this.injector,
      );
      this.surfaceRef = overlayRef.attach(portal);
      this.wireSurfaceOutputs(this.surfaceRef);
    }

    this.syncSurfaceInputs({
      content: this.posPopover(),
      theme: this.posPopoverTheme(),
      accent: this.posPopoverAccent(),
      placement: this.resolvedPlacement(),
      resizable: this.posPopoverResizable(),
      role: this.effectiveRole(),
      ariaLabel: this.posPopoverAriaLabel(),
      interactive: this.posPopoverTrigger() !== 'hint',
    });
    this.syncHostCustomProperties();

    this._isOpen.set(true);
    overlayRef.updatePosition();
    this.posPopoverOpened.emit();
    this.posPopoverOpenChange.emit(true);
  }

  /**
   * Closes the popover overlay if open.
   */
  close(): void {
    this.clearTimers();
    this.pointerInsideSurface = false;

    if (!this._isOpen()) {
      return;
    }

    this.detachSurface();
    this._isOpen.set(false);
    this.posPopoverClosed.emit();
    this.posPopoverOpenChange.emit(false);
  }

  /**
   * Toggles the popover open or closed.
   */
  toggle(): void {
    if (this._isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  /**
   * Recalculates the overlay position relative to its host element.
   */
  updatePosition(): void {
    if (this._isOpen()) {
      this.syncHostCustomProperties();
      this.overlayRef?.updatePosition();
    }
  }

  protected onHostClick(): void {
    if (this.posPopoverTrigger() !== 'click' || this.posPopoverDisabled()) {
      return;
    }
    this.toggle();
  }

  protected onHostPointerEnter(): void {
    this.pointerInsideHost = true;
    const trigger = this.posPopoverTrigger();
    if (
      this.posPopoverDisabled() ||
      (trigger !== 'hover' && trigger !== 'hint')
    ) {
      return;
    }
    this.scheduleOpen();
  }

  protected onHostPointerLeave(): void {
    this.pointerInsideHost = false;
    const trigger = this.posPopoverTrigger();
    if (trigger === 'hover') {
      this.scheduleClose();
    } else if (trigger === 'hint') {
      this.close();
    }
  }

  protected onHostFocusIn(): void {
    if (this.posPopoverTrigger() !== 'hint' || this.posPopoverDisabled()) {
      return;
    }
    this.open();
  }

  protected onHostFocusOut(event: FocusEvent): void {
    if (this.posPopoverTrigger() !== 'hint') {
      return;
    }
    const nextTarget = event.relatedTarget;
    if (
      nextTarget instanceof Node &&
      this.elementRef.nativeElement.contains(nextTarget)
    ) {
      return;
    }
    this.close();
  }

  protected onHostEscape(event: Event): void {
    if (!this._isOpen() || !this.posPopoverCloseOnEscape()) {
      return;
    }
    event.stopPropagation();
    this.close();
  }

  private ensureOverlay(): OverlayRef {
    if (this.overlayRef && this.positionStrategy) {
      this.positionStrategy.withPositions(
        buildConnectedPositions(
          this.posPopoverPlacement(),
          this.posPopoverOffset(),
        ),
      );
      return this.overlayRef;
    }

    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(this.elementRef)
      .withPositions(
        buildConnectedPositions(
          this.posPopoverPlacement(),
          this.posPopoverOffset(),
        ),
      )
      .withFlexibleDimensions(false)
      .withPush(true)
      .withViewportMargin(8);

    positionStrategy.positionChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((change) => {
        const nextPlacement = resolvePlacementFromOrigin(
          change.connectionPair,
          this.posPopoverPlacement(),
        );
        this.resolvedPlacement.set(nextPlacement);
        this.surfaceRef?.setInput('placement', nextPlacement);
      });

    const overlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      hasBackdrop: false,
    });

    overlayRef
      .outsidePointerEvents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (!this._isOpen() || this.posPopoverTrigger() !== 'click') {
          return;
        }
        const target = event.target;
        if (
          target instanceof Node &&
          this.elementRef.nativeElement.contains(target)
        ) {
          return;
        }
        this.close();
      });

    overlayRef
      .keydownEvents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (
          event.key === 'Escape' &&
          this._isOpen() &&
          this.posPopoverCloseOnEscape()
        ) {
          event.stopPropagation();
          const activeEl = document.activeElement;
          const focusWasInsideOverlay =
            activeEl instanceof Node &&
            overlayRef.overlayElement.contains(activeEl);
          this.close();
          if (focusWasInsideOverlay) {
            this.elementRef.nativeElement.focus({ preventScroll: true });
          }
        }
      });

    overlayRef
      .detachments()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.surfaceRef = null;
        if (this._isOpen()) {
          this._isOpen.set(false);
          this.posPopoverClosed.emit();
          this.posPopoverOpenChange.emit(false);
        }
      });

    this.positionStrategy = positionStrategy;
    this.overlayRef = overlayRef;
    return overlayRef;
  }

  private wireSurfaceOutputs(
    surfaceRef: ComponentRef<PosPopoverSurfaceComponent>,
  ): void {
    this.clearSurfaceSubscriptions();
    const surface = surfaceRef.instance;

    this.surfaceSubscriptions = [
      surface.contentRendered.subscribe(() => {
        this.overlayRef?.updatePosition();
      }),
      surface.resizeRequestedPositionUpdate.subscribe(() => {
        this.overlayRef?.updatePosition();
      }),
      surface.resized.subscribe((size) => {
        this._currentSize.set(size);
        this.posPopoverResized.emit(size);
      }),
      surface.pointerEntered.subscribe(() => {
        this.pointerInsideSurface = true;
        if (this.posPopoverTrigger() === 'hover') {
          this.clearCloseTimer();
        }
      }),
      surface.pointerLeft.subscribe(() => {
        this.pointerInsideSurface = false;
        if (this.posPopoverTrigger() === 'hover') {
          this.scheduleClose();
        }
      }),
    ];
  }

  private syncSurfaceInputs(config: {
    readonly content: PosPopoverContent;
    readonly theme: PosPopoverTheme;
    readonly accent: string | undefined;
    readonly placement: PosPopoverPlacement;
    readonly resizable: boolean;
    readonly role: PosPopoverRole;
    readonly ariaLabel: string | undefined;
    readonly interactive: boolean;
  }): void {
    if (!this.surfaceRef) {
      return;
    }

    this.surfaceRef.setInput('content', config.content);
    this.surfaceRef.setInput('hostViewContainerRef', this.viewContainerRef);
    this.surfaceRef.setInput('hostInjector', this.injector);
    this.surfaceRef.setInput('theme', config.theme);
    this.surfaceRef.setInput('accentColor', config.accent);
    this.surfaceRef.setInput('placement', config.placement);
    this.surfaceRef.setInput('resizable', config.resizable);
    this.surfaceRef.setInput('panelId', this.panelId);
    this.surfaceRef.setInput('ariaRole', config.role);
    this.surfaceRef.setInput('ariaLabel', config.ariaLabel);
    this.surfaceRef.setInput('interactive', config.interactive);
  }

  /**
   * Copies any `--pos-popover-*` CSS custom properties scoped on the host or an
   * ancestor container onto the overlay surface element, which lives outside the
   * host DOM tree inside `.cdk-overlay-container`.
   */
  private syncHostCustomProperties(): void {
    const nativeEl = this.surfaceRef?.location.nativeElement;
    if (!(nativeEl instanceof HTMLElement) || !this.overlayRef) {
      return;
    }

    const hostStyles = getComputedStyle(this.elementRef.nativeElement);
    for (const token of POS_POPOVER_CSS_TOKENS) {
      const value = hostStyles.getPropertyValue(token).trim();
      if (value) {
        nativeEl.style.setProperty(token, value);
      } else {
        nativeEl.style.removeProperty(token);
      }

      if (token === '--pos-popover-z-index') {
        if (value) {
          this.overlayRef.hostElement.style.zIndex = value;
        } else {
          this.overlayRef.hostElement.style.removeProperty('z-index');
        }
      }
    }
  }

  private scheduleOpen(): void {
    this.clearCloseTimer();
    if (this._isOpen() || this.openTimer !== null) {
      return;
    }

    const delay = Math.max(0, this.posPopoverOpenDelay());
    if (delay === 0) {
      this.open();
      return;
    }

    this.openTimer = setTimeout(() => {
      this.openTimer = null;
      if (this.pointerInsideHost) {
        this.open();
      }
    }, delay);
  }

  private scheduleClose(): void {
    this.clearOpenTimer();
    this.clearCloseTimer();

    const delay = Math.max(0, this.posPopoverCloseDelay());
    if (delay === 0) {
      if (!this.pointerInsideHost && !this.pointerInsideSurface) {
        this.close();
      }
      return;
    }

    this.closeTimer = setTimeout(() => {
      this.closeTimer = null;
      if (!this.pointerInsideHost && !this.pointerInsideSurface) {
        this.close();
      }
    }, delay);
  }

  private clearOpenTimer(): void {
    if (this.openTimer !== null) {
      clearTimeout(this.openTimer);
      this.openTimer = null;
    }
  }

  private clearCloseTimer(): void {
    if (this.closeTimer !== null) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearOpenTimer();
    this.clearCloseTimer();
  }

  private clearSurfaceSubscriptions(): void {
    for (const sub of this.surfaceSubscriptions) {
      sub.unsubscribe();
    }
    this.surfaceSubscriptions = [];
  }

  private detachSurface(): void {
    this.clearSurfaceSubscriptions();
    if (this.overlayRef?.hasAttached()) {
      this.overlayRef.detach();
    }
    this.surfaceRef = null;
  }

  private disposeOverlay(): void {
    this.detachSurface();
    this.overlayRef?.dispose();
    this.overlayRef = null;
    this.positionStrategy = null;
  }
}

function hasRenderableContent(content: PosPopoverContent): boolean {
  if (content === null || content === undefined) {
    return false;
  }
  if (typeof content === 'string') {
    return content.length > 0;
  }
  return true;
}
