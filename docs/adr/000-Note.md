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
      --name="console-shell-lockscreen" \
      --directory="libs/console/shell/lockscreen" \
      --importPath="@lib/console-shell-lockscreen" \
      --unitTestRunner="none" \
      --publishable=false \
      --buildable=false \
      --tags="type:ui,scope:shell,platform:web,surface:console" \
      --prefix="pos" \
      --standalone \
      --skipTests \
      --flat
```
