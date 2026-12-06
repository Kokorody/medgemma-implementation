# DESIGN.md: ArisMom (aris.mom)

## Design Read

Reading this as: mobile-first OB/GYN triage and educational consultation web app for expectant mothers arriving from Instagram and WhatsApp, in a warm editorial clinical-maternal visual language, dial `ENERGY 1 / RHYTHM 2 / MOTION 2`.

## Dials

- **ENERGY: 1 (Calm).** Patients open `aris.mom` when worried about spotting, cramps, nausea, or ultrasound scheduling. The screen speaks softly with generous breathing room and zero visual shouting.
- **RHYTHM: 2 (Consistent with purposeful breaks).** A centered editorial column (`580px` on phone/tablet, `680px` on desktop) varies between open serif greeting, elevated composer, structured two-column clinic facts, and inline clinical notes.
- **MOTION: 2 (Purposeful transitions, zero endless loops).** Short `180ms–240ms` reveal transitions guide the eye to each new question or clinical reply; live motion appears only during active voice listening or active AI streaming, and stops completely under `prefers-reduced-motion: reduce`.

## Identity & Character

If the logo and clinic name were swapped out, `aris.mom` still reads immediately as an obstetric bedside consultation journal rather than a generic SaaS chatbot:

1. **Identity Motif:** Warm ivory cotton paper (`#FBF7F4`), crisp `1px` rosewood hairlines (`#E8DAD6`), optical-size italic `Fraunces` editorial phrasing paired with `Plus Jakarta Sans` clinical notes, and a left hairline margin rule on doctor annotations.
2. **One Focal Point per Screen:** On initial entry, the elevated complaint composer is the sole shadowed surface on the screen; during live consultation, the active clinical turn and bottom composer hold focus while intake context collapses into a single summary bar beneath the masthead.
3. **One Deliberate Accent:** Deep rose-mauve (`#8A4657` in light mode, `#E8A6B6` in night mode) marks primary patient actions and obstetric terms. Semantic amber and emergency red appear exclusively when real clinical triage or 119 safety routes apply.

## Color System (R-25, R-29, R-21, R-34)

Three semantic roles (Rose-Mauve brand accent, Clinical Triage Amber, Emergency Red) over a warm paper/plum-charcoal neutral base. Both Light Mode and Night-Lamp Mode (for late-night 2:00 AM symptom checks) meet WCAG 2.2 AA (`>= 4.5:1` for normal text).

### Light Mode (Default: Warm Cotton Paper)
- `--paper`: `#FBF7F4` (page canvas)
- `--surface`: `#FFFFFF` (composer, sheets, elevated cards)
- `--blush`: `#F4E6E8` (patient message bubble & subtle active tint)
- `--rule`: `#E8DAD6` (1px structural hairlines)
- `--ink`: `#33212B` (`13.4:1` on paper, `14.5:1` on surface)
- `--muted`: `#634C56` (`7.0:1` on paper, `7.6:1` on surface)
- `--mauve`: `#A65E6E` (interactive borders & focus accent)
- `--mauve-deep`: `#8A4657` (`6.37:1` on paper, `6.79:1` on white; `#FFFFFF` text on `#8A4657` is `6.79:1`)
- `--amber-bg` / `--amber-rule` / `--amber-ink`: `#FDF5E8` / `#E6C48E` / `#6B3600` (`8.5:1`)
- `--red-bg` / `--red-rule` / `--red` / `--red-btn`: `#FBEDEB` / `#E6BAB4` / `#9E241C` (`6.4:1` on `#FBEDEB`) / `#9E241C` (`7.3:1` with `#FFFFFF`)

### Night-Lamp Mode (`[data-theme="dark"]`: Warm Plum Charcoal)
- `--paper`: `#1A1316` (low-glare night canvas)
- `--surface`: `#241B1F` (composer, sheets, modals)
- `--blush`: `#35232A` (patient message bubble)
- `--rule`: `#3D2E35` (1px structural hairlines)
- `--ink`: `#F5ECE8` (`14.8:1` on paper, `12.7:1` on surface)
- `--muted`: `#C8B5BE` (`8.4:1` on paper, `7.2:1` on surface)
- `--mauve`: `#D48799` (interactive borders & focus accent)
- `--mauve-deep`: `#E8A6B6` (`8.2:1` on paper; button fill uses `#E8A6B6` with `#1A1316` dark plum ink at `8.2:1`)
- `--amber-bg` / `--amber-rule` / `--amber-ink`: `#2D2112` / `#5C4324` / `#FAD089` (`9.6:1`)
- `--red-bg` / `--red-rule` / `--red` / `--red-btn`: `#311717` / `#632B2B` / `#FCA5A5` (`7.4:1`) / `#B82E25` (`5.9:1` with `#FFFFFF`)

## Typography (R-06)

- **Display & Editorial Headings:** `Fraunces Variable` (self-hosted variable optical serif). Chosen because its soft organic terminals feel human, reassuring, and literary rather than cold hospital-sterile.
- **Body, Controls & Clinical Copy:** `Plus Jakarta Sans` (`400`, `500`, `600`, `700`, self-hosted). Chosen for crisp Indonesian legibility at `15px–16px` on mobile screens without generic system-default flatness.
- **Scale:** Fluid headings via `clamp()`, `16px` inputs (prevents iOS Safari auto-zoom), sentence-case labels throughout (zero mechanical wide-tracked uppercase blocks).

## Decision Log: One-Line Reasons (R-31)

- **Why this color palette:** Warm ivory paper and rose-mauve calm maternal anxiety while keeping clinical warnings (amber/red) unmistakably distinct when real red flags appear.
- **Why include Night-Lamp Mode:** Expectant mothers frequently check symptoms late at night in dark bedrooms where bright white screens cause eye strain.
- **Why single-sheet layout continuity:** Keeping intake and live consultation on one continuous editorial thread eliminates the disorienting visual jump between onboarding and chat.
- **Why `Fraunces` + `Plus Jakarta Sans`:** Pairing a warm optical serif for bedside voice with a clean humanist sans for clinical instructions separates empathy from medical precision while loading only self-hosted fonts.
- **Why flat paper + hairlines with one elevated composer:** Reserving shadow solely for the primary input composer and modal sheets makes the interactive entry point unmistakable without glassmorphism clutter.
- **Why unboxed clinical notes for AI replies:** Presenting ArisMom's answers as clean typographic notes with tappable dotted-underline medical glossary terms reads like a specialist's explanation rather than a boxed AI wrapper.
- **Why the illustrated doctor portrait mark as AI avatar:** ArisMom already represents dr. Kemas Anhar's clinic workflow, so signing replies with the real brand portrait builds continuity instead of generic ECG icons.
- **Why a bottom drawer for Clinic Schedule & WhatsApp SBAR:** Folding schedule, live WIB open status, and WhatsApp SBAR preview into a dedicated sheet reclaims ~120px of phone height for reading while making clinic booking 1-tap deterministic.
