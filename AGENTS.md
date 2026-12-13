# Repository Guidelines

## Project Structure & Module Organization

`CONTEXT.md` defines the RutaStock product and offline-first behavior; `Reto_Beyond_The_Browser.md` contains the assignment requirements. The first-party prototype lives in `mockup/`: `index.html` presents six phone previews, `app.html` contains the interactive screens, `app.js` handles hash-based navigation, and `styles.css` holds shared visual tokens. `mockup/templates/flutter-parcel-app/` is a downloaded visual reference, **not** the RutaStock application or its backend. Keep project changes in the first-party files unless a task explicitly concerns that template.

## Build, Test, and Development Commands

The mockup has no package manager, build step, or development server. Open `mockup/index.html` in a browser to review all screens, or open `mockup/app.html#login` to walk the interactive flow. Both should work from `file://` without a network connection. For the separate Flutter reference, run `flutter pub get` and `flutter run` from `mockup/templates/flutter-parcel-app/` only when you need to inspect that template; its first run may download fonts.

## Coding Style & Naming Conventions

Follow the existing two-space indentation in the first-party HTML, CSS, and JavaScript. Keep screen IDs and URL hashes lowercase (`#home`, `#order`, `#track`), and use descriptive, hyphenated CSS class names. Reuse the variables in `mockup/styles.css` rather than duplicating colors or spacing values. Keep the prototype dependency-free unless a change explicitly requires otherwise. No first-party formatter or linter is configured.

## Testing Guidelines

There is no automated first-party test suite or coverage target. After UI changes, open the preview and interactive app, visit all six routes (`login`, `home`, `order`, `track`, `confirm`, `history`), check navigation and layout, and repeat with networking disabled. Do not treat the downloaded Flutter template's `test/widget_test.dart` as coverage for RutaStock. Document any untested behavior in the pull request.

## Commit & Pull Request Guidelines

This workspace has no Git history to establish an existing commit convention. If it is placed under Git, use Conventional Commits, such as `docs: clarify offline workflow` or `feat: improve route mockup`; do not add AI attribution. Pull requests should explain the user-visible change, link the relevant requirement or issue, list checks performed, and include screenshots for visual changes.

## Security & Offline Behavior

Never commit credentials or real customer data. Preserve the offline-first distinction between locally available information and server-confirmed operations; the UI must not report an unconfirmed delivery as successful.
