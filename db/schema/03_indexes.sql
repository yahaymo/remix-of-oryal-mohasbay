-- الفهارس
-- مُستخرج من قاعدة البيانات الحيّة في 2026-12-16 17:10 UTC

CREATE INDEX customer_receipts_custom_order_idx ON public.customer_receipts USING btree (custom_order_id);
CREATE INDEX production_orders_department_idx ON public.production_orders USING btree (department, status);
CREATE INDEX production_orders_output_idx ON public.production_orders USING btree (output_product_id);
CREATE INDEX production_orders_product_idx ON public.production_orders USING btree (product_id);
CREATE INDEX products_base_product_idx ON public.products USING btree (base_product_id);
CREATE UNIQUE INDEX products_variant_color_key ON public.products USING btree (base_product_id, lower(btrim(color))) WHERE (base_product_id IS NOT NULL);
CREATE INDEX sales_material_lines_invoice_idx ON public.sales_material_lines USING btree (invoice_id);
CREATE INDEX sales_service_lines_invoice_idx ON public.sales_service_lines USING btree (invoice_id);
CREATE INDEX service_order_materials_order_idx ON public.service_order_materials USING btree (order_id);
CREATE UNIQUE INDEX used_items_invoice_key ON public.used_items USING btree (invoice_id);
