# School logos / artwork registry

The initial registry contains 47 school marks from school, athletics or verified team-specific public source pages. Each JSON entry stores the image URL and its source page. They identify schools; they do not imply endorsement or partnership. Publication rights for third-party marks have not been independently established. Confirm permissions and replace external URLs with approved hosted assets when available.

The logo is decorative beside the unchanged school name. Logo lookup is deliberately exact, with explicit aliases for known school names. Ambiguous bare names (e.g. James River, Patrick Henry and Salem) are not assigned another school's logo. Do not add a generic alias unless its identity is unambiguous across the data. An unknown/missing/broken image renders neutral school initials, not a fabricated mascot.

To expand coverage, add a canonical school key and a verified image/source pair to data/school-logos.json. Add a deliberate alias to lib/school-identity.mjs only for verified alternate names. The shared component automatically appears across basketball scoreboards and picks, football playoff results, pick history, winter sport results, and the booster pages. Native select options remain text for accessibility and browser compatibility. No games, scores, picks or database schema are changed.

Run `node --test scripts/test-school-identity.mjs` to validate lookup/fallback behavior.
