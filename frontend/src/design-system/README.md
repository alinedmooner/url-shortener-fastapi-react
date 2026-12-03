# Alined Labs design system (vendored)

A copy of the parts of the Alined Labs design system this app uses.

| Path               | Origin                                                                                        | Edit here?                               |
| ------------------ | --------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `styles/*.css`     | `tokens/*.css` and `components/classes.css`, unchanged                                        | No: change the design system and re-copy |
| `fonts/`           | Onest and JetBrains Mono variable woff2 with their OFL licences                               | No                                       |
| `components/*.tsx` | Ported from `components/**/*.jsx` to typed TSX, using the prop types in `components/*/*.d.ts` | Yes, keep the public API                 |

Differences from the source components:

- **`Icon`** renders `lucide-react` components from a typed registry (`IconName`) instead of loading Lucide from a CDN at runtime. Same name-based API and 1.5px stroke; the design system README allows swapping the icon source.
- Ids come from React's `useId` instead of module counters, which keeps rendering pure.
- Only the components the app needs were ported: `Badge`, `Button`, `Card`, `Dialog`, `Icon`, `IconButton`, `Input`, `Loader`, `Logo`/`LogoMark`, `SectionHeader`, `Toast`/`ToastRegion`.

Pages use the **semantic** tokens (`--bg`, `--text-secondary`, `--border-hairline`…) and never hard-code values; see the design system's `dist/CHECKLIST.md`.
