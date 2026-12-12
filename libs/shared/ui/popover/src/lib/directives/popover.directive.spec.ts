import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { OverlayContainer } from '@angular/cdk/overlay';
import { Component, signal, TemplateRef, Type, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { posPopoverPlaygroundRoutes } from '../../../playground/popover-playground.routes';
import { PosPopoverSurfaceComponent } from '../components/popover-surface';
import {
  type PosPopoverContent,
  type PosPopoverPlacement,
  type PosPopoverSize,
  type PosPopoverTheme,
  type PosPopoverTrigger,
} from '../models/popover.models';
import { PosPopoverDirective } from './popover.directive';

const SURFACE_HTML = readFileSync(
  resolve(
    process.cwd(),
    'libs/shared/ui/popover/src/lib/components/popover-surface.html',
  ),
  'utf8',
);
const SURFACE_CSS = readFileSync(
  resolve(
    process.cwd(),
    'libs/shared/ui/popover/src/lib/components/popover-surface.css',
  ),
  'utf8',
);

class TestDynamicBodyComponent {}
Component({
  selector: 'pos-test-dynamic-body',
  template: `<div class="dynamic-comp">Dynamic Component Body</div>`,
})(TestDynamicBodyComponent);

class TestPopoverHostComponent {
  readonly popover = viewChild.required(PosPopoverDirective);
  readonly tpl = viewChild.required<TemplateRef<unknown>>('customTpl');

  readonly content = signal<PosPopoverContent>('Hello Popover');
  readonly placement = signal<PosPopoverPlacement>('bottom');
  readonly trigger = signal<PosPopoverTrigger>('click');
  readonly theme = signal<PosPopoverTheme>('auto');
  readonly accent = signal<string | undefined>(undefined);
  readonly hostCssAccent = signal<string | null>(null);
  readonly hostRadius = signal<string | null>(null);
  readonly resizable = signal(false);
  readonly openDelay = signal(0);
  readonly closeDelay = signal(0);
  readonly lastSize = signal<PosPopoverSize | null>(null);
}
Component({
  selector: 'pos-test-popover-host',
  imports: [PosPopoverDirective],
  template: `
    <ng-template #customTpl>
      <div class="tpl-body">Template Content</div>
    </ng-template>

    <button
      #triggerBtn
      type="button"
      [style.--pos-popover-radius]="hostRadius()"
      [style.--pos-popover-accent]="hostCssAccent()"
      [posPopover]="content()"
      [posPopoverPlacement]="placement()"
      [posPopoverTrigger]="trigger()"
      [posPopoverTheme]="theme()"
      [posPopoverAccent]="accent()"
      [posPopoverResizable]="resizable()"
      [posPopoverOpenDelay]="openDelay()"
      [posPopoverCloseDelay]="closeDelay()"
      (posPopoverResized)="lastSize.set($event)"
    >
      Trigger
    </button>

    <div class="outside-target">Outside</div>
  `,
})(TestPopoverHostComponent);

describe('PosPopoverDirective', () => {
  let overlayContainer: OverlayContainer;
  let overlayContainerEl: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TestPopoverHostComponent],
      providers: [provideRouter(posPopoverPlaygroundRoutes)],
    }).overrideComponent(PosPopoverSurfaceComponent, {
      set: {
        template: SURFACE_HTML,
        styles: [SURFACE_CSS],
      },
    });
    overlayContainer = TestBed.inject(OverlayContainer);
    overlayContainerEl = overlayContainer.getContainerElement();
  });

  afterEach(() => {
    vi.useRealTimers();
    overlayContainer.ngOnDestroy();
  });

  it('toggles on click, updates aria-expanded, and closes on outside click', async () => {
    const fixture = TestBed.createComponent(TestPopoverHostComponent);
    fixture.detectChanges();

    const host = fixture.componentInstance;
    const button = fixture.nativeElement.querySelector(
      'button',
    ) as HTMLButtonElement;
    const outside = fixture.nativeElement.querySelector(
      '.outside-target',
    ) as HTMLElement;

    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(host.popover().isOpen()).toBe(false);

    button.click();
    fixture.detectChanges();
    await Promise.resolve();

    expect(host.popover().isOpen()).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBeTruthy();

    const surface = overlayContainerEl.querySelector(
      'pos-popover-surface',
    ) as HTMLElement | null;
    expect(surface).not.toBeNull();
    expect(surface?.textContent).toContain('Hello Popover');
    expect(surface?.getAttribute('role')).toBe('dialog');

    outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(host.popover().isOpen()).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(overlayContainerEl.querySelector('pos-popover-surface')).toBeNull();
  });

  it('swaps between string, TemplateRef, and dynamic Type<unknown> at runtime', async () => {
    const fixture = TestBed.createComponent(TestPopoverHostComponent);
    fixture.detectChanges();
    const host = fixture.componentInstance;

    host.popover().open();
    fixture.detectChanges();
    await Promise.resolve();

    expect(
      overlayContainerEl.querySelector('.pos-popover-text')?.textContent,
    ).toContain('Hello Popover');

    host.content.set(host.tpl());
    fixture.detectChanges();
    await Promise.resolve();
    expect(
      overlayContainerEl.querySelector('.tpl-body')?.textContent,
    ).toContain('Template Content');

    const compType: Type<unknown> = TestDynamicBodyComponent;
    host.content.set(compType);
    fixture.detectChanges();
    await Promise.resolve();
    expect(
      overlayContainerEl.querySelector('.dynamic-comp')?.textContent,
    ).toContain('Dynamic Component Body');

    host.content.set('Back to String');
    fixture.detectChanges();
    await Promise.resolve();
    expect(
      overlayContainerEl.querySelector('.pos-popover-text')?.textContent,
    ).toContain('Back to String');
    expect(overlayContainerEl.querySelector('.dynamic-comp')).toBeNull();
  });

  it('supports light, dark, and system/auto theme modes plus custom color accents', () => {
    const fixture = TestBed.createComponent(TestPopoverHostComponent);
    fixture.detectChanges();
    const host = fixture.componentInstance;

    host.hostRadius.set('18px');
    host.hostCssAccent.set('#8b5cf6');
    host.popover().open();
    fixture.detectChanges();

    const surface = overlayContainerEl.querySelector(
      'pos-popover-surface',
    ) as HTMLElement;

    expect(surface.getAttribute('data-theme')).toBe('system');
    expect(surface.style.getPropertyValue('--pos-popover-radius')).toBe('18px');
    expect(surface.style.getPropertyValue('--pos-popover-accent')).toBe(
      '#8b5cf6',
    );

    host.theme.set('light');
    host.accent.set('#f43f5e');
    fixture.detectChanges();
    expect(surface.getAttribute('data-theme')).toBe('light');
    expect(surface.style.getPropertyValue('--pos-popover-accent-input')).toBe(
      '#f43f5e',
    );

    host.theme.set('dark');
    fixture.detectChanges();
    expect(surface.getAttribute('data-theme')).toBe('dark');
  });

  it('supports hint, hover, and noop trigger modes plus Escape dismissal', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(TestPopoverHostComponent);
    fixture.detectChanges();
    const host = fixture.componentInstance;
    const button = fixture.nativeElement.querySelector(
      'button',
    ) as HTMLButtonElement;

    // noop: click does not open, manual open/close works
    host.trigger.set('noop');
    fixture.detectChanges();
    button.click();
    fixture.detectChanges();
    expect(host.popover().isOpen()).toBe(false);

    host.popover().open();
    fixture.detectChanges();
    expect(host.popover().isOpen()).toBe(true);

    button.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    fixture.detectChanges();
    expect(host.popover().isOpen()).toBe(false);

    // hint: focusin opens with role="tooltip" and aria-describedby
    host.trigger.set('hint');
    fixture.detectChanges();
    button.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    fixture.detectChanges();
    expect(host.popover().isOpen()).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBeTruthy();
    expect(
      overlayContainerEl
        .querySelector('pos-popover-surface')
        ?.getAttribute('role'),
    ).toBe('tooltip');

    button.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    fixture.detectChanges();
    expect(host.popover().isOpen()).toBe(false);

    // hover: delayed open & pointer-safe transition to surface
    host.trigger.set('hover');
    host.openDelay.set(100);
    host.closeDelay.set(100);
    fixture.detectChanges();

    button.dispatchEvent(new Event('pointerenter'));
    vi.advanceTimersByTime(100);
    fixture.detectChanges();
    expect(host.popover().isOpen()).toBe(true);

    const surface = overlayContainerEl.querySelector(
      'pos-popover-surface',
    ) as HTMLElement;
    button.dispatchEvent(new Event('pointerleave'));
    surface.dispatchEvent(new Event('pointerenter'));
    vi.advanceTimersByTime(150);
    fixture.detectChanges();
    expect(host.popover().isOpen()).toBe(true);

    surface.dispatchEvent(new Event('pointerleave'));
    vi.advanceTimersByTime(100);
    fixture.detectChanges();
    expect(host.popover().isOpen()).toBe(false);
  });

  it('renders resize handles when enabled and emits bounded resize events', () => {
    const fixture = TestBed.createComponent(TestPopoverHostComponent);
    fixture.detectChanges();
    const host = fixture.componentInstance;

    host.resizable.set(true);
    host.popover().open();
    fixture.detectChanges();

    const surface = overlayContainerEl.querySelector(
      'pos-popover-surface',
    ) as HTMLElement;
    vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({
      width: 240,
      height: 120,
      top: 0,
      left: 0,
      right: 240,
      bottom: 120,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const seHandle = surface.querySelector(
      '.pos-popover-handle--se',
    ) as HTMLElement | null;
    expect(seHandle).not.toBeNull();

    seHandle?.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        clientX: 100,
        clientY: 100,
      }),
    );
    window.dispatchEvent(
      new MouseEvent('pointermove', {
        bubbles: true,
        clientX: 180,
        clientY: 150,
      }),
    );
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    fixture.detectChanges();

    expect(host.lastSize()).toEqual({ width: 320, height: 170 });
    expect(surface.style.width).toBe('320px');
    expect(surface.style.height).toBe('170px');
  });

  it('exports valid playground routes', () => {
    expect(TestBed.inject(Router).config).toEqual(posPopoverPlaygroundRoutes);
  });
});
