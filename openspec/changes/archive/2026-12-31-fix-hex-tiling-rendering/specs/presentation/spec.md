## MODIFIED Requirements

### Requirement: Board rendering

The board SHALL be rendered from the simulation state each frame, with one cell per
board position, blobs drawn over the level's background and empty cells.

#### Scenario: Board matches simulation state

- **WHEN** the simulation advances a step
- **THEN** the rendered board shows the blobs and empty cells of the state at the
  end of that step

#### Scenario: Hex offset is visible

- **WHEN** a level uses a hex neighbour mode
- **THEN** shifted columns (`columnShift === true`, odd columns when `hexFlip = 0`)
  are rendered offset half a cell upward relative to unshifted columns, matching
  upstream `spielfeld.cpp:910` and `HEX6_SHIFTED`, and mirrored levels invert the
  vertical shift via `spiegelRect`

#### Scenario: Hex diagonal contacts match engine neighbours

- **WHEN** a hex level renders settled blobs adjacent to same-kind neighbours
- **THEN** visual hex contacts in `hexContactsFor` agree 1:1 with `HEX6_SHIFTED`
  and `HEX6_UNSHIFTED` for both normal and mirrored boards

#### Scenario: Hex bottom row stays inside canvas

- **WHEN** a hex level renders blobs in the bottom row (`y = GRY - 1`)
- **THEN** both shifted and unshifted columns render within `<= boardHeight(size)`
  with zero bottom clipping

#### Scenario: Mirrored levels

- **WHEN** a level sets `mirror = 1`
- **THEN** the board is rendered upside down

### Requirement: Draw command rendering

Each Cual draw command SHALL be rendered at the addressed cell with the addressed
file and icon index, and quarter-restricted draws SHALL be rendered as the correct
sub-rectangle of the icon.

#### Scenario: Icon selection is honoured

- **WHEN** a blob's code sets `file` and `pos` and draws
- **THEN** the icon at that index in that file is rendered in the blob's cell

#### Scenario: Quarter draws are clipped

- **WHEN** a blob's code draws with `qu = Q_BL`
- **THEN** only the bottom-left quarter of the selected icon is rendered

#### Scenario: Cross-cell draws are ordered

- **WHEN** several blobs draw into the same neighbouring cell in one step
- **THEN** own-cell drawings are composited first, then before-pass cross-cell
  drawings, then after-pass cross-cell drawings, in a stable order between steps

#### Scenario: Tiling cross-cell overlays do not bleed across mismatched kinds

- **WHEN** a tiling-override level emits cross-cell draw commands from one blob kind
  onto an adjacent cell occupied by a different kind (`op.kind !== targetKind`)
- **THEN** no foreign-kind tiling geometry is stroked onto the mismatched tile,
  while out-of-range `pos` values still trigger deterministic fallback rendering

#### Scenario: Hex tiling facets align flush with flat-top hex edges

- **WHEN** `resolveTilingOverride` resolves `mkaSechseckKacheln.xpm` sub-facets
  with `pos % 6` in `1..5`
- **THEN** it emits straight 2-point seam segments aligned flush with the flat-top
  hexagon edges inside the target rect, never floating 3-point `^` chevrons

#### Scenario: Hex tiling facets stay inside open outer hex edges

- **WHEN** `drawLayeredOps` renders `mkaSechseckKacheln.xpm` cross-cell
  sub-facets on a hex tile with open outer edges (`hexContacts[edge] === false`)
- **THEN** no seam stroke is emitted along open outer edges and all active
  internal seam endpoints align with `composeHexBody`'s `0.06` inset polygon,
  with zero strokes protruding outside the hexagon outline
