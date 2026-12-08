import type {
  ConnectedPosition,
  ConnectionPositionPair,
} from '@angular/cdk/overlay';

import type { PosPopoverPlacement } from '../models/popover.models';

/**
 * Builds ordered CDK ConnectedPosition fallbacks for a preferred placement.
 */
export function buildConnectedPositions(
  placement: PosPopoverPlacement,
  offset: number,
): ConnectedPosition[] {
  const safeOffset = Number.isFinite(offset) ? offset : 8;

  const topPositions: ConnectedPosition[] = [
    {
      originX: 'center',
      originY: 'top',
      overlayX: 'center',
      overlayY: 'bottom',
      offsetY: -safeOffset,
    },
    {
      originX: 'start',
      originY: 'top',
      overlayX: 'start',
      overlayY: 'bottom',
      offsetY: -safeOffset,
    },
    {
      originX: 'end',
      originY: 'top',
      overlayX: 'end',
      overlayY: 'bottom',
      offsetY: -safeOffset,
    },
  ];

  const bottomPositions: ConnectedPosition[] = [
    {
      originX: 'center',
      originY: 'bottom',
      overlayX: 'center',
      overlayY: 'top',
      offsetY: safeOffset,
    },
    {
      originX: 'start',
      originY: 'bottom',
      overlayX: 'start',
      overlayY: 'top',
      offsetY: safeOffset,
    },
    {
      originX: 'end',
      originY: 'bottom',
      overlayX: 'end',
      overlayY: 'top',
      offsetY: safeOffset,
    },
  ];

  const rightPositions: ConnectedPosition[] = [
    {
      originX: 'end',
      originY: 'center',
      overlayX: 'start',
      overlayY: 'center',
      offsetX: safeOffset,
    },
    {
      originX: 'end',
      originY: 'top',
      overlayX: 'start',
      overlayY: 'top',
      offsetX: safeOffset,
    },
    {
      originX: 'end',
      originY: 'bottom',
      overlayX: 'start',
      overlayY: 'bottom',
      offsetX: safeOffset,
    },
  ];

  const leftPositions: ConnectedPosition[] = [
    {
      originX: 'start',
      originY: 'center',
      overlayX: 'end',
      overlayY: 'center',
      offsetX: -safeOffset,
    },
    {
      originX: 'start',
      originY: 'top',
      overlayX: 'end',
      overlayY: 'top',
      offsetX: -safeOffset,
    },
    {
      originX: 'start',
      originY: 'bottom',
      overlayX: 'end',
      overlayY: 'bottom',
      offsetX: -safeOffset,
    },
  ];

  switch (placement) {
    case 'top':
      return [
        ...topPositions,
        ...bottomPositions,
        ...rightPositions,
        ...leftPositions,
      ];
    case 'right':
      return [
        ...rightPositions,
        ...leftPositions,
        ...bottomPositions,
        ...topPositions,
      ];
    case 'left':
      return [
        ...leftPositions,
        ...rightPositions,
        ...bottomPositions,
        ...topPositions,
      ];
    case 'bottom':
    default:
      return [
        ...bottomPositions,
        ...topPositions,
        ...rightPositions,
        ...leftPositions,
      ];
  }
}

/**
 * Infers the resolved placement direction from an active CDK position pair.
 */
export function resolvePlacementFromOrigin(
  pair: ConnectionPositionPair,
  fallback: PosPopoverPlacement,
): PosPopoverPlacement {
  if (pair.originY === 'top' && pair.overlayY === 'bottom') {
    return 'top';
  }
  if (pair.originY === 'bottom' && pair.overlayY === 'top') {
    return 'bottom';
  }
  if (pair.originX === 'end' && pair.overlayX === 'start') {
    return 'right';
  }
  if (pair.originX === 'start' && pair.overlayX === 'end') {
    return 'left';
  }
  return fallback;
}
