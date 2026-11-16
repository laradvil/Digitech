# My Note

## Generate JS Lib (Framework-Free)

```bash
nx g @nx/js:library \
      --name="shared-data-access" \
      --directory="libs/shared/data-access" \
      --importPath="@lib/shared-data-access" \
      --unitTestRunner="none" \
      --bundler="none" \
      --tags="type:data-accesss,scope:shared,platform:agnostic" \
      --linter="eslint"
```

## Generate Angular Lib

```bash
nx g @nx/angular:library \
      --name="console-ui-simple-search" \
      --directory="libs/console/ui/simple-search" \
      --importPath="@lib/console-ui-simple-search" \
      --unitTestRunner="none" \
      --publishable=false \
      --buildable=false \
      --tags="type:ui,scope:console,platform:web,surface:console" \
      --prefix="pos" \
      --standalone \
      --skipTests \
      --flat
```

## TODO

- [ ] How to restart Language Server on Neovim?
- [ ] Save as `Ctrl+S`, but should leave insert mode!
- [ ] Make a neovim plugin to quickly navigate Angular html/ts/(scss|css).
- [ ] Neovim Config -> Review Devaslife's latest video!
- [ ] Update swap lines keymap to `]e` or `[e` (ref: zed IDE)
