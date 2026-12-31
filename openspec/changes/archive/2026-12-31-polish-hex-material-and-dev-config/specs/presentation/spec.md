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

#### Scenario: Hex material trims stay strictly inside the hexagon outline

- **WHEN** `drawCell` or `materialStrokes` renders any `TileMaterial` finish on a
  hex tile (`shape = "hex"`), whether falling or settled
- **THEN** every material trim stroke endpoint stays strictly inside the isolated
  flat-top hexagon polygon with clearance for its stroke width, never touching or
  crossing the angled diagonal edges
