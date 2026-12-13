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
      --skipImport \
      --linter="eslint"
```

## Generate Angular Lib

```bash
nx g @nx/angular:library \
      --name="@landing/data-access" \
      --directory="libs/landing/data-access" \
      --importPath="@landing/data-access" \
      --unitTestRunner="none" \
      --publishable=false \
      --buildable=false \
      --tags="type:data-access,scope:landing,platform:web" \
      --prefix="pos" \
      --skipImport \
      --standalone \
      --skipTests \
      --flat
```
