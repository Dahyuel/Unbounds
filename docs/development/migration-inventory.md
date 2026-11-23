# Landing migration inventory

The input was a local folder without Git history or a remote. It included React, Vite, Tailwind, React Router, Motion, Express, SQLite, an original Bun lockfile and a later npm lockfile. Installed React/Vite source includes the landing and early-access routes, Quicksand, hero parallax layers, responsive navigation, and brand imagery. No auth routes were present. The existing .data directory contains local early-access data. Environment names included PORT, DATABASE_PATH, DISABLE_HMR and AI Studio example values.

Source and assets were hash-checked against an external local checkpoint. The active SQLite database was backed up through SQLite and checked for integrity. The previous root source and lockfiles were also moved to an external archive. The migrated landing adds dashboard links and uses Node's SQLite driver against the same database file and schema, avoiding the Windows native build dependency. The original app was built before modifying its workspace copy. Visual equivalence was checked by responsive browser assertions; no screenshot diff was recorded.

