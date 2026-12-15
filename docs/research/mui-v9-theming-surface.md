# MUI v9 theming surface

Research for [#2240](https://github.com/InformaticsMatters/squonk2-data-manager-ui/issues/2240), part of the design-language map [#2237](https://github.com/InformaticsMatters/squonk2-data-manager-ui/issues/2237).

**Question.** In the installed MUI v9, which parts of the design can theme tokens drive, and which need per-component `styleOverrides` or `variants`? Which tokens are shared between light and dark, and which differ per scheme? Where are the limits? How does the current `@squonk/mui-theme` use all this?

**Version checked.** `package.json` pins `@mui/material` `9.6.0`, and the installed `node_modules/@mui/material/package.json` (with its bundled `@mui/system`) is `9.6.0` too. `@squonk/mui-theme` `6.1.0` is installed, and its `src/index.ts` is byte-identical to `../../libs/theme/src/index.ts`. The docs cited below are the 9.6.0 docs at `https://llms.mui.com/material-ui/9.6.0/…`. Source paths are relative to `node_modules/@mui/material/`.

## 1. What tokens can drive

| Token | Shape | Per scheme or global | Becomes a CSS var? | Source |
| --- | --- | --- | --- | --- |
| `palette` (inside `colorSchemes.<scheme>`) | Open object. Add custom keys with augmentation. | **Per scheme** | Yes, `--mui-palette-*`, with `*Channel` variants | `styles/createThemeFoundation.d.ts` `ColorSystemOptions`; docs *CSS theme variables, Usage › Adding new theme tokens* |
| Component palette slots (`palette.Alert`, `AppBar`, `Button`, `Chip`, `FilledInput`, `Slider`, `Switch`, `TableCell`, `Tooltip`, …) | Fixed keys for each component | **Per scheme** | Yes | `createThemeFoundation.d.ts` `CssVarsPalette` |
| `opacity` (`inputPlaceholder`, `inputUnderline`, `switchTrack`, `switchTrackDisabled`) | 4 fixed keys | **Per scheme** | Yes | `createThemeFoundation.d.ts` `Opacity`; `createThemeWithVars.js` `attachColorScheme` |
| `overlays` | Tuple of 25. Dark-mode Paper elevation tint. | **Per scheme** | Yes, `--mui-overlays-0..24` | `Overlays` type; `Paper/Paper.js` sets `--Paper-overlay` from `theme.vars.overlays[elevation]` |
| `shadows` | **Fixed 25-tuple** `['none', string × 24]` | **Global** | Yes, `--mui-shadows-0..24` | `styles/shadows.d.ts` |
| `shape` | `{ borderRadius }`. Extra keys are allowed with augmentation. | **Global** | Yes, `--mui-shape-borderRadius` | `@mui/system` `createTheme/shape.d.ts`; docs *Shape* |
| `spacing` | number, function, or array | **Global** | One var, `--mui-spacing` | `createThemeWithVars.js` `getSpacingVal`; docs *Spacing* |
| `typography` | Variants `h1`…`overline`, `fontFamily`, `fontSize`, `pxToRem` | **Global** | Only `--mui-font-<variant>` shorthands. The `typography` object itself is skipped. | `shouldSkipGeneratingVar.js` (skips `typography`); `createThemeWithVars.js` `font: prepareTypographyVars(...)` |
| `zIndex` | Fixed keys | Global | Yes | `ThemeVars.zIndex` |
| `breakpoints`, `transitions`, `mixins`, `motion` | — | Global | **No** (skipped) | `shouldSkipGeneratingVar.js` |
| `focusVisible` (new in v9.4) | CSS object merged over a default ring | Global. Colour defaults to `palette.primary.main`, so it follows the scheme. | **No**, kept inline | docs *Focus visible*; `styles/focusVisible.js`; `shouldSkipGeneratingVar.js` |
| Custom top-level keys (e.g. `status.danger`) | Any. Needs `Theme`/`ThemeOptions` augmentation. | Global | Yes, unless the key matches the skip list | docs *Theming › Custom variables*; `@mui/system` `cssVars/prepareCssVars.js` turns every non-`colorSchemes`/`components` key into a root var |
| Density scale, `unstable_enhanceDensity` (new in v9.6, **unstable**) | Steps `xxSmall`…`xxLarge` (4–48px) plus `touchTarget` (32) and `iconSize` (16) | Global, but can be overridden **per DOM region** through CSS vars | Yes, `--mui-spacing-<step>`, `--mui-touchTarget`, `--mui-iconSize` | docs *Enhance density*; `styles/densityScale.js` |

### How tokens are split between per-scheme and global

- `@mui/system` `cssVars/prepareCssVars.js` splits the theme in two. It runs every key **except** `colorSchemes` and `components` through the CSS var parser into `:root` (global). It runs each `colorSchemes[x]` separately into that scheme's selector. Here that selector is `.mode-%s`, because `colorSchemeSelector: ".mode-%s"`.
- The *documented and typed* per-scheme surface is `palette`, `opacity` and `overlays` only (`ColorSystemOptions`). Everything else is global: `shadows`, `shape`, `spacing`, `typography`, `zIndex` and custom keys.
- At runtime, `attachColorScheme` spreads `...scheme` into the stored scheme, so any extra key placed in a scheme would also get a scheme-scoped var. This is **untyped and undocumented**. Don't rely on it. For per-scheme non-colour values, the supported paths are custom `palette` keys (strings may be any CSS value, e.g. a gradient, as in the docs example) or `theme.applyStyles('dark', …)` in an override.
- When code must differ between modes, the docs say to use `theme.applyStyles('dark', …)` and not `theme.palette.mode === 'dark'`. The `palette.mode` check flickers under SSR. `applyStyles` also has higher specificity, so a later override must use `applyStyles` too (docs *Dark mode › Styling in dark mode*; *CSS theme variables, Configuration › Preventing SSR flickering*).
- `nativeColor: true` computes palette channels and contrast in `oklch` (`createThemeWithVars.js`; docs *Native color*).

## 2. What needs `styleOverrides` or `variants`

Tokens only reach the places where MUI's component source reads them. Everything else is fixed in component CSS.

- **Radius.** `shape.borderRadius` is read by Accordion, Avatar (`rounded`), Button, ButtonGroup, Checkbox, FilledInput, NativeSelect, OutlinedInput, PaginationItem, Paper (and through it Card, Menu, Dialog, Popover), Skeleton, SpeedDialAction, StepButton, ToggleButton(Group) and Tooltip. Found by grepping the component sources for `shape.borderRadius`. Chip (`32 / 2`), Fab (`50%` and per-size halves) and circular Avatar (`50%`) are **hardcoded**, so they need `styleOverrides`.
- **Elevation.** Components pick fixed indices from `shadows`. Button uses `shadows[2]` resting, `[4]` hover, `[6]` focus, `[8]` active (`Button/Button.js`). Paper uses `shadows[elevation]` and warns if that index is undefined (`Paper/Paper.js`). So "a flatter look" means rewriting the 25 strings, not remapping indices.
- **Sizes and paddings.** Without `enhanceDensity`, control heights, paddings and icon sizes are raw px in each component. Density has only two levers: per-component `defaultProps` (`size: 'small'`, `margin: 'dense'`, `dense`, `variant: 'dense'`), as listed in docs *Density*, and the unstable `enhanceDensity`, which maps "most components" onto the step scale.
- **New visual variants** (e.g. `variant: 'dashed'`) and styling keyed to a prop combination go in `styleOverrides.<slot>.variants: [{ props, style }]`. That needs augmentation of the component's `*PropsVariantOverrides` (docs *Themed components › Variants*).
- **Glyphs, ripple and other behaviour** are set through `components.<Mui*>.defaultProps`.

## 3. Limits

- **`shape.borderRadius` is a single value.** You can add `borderRadiusSm/Md/Lg/…` keys through `Shape`/`ShapeOptions` augmentation (docs *Shape*), but **no built-in component reads them**. Using them means `styleOverrides`. There is also a typing limit: `ThemeCssVar` lists only `shape-borderRadius`, because its `NormalizeVars` "does not work" for `shape` or `shadows` (comment in `createThemeFoundation.d.ts`). So custom shape keys don't get typed `getCssVar` names, although `theme.vars.shape.*` still resolves.
- **`shadows` is a fixed 25-tuple and is global.** `Shadows` is typed as exactly 25 entries with `'none'` first. You can't add named shadows or more indices, and the type doesn't allow per-scheme shadows. Dark mode differs only through `overlays`, which tint Paper's background by elevation.
- **`spacing` is one global unit.** The function form allows nonlinear scales. The array form breaks fractional, negative and `'auto'` arguments (docs *Spacing*). The `enhanceDensity` steps are absolute px and do **not** follow `spacing`. Changing `--mui-spacing` moves `theme.spacing(2)` but not the named steps.
- **`enhanceDensity` limits.** Its documented limits:
  - The API is unstable.
  - It must be applied **last**. A later `createTheme(enhanced, { components })` replaces overridden slots wholesale and drops density.
  - A nested `ThemeProvider` with the same `cssVarPrefix` doesn't apply its own scale.
  - It changes behaviour: FormControlLabel loses its margin, Button uses `gap`, Button/ToggleButton use `typography.button` at every size, and medium icons become 16px.

  (docs *Enhance density*)
- **`typography`** gives one global set of variants. Only the `font` shorthand becomes a var, so you can't override individual size or line-height values from CSS.
- **`focusVisible`** accepts one box-shadow layer only. Comma-separated layers break the inset variant. Use `insetOverrides` for those (docs *Focus visible*).
- **Shallow and deep merge.** `createTheme(theme, { palette })` sends `palette` to the **default** scheme only (`createThemeWithVars.js`, comment above `otherArgs`).

## 4. How the current theme uses this

Read from `../../libs/theme/src/index.ts`, which is the same file as installed `@squonk/mui-theme@6.1.0`, and from `src/components/app/ThemeProviders.tsx`.

| Token | Use today |
| --- | --- |
| `cssVariables` | `{ nativeColor: true, colorSchemeSelector: ".mode-%s" }`, so CSS vars are on, oklch is used, and schemes switch by class |
| `colorSchemes` | Light and dark share **one** `squonkPalette` (primary, secondary, error, success). The only scheme difference is light `background.default: #fafafa`. No custom palette keys, and no `info`/`warning` overrides. |
| `typography` | Full set of variants, `fontFamily` Open Sans, sizes through `pxToRem`. Each variant repeats `fontFamily`. |
| `shape`, `spacing`, `shadows`, `zIndex` | **Not set** (MUI defaults: 4px, 8px, MD2 shadows) |
| `focusVisible` | **Not used.** The library builds its own ring (`focusRing`, `textFocusRing`, a `currentColor` outline) and applies it through `styleOverrides` on ButtonBase, Chip, Link, Button (`variants` for `contained`, using `theme.vars.palette.text.primary`) and Switch. It disables ripple globally in ButtonBase `defaultProps`. |
| `components` | `styleOverrides` for AppBar, Toolbar (min height 80), Tab, Tabs, IconButton, Paper (elevation 1/2 box-shadows), TableCell, Typography, Chip, Button, ButtonBase, Link, Switch. `defaultProps` for TextField (`outlined`/`small`), Tooltip (`arrow`), ButtonBase (no ripple). The app adds icon `defaultProps` and Chip icon spacing in `ThemeProviders.tsx` by shallow-spreading `theme.components`. |

### Problems this exposes (checked against source)

1. **Values taken from a throwaway default theme bypass the schemes.** The file builds `createTheme({ typography: { fontSize: 14 } })` once and reads `shadows`, `palette` and `typography` from it:
   - `MuiTableCell.root` spreads that theme's `typography.body1`, whose `fontFamily` is the default `"Roboto", "Helvetica", "Arial", sans-serif` (`styles/createTypography.js`). It also sets `borderBottom` from that theme's **light** `palette.divider` (`rgba(0, 0, 0, 0.12)`, `styles/createPalette.js`). So table cells are typed in Roboto, not Open Sans, and keep a light-mode divider in dark mode. Using `theme.vars.palette.divider` and the theme's own `body1` in a callback would fix both.
   - `MuiIconButton` hover is hardcoded `rgba(0,0,0,0.03)`, which only works in light mode.
   - `MuiPaper` `elevation1`/`elevation2` hardcode box-shadows, and `MuiAppBar` uses the default `shadows[1]`. Overriding the `shadows` tuple would cover both, and Button/Card at the same time.
2. **Hand-rolled focus ring and `focusVisible`.** MUI 9.4+ ships the same idea natively: outline, inset handling for Tabs, a second shadow layer on coloured surfaces (AppBar, Alert, SnackbarContent) through `--_focusVisible-shadow`, and `insetOverrides`. The `currentColor`, 85% and inside-the-control choices are recorded with reasons in the theme. Whether they map onto `focusVisible: { outlineColor: 'currentColor', … , insetOverrides }` needs a prototype and contrast re-measurement before anyone decides.
3. **No `InitColorSchemeScript`.** `src/pages/_document.tsx` doesn't render one. `ThemeProviders` uses `defaultMode="light"` with a class selector. The docs require the script for non-`media` selectors to prevent SSR flicker (*CSS theme variables, Configuration › Preventing SSR flickering*), so dark-mode users likely see a light flash. Not verified in a browser.
4. **Dark mode reuses the light palette** unchanged. Tokens such as `primary.main` stay the same in both schemes. Contrast in dark mode depends on MUI's derived dark `background`/`text` only.

## Bottom line

Theme tokens cover **colour** (per scheme, with custom keys), the **typography scale**, **one radius**, **one spacing unit**, a **fixed 25-step elevation ramp** and, since v9.4/9.6, the **focus ring** and an unstable **density scale**. Everything else is fixed per component and needs `styleOverrides`, `variants` or `defaultProps`. That includes multiple radii, named shadows, control heights (unless you use `enhanceDensity`), Chip/Fab/Avatar shapes and new visual variants. Only colour (`palette`, `opacity`, `overlays`) can differ per scheme in a supported way. Anything else that must differ in dark mode goes through `theme.applyStyles('dark', …)` or a custom palette key that holds a CSS value.

## Sources

- MUI 9.6.0 docs: [Theming](https://llms.mui.com/material-ui/9.6.0/customization/theming.md), [Shape](https://llms.mui.com/material-ui/9.6.0/customization/shape.md), [Spacing](https://llms.mui.com/material-ui/9.6.0/customization/spacing.md), [Density](https://llms.mui.com/material-ui/9.6.0/customization/density.md), [Enhance density](https://llms.mui.com/material-ui/9.6.0/experimental-api/enhance-density.md), [Focus visible](https://llms.mui.com/material-ui/9.6.0/customization/focus-visible.md), [CSS theme variables, Usage](https://llms.mui.com/material-ui/9.6.0/customization/css-theme-variables/usage.md), [CSS theme variables, Configuration](https://llms.mui.com/material-ui/9.6.0/customization/css-theme-variables/configuration.md), [Dark mode](https://llms.mui.com/material-ui/9.6.0/customization/dark-mode.md), [Themed components](https://llms.mui.com/material-ui/9.6.0/customization/theme-components.md), [Native color](https://llms.mui.com/material-ui/9.6.0/customization/css-theme-variables/native-color.md).
- `node_modules/@mui/material@9.6.0`: `styles/createThemeFoundation.d.ts`, `styles/createThemeNoVars.d.ts`, `styles/createThemeWithVars.{d.ts,js}`, `styles/shouldSkipGeneratingVar.js`, `styles/shadows.d.ts`, `styles/densityScale.{d.ts,js}`, `styles/enhanceDensity.d.ts`, `styles/focusVisible.js`, `styles/createMotion.d.ts`, `styles/createTypography.js`, `styles/createPalette.js`, `Paper/Paper.js`, `Button/Button.js`, `Chip/Chip.js`, `Fab/Fab.js`, `Avatar/Avatar.js`.
- `@mui/system@9.6.0`: `cssVars/prepareCssVars.js`, `createTheme/shape.d.ts`, `createTheme/createSpacing.d.ts`.
- `../../libs/theme/src/index.ts`, `src/components/app/ThemeProviders.tsx`, `src/pages/_document.tsx`.
