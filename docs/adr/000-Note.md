# My Note

## Generate JS Lib (Framework-Free)

```bash
nx g @nx/js:library \
      --name="@landing/domain" \
      --directory="libs/landing/domain" \
      --importPath="@landing/domain" \
      --unitTestRunner="none" \
      --bundler="none" \
      --tags="type:domain,scope:shared,platform:agnostic" \
      --skipTsConfig \
      --linter="eslint"
```

## Generate Angular Lib

```bash
nx g @nx/angular:library \
      --name="@lp/ui-cards" \
      --directory="libs/landing/ui/cards" \
      --importPath="@lp/ui-cards" \
      --unitTestRunner="none" \
      --publishable=false \
      --buildable=false \
      --tags="type:ui,scope:landing,platform:web" \
      --prefix="lp" \
      --skipTsConfig \
      --standalone \
      --skipTests \
      --flat
```
