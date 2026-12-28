# Contributing to Movexa

Use the [local setup guide](docs/setup.md) to run the app. Create a topic branch from `main` and keep each pull request focused on one change. Include reproducible steps or a screenshot when you change behavior or UI.

Run type checking, the route tests and the socket syntax check before opening a pull request.

```bash
npm --prefix rydex run typecheck
npm --prefix rydex test
npm --prefix socketServer run check
```

Run `npm --prefix rydex run lint` for the full ESLint report and `npm --prefix rydex run build` to validate the production build. See [verification](docs/setup.md#verification) for the checks CI runs and the current lint scope.

Use short commit subjects such as `docs: clarify local setup` or `fix: handle an expired booking`. Share screenshots with synthetic profile, location and chat data. Keep `.env` files, provider keys and real customer records outside the repository.
