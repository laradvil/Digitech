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
      --name="console-ui-image-select-input" \
      --directory="libs/console/ui/image-select-input" \
      --importPath="@lib/console-ui-image-select-input" \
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
