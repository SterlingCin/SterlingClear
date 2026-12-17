# PostgreSQL schema
All keys begin with owner uuid referencing auth.users(id) with cascading deletion. Default owner comes from auth.uid(). Require authenticated ownership for both visible and proposed rows.

| Relation | Remaining key | Required fields |
|---|---|---|
| budgets | none | monthly cents |
| cards | slot 1-30 | balance cents, APR basis points 0-10000, minimum cents, positive limit cents |
| payments | request UUID | slot, positive cents, server timestamp |
| scores | observation date | score 300-850 |

Money input range is 0 through 99999999 cents. Payments reference cards by owner and slot. Lock the card during posting. Reject excess amounts and repeated request IDs. Allow reads of own history and writes only through a narrowly granted function. Keep projections and simulations transient. Removing an Auth account erases its portfolio. No duplicate identity fields.
