# Program audit — 2026-12-02

## Ready: first account access

- Reproduced the existing first account stuck at pending approval.
- Restored the auth signup trigger calling `public.handle_new_user`.
- Repaired the existing account's profile and administrator role.
- Serialized first-account assignment and restricted it to the earliest auth user.
- Verified administrator dashboard and users screen on 354×550 and 1280×1800 viewports; no page runtime errors or horizontal overflow.
- Verified a temporary later signup receives a profile but no role, cannot self-promote and cannot read business data.
- Verified sign-out and rejection of password reset without a recovery link.
- Email/password sign-in is enabled; no email-confirmation settings were changed. Delivery of confirmation/recovery emails and Google login were not tested.

## Security corrections

- Replaced unrestricted authenticated-user policies on business tables with module permissions.
- Restricted role/page-block changes to administrators and profile reads to the owner or administrator.
- Pending users have no business read/write access.
- Revoked anonymous table/function access; internal trigger functions are not exposed.
- Permission-read errors now block access rather than looking like an account awaiting approval.

## Not ready: real accounting

The copied database contains base tables but none of the 27 views required by the screens. Missing operations also prevent atomic saves, production completion, backups and program settings. A visible warning now prevents presenting missing balances as verified data. Do not enter live accounting transactions until restoration and end-to-end transaction tests are complete.

### Missing views

`v_account_balances`, `v_account_movements`, `v_consumption`, `v_custom_orders`, `v_customer_balances`, `v_customer_ledger`, `v_loan_balances`, `v_material_stock`, `v_product_assembly_costs`, `v_product_branch_stock`, `v_product_costs`, `v_product_stage_costs`, `v_product_stock`, `v_production_order_costs`, `v_production_stage_stock`, `v_purchase_invoice_lines`, `v_purchase_invoices`, `v_sales_invoice_lines`, `v_sales_invoices`, `v_sales_material_lines`, `v_sales_service_lines`, `v_service_orders`, `v_supplier_balances`, `v_supplier_ledger`, `v_used_items`, `v_worker_balances`, `v_worker_ledger`.

### Missing callable operations

`complete_production_order`, `download_business_backup`, `ensure_product_variant`, `issue_service_invoice`, `manager_activity`, `recent_activity`, `reset_all_data`, `save_custom_order`, `save_product_full`, `save_product_opening`, `save_production_order`, `save_program_settings`, `save_purchase_invoice`, `save_sales_invoice`, `save_worker_week`.

Restoration needs the source database definitions or reviewed replacement accounting rules; this inspection did not invent ledger, stock or production formulas.

## Verification

- Existing suite: 108 tests passed before changes.
- Final ordinary suite: 111 tests passed; database opt-in tests skipped by default.
- New live first-account suite: 4 tests passed against the temporary role-less account.
- Existing larger live-authorization suite still references the original missing save functions and requires two role-bearing test accounts; it was not run.
- All content routes inspected for title, description and social metadata; required fields are present.
- Latest preview compilation: build OK.