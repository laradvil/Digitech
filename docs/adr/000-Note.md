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
      --name="console-ui-icon-picker-dialog" \
      --directory="libs/console/ui/icon-picker-dialog" \
      --importPath="@lib/console-ui-icon-picker-dialog" \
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

- [ ] Unify breakpoints to match both tailwind and M3
- [ ] Make custom blend of TW4 + M3 for accent colors
- [ ] No need to validate API response, just make sure to validate all input.
