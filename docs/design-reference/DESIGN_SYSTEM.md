# Design system

## Reference and status

Google Stitch is the supplied primary visual reference: `https://stitch.withgoogle.com/projects/17706720876702602567?pli=1`. It has not yet been inspected; exact screen layouts are therefore not asserted here. Follow the provided product brief and use the Stitch project when accessible during implementation.

## Foundation

| Token | Value |
| --- | --- |
| Primary navy | `#17365D` |
| Primary emerald | `#168568` |
| App background | `#F7F9FC` |
| Card | `#FFFFFF` |
| Main text | `#172033` |
| Secondary text | `#687386` |
| Border | `#E5EAF1` |

Use semantic success, danger, and warning colors with accessible contrast. Typography should use Inter or a similarly readable family and establish consistent heading, body, label, and financial amount hierarchy.

## Mobile structure

Use Material Design 3 and an Android-first layout. Primary bottom navigation destinations are Overview, Accounts, Ledger, Credit, and Reports. A compact app bar exposes workspace switching, notifications, and profile access. Secondary features are reached contextually or from navigation menus.

Target logical widths around 360, 393, and 412 dp. Avoid desktop tables and horizontal overflow. Use cards/structured lists, touch-sized controls, keyboard-aware forms, searchable selection, and appropriate bottom sheets/dialogs.

## Shared components

Build shared components where repeated behavior is established: app bar, bottom navigation, summary/account/transaction/customer/supplier cards, status badge, amount text, search/date controls, buttons and fields, empty/loading/error states, confirmation dialog, and bottom sheet. Financial displays must use a centralized ETB/date formatting policy.
