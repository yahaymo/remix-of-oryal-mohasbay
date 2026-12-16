-- العلاقات بين الجداول
-- مُستخرج من قاعدة البيانات الحيّة في 2026-12-16 17:10 UTC

alter table public.custom_orders add constraint custom_orders_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL;
alter table public.custom_orders add constraint custom_orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT;
alter table public.custom_orders add constraint custom_orders_deposit_account_id_fkey FOREIGN KEY (deposit_account_id) REFERENCES accounts(id) ON DELETE SET NULL;
alter table public.custom_orders add constraint custom_orders_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES sales_invoices(id) ON DELETE SET NULL;
alter table public.custom_orders add constraint custom_orders_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL;
alter table public.custom_orders add constraint custom_orders_production_order_id_fkey FOREIGN KEY (production_order_id) REFERENCES production_orders(id) ON DELETE SET NULL;
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sales_material_lines add constraint sales_material_lines_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES sales_invoices(id) ON DELETE CASCADE;
alter table public.sales_material_lines add constraint sales_material_lines_material_id_fkey FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE RESTRICT;
alter table public.sales_service_lines add constraint sales_service_lines_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES sales_invoices(id) ON DELETE CASCADE;
alter table public.sales_service_lines add constraint sales_service_lines_service_order_id_fkey FOREIGN KEY (service_order_id) REFERENCES service_orders(id) ON DELETE SET NULL;
alter table public.service_order_materials add constraint service_order_materials_material_id_fkey FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE RESTRICT;
alter table public.service_order_materials add constraint service_order_materials_order_id_fkey FOREIGN KEY (order_id) REFERENCES service_orders(id) ON DELETE CASCADE;
alter table public.service_orders add constraint service_orders_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL;
alter table public.service_orders add constraint service_orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT;
alter table public.service_orders add constraint service_orders_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES sales_invoices(id) ON DELETE SET NULL;
alter table public.used_items add constraint used_items_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL;
alter table public.used_items add constraint used_items_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;
alter table public.used_items add constraint used_items_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES sales_invoices(id) ON DELETE SET NULL;
alter table public.used_items add constraint used_items_sold_invoice_id_fkey FOREIGN KEY (sold_invoice_id) REFERENCES sales_invoices(id) ON DELETE SET NULL;
alter table public.used_items add constraint used_items_source_invoice_id_fkey FOREIGN KEY (source_invoice_id) REFERENCES sales_invoices(id) ON DELETE SET NULL;
alter table public.user_roles add constraint user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
