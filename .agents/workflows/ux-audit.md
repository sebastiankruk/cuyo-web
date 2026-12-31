---
description: Evaluate playfield layout, button density, touch ergonomics, and player flows for cuyo-web
---

# Workflow: UX Audit

Role: `cuyo-ux-auditor`.

This workflow evaluates board clarity, HUD/menu button density, mobile/tablet
ergonomics, and end-to-end player flows in **cuyo-web**.

## Objectives

1. **Target:** local `http://localhost:5173` via `make dev` (or your configured
   tunnel host via `CUYO_ALLOWED_HOSTS`, or screenshots in `~/Downloads/cuyo/`
   after verifying the dev-overlay commit stamp).
2. **Audit Steps:**
   - Inspect the **Catalogue / Home** view: check section/track clarity, search
     and author filter ergonomics, card density, and primary CTA hierarchy.
   - Measure **Time to Play**: count taps/clicks from launch to active falling
     blobs, and from level-end (win/lose) to retry or next level.
   - Audit **Active PlayScreen** across phone portrait, tablet, and desktop
     viewports: check canvas-to-chrome ratio, HUD button density (`<= 4`
     buttons per bar/container), touch target sizes (`>= 44×44 px`), thumb-zone
     reachability, safe-area insets, and blob silhouette readability.
   - Exercise **Pause, RulesDialog, Settings, and Audio/Mute** flows: verify
     keyboard navigation, focus traps, and immediate state feedback.
3. **Outcome:**
   - Report a DOM/viewport layout summary and visible button counts per region.
   - Deliver an **Interaction Friction Map** for each audited flow.
   - List prioritized fixes (`P0`/`P1`/`P2`) referencing concrete `app/` or
     `render/` files (keeping pure geometry/gesture logic testable in Node).
