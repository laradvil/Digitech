
# Shell loader

`ShellLoader` is a standalone Angular loader with two modes:

- `backdrop` covers the viewport and displays an animated loading panel.
- `top-line` displays an indeterminate neon progress line at the top edge.

Both modes accept `visible`, `title`, and `message`. `visible` is a model input,
so a host can bind it with `[(visible)]`. A view query can also call
`open(title, message)` and `close()` when managing one instance directly.

For app-wide triggers, inject `ShellLoaderService`:

```ts
shellLoader.openBackdrop('Saving order', 'Updating the register...');
shellLoader.closeBackdrop();

shellLoader.openTopLine('Refreshing', 'Syncing recent orders...');
shellLoader.closeTopLine();
```

The root shell should render one instance of each mode and bind the matching
service signals. The Orders page uses the backdrop for initial loading, date
changes, and order updates; its refresh action uses the top-line style.
