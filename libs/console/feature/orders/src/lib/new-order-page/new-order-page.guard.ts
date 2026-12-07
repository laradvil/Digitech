import type { CanDeactivateFn } from '@angular/router';

import type { NewOrderPage } from './new-order-page';

export const confirmNewOrderLeave: CanDeactivateFn<NewOrderPage> = (
  component,
) => component.canDeactivate();
