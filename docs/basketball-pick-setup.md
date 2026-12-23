# Basketball picks (2026–27)

Migration 20261223082813 is applied. The fixture seed comes from `data/winter-2026-27.json`, checked 2026-12-23. Tipoff is interpreted in America/New_York. There are 70 boys and 71 girls matchups; no scores inferred. `/basketball` reads the database; `/basketball-admin` accepts verified finals from authorized admins only. Separate tables leave football untouched. One point per correctly predicted winning side; picks lock at each scheduled tipoff. Keep schedules current before tipoff; no automatic score retrieval is enabled. Final scores must be verified and saved by an admin.

Rollback tests covered insert/update, late pick rejection, admin finalization, automatic grading, boys/girls isolation, guest schedule access and guest denial for picks/standings. No test records persisted.
