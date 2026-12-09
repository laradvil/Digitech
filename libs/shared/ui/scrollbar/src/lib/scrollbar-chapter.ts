import {
  Directive,
  ElementRef,
  inject,
  Injectable,
  input,
  OnDestroy,
  OnInit,
  signal,
  TemplateRef,
} from '@angular/core';
import {
  ScrollRulerChapterItem,
  ScrollRulerResolvedChapter,
} from './scrollbar.config';

export interface ScrollRulerChapterLabelContext {
  readonly $implicit: ScrollRulerResolvedChapter;
  readonly chapter: ScrollRulerResolvedChapter;
  readonly active: boolean;
}

@Directive({
  selector: 'ng-template[posRulerChapterLabel]',
})
export class ScrollRulerChapterLabel {
  readonly templateRef = inject<TemplateRef<ScrollRulerChapterLabelContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _dir: ScrollRulerChapterLabel,
    ctx: unknown,
  ): ctx is ScrollRulerChapterLabelContext {
    return true;
  }
}

export interface RegisteredChapterSource {
  readonly element: HTMLElement;
  readonly label: () => string;
  readonly id?: string;
}

@Injectable()
export class ScrollRulerChapterRegistry {
  private readonly items = signal<readonly RegisteredChapterSource[]>([]);
  readonly sources = this.items.asReadonly();

  register(source: RegisteredChapterSource): void {
    this.items.update((prev) =>
      prev.some((item) => item.element === source.element) ? prev : [...prev, source],
    );
  }

  unregister(element: HTMLElement): void {
    this.items.update((prev) => prev.filter((item) => item.element !== element));
  }
}

@Directive({
  selector: '[posRulerChapter]',
})
export class ScrollRulerChapterDirective implements OnInit, OnDestroy {
  readonly chapterLabelInput = input<string>('', { alias: 'posRulerChapter' });
  readonly posRulerChapterId = input<string | undefined>(undefined);

  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly registry = inject(ScrollRulerChapterRegistry, { optional: true });

  ngOnInit(): void {
    this.registry?.register({
      element: this.hostRef.nativeElement,
      id: this.posRulerChapterId(),
      label: () => {
        const explicit = this.chapterLabelInput()?.trim();
        if (explicit) return explicit;
        return inferElementLabel(this.hostRef.nativeElement, 'data-ruler-label');
      },
    });
  }

  ngOnDestroy(): void {
    this.registry?.unregister(this.hostRef.nativeElement);
  }
}

export function inferElementLabel(el: HTMLElement, labelAttr = 'data-ruler-label'): string {
  const attrVal = el.getAttribute(labelAttr)?.trim();
  if (attrVal) return attrVal;

  const ariaLabel = el.getAttribute('aria-label')?.trim();
  if (ariaLabel) return ariaLabel;

  const heading = el.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6');
  const headingText = heading?.textContent?.trim();
  if (headingText) return headingText;

  if (el.id) {
    return el.id
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  return 'Section';
}

export function resolveChapterCandidates(
  rootDoc: Document,
  container: HTMLElement | null,
  registrySources: readonly RegisteredChapterSource[],
  selector: string,
  labelAttribute: string,
  explicitItems: readonly ScrollRulerChapterItem[],
  maxScroll: number,
): ScrollRulerResolvedChapter[] {
  const scope: ParentNode = container ?? rootDoc;

  interface Candidate {
    readonly id?: string;
    readonly label: string;
    readonly offsetTop: number;
    readonly element?: HTMLElement;
  }

  const raw: Candidate[] = [];
  const seenElements = new Set<HTMLElement>();

  const measureElementTop = (el: HTMLElement): number => {
    if (container) {
      const elRect = el.getBoundingClientRect();
      const cRect = container.getBoundingClientRect();
      return elRect.top - cRect.top + container.scrollTop;
    }
    const rect = el.getBoundingClientRect();
    const scrollY = rootDoc.defaultView?.scrollY ?? rootDoc.documentElement.scrollTop ?? 0;
    return rect.top + scrollY;
  };

  // 1. Directive sources
  for (const src of registrySources) {
    if (!src.element.isConnected) continue;
    seenElements.add(src.element);
    raw.push({
      id: src.id,
      label: src.label(),
      offsetTop: measureElementTop(src.element),
      element: src.element,
    });
  }

  // 2. Selector sources
  if (selector.trim()) {
    try {
      const matches = scope.querySelectorAll<HTMLElement>(selector);
      matches.forEach((el) => {
        if (seenElements.has(el)) return;
        seenElements.add(el);
        raw.push({
          id: el.id || undefined,
          label: inferElementLabel(el, labelAttribute),
          offsetTop: measureElementTop(el),
          element: el,
        });
      });
    } catch {
      // Ignore invalid selector in runtime environments
    }
  }

  // 3. Explicit items (element, selector, or px offset)
  for (const item of explicitItems) {
    if (typeof item.target === 'number') {
      raw.push({
        id: item.id,
        label: item.label,
        offsetTop: Math.max(0, item.target),
      });
    } else if (typeof item.target === 'string') {
      // eslint-disable-next-line no-useless-assignment
      let el: HTMLElement | null = null;
      try {
        el = scope.querySelector<HTMLElement>(item.target);
      } catch {
        el = null;
      }
      if (el) {
        if (seenElements.has(el)) continue;
        seenElements.add(el);
        raw.push({
          id: item.id ?? (el.id || undefined),
          label: item.label || inferElementLabel(el, labelAttribute),
          offsetTop: measureElementTop(el),
          element: el,
        });
      }
    } else if (item.target instanceof HTMLElement && item.target.isConnected) {
      if (seenElements.has(item.target)) continue;
      seenElements.add(item.target);
      raw.push({
        id: item.id ?? (item.target.id || undefined),
        label: item.label || inferElementLabel(item.target, labelAttribute),
        offsetTop: measureElementTop(item.target),
        element: item.target,
      });
    }
  }

  raw.sort((a, b) => a.offsetTop - b.offsetTop);

  const effectiveMax = Math.max(maxScroll, 0);
  const total = raw.length;

  return raw.map((item, idx) => {
    const index = idx + 1;
    const clampedTop = effectiveMax > 0 ? Math.min(Math.max(0, item.offsetTop), effectiveMax) : 0;
    const progress = effectiveMax > 0 ? Math.min(1, Math.max(0, clampedTop / effectiveMax)) : 0;
    return {
      id: item.id ?? `chapter-${index}`,
      index,
      label: item.label,
      offsetTop: clampedTop,
      progress,
      element: item.element,
    };
  });
}
