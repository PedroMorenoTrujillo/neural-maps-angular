# Changelog

## 1.0.3

- Require Web 1.0.3 to keep the adapter compatible with the fixed SVG fallback for item appearance.

## 1.0.2

Align with Web 1.0.2. Reserve responsive SVG height, track annotation subscribers and avoid equivalent option updates.

## 1.0.1

Align the peer dependency with Neural Maps Web 1.0.1, including its fix for semantically equivalent map appearance options during data motion. Angular adapter behavior and public API remain unchanged.

## 1.0.0

Render an initial SVG on the server and connect an interactive Web controller in the browser. Requires Angular Core and Common ^22.2.3 and @neural-maps/web 1.0.0 as peers.

## 0.0.2 — local development checkpoint

Standalone Angular adapter with typed inputs/outputs, a shared Web owner after mounting, and Angular-owned fallback SVG for server rendering. Includes independent insets, color/bubble legends, labels and anchored annotations from the shared scenes.

Exposes map readiness, typed lifecycle events, controlled selection/camera callbacks and export/navigation facades. Runtime source geometry comes from Neural Maps Core through public package exports. Versions remain 0.x; real hydration/browser/device acceptance remains open.
