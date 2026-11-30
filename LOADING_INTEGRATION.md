# Loading integration assessment

The separate `F:\loading` project is an Angular frontend with an Express/Prisma backend on PostgreSQL. Its `POST /api/dispatches` endpoint already accepts JSON with `dispatchDate`, `title`, `factory`, and `groups[].items[]` containing `productId`, positive `quantity`, `sortOrder`, and optional allocations. Its production generation endpoint derives lists from dispatches for a date.

## Option 1: duplicate dispatch and production here

This requires porting the Loading dispatch schema, allocations, product types, production generation rules, UI, and print flows into this React/SQLite application. The current production history here is a stock movement log, not the same entity as Loading's production lists. Maintaining two copies of the rules would be costly and prone to divergence.

## Option 2: keep the apps separate and send selected orders

Recommended. Add a server-to-server authenticated import endpoint in Loading that accepts an order batch with stable external order IDs, factory, date, and product mapping keys. The Orders UI here can select orders and request a draft dispatch. Loading should return dispatch IDs and use an idempotency key so a retry cannot duplicate a dispatch. Keep production generation inside Loading after review of the draft.

The current Loading `POST /api/dispatches` uses its own numeric product IDs and has no integration authentication. Orders here store line items as JSON with their own product IDs. A direct browser POST would therefore risk mismatched products and duplicate dispatches. Before implementation, define a product mapping (prefer an explicit shared SKU), how one order or several orders map to dispatch groups, which factory/date to assign, and whether sending marks orders as Processing or leaves statuses unchanged.
