# Prompts de producción

Herramienta: `image_gen` integrada, sin API ni CLI externas. Las fotografías fueron referencias de identidad autorizadas por el encargo, no objetivos de retoque. Los PNG originales están en `source-art/`. Los recortes y WebP conservan el alfa; no se repintaron mediante código.

## Rig del ingeniero

Referencias: fotografías 2 y 1 del encargo. `transparent_background: true`.

```text
Use case: stylized-concept. Production game art: ONE 2048x2048 transparent PNG texture atlas, exact 4 columns by 4 rows equal square cells, no outlines around cells, no labels, no text. The input photographs are IDENTITY REFERENCES of an adult Guatemalan engineer, fictional humorous billionaire professor. Preserve recognizable face, dark side parted hair, rectangular black eyeglasses, round cheeks, warm toothy smile, medium build. High-quality hand painted 2.5D mobile adventure art, cinematic amber rimlight, charcoal bespoke suit, white shirt, dark teal waistcoat and tie, gold wristwatch. NOT photoreal, NOT pixel art, NOT simple shapes. This is a professional skeletal-animation cutout kit. Every element centered within its own square with generous empty transparent margin. Row 1: [front-facing smiling head and neck only], [front-facing laughing head and neck only eyes squeezed mouth wide], [front-facing thoughtful head and neck only], [three-quarter right-facing head and neck only]. Heads consistent scale and identity. Row 2: [front-facing torso only from neck to hips, tailored jacket vest tie NO head NO arms NO legs], [three-quarter right-facing torso only same suit NO head arms legs], [left upper arm sleeve shoulder to elbow], [right upper arm sleeve shoulder to elbow]. Row 3: [left forearm sleeve elbow to wrist and relaxed hand], [right forearm sleeve elbow to wrist and relaxed hand], [forearm and open waving hand], [forearm pointing index finger hand]. Row 4: [left thigh dark suit hip to knee], [right thigh dark suit hip to knee], [left shin knee to shiny black dress shoe], [right shin knee to shiny black dress shoe]. All arm and leg pieces vertical oriented pointing downward, visible complete joint overlap areas. Torso near-natural human proportions, consistent material lighting. No assembled full body; separate large detailed pieces ONLY, one centered piece per cell. Real transparent alpha, no checkerboard or white background, no shadows detached from parts.
```

## Aeropuerto: placa de dirección artística

`transparent_background: false`.

```text
Use case stylized-concept. Create a lavish original hand-painted 2.5D mobile game cinematic environment plate, very wide landscape 1920x1080 composition. Private executive airport at sunset, warm amber sun on left, violet blue sky top, distant layered mountains, sophisticated glass terminal far left, vast open art deco executive hangar on right with warm interior lighting, polished dark apron reflecting lights across bottom half. Elegant symmetrical long red carpet comes from mid right toward bottom center, subtle gold stanchions along its edges. Leave broad empty apron across central foreground for separately animated sports cars and character, empty middle left apron for separately placed private jet. Strong atmospheric depth, intricate believable architectural detail, cinematic original premium game art, charming but near-realistic proportions, subtle brush strokes, gold/teal/coral palette. NO people, NO cars, NO aircraft, NO text, NO logos. Sky occupies upper 40 percent, ground lower 40 percent. Horizon at y=520 of 1080. Level camera, 3/4 view. No fake interface.
```

## Superautos

`transparent_background: true`.

```text
Use case stylized-concept. ONE transparent PNG original 2.5D hand-painted mobile-game VEHICLE ATLAS: exact TWO COLUMNS by THREE ROWS equal cells, no grid lines, no text or labels. Six complete unique unbranded luxury Italian-inspired supercars, ALL exact SIDE VIEW FACING RIGHT, same lighting and consistent scale. Row1 red angular midengine coupe, yellow wedge supercar. Row2 black elegant hypercar, electric blue grand tourer. Row3 pearl white sports coupe, metallic champagne gold exotic. Each car centered in its cell with ample transparent margin, all body panels painted with rich sunset reflections and deep blue shadows, polished glass, believable sophisticated detailing. IMPORTANT omit visible wheels/tires entirely: leave wheel arches clean empty transparent cutouts. TWO wheel arches at approximately 23 percent and 77 percent car length, wheel center along bottom sill. We will draw and rotate separate wheels behind these bodies. Side doors CLOSED. No brand emblems no people no ground no background no checkerboard. High fidelity game production assets, NOT simple vector art, near-natural car proportions, same detailed illustration style as cinematic animated adventure game.
```

## Jet dorado

`transparent_background: true`.

```text
Use case stylized-concept. Original premium 2.5D mobile game aircraft texture atlas, real transparent alpha background, EXACT TWO columns by TWO rows equal rectangular cells. No text no labels no cell borders. A spectacular unbranded metallic champagne GOLD private jet, consistent identical design across all cells, long narrow fuselage six dark oval windows, rear-mounted twin engines, swept complete wings, T tail, warm cinematic sunset highlights, dark teal underside reflections. ROW1 LEFT: complete jet exactly SIDE VIEW facing RIGHT, parked with landing gear, door closed, no stairs; ROW1 RIGHT: complete SAME jet three-quarter view nose facing right and toward viewer, parked gear extended, closed door. ROW2 LEFT: isolated matching tall passenger door cutout in side view, hinge at top, dark gold trim, warm interior glow; ROW2 RIGHT: isolated matching deployable passenger stairs in side view facing right, seven steps, chrome railings, dark gold side panels. Each subject centered in its cell and completely contained with generous transparent margins. Wing tips never cut off. Sophisticated detailed painted game assets, near-realistic aircraft proportions. No people no ground no background no checkerboard. No logos no commercial branding.
```

## Expresiones

Referencia: atlas del rig. `transparent_background: true`.

```text
Use case identity-preserve. Additional production game face-expression atlas matching the INPUT game character rig EXACTLY. ONE square transparent PNG, exact FIVE columns by TWO rows, ten evenly spaced head-and-neck cutouts. Each head same scale, same frontal orientation except slight thoughtful gaze, same dark side-parted hair, rectangular black glasses, face skin features age and suit collar from TOP LEFT head of reference. All in the reference's detailed illustrated mobile-game style. Keep IDENTITY completely consistent. Row1 expressions left to right: neutral closed mouth; warm toothy smile; exuberant laugh open mouth eyes squeezed; speaking mouth open moderate; speaking mouth closed gentle smile. Row2: thoughtful looking slightly up; surprised eyes wide mouth O; confident raised eyebrow smile; direct friendly serious gaze at player; gentle BLINK both eyes closed mouth small smile. Each subject contained in its equal grid cell with transparent space around all edges. Large clear facial features for animation, consistent neck cutoff and scale, no bodies no words no labels no backgrounds. Real transparent alpha no checkerboard.
```

## Fondo sin arquitectura

Referencia: placa del aeropuerto. `transparent_background: false`.

```text
Use case precise-object-edit. Create a clean background plate for a multilayer 2.5D animated game using the supplied airport illustration as exact style, lighting, horizon and color reference. Preserve original wide 16:9 composition, violet coral golden sunset sky, left warm sun, distant mountains along the horizon, and polished dark concrete airport apron covering bottom 45 percent with sunset reflections. REMOVE ALL buildings, terminal, tower, hangar, red carpet and stanchions. Fill those removed regions naturally with sky, distant mountains, and empty polished apron. Absolutely NO buildings, vehicles, aircraft, people, carpets, posts, text or logos. High fidelity painted original cinematic mobile game background. We will layer separately animated architecture and carpet on this empty scenic plate. Keep horizon at approximately 55 percent image height.
```

## Capas de arquitectura y escenario

Referencia: placa del aeropuerto. `transparent_background: true`.

```text
Use case stylized-concept. Production transparent game atlas for layered parallax, derived from the style, architecture and golden sunset lighting of the input airport reference. EXACT TWO columns and TWO rows equally sized cells, each isolated element centered and completely contained in its cell. Real transparent alpha outside objects, no frames no labels no text. TOP LEFT: the elegant low glass executive terminal with its control tower from the left of reference, wide horizontal view, warm interior windows, isolated BUILDING GROUP including small flower planters only, NO sky or mountains or apron. TOP RIGHT: the luxurious large art deco executive aircraft HANGAR with open entrance and detailed warm ceiling lights from the right of reference, isolated complete building in 3/4 view, NO sky ground carpet or landscape. BOTTOM LEFT: a panoramic low silhouette strip of the layered mauve sunset mountain range matching reference, no sky or ground, feathered atmospheric lower edge. BOTTOM RIGHT: the matching red carpet in perspective, narrower at top and wide at bottom, bordered by elegant gold stanchions and red ropes on both sides, no surrounding pavement, completely isolated. Painted 2.5D premium original mobile game illustration, natural architectural proportions, sunset amber rim highlights and teal shadows, not vector art. Separate assets, nothing intersects between cells.
```

Las dimensiones finales las seleccionó la herramienta y constan en `manifest.json`; no se presentan las dimensiones solicitadas en los prompts como dimensiones realmente obtenidas.
