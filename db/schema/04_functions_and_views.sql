-- الدوال والعروض، مرتّبة بحيث يُنشأ كل عنصر بعد كل ما يعتمد عليه
-- مُستخرج من قاعدة البيانات الحيّة في 2026-12-16 17:10 UTC

-- function: public.assert_material_stock
CREATE OR REPLACE FUNCTION public.assert_material_stock(_material uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s numeric; n text;
BEGIN
  IF _material IS NULL THEN RETURN; END IF;
  SELECT m.opening_qty + coalesce((SELECT sum(qty) FROM public.purchase_invoice_lines WHERE material_id=m.id),0)
    - coalesce((SELECT sum(qty) FROM public.purchase_returns WHERE material_id=m.id),0)
    - (coalesce((SELECT sum(qty) FROM public.production_consumption WHERE material_id=m.id),0)
      + coalesce((SELECT sum(qty) FROM public.material_issues WHERE material_id=m.id),0)
      + coalesce((SELECT sum(sm.qty) FROM public.sales_material_lines sm JOIN public.sales_invoices si ON si.id=sm.invoice_id WHERE sm.material_id=m.id AND si.status<>'cancelled'),0)
      + coalesce((SELECT sum(so.qty) FROM public.service_order_materials so JOIN public.service_orders o ON o.id=so.order_id WHERE so.material_id=m.id AND o.status<>'cancelled'),0)) / nullif(m.conversion_factor,0),
    m.name INTO s, n FROM public.materials m WHERE m.id=_material;
  IF s < -0.0005 THEN RAISE EXCEPTION 'رصيد المادة «%» غير كافٍ (النقص: %)', n, round(-s,3); END IF;
END $function$
;

-- function: public.assign_code
CREATE OR REPLACE FUNCTION public.assign_code()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n int;
BEGIN
  IF NEW.code IS NULL OR btrim(NEW.code) = '' THEN
    INSERT INTO public.code_counters(prefix, last_value) VALUES (TG_ARGV[0], 1)
    ON CONFLICT (prefix) DO UPDATE SET last_value = code_counters.last_value + 1 RETURNING last_value INTO n;
    NEW.code := TG_ARGV[0] || '-' || lpad(n::text, 4, '0');
  END IF;
  RETURN NEW;
END $function$
;

-- function: public.audit_row
CREATE OR REPLACE FUNCTION public.audit_row()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r jsonb := to_jsonb(COALESCE(NEW, OLD));
BEGIN
  INSERT INTO public.audit_log(action, table_name, record_id, record_code, user_id, user_email)
  VALUES (TG_OP, TG_TABLE_NAME, NULLIF(r->>'id','')::uuid, r->>'code', auth.uid(), auth.jwt()->>'email');
  RETURN NULL;
END $function$
;

-- function: public.can_read
CREATE OR REPLACE FUNCTION public.can_read(_section text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT _section IN ('admin','sales','purchases','finance','production','workers') AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND (role IN ('admin','manager') OR (role IN ('accountant','viewer') AND _section <> 'admin') OR (role='sales' AND _section='sales') OR (role='purchases' AND _section='purchases') OR (role='storekeeper' AND _section IN ('production','purchases'))));
$function$
;

-- function: public.can_write
CREATE OR REPLACE FUNCTION public.can_write(_section text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT _section IN ('admin','sales','purchases','finance','production','workers') AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND (role IN ('admin','manager') OR (role='accountant' AND _section IN ('sales','purchases','finance','workers')) OR (role='sales' AND _section='sales') OR (role='purchases' AND _section='purchases') OR (role='storekeeper' AND _section IN ('production','purchases'))));
$function$
;

-- function: public.check_material_trigger
CREATE OR REPLACE FUNCTION public.check_material_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') THEN PERFORM public.assert_material_stock(old.material_id); END IF;
  IF TG_OP IN ('INSERT','UPDATE') THEN PERFORM public.assert_material_stock(new.material_id); END IF;
  RETURN NULL;
END $function$
;

-- function: public.check_service_order_materials
CREATE OR REPLACE FUNCTION public.check_service_order_materials()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE mid uuid;
BEGIN
  FOR mid IN SELECT DISTINCT material_id FROM public.service_order_materials WHERE order_id = new.id LOOP
    PERFORM public.assert_material_stock(mid);
  END LOOP;
  RETURN NULL;
END $function$
;

-- function: public.claim_request_key
CREATE OR REPLACE FUNCTION public.claim_request_key()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE k text; t bigint;
BEGIN
  BEGIN
    k := nullif(btrim(current_setting('request.headers', true)::json->>'x-idempotency-key'), '');
  EXCEPTION WHEN others THEN k := NULL;
  END;
  IF k IS NULL OR length(k) > 200 THEN RETURN NULL; END IF;
  INSERT INTO public.request_keys(key) VALUES (k) ON CONFLICT (key) DO NOTHING;
  IF NOT FOUND THEN
    SELECT txid INTO t FROM public.request_keys WHERE key = k;
    IF t IS DISTINCT FROM txid_current() THEN
      RAISE EXCEPTION 'هذه العملية سُجّلت مسبقاً — لم تُقبل البيانات المكررة.' USING ERRCODE = 'PT409';
    END IF;
  ELSIF random() < 0.02 THEN
    DELETE FROM public.request_keys WHERE created_at < now() - interval '45 days';
  END IF;
  RETURN NULL;
END $function$
;

-- function: public.complete_production_order
CREATE OR REPLACE FUNCTION public.complete_production_order(_order uuid, _qty numeric)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE o record; k text; last_stage text; nid uuid;
BEGIN
  IF NOT public.can_write('production') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  SELECT * INTO o FROM public.production_orders WHERE id = _order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'أمر الإنتاج غير موجود'; END IF;
  IF o.status IN ('completed','cancelled') THEN RAISE EXCEPTION 'الأمر % مكتمل أو ملغى مسبقاً', o.code; END IF;
  IF _qty IS NULL OR _qty <= 0 THEN RAISE EXCEPTION 'أدخل الكمية المنجزة'; END IF;
  IF _qty > o.qty + 0.0005 THEN RAISE EXCEPTION 'الكمية المنجزة أكبر من كمية الأمر (%)', round(o.qty, 3); END IF;
  SELECT kind INTO k FROM public.products WHERE id = o.product_id;
  last_stage := CASE WHEN o.department = 'painting' THEN 'تشطيب نهائي' WHEN k = 'semi' THEN 'نجارة وتقطيع' ELSE 'صنفرة' END;
  IF _qty >= o.qty - 0.0005 THEN
    UPDATE public.production_orders SET status = 'completed', stage = last_stage WHERE id = _order;
    RETURN _order;
  END IF;
  INSERT INTO public.production_orders(date, product_id, qty, due_date, branch_id, status, stage, notes, production_path, source_branch_id, department, color, parent_order_id, source_product_id)
  VALUES (o.date, o.product_id, _qty, o.due_date, o.branch_id, 'completed', last_stage, concat('دفعة منجزة من الأمر ', o.code), o.production_path, o.source_branch_id, o.department, o.color, o.id, o.source_product_id)
  RETURNING id INTO nid;
  INSERT INTO public.production_consumption(date, order_id, material_id, qty, stage, notes)
  SELECT c.date, nid, c.material_id, c.qty * _qty / o.qty, c.stage, c.notes FROM public.production_consumption c
  WHERE c.order_id = o.id AND c.notes IS DISTINCT FROM 'صرف تلقائي حسب مكونات المنتج';
  UPDATE public.production_consumption SET qty = qty * (o.qty - _qty) / o.qty
  WHERE order_id = o.id AND notes IS DISTINCT FROM 'صرف تلقائي حسب مكونات المنتج';
  UPDATE public.production_orders SET qty = o.qty - _qty, status = 'in_progress' WHERE id = o.id;
  RETURN nid;
END $function$
;

-- function: public.handle_new_user
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(918273645);
  INSERT INTO public.profiles (id,email,full_name) VALUES (NEW.id, NEW.email, COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name',''),split_part(COALESCE(NEW.email,''),'@',1))) ON CONFLICT (id) DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles) AND NEW.id = (SELECT id FROM auth.users ORDER BY created_at,id LIMIT 1) THEN
    INSERT INTO public.user_roles(user_id,role) VALUES (NEW.id,'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $function$
;

-- function: public.has_role
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT _user_id = auth.uid() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role); $function$
;

-- function: public.can_delete
CREATE OR REPLACE FUNCTION public.can_delete()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') $function$
;

-- function: public.can_delete
CREATE OR REPLACE FUNCTION public.can_delete(_section text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT _section IN ('admin','sales','purchases','finance','production','workers') AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager')); $function$
;

-- function: public.download_business_backup
CREATE OR REPLACE FUNCTION public.download_business_backup()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE tables jsonb := '{}'::jsonb; t text; j jsonb;
BEGIN
IF NOT public.can_delete() THEN RAISE EXCEPTION 'النسخ الاحتياطية متاحة لمدير النظام والمدير العام فقط' USING ERRCODE='42501'; END IF;
FOREACH t IN ARRAY ARRAY['customer_appointments','accounts','audit_log','bom_lines','assembly_lines','assembly_consumption','branches','code_counters','customer_receipts','customers','expense_types','expenses','material_categories','materials','material_issues','product_categories','product_options','product_opening_stock','product_transfers','production_consumption','production_orders','products','profiles','purchase_invoice_lines','purchase_invoices','purchase_returns','sales_invoice_lines','sales_invoices','sales_returns','settings','supplier_payments','suppliers','transfers','units','user_roles','user_page_blocks','worker_drawings','worker_payments','worker_piece_jobs','worker_week_lines','worker_weeks','workers','loan_parties','loan_entries','sales_material_lines','sales_service_lines','service_orders','service_order_materials','used_items','custom_orders'] LOOP
  EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) FROM public.%I x', t) INTO j;
  tables := tables || jsonb_build_object(t, j);
END LOOP;
RETURN jsonb_build_object('format','erp-business-backup','version',1,'created_at',now(),'tables',tables,'includes_auth_credentials',false,'includes_image_files',false);
END $function$
;

-- function: public.is_member
CREATE OR REPLACE FUNCTION public.is_member(_user_id uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT _user_id = auth.uid() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id); $function$
;

-- function: public.manager_activity
CREATE OR REPLACE FUNCTION public.manager_activity(_since timestamp with time zone)
 RETURNS TABLE(id bigint, table_name text, action text, record_code text, user_email text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT a.id, a.table_name, a.action, a.record_code, a.user_email, a.created_at FROM public.audit_log a
  WHERE a.created_at > _since AND a.user_id IS DISTINCT FROM auth.uid() AND public.can_delete()
  ORDER BY a.created_at DESC LIMIT 100
$function$
;

-- function: public.material_stock_rows
CREATE OR REPLACE FUNCTION public.material_stock_rows()
 RETURNS TABLE(id uuid, code text, name text, category_id uuid, purchase_unit_id uuid, usage_unit_id uuid, conversion_factor numeric, unit_cost numeric, opening_qty numeric, min_qty numeric, stage text, location text, active boolean, purchased_qty numeric, returned_qty numeric, consumed_usage_qty numeric, stock numeric, stock_value numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select m.id, m.code, m.name, m.category_id, m.purchase_unit_id, m.usage_unit_id, m.conversion_factor, m.unit_cost,
    m.opening_qty, m.min_qty, m.stage, m.location, m.active,
    coalesce(p.qty, 0), coalesce(r.qty, 0), coalesce(c.qty, 0),
    m.opening_qty + coalesce(p.qty, 0) - coalesce(r.qty, 0) - coalesce(c.qty, 0) / m.conversion_factor,
    (m.opening_qty + coalesce(p.qty, 0) - coalesce(r.qty, 0) - coalesce(c.qty, 0) / m.conversion_factor) * m.unit_cost
  from public.materials m
  left join (select l.material_id, sum(l.qty) as qty from public.purchase_invoice_lines l group by l.material_id) p on p.material_id = m.id
  left join (select x.material_id, sum(x.qty) as qty from public.purchase_returns x group by x.material_id) r on r.material_id = m.id
  left join (select u.material_id, sum(u.qty) as qty from (
      select x.material_id, x.qty from public.production_consumption x
      union all select i.material_id, i.qty from public.material_issues i
      union all select sm.material_id, sm.qty from public.sales_material_lines sm join public.sales_invoices s on s.id = sm.invoice_id where s.status <> 'cancelled'
      union all select so.material_id, so.qty from public.service_order_materials so join public.service_orders o on o.id = so.order_id where o.status <> 'cancelled'
    ) u group by u.material_id) c on c.material_id = m.id
  where public.can_read('purchases') or public.can_read('production') or public.can_read('sales')
$function$
;

-- function: public.product_branch_stock_rows
CREATE OR REPLACE FUNCTION public.product_branch_stock_rows()
 RETURNS TABLE(product_id uuid, code text, name text, category_id uuid, sale_price numeric, unit text, active boolean, branch_id uuid, branch_name text, stock numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
with mv as (
select o.product_id,o.branch_id,o.qty from public.product_opening_stock o join public.products p1 on p1.id=o.product_id where not (p1.kind='finished' and p1.base_product_id is null)
union all select case when o.department='painting' then o.output_product_id else o.product_id end,o.branch_id,o.qty from public.production_orders o join public.products p0 on p0.id=o.product_id where o.status='completed' and (o.department='painting' or p0.kind='semi')
union all select o.source_product_id,o.branch_id,-o.qty from public.production_orders o where o.source_product_id is not null and o.status<>'cancelled'
union all select l.product_id,coalesce(l.source_branch_id,s.branch_id),-l.qty from public.sales_invoice_lines l join public.sales_invoices s on s.id=l.invoice_id where s.status<>'cancelled' and (s.sale_type<>'order_deposit' or s.status='delivered')
union all select r.product_id,s.branch_id,r.qty from public.sales_returns r join public.sales_invoices s on s.id=r.invoice_id
union all select t.product_id,t.to_branch_id,t.qty from public.product_transfers t
union all select t.product_id,t.from_branch_id,-t.qty from public.product_transfers t
union all select c.component_id,c.branch_id,-c.qty from public.assembly_consumption c)
select p.id,p.code,p.name,p.category_id,p.sale_price,p.unit,p.active,mv.branch_id,b.name,sum(mv.qty) from mv join public.products p on p.id=mv.product_id left join public.branches b on b.id=mv.branch_id where public.is_member() group by p.id,p.code,p.name,p.category_id,p.sale_price,p.unit,p.active,mv.branch_id,b.name
$function$
;

-- function: public.assert_product_bucket
CREATE OR REPLACE FUNCTION public.assert_product_bucket(_product uuid, _branch uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s numeric; n text; bn text; k text; b uuid;
BEGIN
  IF _product IS NULL OR _branch IS NULL THEN RETURN; END IF;
  SELECT kind, base_product_id, name INTO k, b, n FROM public.products WHERE id=_product;
  IF NOT FOUND OR (k='finished' AND b IS NULL) THEN RETURN; END IF;
  SELECT coalesce(sum(r.stock),0) INTO s FROM public.product_branch_stock_rows() r WHERE r.product_id=_product AND r.branch_id=_branch;
  IF s < -0.0005 THEN
    SELECT name INTO bn FROM public.branches WHERE id=_branch;
    RAISE EXCEPTION 'رصيد «%» في «%» غير كافٍ (النقص: %)', n, coalesce(bn,'الفرع'), round(-s,3);
  END IF;
END $function$
;

-- function: public.product_stock_rows
CREATE OR REPLACE FUNCTION public.product_stock_rows()
 RETURNS TABLE(id uuid, code text, name text, kind text, category_id uuid, branch_id uuid, size text, unit text, sale_price numeric, opening_qty numeric, active boolean, produced_qty numeric, sold_qty numeric, returned_qty numeric, reserved_qty numeric, stock numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
select pr.id,pr.code,pr.name,pr.kind,pr.category_id,pr.branch_id,pr.size,pr.unit,pr.sale_price,pr.opening_qty,pr.active,coalesce(po.qty,0),coalesce(sl.qty,0),coalesce(rt.qty,0),coalesce(rs.qty,0),
 (case when pr.kind='finished' and pr.base_product_id is null then 0 else pr.opening_qty end)+coalesce(po.qty,0)-coalesce(sl.qty,0)+coalesce(rt.qty,0)-coalesce(ac.qty,0)-coalesce(rf.qty,0)
from public.products pr
left join (select case when o.department='painting' then o.output_product_id else o.product_id end pid,sum(o.qty) qty from public.production_orders o join public.products p0 on p0.id=o.product_id where o.status='completed' and (o.department='painting' or p0.kind='semi') group by 1) po on po.pid=pr.id
left join (select l.product_id,sum(l.qty) qty from public.sales_invoice_lines l join public.sales_invoices s on s.id=l.invoice_id where s.status<>'cancelled' and (s.sale_type<>'order_deposit' or s.status='delivered') group by l.product_id) sl on sl.product_id=pr.id
left join (select l.product_id,sum(l.qty) qty from public.sales_invoice_lines l join public.sales_invoices s on s.id=l.invoice_id where s.sale_type='order_deposit' and s.status in ('pending','ready') group by l.product_id) rs on rs.product_id=pr.id
left join (select product_id,sum(qty) qty from public.sales_returns group by product_id) rt on rt.product_id=pr.id
left join (select component_id,sum(qty) qty from public.assembly_consumption group by component_id) ac on ac.component_id=pr.id
left join (select o.source_product_id pid,sum(o.qty) qty from public.production_orders o where o.source_product_id is not null and o.status<>'cancelled' group by 1) rf on rf.pid=pr.id
where public.is_member()
$function$
;

-- function: public.assert_product_stock
CREATE OR REPLACE FUNCTION public.assert_product_stock(_product uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s numeric; n text; k text; b uuid;
BEGIN
  IF _product IS NULL THEN RETURN; END IF;
  SELECT kind, base_product_id, name INTO k, b, n FROM public.products WHERE id=_product;
  IF NOT FOUND OR (k='finished' AND b IS NULL) THEN RETURN; END IF;
  SELECT r.stock INTO s FROM public.product_stock_rows() r WHERE r.id=_product;
  IF s < -0.0005 THEN RAISE EXCEPTION 'رصيد المنتج «%» غير كافٍ (النقص: %)', n, round(-s,3); END IF;
END $function$
;

-- function: public.check_branch_source_trigger
CREATE OR REPLACE FUNCTION public.check_branch_source_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b uuid; pid uuid;
begin
  if TG_TABLE_NAME = 'production_orders' then
    pid := case when old.department = 'painting' then old.output_product_id else old.product_id end;
    perform public.assert_product_stock(pid);
    if old.branch_id is not null then perform public.assert_product_bucket(pid, old.branch_id); end if;
  elsif TG_TABLE_NAME = 'sales_returns' then
    perform public.assert_product_stock(old.product_id);
    select branch_id into b from public.sales_invoices where id = old.invoice_id;
    if b is not null then perform public.assert_product_bucket(old.product_id, b); end if;
  elsif TG_TABLE_NAME = 'products' then
    if old.branch_id is not null then perform public.assert_product_bucket(old.id, old.branch_id); end if;
    perform public.assert_product_stock(old.id);
  end if;
  return null;
end $function$
;

-- function: public.check_invoice_products_trigger
CREATE OR REPLACE FUNCTION public.check_invoice_products_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; mid uuid;
begin
  for r in select distinct product_id, source_branch_id from public.sales_invoice_lines where invoice_id = new.id loop
    perform public.assert_product_stock(r.product_id);
    if coalesce(r.source_branch_id, new.branch_id) is not null then perform public.assert_product_bucket(r.product_id, coalesce(r.source_branch_id, new.branch_id)); end if;
    if r.source_branch_id is null and old.branch_id is not null and old.branch_id is distinct from new.branch_id then perform public.assert_product_bucket(r.product_id, old.branch_id); end if;
  end loop;
  for mid in select distinct material_id from public.sales_material_lines where invoice_id = new.id loop
    perform public.assert_material_stock(mid);
  end loop;
  return null;
end $function$
;

-- function: public.check_product_line_trigger
CREATE OR REPLACE FUNCTION public.check_product_line_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b uuid;
begin
  if TG_OP in ('UPDATE','DELETE') then
    perform public.assert_product_stock(old.product_id);
    select coalesce(old.source_branch_id, branch_id) into b from public.sales_invoices where id = old.invoice_id;
    if b is not null then perform public.assert_product_bucket(old.product_id, b); end if;
  end if;
  if TG_OP in ('INSERT','UPDATE') then
    perform public.assert_product_stock(new.product_id);
    select coalesce(new.source_branch_id, branch_id) into b from public.sales_invoices where id = new.invoice_id;
    if b is not null then perform public.assert_product_bucket(new.product_id, b); end if;
  end if;
  return null;
end $function$
;

-- function: public.check_refinish_source_trigger
CREATE OR REPLACE FUNCTION public.check_refinish_source_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF new.source_product_id IS NOT NULL AND new.status <> 'cancelled' THEN
    PERFORM public.assert_product_stock(new.source_product_id);
    PERFORM public.assert_product_bucket(new.source_product_id, new.branch_id);
  END IF;
  RETURN NULL;
END $function$
;

-- function: public.product_variant_name
CREATE OR REPLACE FUNCTION public.product_variant_name(_name text, _model text, _color text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT concat_ws(' - ', nullif(btrim(_name), ''), nullif(btrim(_model), ''), nullif(btrim(_color), ''))
$function$
;

-- function: public.ensure_product_variant
CREATE OR REPLACE FUNCTION public.ensure_product_variant(_base uuid, _color text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE b record; c text := nullif(btrim(_color), ''); vid uuid;
BEGIN
  IF NOT public.can_write('production') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  IF c IS NULL THEN RAISE EXCEPTION 'اختر اللون'; END IF;
  SELECT * INTO b FROM public.products WHERE id = _base;
  IF NOT FOUND THEN RAISE EXCEPTION 'المنتج الأساسي غير موجود'; END IF;
  IF b.base_product_id IS NOT NULL THEN RAISE EXCEPTION 'اختر المنتج الأساسي (بدون لون)'; END IF;
  IF b.kind <> 'finished' THEN RAISE EXCEPTION 'القطع النصف مصنعة لا تُدهن كمنتج تام'; END IF;
  SELECT id INTO vid FROM public.products WHERE base_product_id = _base AND lower(btrim(color)) = lower(c);
  IF vid IS NULL THEN
    INSERT INTO public.products(name, kind, category_id, size, unit, branch_id, sale_price, labor_cost, overhead_cost, other_cost, active, image_url, model, color, base_product_id)
    VALUES (public.product_variant_name(b.name, b.model, c), 'finished', b.category_id, b.size, b.unit, b.branch_id, b.sale_price, 0, 0, 0, true, b.image_url, b.model, c, _base)
    ON CONFLICT DO NOTHING RETURNING id INTO vid;
    IF vid IS NULL THEN SELECT id INTO vid FROM public.products WHERE base_product_id = _base AND lower(btrim(color)) = lower(c); END IF;
  END IF;
  INSERT INTO public.product_options(kind, name)
  SELECT 'color', c WHERE NOT EXISTS (SELECT 1 FROM public.product_options WHERE kind = 'color' AND lower(btrim(name)) = lower(c));
  RETURN vid;
END $function$
;

-- function: public.production_auto_consume
CREATE OR REPLACE FUNCTION public.production_auto_consume()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE l record; changed boolean;
BEGIN
IF new.department = 'painting' THEN RETURN null; END IF;
changed:=TG_OP='INSERT';
IF TG_OP='UPDATE' THEN changed:=old.status IS DISTINCT FROM new.status OR old.qty<>new.qty OR old.product_id<>new.product_id OR old.production_path<>new.production_path OR old.source_branch_id IS DISTINCT FROM new.source_branch_id; END IF;
IF NOT changed THEN RETURN null; END IF;
FOR l IN SELECT component_id FROM public.assembly_consumption WHERE order_id=new.id UNION SELECT component_id FROM public.assembly_lines WHERE product_id=new.product_id ORDER BY component_id LOOP
PERFORM 1 FROM public.products WHERE id=l.component_id FOR UPDATE;
END LOOP;
IF new.status='completed' THEN
IF new.production_path='assembly' THEN
IF TG_OP='INSERT' OR old.status<>'completed' OR old.production_path<>'assembly' OR old.product_id<>new.product_id THEN
DELETE FROM public.assembly_consumption WHERE order_id=new.id;
INSERT INTO public.assembly_consumption(order_id,component_id,branch_id,qty) SELECT new.id,component_id,new.source_branch_id,qty*new.qty FROM public.assembly_lines WHERE product_id=new.product_id;
ELSE
UPDATE public.assembly_consumption SET qty=qty/old.qty*new.qty,branch_id=new.source_branch_id WHERE order_id=new.id;
END IF;
DELETE FROM public.production_consumption WHERE order_id=new.id AND notes='صرف تلقائي حسب مكونات المنتج';
ELSE
DELETE FROM public.assembly_consumption WHERE order_id=new.id;
DELETE FROM public.production_consumption WHERE order_id=new.id AND notes='صرف تلقائي حسب مكونات المنتج';
INSERT INTO public.production_consumption(date,order_id,material_id,qty,stage,notes)
SELECT coalesce(new.completed_at::date,current_date),new.id,b.material_id,b.qty*new.qty-coalesce((SELECT sum(c.qty) FROM public.production_consumption c WHERE c.order_id=new.id AND c.material_id=b.material_id),0),b.stage,'صرف تلقائي حسب مكونات المنتج'
FROM (SELECT material_id,sum(qty) qty,min(stage) stage FROM public.bom_lines WHERE product_id=new.product_id GROUP BY material_id) b
WHERE b.qty*new.qty-coalesce((SELECT sum(c.qty) FROM public.production_consumption c WHERE c.order_id=new.id AND c.material_id=b.material_id),0)>0;
END IF;
ELSE
DELETE FROM public.assembly_consumption WHERE order_id=new.id;
DELETE FROM public.production_consumption WHERE order_id=new.id AND notes='صرف تلقائي حسب مكونات المنتج';
END IF;
RETURN null;
END $function$
;

-- function: public.production_stage_rows
CREATE OR REPLACE FUNCTION public.production_stage_rows()
 RETURNS TABLE(product_id uuid, branch_id uuid, in_carpentry numeric, ready_for_paint numeric, in_painting numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH mv AS (
    SELECT o.product_id AS pid, o.branch_id AS bid,
      CASE WHEN o.status IN ('planned','in_progress') THEN o.qty ELSE 0 END AS c,
      CASE WHEN o.status = 'completed' THEN o.qty ELSE 0 END AS r,
      0::numeric AS p
    FROM public.production_orders o JOIN public.products pr ON pr.id = o.product_id
    WHERE o.department = 'carpentry' AND pr.kind = 'finished'
    UNION ALL
    SELECT o.product_id, o.branch_id, 0, -o.qty, CASE WHEN o.status IN ('planned','in_progress') THEN o.qty ELSE 0 END
    FROM public.production_orders o
    WHERE o.department = 'painting' AND o.status <> 'cancelled' AND o.source_product_id IS NULL
    UNION ALL
    SELECT os.product_id, os.branch_id, 0, os.qty, 0
    FROM public.product_opening_stock os JOIN public.products p ON p.id = os.product_id
    WHERE p.kind = 'finished' AND p.base_product_id IS NULL)
  SELECT mv.pid, mv.bid, sum(mv.c), sum(mv.r), sum(mv.p) FROM mv WHERE public.is_member() GROUP BY mv.pid, mv.bid
$function$
;

-- function: public.assert_paint_ready
CREATE OR REPLACE FUNCTION public.assert_paint_ready(_product uuid, _branch uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s numeric; n text; bn text;
BEGIN
  IF _product IS NULL THEN RETURN; END IF;
  SELECT coalesce(sum(r.ready_for_paint), 0) INTO s FROM public.production_stage_rows() r WHERE r.product_id = _product AND r.branch_id IS NOT DISTINCT FROM _branch;
  IF s < -0.0005 THEN
    SELECT concat_ws(' - ', name, model) INTO n FROM public.products WHERE id = _product;
    SELECT name INTO bn FROM public.branches WHERE id = _branch;
    RAISE EXCEPTION 'الرصيد الجاهز للدهان من «%» في «%» غير كافٍ (الكمية الزائدة: %). أتمّ الصنفرة لكمية أكبر أو قلّل كمية الدهان.', n, coalesce(bn, 'المخزن العام'), round(-s, 3);
  END IF;
END $function$
;

-- function: public.check_opening_paint_ready
CREATE OR REPLACE FUNCTION public.check_opening_paint_ready()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') THEN PERFORM public.assert_paint_ready(old.product_id, old.branch_id); END IF;
  RETURN NULL;
END $function$
;

-- function: public.check_paint_ready_trigger
CREATE OR REPLACE FUNCTION public.check_paint_ready_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') THEN PERFORM public.assert_paint_ready(old.product_id, old.branch_id); END IF;
  IF TG_OP IN ('INSERT','UPDATE') THEN PERFORM public.assert_paint_ready(new.product_id, new.branch_id); END IF;
  RETURN null;
END $function$
;

-- function: public.recent_activity
CREATE OR REPLACE FUNCTION public.recent_activity(_since timestamp with time zone)
 RETURNS TABLE(id bigint, table_name text, record_code text, user_email text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT a.id, a.table_name, a.record_code, a.user_email, a.created_at FROM public.audit_log a
  WHERE a.action = 'INSERT' AND a.created_at > _since AND a.user_id IS DISTINCT FROM auth.uid() AND public.is_member()
    AND public.can_read(CASE WHEN a.table_name IN ('sales_invoices','customer_receipts','sales_returns','custom_orders','service_orders','customer_appointments') THEN 'sales'
      WHEN a.table_name IN ('purchase_invoices','supplier_payments','purchase_returns') THEN 'purchases'
      WHEN a.table_name IN ('expenses','transfers','loan_entries') THEN 'finance'
      WHEN a.table_name IN ('production_orders','material_issues','production_consumption') THEN 'production'
      WHEN a.table_name IN ('worker_weeks','worker_payments','worker_drawings','worker_piece_jobs') THEN 'workers' ELSE 'none' END)
  ORDER BY a.created_at DESC LIMIT 50
$function$
;

-- function: public.reset_all_data
CREATE OR REPLACE FUNCTION public.reset_all_data(_confirm text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'تصفير البيانات متاح لمدير النظام فقط' USING ERRCODE='42501'; END IF;
IF coalesce(btrim(_confirm),'')<>'تصفير' THEN RAISE EXCEPTION 'اكتب كلمة التأكيد «تصفير» بشكل صحيح'; END IF;
TRUNCATE TABLE public.sales_material_lines,public.sales_service_lines,public.service_order_materials,public.used_items,public.service_orders,public.custom_orders,public.request_keys,public.customer_appointments,public.sales_invoice_lines,public.sales_returns,public.customer_receipts,public.sales_invoices,public.purchase_invoice_lines,public.purchase_returns,public.supplier_payments,public.purchase_invoices,public.material_issues,public.production_consumption,public.production_orders,public.product_transfers,public.product_opening_stock,public.assembly_consumption,public.assembly_lines,public.bom_lines,public.products,public.product_categories,public.product_options,public.materials,public.material_categories,public.units,public.worker_piece_jobs,public.worker_week_lines,public.worker_weeks,public.worker_drawings,public.worker_payments,public.workers,public.loan_entries,public.loan_parties,public.expenses,public.expense_types,public.transfers,public.accounts,public.customers,public.suppliers;
UPDATE public.code_counters SET last_value=0 WHERE prefix<>'BR';
INSERT INTO public.audit_log(user_id,user_email,table_name,action) VALUES(auth.uid(),(SELECT email FROM public.profiles WHERE id=auth.uid()),'ALL','RESET');
END $function$
;

-- function: public.save_custom_order
CREATE OR REPLACE FUNCTION public.save_custom_order(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE oid uuid := nullif(p->>'id','')::uuid; dep numeric := coalesce(nullif(p->>'deposit','')::numeric, 0); acc uuid := nullif(p->>'account_id','')::uuid;
  tot numeric := coalesce(nullif(p->>'total_price','')::numeric, 0); d date := coalesce(nullif(p->>'date','')::date, current_date); rid uuid; c text; n int;
BEGIN
  IF NOT public.can_write('sales') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  IF nullif(p->>'customer_id','') IS NULL THEN RAISE EXCEPTION 'اختر العميل'; END IF;
  IF coalesce(btrim(p->>'title'),'') = '' THEN RAISE EXCEPTION 'اكتب وصف الطلب'; END IF;
  IF tot < 0 OR dep < 0 THEN RAISE EXCEPTION 'المبالغ لا يمكن أن تكون سالبة'; END IF;
  IF dep > tot THEN RAISE EXCEPTION 'العربون أكبر من سعر الطلب'; END IF;
  IF dep > 0 AND acc IS NULL THEN RAISE EXCEPTION 'اختر الصندوق الذي استلم العربون'; END IF;
  IF oid IS NULL THEN
    INSERT INTO public.custom_orders(date, customer_id, branch_id, title, measurements, specs, color, total_price, delivery_date, status, notes)
    VALUES (d, (p->>'customer_id')::uuid, nullif(p->>'branch_id','')::uuid, btrim(p->>'title'), nullif(p->>'measurements',''), nullif(p->>'specs',''), nullif(btrim(coalesce(p->>'color','')),''),
      tot, nullif(p->>'delivery_date','')::date, coalesce(nullif(p->>'status',''),'new'), nullif(p->>'notes',''))
    RETURNING id, code INTO oid, c;
  ELSE
    UPDATE public.custom_orders SET date = d, customer_id = (p->>'customer_id')::uuid, branch_id = nullif(p->>'branch_id','')::uuid, title = btrim(p->>'title'),
      measurements = nullif(p->>'measurements',''), specs = nullif(p->>'specs',''), color = nullif(btrim(coalesce(p->>'color','')),''), total_price = tot,
      delivery_date = nullif(p->>'delivery_date','')::date, status = coalesce(nullif(p->>'status',''), status), notes = nullif(p->>'notes','')
    WHERE id = oid RETURNING code INTO c;
    IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود أو لا تملك صلاحية تعديله'; END IF;
  END IF;
  IF p ? 'deposit' THEN
    SELECT count(*) INTO n FROM public.customer_receipts WHERE custom_order_id = oid;
    IF n > 1 THEN RAISE EXCEPTION 'للطلب عدة سندات قبض — عدّلها من سندات قبض العملاء'; END IF;
    SELECT id INTO rid FROM public.customer_receipts WHERE custom_order_id = oid ORDER BY created_at LIMIT 1;
    IF dep > 0 THEN
      IF rid IS NULL THEN
        INSERT INTO public.customer_receipts(date, customer_id, account_id, amount, notes, custom_order_id)
        VALUES (d, (p->>'customer_id')::uuid, acc, dep, 'عربون طلب تفصيل ' || c, oid);
      ELSE
        UPDATE public.customer_receipts SET amount = dep, account_id = acc, customer_id = (p->>'customer_id')::uuid WHERE id = rid;
      END IF;
    ELSIF rid IS NOT NULL THEN
      DELETE FROM public.customer_receipts WHERE id = rid;
      GET DIAGNOSTICS n = ROW_COUNT;
      IF n = 0 THEN RAISE EXCEPTION 'إلغاء عربون مستلم يحتاج صلاحية المدير'; END IF;
    END IF;
  END IF;
  RETURN oid;
END $function$
;

-- function: public.save_product_bom
CREATE OR REPLACE FUNCTION public.save_product_bom(_product uuid, _lines jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE l jsonb;
BEGIN
  IF NOT public.can_write('production') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.products WHERE id=_product) THEN RAISE EXCEPTION 'المنتج غير موجود'; END IF;
  DELETE FROM public.bom_lines WHERE product_id=_product;
  FOR l IN SELECT * FROM jsonb_array_elements(coalesce(_lines,'[]'::jsonb)) LOOP
    IF nullif(l->>'material_id','') IS NULL THEN RAISE EXCEPTION 'اختر المادة في كل سطر'; END IF;
    IF coalesce(nullif(l->>'qty','')::numeric,0) <= 0 THEN RAISE EXCEPTION 'كمية كل مادة يجب أن تكون أكبر من صفر'; END IF;
    INSERT INTO public.bom_lines(product_id, material_id, qty, stage) VALUES (_product, (l->>'material_id')::uuid, (l->>'qty')::numeric, nullif(l->>'stage',''));
  END LOOP;
END $function$
;

-- function: public.save_product_full
CREATE OR REPLACE FUNCTION public.save_product_full(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare pid uuid:=nullif(p->>'id','')::uuid; l jsonb; n int;
BEGIN IF NOT public.can_write('production') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
if pid is not null and exists(select 1 from public.products where id=pid and base_product_id is not null) then raise exception 'هذا منتج ملوّن ناتج عن الدهان — عدّل منتجه الأساسي'; end if;
if coalesce(btrim(p->>'name'),'')='' then raise exception 'اكتب اسم الصنف / المنتج'; end if;
if coalesce(p->>'unit','')='' then raise exception 'اختر وحدة الإنتاج'; end if;
if coalesce(nullif(p->>'sale_price','')::numeric,0)<0 or coalesce(nullif(p->>'labor_cost','')::numeric,0)<0 or coalesce(nullif(p->>'overhead_cost','')::numeric,0)<0 or coalesce(nullif(p->>'other_cost','')::numeric,0)<0 then raise exception 'الأسعار والتكاليف لا يمكن أن تكون سالبة'; end if;
select count(*)-count(distinct (x->>'material_id')||'|'||coalesce(x->>'stage','')) into n from jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) x;
if n>0 then raise exception 'توجد مادة مكررة في نفس المرحلة'; end if;
for l in select * from jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) loop
if not exists(select 1 from public.materials m where m.id=nullif(l->>'material_id','')::uuid) then raise exception 'مادة غير موجودة في قائمة المكونات'; end if;
if coalesce(l->>'stage','') in ('الدهان','التشطيب','تجهيز وأساس','دهان وتلوين','تشطيب نهائي') then raise exception 'مواد المنتج الأساسي خاصة بالنجارة والتجميع والصنفرة — مواد الدهان تُصرف على أمر الدهان'; end if;
end loop;
if pid is null then
insert into public.products(name,kind,category_id,size,unit,branch_id,sale_price,labor_cost,overhead_cost,other_cost,notes,active,image_url,wood,model,shape,color)
values(btrim(p->>'name'),coalesce(nullif(p->>'kind',''),'finished'),nullif(p->>'category_id','')::uuid,nullif(p->>'size',''),p->>'unit',nullif(p->>'branch_id','')::uuid,coalesce(nullif(p->>'sale_price','')::numeric,0),coalesce(nullif(p->>'labor_cost','')::numeric,0),coalesce(nullif(p->>'overhead_cost','')::numeric,0),coalesce(nullif(p->>'other_cost','')::numeric,0),nullif(p->>'notes',''),coalesce((p->>'active')::boolean,true),nullif(p->>'image_url',''),nullif(btrim(p->>'wood'),''),nullif(btrim(p->>'model'),''),nullif(btrim(p->>'shape'),''),null) returning id into pid;
else
update public.products set name=btrim(p->>'name'),kind=coalesce(nullif(p->>'kind',''),'finished'),category_id=case when p ? 'category_id' then nullif(p->>'category_id','')::uuid else category_id end,size=nullif(p->>'size',''),unit=p->>'unit',branch_id=nullif(p->>'branch_id','')::uuid,sale_price=coalesce(nullif(p->>'sale_price','')::numeric,0),labor_cost=coalesce(nullif(p->>'labor_cost','')::numeric,0),overhead_cost=coalesce(nullif(p->>'overhead_cost','')::numeric,0),other_cost=coalesce(nullif(p->>'other_cost','')::numeric,0),notes=nullif(p->>'notes',''),active=coalesce((p->>'active')::boolean,true),image_url=case when p ? 'image_url' then nullif(p->>'image_url','') else image_url end,
  wood=case when p ? 'wood' then nullif(btrim(p->>'wood'),'') else wood end,
  model=case when p ? 'model' then nullif(btrim(p->>'model'),'') else model end,
  shape=case when p ? 'shape' then nullif(btrim(p->>'shape'),'') else shape end,
  color=null
where id=pid;
if not found then raise exception 'لا تملك صلاحية تعديل هذا المنتج'; end if;
update public.products v set name=public.product_variant_name(b.name,b.model,v.color), model=b.model, size=b.size, unit=b.unit, category_id=b.category_id, image_url=coalesce(v.image_url,b.image_url)
from public.products b where b.id=pid and v.base_product_id=pid;
end if;
perform public.save_product_bom(pid,coalesce(p->'lines','[]'::jsonb));
if p ? 'assembly_lines' then
 delete from public.assembly_lines where product_id=pid;
 for l in select * from jsonb_array_elements(p->'assembly_lines') loop
 insert into public.assembly_lines(product_id,component_id,qty) values(pid,nullif(l->>'component_id','')::uuid,(l->>'qty')::numeric);
 end loop;
end if;
return pid;
end $function$
;

-- function: public.save_product_opening
CREATE OR REPLACE FUNCTION public.save_product_opening(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE pid uuid := nullif(p->>'product_id','')::uuid; l jsonb; b uuid; q numeric;
BEGIN IF NOT public.can_write('production') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  IF pid IS NULL OR NOT EXISTS (SELECT 1 FROM public.products WHERE id = pid) THEN RAISE EXCEPTION 'المنتج غير موجود'; END IF;
  FOR l IN SELECT * FROM jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) LOOP
    b := nullif(l->>'branch_id','')::uuid; q := coalesce(nullif(l->>'qty','')::numeric, 0);
    IF q < 0 THEN RAISE EXCEPTION 'الرصيد الافتتاحي لا يمكن أن يكون سالباً'; END IF;
    DELETE FROM public.product_opening_stock WHERE product_id = pid AND branch_id IS NOT DISTINCT FROM b;
    IF q > 0 THEN INSERT INTO public.product_opening_stock(product_id, branch_id, qty) VALUES (pid, b, q); END IF;
  END LOOP;
  UPDATE public.products SET opening_qty = coalesce((SELECT sum(qty) FROM public.product_opening_stock WHERE product_id = pid), 0) WHERE id = pid;
END $function$
;

-- function: public.save_production_order
CREATE OR REPLACE FUNCTION public.save_production_order(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE oid uuid := nullif(p->>'id','')::uuid; l jsonb; dept text := coalesce(nullif(p->>'department',''), 'carpentry'); d date := coalesce(nullif(p->>'date','')::date, current_date);
BEGIN
  IF NOT public.can_write('production') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  IF dept NOT IN ('carpentry','painting') THEN RAISE EXCEPTION 'قسم الإنتاج غير معروف'; END IF;
  IF nullif(p->>'product_id','') IS NULL THEN RAISE EXCEPTION 'اختر المنتج'; END IF;
  IF coalesce(nullif(p->>'qty','')::numeric, 0) <= 0 THEN RAISE EXCEPTION 'الكمية يجب أن تكون أكبر من صفر'; END IF;
  IF oid IS NULL THEN
    INSERT INTO public.production_orders(date, product_id, qty, due_date, branch_id, status, stage, notes, production_path, source_branch_id, department, color, source_product_id)
    VALUES (d, (p->>'product_id')::uuid, (p->>'qty')::numeric, nullif(p->>'due_date','')::date, nullif(p->>'branch_id','')::uuid,
      coalesce(nullif(p->>'status',''), 'planned'), nullif(p->>'stage',''), nullif(p->>'notes',''), coalesce(nullif(p->>'production_path',''), 'direct'),
      nullif(p->>'source_branch_id','')::uuid, dept, nullif(btrim(p->>'color'),''), nullif(p->>'source_product_id','')::uuid)
    RETURNING id INTO oid;
  ELSE
    UPDATE public.production_orders SET date = d, product_id = (p->>'product_id')::uuid, qty = (p->>'qty')::numeric, due_date = nullif(p->>'due_date','')::date,
      branch_id = nullif(p->>'branch_id','')::uuid, status = coalesce(nullif(p->>'status',''), status), stage = nullif(p->>'stage',''), notes = nullif(p->>'notes',''),
      production_path = coalesce(nullif(p->>'production_path',''), 'direct'), source_branch_id = nullif(p->>'source_branch_id','')::uuid, department = dept, color = nullif(btrim(p->>'color'),''),
      source_product_id = CASE WHEN p ? 'source_product_id' THEN nullif(p->>'source_product_id','')::uuid ELSE source_product_id END
    WHERE id = oid;
    IF NOT FOUND THEN RAISE EXCEPTION 'أمر الإنتاج غير موجود أو لا تملك صلاحية تعديله'; END IF;
  END IF;
  IF p ? 'materials' THEN
    DELETE FROM public.production_consumption WHERE order_id = oid AND notes IS DISTINCT FROM 'صرف تلقائي حسب مكونات المنتج';
    FOR l IN SELECT * FROM jsonb_array_elements(p->'materials') LOOP
      IF nullif(l->>'material_id','') IS NULL THEN RAISE EXCEPTION 'اختر المادة في كل سطر'; END IF;
      IF coalesce(nullif(l->>'qty','')::numeric, 0) <= 0 THEN RAISE EXCEPTION 'كمية كل مادة يجب أن تكون أكبر من صفر'; END IF;
      INSERT INTO public.production_consumption(date, order_id, material_id, qty, stage, notes)
      VALUES (d, oid, (l->>'material_id')::uuid, (l->>'qty')::numeric, nullif(l->>'stage',''), nullif(l->>'notes',''));
    END LOOP;
  END IF;
  RETURN oid;
END $function$
;

-- function: public.save_program_settings
CREATE OR REPLACE FUNCTION public.save_program_settings(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN IF NOT public.can_write('admin') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  IF coalesce(btrim(p->>'company_name'),'') = '' THEN RAISE EXCEPTION 'اكتب اسم البرنامج / المنشأة'; END IF;
  IF length(coalesce(p->>'logo_data','')) > 400000 OR (nullif(p->>'logo_data','') IS NOT NULL AND p->>'logo_data' NOT LIKE 'data:image/png;base64,%') THEN RAISE EXCEPTION 'الشعار غير صالح'; END IF;
  INSERT INTO public.settings(id, company_name, currency, phone, address, invoice_note, logo_data)
  VALUES (1, btrim(p->>'company_name'), coalesce(nullif(p->>'currency',''),'ريال يمني'), nullif(p->>'phone',''), nullif(p->>'address',''), nullif(p->>'invoice_note',''), nullif(p->>'logo_data',''))
  ON CONFLICT (id) DO UPDATE SET company_name = excluded.company_name, currency = excluded.currency, phone = excluded.phone, address = excluded.address, invoice_note = excluded.invoice_note, logo_data = excluded.logo_data, updated_at = now();
END $function$
;

-- function: public.save_purchase_invoice
CREATE OR REPLACE FUNCTION public.save_purchase_invoice(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE v_id uuid := nullif(p->>'id','')::uuid; l jsonb; v_sub numeric := 0; q numeric; pr numeric; f numeric; v_disc numeric := coalesce(nullif(p->>'discount','')::numeric,0); v_paid numeric := coalesce(nullif(p->>'paid','')::numeric,0); v_acc uuid := nullif(p->>'account_id','')::uuid; n int := 0;
BEGIN IF NOT public.can_write('purchases') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  IF nullif(p->>'supplier_id','') IS NULL THEN RAISE EXCEPTION 'اختر المورد'; END IF;
  FOR l IN SELECT * FROM jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) LOOP
    IF nullif(l->>'material_id','') IS NULL THEN RAISE EXCEPTION 'اختر المادة في كل سطر'; END IF;
    f := coalesce(nullif(l->>'unit_factor','')::numeric, 1);
    q := coalesce(nullif(l->>'qty','')::numeric, nullif(l->>'entered_qty','')::numeric * f, 0);
    pr := coalesce(nullif(l->>'price','')::numeric, nullif(l->>'entered_price','')::numeric / nullif(f,0), 0);
    IF q <= 0 OR f <= 0 THEN RAISE EXCEPTION 'الكمية يجب أن تكون أكبر من صفر'; END IF;
    IF pr < 0 THEN RAISE EXCEPTION 'السعر لا يمكن أن يكون سالباً'; END IF;
    v_sub := v_sub + q * pr; n := n + 1;
  END LOOP;
  IF n = 0 THEN RAISE EXCEPTION 'أضف مادة واحدة على الأقل إلى الفاتورة'; END IF;
  IF v_disc < 0 OR v_disc > v_sub THEN RAISE EXCEPTION 'الخصم يجب أن يكون بين صفر وإجمالي الفاتورة'; END IF;
  IF v_paid < 0 OR v_paid > v_sub - v_disc + 0.005 THEN RAISE EXCEPTION 'المبلغ المدفوع يجب أن يكون بين صفر وصافي الفاتورة'; END IF;
  IF v_paid > 0 AND v_acc IS NULL THEN RAISE EXCEPTION 'اختر الصندوق الذي دُفع منه المبلغ'; END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.purchase_invoices(date, branch_id, supplier_id, supplier_ref, payment_type, account_id, subtotal, discount, paid, notes)
    VALUES (coalesce(nullif(p->>'date','')::date, current_date), nullif(p->>'branch_id','')::uuid, (p->>'supplier_id')::uuid, nullif(p->>'supplier_ref',''), coalesce(nullif(p->>'payment_type',''),'cash'), v_acc, v_sub, v_disc, v_paid, nullif(p->>'notes',''))
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.purchase_invoices SET date = coalesce(nullif(p->>'date','')::date, date), branch_id = nullif(p->>'branch_id','')::uuid, supplier_id = (p->>'supplier_id')::uuid, supplier_ref = nullif(p->>'supplier_ref',''),
      payment_type = coalesce(nullif(p->>'payment_type',''), payment_type), account_id = v_acc, subtotal = v_sub, discount = v_disc, paid = v_paid, notes = nullif(p->>'notes','')
    WHERE id = v_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'الفاتورة غير موجودة أو لا تملك صلاحية تعديلها'; END IF;
    DELETE FROM public.purchase_invoice_lines WHERE invoice_id = v_id;
  END IF;
  FOR l IN SELECT * FROM jsonb_array_elements(p->'lines') LOOP
    f := coalesce(nullif(l->>'unit_factor','')::numeric, 1);
    INSERT INTO public.purchase_invoice_lines(invoice_id, material_id, qty, price, entered_qty, entered_price, unit_label, unit_factor)
    VALUES (v_id, (l->>'material_id')::uuid,
      coalesce(nullif(l->>'qty','')::numeric, nullif(l->>'entered_qty','')::numeric * f),
      coalesce(nullif(l->>'price','')::numeric, nullif(l->>'entered_price','')::numeric / f),
      nullif(l->>'entered_qty','')::numeric, nullif(l->>'entered_price','')::numeric, nullif(l->>'unit_label',''), CASE WHEN l ? 'unit_factor' THEN f END);
  END LOOP;
  RETURN v_id;
END $function$
;

-- function: public.save_sales_invoice
CREATE OR REPLACE FUNCTION public.save_sales_invoice(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare v_id uuid; l jsonb; v_sub numeric := 0; v_disc numeric; v_paid numeric; v_acc uuid; v_trade numeric; v_trade_desc text; v_type text; n int := 0; u record;
BEGIN IF NOT public.can_write('sales') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  if nullif(p->>'customer_id','') is null then raise exception 'اختر العميل'; end if;
  for l in select * from jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) loop
    if nullif(l->>'product_id','') is null then raise exception 'اختر المنتج في كل سطر'; end if;
    if coalesce((l->>'qty')::numeric, 0) <= 0 then raise exception 'الكمية يجب أن تكون أكبر من صفر'; end if;
    if coalesce((l->>'price')::numeric, 0) < 0 then raise exception 'السعر لا يمكن أن يكون سالباً'; end if;
    v_sub := v_sub + (l->>'qty')::numeric * coalesce((l->>'price')::numeric, 0); n := n + 1;
  end loop;
  for l in select * from jsonb_array_elements(coalesce(p->'materials','[]'::jsonb)) loop
    if nullif(l->>'material_id','') is null then raise exception 'اختر المادة / قطعة الغيار في كل سطر'; end if;
    if coalesce((l->>'qty')::numeric, 0) <= 0 then raise exception 'كمية المادة يجب أن تكون أكبر من صفر'; end if;
    if coalesce((l->>'price')::numeric, 0) < 0 then raise exception 'سعر المادة لا يمكن أن يكون سالباً'; end if;
    v_sub := v_sub + (l->>'qty')::numeric * coalesce((l->>'price')::numeric, 0); n := n + 1;
  end loop;
  for l in select * from jsonb_array_elements(coalesce(p->'services','[]'::jsonb)) loop
    if coalesce(btrim(l->>'description'),'') = '' then raise exception 'اكتب وصف الخدمة'; end if;
    if coalesce((l->>'amount')::numeric, 0) < 0 or coalesce((l->>'cost')::numeric, 0) < 0 then raise exception 'مبلغ الخدمة لا يمكن أن يكون سالباً'; end if;
    v_sub := v_sub + coalesce((l->>'amount')::numeric, 0); n := n + 1;
  end loop;
  if n = 0 then raise exception 'أضف منتجاً أو مادة أو خدمة واحدة على الأقل إلى الفاتورة'; end if;
  v_disc := coalesce(nullif(p->>'discount','')::numeric, 0);
  v_paid := coalesce(nullif(p->>'paid','')::numeric, 0);
  v_acc := nullif(p->>'account_id','')::uuid;
  v_trade := coalesce(nullif(p->>'trade_in_amount','')::numeric, 0);
  v_trade_desc := nullif(btrim(coalesce(p->>'trade_in_description','')), '');
  v_type := coalesce(nullif(p->>'sale_type',''), 'ready');
  if v_disc < 0 or v_disc > v_sub then raise exception 'الخصم يجب أن يكون بين صفر وإجمالي الفاتورة'; end if;
  if v_paid < 0 then raise exception 'المبلغ الواصل لا يمكن أن يكون سالباً'; end if;
  if v_trade < 0 then raise exception 'قيمة القطعة المستبدلة لا يمكن أن تكون سالبة'; end if;
  if v_trade > 0 and v_trade_desc is null then raise exception 'اكتب وصف القطعة القديمة المستلمة من العميل (الاستبدال)'; end if;
  if v_trade > v_sub - v_disc then raise exception 'قيمة القطعة المستبدلة أكبر من صافي الفاتورة'; end if;
  if v_paid + v_trade > v_sub - v_disc then raise exception 'المبلغ الواصل مع قيمة القطعة المستبدلة أكبر من صافي الفاتورة (المطلوب من العميل: %)', round(v_sub - v_disc - v_trade, 2); end if;
  if v_paid > 0 and v_acc is null then raise exception 'اختر الصندوق أو الحافظة لاستلام المبلغ الواصل'; end if;
  if nullif(p->>'id','') is null then
    insert into public.sales_invoices (date, branch_id, customer_id, sale_type, delivery_date, account_id, subtotal, discount, paid, status, notes, trade_in_amount, trade_in_description)
    values (coalesce(nullif(p->>'date','')::date, current_date), nullif(p->>'branch_id','')::uuid, (p->>'customer_id')::uuid,
      v_type, nullif(p->>'delivery_date','')::date, v_acc, v_sub, v_disc, v_paid,
      coalesce(nullif(p->>'status',''), case when v_type = 'order_deposit' then 'pending' else 'delivered' end),
      nullif(p->>'notes',''), v_trade, v_trade_desc)
    returning id into v_id;
  else
    v_id := (p->>'id')::uuid;
    delete from public.sales_invoice_lines where invoice_id = v_id;
    delete from public.sales_material_lines where invoice_id = v_id;
    delete from public.sales_service_lines where invoice_id = v_id;
    update public.sales_invoices set
      date = coalesce(nullif(p->>'date','')::date, date), branch_id = nullif(p->>'branch_id','')::uuid, customer_id = (p->>'customer_id')::uuid,
      sale_type = coalesce(nullif(p->>'sale_type',''), sale_type), delivery_date = nullif(p->>'delivery_date','')::date,
      account_id = v_acc, subtotal = v_sub, discount = v_disc, paid = v_paid,
      status = coalesce(nullif(p->>'status',''), status), notes = nullif(p->>'notes',''),
      trade_in_amount = v_trade, trade_in_description = v_trade_desc
    where id = v_id;
    if not found then raise exception 'الفاتورة غير موجودة أو لا تملك صلاحية تعديلها'; end if;
  end if;
  for l in select * from jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) loop
    insert into public.sales_invoice_lines (invoice_id, product_id, description, qty, price, source_branch_id)
    values (v_id, (l->>'product_id')::uuid, nullif(l->>'description',''), (l->>'qty')::numeric, coalesce((l->>'price')::numeric, 0), nullif(l->>'source_branch_id','')::uuid);
  end loop;
  for l in select * from jsonb_array_elements(coalesce(p->'materials','[]'::jsonb)) loop
    insert into public.sales_material_lines (invoice_id, material_id, qty, price, unit_cost)
    select v_id, m.id, (l->>'qty')::numeric, coalesce((l->>'price')::numeric, 0), m.unit_cost / nullif(m.conversion_factor, 0)
    from public.materials m where m.id = (l->>'material_id')::uuid;
    if not found then raise exception 'مادة غير موجودة في الفاتورة'; end if;
  end loop;
  for l in select * from jsonb_array_elements(coalesce(p->'services','[]'::jsonb)) loop
    insert into public.sales_service_lines (invoice_id, description, amount, cost, service_order_id)
    values (v_id, btrim(l->>'description'), coalesce((l->>'amount')::numeric, 0), coalesce((l->>'cost')::numeric, 0), nullif(l->>'service_order_id','')::uuid);
  end loop;
  if v_trade > 0 then
    insert into public.used_items (date, customer_id, invoice_id, description, agreed_price, branch_id, notes)
    values (coalesce(nullif(p->>'date','')::date, current_date), (p->>'customer_id')::uuid, v_id, v_trade_desc, v_trade, nullif(p->>'branch_id','')::uuid, 'مستلمة كاستبدال في فاتورة بيع')
    on conflict (invoice_id) do update set date = excluded.date, customer_id = excluded.customer_id, description = excluded.description, agreed_price = excluded.agreed_price;
  else
    select id, status into u from public.used_items where invoice_id = v_id;
    if found then
      if u.status not in ('in_stock') then raise exception 'القطعة المستبدلة دخلت التجديد أو بيعت — لا يمكن إلغاء الاستبدال من الفاتورة'; end if;
      delete from public.used_items where id = u.id;
    end if;
  end if;
  return v_id;
end $function$
;

-- function: public.issue_service_invoice
CREATE OR REPLACE FUNCTION public.issue_service_invoice(_order uuid, _account uuid, _paid numeric)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE o record; mc numeric; inv uuid;
BEGIN
  IF NOT public.can_write('sales') THEN RAISE EXCEPTION 'إصدار فاتورة الخدمة يحتاج صلاحية المبيعات' USING ERRCODE = '42501'; END IF;
  SELECT * INTO o FROM public.service_orders WHERE id = _order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'أمر الصيانة غير موجود'; END IF;
  IF o.status = 'cancelled' THEN RAISE EXCEPTION 'الأمر ملغى'; END IF;
  IF o.invoice_id IS NOT NULL THEN RAISE EXCEPTION 'صدرت فاتورة خدمة لهذا الأمر مسبقاً'; END IF;
  IF o.price <= 0 THEN RAISE EXCEPTION 'حدد سعر الخدمة المتفق عليه مع العميل أولاً'; END IF;
  SELECT coalesce(sum(qty * unit_cost), 0) INTO mc FROM public.service_order_materials WHERE order_id = _order;
  inv := public.save_sales_invoice(jsonb_build_object(
    'date', current_date, 'customer_id', o.customer_id, 'branch_id', o.branch_id, 'sale_type', 'service', 'status', 'delivered',
    'account_id', _account, 'paid', coalesce(_paid, 0), 'notes', 'فاتورة خدمة لأمر ' || o.code, 'lines', '[]'::jsonb,
    'services', jsonb_build_array(jsonb_build_object('description', o.item_description || coalesce(' — ' || o.work_description, ''), 'amount', o.price, 'cost', mc + o.labor_cost, 'service_order_id', o.id))));
  UPDATE public.service_orders SET invoice_id = inv WHERE id = _order;
  RETURN inv;
END $function$
;

-- function: public.save_service_order
CREATE OR REPLACE FUNCTION public.save_service_order(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE oid uuid := nullif(p->>'id','')::uuid; l jsonb;
BEGIN
  IF NOT (public.can_write('sales') OR public.can_write('production')) THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  IF nullif(p->>'customer_id','') IS NULL THEN RAISE EXCEPTION 'اختر العميل'; END IF;
  IF coalesce(btrim(p->>'item_description'),'') = '' THEN RAISE EXCEPTION 'اكتب وصف القطعة المستلمة من العميل'; END IF;
  IF coalesce(nullif(p->>'price','')::numeric,0) < 0 OR coalesce(nullif(p->>'labor_cost','')::numeric,0) < 0 THEN RAISE EXCEPTION 'المبالغ لا يمكن أن تكون سالبة'; END IF;
  IF oid IS NULL THEN
    INSERT INTO public.service_orders(date, customer_id, branch_id, kind, item_description, work_description, price, labor_cost, status, delivery_date, notes)
    VALUES (coalesce(nullif(p->>'date','')::date, current_date), (p->>'customer_id')::uuid, nullif(p->>'branch_id','')::uuid, coalesce(nullif(p->>'kind',''),'renovation'),
      btrim(p->>'item_description'), nullif(btrim(coalesce(p->>'work_description','')),''), coalesce(nullif(p->>'price','')::numeric,0), coalesce(nullif(p->>'labor_cost','')::numeric,0),
      coalesce(nullif(p->>'status',''),'received'), nullif(p->>'delivery_date','')::date, nullif(p->>'notes',''))
    RETURNING id INTO oid;
  ELSE
    UPDATE public.service_orders SET date = coalesce(nullif(p->>'date','')::date, date), customer_id = (p->>'customer_id')::uuid, branch_id = nullif(p->>'branch_id','')::uuid,
      kind = coalesce(nullif(p->>'kind',''), kind), item_description = btrim(p->>'item_description'), work_description = nullif(btrim(coalesce(p->>'work_description','')),''),
      price = coalesce(nullif(p->>'price','')::numeric,0), labor_cost = coalesce(nullif(p->>'labor_cost','')::numeric,0), status = coalesce(nullif(p->>'status',''), status),
      delivery_date = nullif(p->>'delivery_date','')::date, notes = nullif(p->>'notes','')
    WHERE id = oid;
    IF NOT FOUND THEN RAISE EXCEPTION 'أمر الصيانة غير موجود أو لا تملك صلاحية تعديله'; END IF;
  END IF;
  IF p ? 'materials' THEN
    DELETE FROM public.service_order_materials WHERE order_id = oid;
    FOR l IN SELECT * FROM jsonb_array_elements(p->'materials') LOOP
      IF nullif(l->>'material_id','') IS NULL THEN RAISE EXCEPTION 'اختر المادة في كل سطر'; END IF;
      IF coalesce(nullif(l->>'qty','')::numeric,0) <= 0 THEN RAISE EXCEPTION 'كمية كل مادة يجب أن تكون أكبر من صفر'; END IF;
      INSERT INTO public.service_order_materials(order_id, material_id, qty, unit_cost)
      SELECT oid, m.id, (l->>'qty')::numeric, m.unit_cost / nullif(m.conversion_factor, 0) FROM public.materials m WHERE m.id = (l->>'material_id')::uuid;
      IF NOT FOUND THEN RAISE EXCEPTION 'مادة غير موجودة'; END IF;
    END LOOP;
  END IF;
  RETURN oid;
END $function$
;

-- function: public.save_worker_week
CREATE OR REPLACE FUNCTION public.save_worker_week(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE v_id uuid := nullif(p->>'id','')::uuid; l jsonb; draw numeric := 0; n int;
BEGIN IF NOT public.can_write('workers') THEN RAISE EXCEPTION 'غير مصرح بتنفيذ هذه العملية' USING ERRCODE = '42501'; END IF;
  IF nullif(p->>'week_start','') IS NULL OR nullif(p->>'week_end','') IS NULL THEN RAISE EXCEPTION 'حدد بداية ونهاية الأسبوع'; END IF;
  IF (p->>'week_end')::date < (p->>'week_start')::date THEN RAISE EXCEPTION 'نهاية الأسبوع قبل بدايته'; END IF;
  SELECT count(*) - count(DISTINCT x->>'worker_id') INTO n FROM jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) x;
  IF n > 0 THEN RAISE EXCEPTION 'العامل مكرر في نفس الأسبوع'; END IF;
  IF jsonb_array_length(coalesce(p->'lines','[]'::jsonb)) = 0 THEN RAISE EXCEPTION 'أضف عاملاً واحداً على الأقل'; END IF;
  FOR l IN SELECT * FROM jsonb_array_elements(p->'lines') LOOP
    IF nullif(l->>'worker_id','') IS NULL THEN RAISE EXCEPTION 'اختر العامل في كل سطر'; END IF;
    IF coalesce((l->>'days')::numeric,0) < 0 OR coalesce((l->>'daily_wage')::numeric,0) < 0 OR coalesce((l->>'bonus')::numeric,0) < 0 OR coalesce((l->>'deduction')::numeric,0) < 0 OR coalesce((l->>'drawing')::numeric,0) < 0 THEN RAISE EXCEPTION 'القيم لا يمكن أن تكون سالبة'; END IF;
    draw := draw + coalesce((l->>'drawing')::numeric,0);
  END LOOP;
  IF draw > 0 AND nullif(p->>'account_id','') IS NULL THEN RAISE EXCEPTION 'اختر الصندوق الذي صُرفت منه السحبيات'; END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.worker_weeks(week_start, week_end, account_id, notes) VALUES ((p->>'week_start')::date, (p->>'week_end')::date, nullif(p->>'account_id','')::uuid, nullif(p->>'notes','')) RETURNING id INTO v_id;
  ELSE
    UPDATE public.worker_weeks SET week_start = (p->>'week_start')::date, week_end = (p->>'week_end')::date, account_id = nullif(p->>'account_id','')::uuid, notes = nullif(p->>'notes','') WHERE id = v_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'الأسبوع غير موجود أو لا تملك صلاحية تعديله'; END IF;
    DELETE FROM public.worker_week_lines WHERE week_id = v_id;
  END IF;
  FOR l IN SELECT * FROM jsonb_array_elements(p->'lines') LOOP
    INSERT INTO public.worker_week_lines(week_id, worker_id, days, daily_wage, bonus, deduction, drawing)
    VALUES (v_id, (l->>'worker_id')::uuid, coalesce((l->>'days')::numeric,0), coalesce((l->>'daily_wage')::numeric,0), coalesce((l->>'bonus')::numeric,0), coalesce((l->>'deduction')::numeric,0), coalesce((l->>'drawing')::numeric,0));
  END LOOP;
  RETURN v_id;
END $function$
;

-- function: public.tg_audit
CREATE OR REPLACE FUNCTION public.tg_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r jsonb := to_jsonb(COALESCE(NEW, OLD));
BEGIN
  INSERT INTO public.audit_log(action, table_name, record_id, record_code, user_id, user_email)
  VALUES (TG_OP, TG_TABLE_NAME, NULLIF(r->>'id','')::uuid, r->>'code', auth.uid(), auth.jwt()->>'email');
  RETURN NULL;
END $function$
;

-- function: public.tg_line_totals
CREATE OR REPLACE FUNCTION public.tg_line_totals()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_TABLE_NAME IN ('sales_invoice_lines','purchase_invoice_lines') THEN NEW.line_total := NEW.qty * NEW.price;
  ELSIF TG_TABLE_NAME IN ('sales_invoices','purchase_invoices') THEN NEW.total := COALESCE(NEW.subtotal,0) - COALESCE(NEW.discount,0);
  ELSIF TG_TABLE_NAME IN ('sales_returns','purchase_returns') THEN NEW.amount := NEW.qty * NEW.price;
  ELSIF TG_TABLE_NAME = 'worker_week_lines' THEN NEW.wage := NEW.days * NEW.daily_wage + NEW.bonus - NEW.deduction;
  END IF;
  RETURN NEW;
END $function$
;

-- function: public.tg_set_code
CREATE OR REPLACE FUNCTION public.tg_set_code()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n int;
BEGIN
  IF NEW.code IS NULL OR btrim(NEW.code) = '' THEN
    INSERT INTO public.code_counters(prefix, last_value) VALUES (TG_ARGV[0], 1)
    ON CONFLICT (prefix) DO UPDATE SET last_value = code_counters.last_value + 1 RETURNING last_value INTO n;
    NEW.code := TG_ARGV[0] || '-' || lpad(n::text, 4, '0');
  END IF;
  RETURN NEW;
END $function$
;

-- function: public.tg_touch
CREATE OR REPLACE FUNCTION public.tg_touch()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN NEW.updated_at := now(); RETURN NEW; END $function$
;

-- function: public.touch_updated_at
CREATE OR REPLACE FUNCTION public.touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ BEGIN NEW.updated_at := now(); RETURN NEW; END $function$
;

-- function: public.validate_finished_sale
CREATE OR REPLACE FUNCTION public.validate_finished_sale()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
IF NOT EXISTS(SELECT 1 FROM public.products WHERE id=new.product_id AND kind='finished') THEN RAISE EXCEPTION 'القطع النصف مصنعة لا تباع في فواتير المنتجات الجاهزة'; END IF;
IF EXISTS(SELECT 1 FROM public.products WHERE id=new.product_id AND base_product_id IS NULL) THEN RAISE EXCEPTION 'المنتج الأساسي بدون لون لا يُباع — اختر المنتج التام باللون (الصنف - الموديل - اللون)'; END IF;
RETURN new;
END $function$
;

-- function: public.validate_product_kind_usage
CREATE OR REPLACE FUNCTION public.validate_product_kind_usage()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
IF new.base_product_id IS DISTINCT FROM old.base_product_id THEN RAISE EXCEPTION 'لا يمكن تغيير ارتباط المنتج الملوّن بمنتجه الأساسي'; END IF;
IF new.base_product_id IS NOT NULL AND new.kind <> 'finished' THEN RAISE EXCEPTION 'المنتج الملوّن يبقى منتجاً تاماً'; END IF;
IF new.kind IS DISTINCT FROM old.kind AND (EXISTS(SELECT 1 FROM public.assembly_lines WHERE product_id=new.id OR component_id=new.id) OR EXISTS(SELECT 1 FROM public.assembly_consumption WHERE component_id=new.id) OR EXISTS(SELECT 1 FROM public.sales_invoice_lines WHERE product_id=new.id) OR EXISTS(SELECT 1 FROM public.production_orders WHERE product_id=new.id) OR EXISTS(SELECT 1 FROM public.products WHERE base_product_id=new.id)) THEN RAISE EXCEPTION 'لا يمكن تغيير نوع منتج مرتبط بأوامر إنتاج أو مبيعات أو تجميع أو ألوان'; END IF;
RETURN new;
END $function$
;

-- function: public.validate_production_path
CREATE OR REPLACE FUNCTION public.validate_production_path()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE pr record; src record;
BEGIN
IF TG_OP = 'UPDATE' AND old.department IS DISTINCT FROM new.department THEN
  RAISE EXCEPTION 'لا يمكن نقل أمر الإنتاج بين قسم النجارة وقسم الدهان — أنشئ أمراً جديداً';
END IF;
SELECT id, kind, active, base_product_id INTO pr FROM public.products WHERE id = new.product_id;
IF new.department = 'painting' THEN
  IF pr.id IS NULL OR pr.kind <> 'finished' OR pr.base_product_id IS NOT NULL THEN
    RAISE EXCEPTION 'أمر الدهان يكون على منتج أساسي (بدون لون) أتمّ مرحلة الصنفرة';
  END IF;
  new.color := nullif(btrim(new.color), '');
  IF new.color IS NULL THEN RAISE EXCEPTION 'حدد لون دفعة الدهان'; END IF;
  IF new.source_product_id IS NOT NULL THEN
    SELECT id, base_product_id, color, name INTO src FROM public.products WHERE id = new.source_product_id;
    IF src.id IS NULL OR src.base_product_id IS DISTINCT FROM new.product_id THEN
      RAISE EXCEPTION 'إعادة التشطيب تكون لمنتج ملوّن من نفس المنتج الأساسي';
    END IF;
    IF lower(btrim(coalesce(src.color, ''))) = lower(new.color) THEN
      RAISE EXCEPTION 'اللون الجديد مطابق للون الحالي «%» — اختر لوناً مختلفاً', src.color;
    END IF;
  END IF;
  new.production_path := 'direct';
  new.source_branch_id := NULL;
  IF new.stage IS NOT NULL AND new.stage NOT IN ('تجهيز وأساس','دهان وتلوين','تشطيب نهائي') THEN new.stage := NULL; END IF;
  IF new.status = 'completed' AND (TG_OP = 'INSERT' OR new.output_product_id IS NULL OR old.color IS DISTINCT FROM new.color OR old.product_id IS DISTINCT FROM new.product_id) THEN
    new.output_product_id := public.ensure_product_variant(new.product_id, new.color);
  END IF;
  RETURN new;
END IF;
IF new.source_product_id IS NOT NULL THEN RAISE EXCEPTION 'إعادة التشطيب تتم من قسم الدهان فقط'; END IF;
IF pr.base_product_id IS NOT NULL THEN
  RAISE EXCEPTION 'أمر النجارة يكون على المنتج الأساسي (بدون لون) — اللون يُحدد لاحقاً في أمر الدهان';
END IF;
new.color := NULL;
new.output_product_id := NULL;
IF new.stage IS NOT NULL AND new.stage NOT IN ('نجارة وتقطيع','تجميع','صنفرة') THEN new.stage := NULL; END IF;
IF new.production_path = 'assembly' THEN
  IF NOT EXISTS(SELECT 1 FROM public.products WHERE id = new.product_id AND kind = 'finished' AND active) THEN RAISE EXCEPTION 'أمر التجميع يحتاج منتجاً تام الصنع نشطاً'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.assembly_lines WHERE product_id = new.product_id) THEN RAISE EXCEPTION 'عرّف القطع النصف مصنعة في مكونات المنتج أولاً'; END IF;
  IF EXISTS(SELECT 1 FROM public.production_consumption WHERE order_id = new.id AND notes IS DISTINCT FROM 'صرف تلقائي حسب مكونات المنتج') THEN RAISE EXCEPTION 'أمر التجميع لا يقبل استهلاك مواد أولية يدوياً'; END IF;
END IF;
RETURN new;
END $function$
;

-- view: public.account_movements_base
create or replace view public.account_movements_base as
 SELECT s.account_id,
    s.date,
    'فاتورة بيع '::text || s.code AS description,
    s.paid AS amount_in,
    0::numeric AS amount_out,
    'sales_invoice'::text AS source,
    s.id AS source_id,
    s.created_at
   FROM sales_invoices s
  WHERE s.account_id IS NOT NULL AND s.paid > 0::numeric AND s.status <> 'cancelled'::text
UNION ALL
 SELECT r.account_id,
    r.date,
    'سند قبض '::text || r.code AS description,
    r.amount AS amount_in,
    0 AS amount_out,
    'customer_receipt'::text AS source,
    r.id AS source_id,
    r.created_at
   FROM customer_receipts r
UNION ALL
 SELECT r.refund_account_id AS account_id,
    r.date,
    'مرتجع مبيعات '::text || r.code AS description,
    0 AS amount_in,
    r.refund_amount AS amount_out,
    'sales_return'::text AS source,
    r.id AS source_id,
    r.created_at
   FROM sales_returns r
  WHERE r.refund_account_id IS NOT NULL AND r.refund_amount > 0::numeric
UNION ALL
 SELECT pi.account_id,
    pi.date,
    'فاتورة شراء '::text || pi.code AS description,
    0 AS amount_in,
    pi.paid AS amount_out,
    'purchase_invoice'::text AS source,
    pi.id AS source_id,
    pi.created_at
   FROM purchase_invoices pi
  WHERE pi.account_id IS NOT NULL AND pi.paid > 0::numeric
UNION ALL
 SELECT r.refund_account_id AS account_id,
    r.date,
    'مرتجع مشتريات '::text || r.code AS description,
    r.refund_amount AS amount_in,
    0 AS amount_out,
    'purchase_return'::text AS source,
    r.id AS source_id,
    r.created_at
   FROM purchase_returns r
  WHERE r.refund_account_id IS NOT NULL AND r.refund_amount > 0::numeric
UNION ALL
 SELECT p.account_id,
    p.date,
    'سند صرف مورد '::text || p.code AS description,
    0 AS amount_in,
    p.amount AS amount_out,
    'supplier_payment'::text AS source,
    p.id AS source_id,
    p.created_at
   FROM supplier_payments p
UNION ALL
 SELECT t.from_account_id AS account_id,
    t.date,
    'تحويل صادر '::text || t.code AS description,
    0 AS amount_in,
    t.amount AS amount_out,
    'transfer_out'::text AS source,
    t.id AS source_id,
    t.created_at
   FROM transfers t
UNION ALL
 SELECT t.to_account_id AS account_id,
    t.date,
    'تحويل وارد '::text || t.code AS description,
    t.amount AS amount_in,
    0 AS amount_out,
    'transfer_in'::text AS source,
    t.id AS source_id,
    t.created_at
   FROM transfers t
UNION ALL
 SELECT e.account_id,
    e.date,
    'مصروف '::text || e.code AS description,
    0 AS amount_in,
    e.amount AS amount_out,
    'expense'::text AS source,
    e.id AS source_id,
    e.created_at
   FROM expenses e
UNION ALL
 SELECT d.account_id,
    d.date,
    'سحب عامل '::text || d.code AS description,
    0 AS amount_in,
    d.amount AS amount_out,
    'worker_drawing'::text AS source,
    d.id AS source_id,
    d.created_at
   FROM worker_drawings d
UNION ALL
 SELECT p.account_id,
    p.date,
    'سداد أجور '::text || p.code AS description,
    0 AS amount_in,
    p.amount AS amount_out,
    'worker_payment'::text AS source,
    p.id AS source_id,
    p.created_at
   FROM worker_payments p
UNION ALL
 SELECT w.account_id,
    w.week_end AS date,
    'سحبيات أسبوع '::text || w.code AS description,
    0 AS amount_in,
    sum(l.drawing) AS amount_out,
    'worker_week'::text AS source,
    w.id AS source_id,
    w.created_at
   FROM worker_weeks w
     JOIN worker_week_lines l ON l.week_id = w.id
  WHERE w.account_id IS NOT NULL
  GROUP BY w.id
 HAVING sum(l.drawing) > 0::numeric
UNION ALL
 SELECT e.account_id,
    e.date,
        CASE
            WHEN e.kind = 'give'::text THEN 'صرف سلفة '::text
            ELSE 'سداد سلفة '::text
        END || e.code AS description,
        CASE
            WHEN e.kind = 'repay'::text THEN e.amount
            ELSE 0::numeric
        END AS amount_in,
        CASE
            WHEN e.kind = 'give'::text THEN e.amount
            ELSE 0::numeric
        END AS amount_out,
    'loan_'::text || e.kind AS source,
    e.id AS source_id,
    e.created_at
   FROM loan_entries e
;

-- function: public.account_balance_rows
CREATE OR REPLACE FUNCTION public.account_balance_rows()
 RETURNS TABLE(id uuid, code text, name text, kind text, holder text, branch_id uuid, active boolean, notes text, opening_balance numeric, total_in numeric, total_out numeric, balance numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT a.id, a.code, a.name, a.kind, a.holder, a.branch_id, a.active, a.notes, a.opening_balance,
    CASE WHEN public.can_read('finance') THEN coalesce(m.i,0) END, CASE WHEN public.can_read('finance') THEN coalesce(m.o,0) END,
    CASE WHEN public.can_read('finance') THEN a.opening_balance + coalesce(m.i,0) - coalesce(m.o,0) END
  FROM public.accounts a LEFT JOIN (SELECT account_id, sum(amount_in) i, sum(amount_out) o FROM public.account_movements_base GROUP BY account_id) m ON m.account_id = a.id
  WHERE public.is_member()
$function$
;

-- function: public.account_movement_rows
CREATE OR REPLACE FUNCTION public.account_movement_rows()
 RETURNS SETOF account_movements_base
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT * FROM public.account_movements_base WHERE public.can_read('finance') $function$
;

-- function: public.assert_account_balance
CREATE OR REPLACE FUNCTION public.assert_account_balance(_account uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE b numeric; n text;
BEGIN
  IF _account IS NULL THEN RETURN; END IF;
  SELECT a.opening_balance + coalesce((SELECT sum(amount_in - amount_out) FROM public.account_movements_base WHERE account_id = a.id),0), a.name INTO b, n FROM public.accounts a WHERE a.id = _account;
  IF b < -0.005 THEN RAISE EXCEPTION 'رصيد «%» غير كافٍ لهذه العملية (العجز: %)', n, round(-b,2); END IF;
END $function$
;

-- function: public.check_account_trigger
CREATE OR REPLACE FUNCTION public.check_account_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r jsonb; c text;
BEGIN
  FOREACH r IN ARRAY ARRAY[CASE WHEN TG_OP<>'INSERT' THEN to_jsonb(OLD) END, CASE WHEN TG_OP<>'DELETE' THEN to_jsonb(NEW) END] LOOP
    CONTINUE WHEN r IS NULL;
    FOREACH c IN ARRAY TG_ARGV LOOP
      PERFORM public.assert_account_balance(nullif(r->>c,'')::uuid);
    END LOOP;
  END LOOP;
  RETURN NULL;
END $function$
;

-- function: public.check_week_account_trigger
CREATE OR REPLACE FUNCTION public.check_week_account_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE a uuid;
BEGIN
  SELECT account_id INTO a FROM public.worker_weeks WHERE id = coalesce(NEW.week_id, OLD.week_id);
  PERFORM public.assert_account_balance(a);
  RETURN NULL;
END $function$
;

-- view: public.v_account_balances
create or replace view public.v_account_balances as
 SELECT id,
    code,
    name,
    kind,
    holder,
    branch_id,
    active,
    notes,
    opening_balance,
    total_in,
    total_out,
    balance
   FROM account_balance_rows() account_balance_rows(id, code, name, kind, holder, branch_id, active, notes, opening_balance, total_in, total_out, balance)
;

-- view: public.v_account_movements
create or replace view public.v_account_movements as
 SELECT account_id,
    date,
    description,
    amount_in,
    amount_out,
    source,
    source_id,
    created_at
   FROM account_movement_rows() account_movement_rows(account_id, date, description, amount_in, amount_out, source, source_id, created_at)
;

-- view: public.v_consumption
create or replace view public.v_consumption as
 SELECT c.id,
    c.code,
    c.date,
    c.order_id,
    c.material_id,
    c.qty,
    c.stage,
    c.notes,
    c.created_by,
    c.created_at,
    c.updated_at,
    m.name AS material_name,
    m.unit_cost,
    m.conversion_factor,
    c.qty / m.conversion_factor * m.unit_cost AS cost,
    o.code AS order_code,
    o.product_id,
    pr.name AS product_name,
    o.department,
    o.color
   FROM production_consumption c
     JOIN materials m ON m.id = c.material_id
     JOIN production_orders o ON o.id = c.order_id
     JOIN products pr ON pr.id = o.product_id
;

-- view: public.v_custom_orders
create or replace view public.v_custom_orders as
 SELECT o.id,
    o.code,
    o.customer_id,
    o.product_id,
    o.branch_id,
    o.date,
    o.delivery_date,
    o.title,
    o.specs,
    o.color,
    o.qty,
    o.agreed_price,
    o.deposit_amount,
    o.deposit_account_id,
    o.production_order_id,
    o.invoice_id,
    o.status,
    o.notes,
    o.created_by,
    o.created_at,
    o.updated_at,
    o.measurements,
    o.total_price,
    c.name AS customer_name,
    c.phone AS customer_phone,
    b.name AS branch_name,
    COALESCE(r.amount, 0::numeric) AS deposit,
    r.account_id AS deposit_account_id_r,
    GREATEST(o.total_price - COALESCE(r.amount, 0::numeric), 0::numeric) AS remaining
   FROM custom_orders o
     JOIN customers c ON c.id = o.customer_id
     LEFT JOIN branches b ON b.id = o.branch_id
     LEFT JOIN ( SELECT customer_receipts.custom_order_id,
            sum(customer_receipts.amount) AS amount,
            (array_agg(customer_receipts.account_id ORDER BY customer_receipts.created_at))[1] AS account_id
           FROM customer_receipts
          WHERE customer_receipts.custom_order_id IS NOT NULL
          GROUP BY customer_receipts.custom_order_id) r ON r.custom_order_id = o.id
;

-- view: public.v_customer_ledger
create or replace view public.v_customer_ledger as
 SELECT s.customer_id,
    s.date,
    'فاتورة بيع '::text || s.code AS description,
    s.total AS charge,
    0::numeric AS payment,
    'sales_invoice'::text AS source,
    s.id AS source_id,
    s.created_at
   FROM sales_invoices s
  WHERE s.status <> 'cancelled'::text
UNION ALL
 SELECT s.customer_id,
    s.date,
    'واصل فاتورة '::text || s.code AS description,
    0 AS charge,
    s.paid AS payment,
    'sales_paid'::text AS source,
    s.id AS source_id,
    s.created_at
   FROM sales_invoices s
  WHERE s.status <> 'cancelled'::text AND s.paid > 0::numeric
UNION ALL
 SELECT s.customer_id,
    s.date,
    'قطعة مستبدلة (مقايضة) فاتورة '::text || s.code AS description,
    0 AS charge,
    s.trade_in_amount AS payment,
    'sales_trade_in'::text AS source,
    s.id AS source_id,
    s.created_at
   FROM sales_invoices s
  WHERE s.status <> 'cancelled'::text AND s.trade_in_amount > 0::numeric
UNION ALL
 SELECT r.customer_id,
    r.date,
    'سند قبض '::text || r.code AS description,
    0 AS charge,
    r.amount AS payment,
    'customer_receipt'::text AS source,
    r.id AS source_id,
    r.created_at
   FROM customer_receipts r
UNION ALL
 SELECT r.customer_id,
    r.date,
    'مرتجع مبيعات '::text || r.code AS description,
    0 AS charge,
    r.amount AS payment,
    'sales_return'::text AS source,
    r.id AS source_id,
    r.created_at
   FROM sales_returns r
UNION ALL
 SELECT r.customer_id,
    r.date,
    'استرداد نقدي '::text || r.code AS description,
    r.refund_amount AS charge,
    0 AS payment,
    'sales_refund'::text AS source,
    r.id AS source_id,
    r.created_at
   FROM sales_returns r
  WHERE r.refund_amount > 0::numeric
;

-- view: public.v_customer_balances
create or replace view public.v_customer_balances as
 SELECT c.id,
    c.code,
    c.name,
    c.phone,
    c.branch_id,
    c.active,
    c.opening_balance,
    COALESCE(inv.total, 0::numeric) AS total_sales,
    COALESCE(inv.n, 0::bigint) AS invoices_count,
    COALESCE(l.charge, 0::numeric) AS total_charges,
    COALESCE(l.payment, 0::numeric) AS total_payments,
    c.opening_balance + COALESCE(l.charge, 0::numeric) - COALESCE(l.payment, 0::numeric) AS balance
   FROM customers c
     LEFT JOIN ( SELECT v_customer_ledger.customer_id,
            sum(v_customer_ledger.charge) AS charge,
            sum(v_customer_ledger.payment) AS payment
           FROM v_customer_ledger
          GROUP BY v_customer_ledger.customer_id) l ON l.customer_id = c.id
     LEFT JOIN ( SELECT sales_invoices.customer_id,
            sum(sales_invoices.total) AS total,
            count(*) AS n
           FROM sales_invoices
          WHERE sales_invoices.status <> 'cancelled'::text
          GROUP BY sales_invoices.customer_id) inv ON inv.customer_id = c.id
;

-- view: public.v_loan_balances
create or replace view public.v_loan_balances as
 SELECT p.id,
    p.code,
    p.name,
    p.phone,
    p.notes,
    p.active,
    p.opening_balance,
    COALESCE(e.given, 0::numeric) AS total_given,
    COALESCE(e.repaid, 0::numeric) AS total_repaid,
    p.opening_balance + COALESCE(e.given, 0::numeric) - COALESCE(e.repaid, 0::numeric) AS balance
   FROM loan_parties p
     LEFT JOIN ( SELECT loan_entries.party_id,
            sum(loan_entries.amount) FILTER (WHERE loan_entries.kind = 'give'::text) AS given,
            sum(loan_entries.amount) FILTER (WHERE loan_entries.kind = 'repay'::text) AS repaid
           FROM loan_entries
          GROUP BY loan_entries.party_id) e ON e.party_id = p.id
;

-- view: public.v_material_stock
create or replace view public.v_material_stock as
 SELECT r.id,
    r.code,
    r.name,
    r.category_id,
    r.purchase_unit_id,
    r.usage_unit_id,
    r.conversion_factor,
    r.unit_cost,
    r.opening_qty,
    r.min_qty,
    r.stage,
    r.location,
    r.active,
    r.purchased_qty,
    r.returned_qty,
    r.consumed_usage_qty,
    r.stock,
    r.stock_value,
    m.image_url,
    m.tracking,
    m.packs,
    m.notes
   FROM material_stock_rows() r(id, code, name, category_id, purchase_unit_id, usage_unit_id, conversion_factor, unit_cost, opening_qty, min_qty, stage, location, active, purchased_qty, returned_qty, consumed_usage_qty, stock, stock_value)
     JOIN materials m ON m.id = r.id
;

-- view: public.v_product_branch_stock
create or replace view public.v_product_branch_stock as
 SELECT r.product_id,
    r.code,
    r.name,
    r.category_id,
    r.sale_price::numeric(14,2) AS sale_price,
    r.unit,
    r.active,
    r.branch_id,
    r.branch_name,
    r.stock,
    p.base_product_id,
    p.model,
    p.color,
    p.kind
   FROM product_branch_stock_rows() r(product_id, code, name, category_id, sale_price, unit, active, branch_id, branch_name, stock)
     LEFT JOIN products p ON p.id = r.product_id
;

-- view: public.v_product_stage_costs
create or replace view public.v_product_stage_costs as
 WITH oc AS (
         SELECT o.department,
            o.product_id,
            o.output_product_id,
            o.qty,
            COALESCE(( SELECT sum(c.qty / m.conversion_factor * m.unit_cost) AS sum
                   FROM production_consumption c
                     JOIN materials m ON m.id = c.material_id
                  WHERE c.order_id = o.id), 0::numeric) AS cost
           FROM production_orders o
          WHERE o.status = 'completed'::text
        ), carp AS (
         SELECT oc.product_id,
            sum(oc.cost) AS cost,
            sum(oc.qty) AS q
           FROM oc
          WHERE oc.department = 'carpentry'::text
          GROUP BY oc.product_id
        ), pbase AS (
         SELECT oc.product_id,
            sum(oc.cost) AS cost,
            sum(oc.qty) AS q
           FROM oc
          WHERE oc.department = 'painting'::text
          GROUP BY oc.product_id
        ), pvar AS (
         SELECT oc.output_product_id AS pid,
            sum(oc.cost) AS cost,
            sum(oc.qty) AS q
           FROM oc
          WHERE oc.department = 'painting'::text AND oc.output_product_id IS NOT NULL
          GROUP BY oc.output_product_id
        ), bom AS (
         SELECT bl.product_id,
            sum(bl.qty / m.conversion_factor * m.unit_cost) AS cost
           FROM bom_lines bl
             JOIN materials m ON m.id = bl.material_id
          GROUP BY bl.product_id
        ), x AS (
         SELECT p.id,
            p.code,
            p.name,
            p.model,
            p.color,
            p.base_product_id,
            b.id AS base_id,
            p.sale_price,
            COALESCE(bom.cost, 0::numeric) AS carpentry_planned_cost,
                CASE
                    WHEN carp.q > 0::numeric THEN carp.cost / carp.q
                    ELSE COALESCE(bom.cost, 0::numeric)
                END AS carpentry_unit_cost,
            COALESCE(carp.q, 0::numeric) > 0::numeric AS carpentry_actual,
                CASE
                    WHEN p.base_product_id IS NOT NULL AND pvar.q > 0::numeric THEN pvar.cost / pvar.q
                    WHEN pbase.q > 0::numeric THEN pbase.cost / pbase.q
                    ELSE 0::numeric
                END AS painting_unit_cost,
            COALESCE(
                CASE
                    WHEN p.base_product_id IS NOT NULL THEN pvar.q
                    ELSE pbase.q
                END, 0::numeric) AS painted_qty,
            COALESCE(carp.q, 0::numeric) AS sanded_qty,
            b.labor_cost + b.overhead_cost + b.other_cost AS other_unit_cost
           FROM products p
             JOIN products b ON b.id = COALESCE(p.base_product_id, p.id)
             LEFT JOIN carp ON carp.product_id = b.id
             LEFT JOIN bom ON bom.product_id = b.id
             LEFT JOIN pbase ON pbase.product_id = b.id
             LEFT JOIN pvar ON pvar.pid = p.id
        )
 SELECT id,
    code,
    name,
    model,
    color,
    base_product_id,
    base_id,
    sale_price,
    carpentry_planned_cost,
    carpentry_unit_cost,
    carpentry_actual,
    painting_unit_cost,
    painted_qty,
    sanded_qty,
    other_unit_cost,
    carpentry_unit_cost + painting_unit_cost + other_unit_cost AS total_unit_cost,
    sale_price - (carpentry_unit_cost + painting_unit_cost + other_unit_cost) AS unit_margin
   FROM x
;

-- view: public.v_product_costs
create or replace view public.v_product_costs as
 SELECT pr.id,
    pr.code,
    pr.name,
    pr.sale_price,
    COALESCE(bp.labor_cost, pr.labor_cost) AS labor_cost,
    COALESCE(bp.overhead_cost, pr.overhead_cost) AS overhead_cost,
    COALESCE(bp.other_cost, pr.other_cost) AS other_cost,
    mc.material_cost,
    mc.material_cost + COALESCE(bp.labor_cost, pr.labor_cost) + COALESCE(bp.overhead_cost, pr.overhead_cost) + COALESCE(bp.other_cost, pr.other_cost) AS unit_cost,
    pr.sale_price - (mc.material_cost + COALESCE(bp.labor_cost, pr.labor_cost) + COALESCE(bp.overhead_cost, pr.overhead_cost) + COALESCE(bp.other_cost, pr.other_cost)) AS unit_margin
   FROM products pr
     LEFT JOIN products bp ON bp.id = pr.base_product_id
     LEFT JOIN ( SELECT bl.product_id,
            sum(bl.qty / m.conversion_factor * m.unit_cost) AS material_cost
           FROM bom_lines bl
             JOIN materials m ON m.id = bl.material_id
          GROUP BY bl.product_id) b ON b.product_id = pr.id
     LEFT JOIN v_product_stage_costs sc ON sc.id = pr.id AND pr.base_product_id IS NOT NULL
     CROSS JOIN LATERAL ( SELECT
                CASE
                    WHEN pr.base_product_id IS NULL THEN COALESCE(b.material_cost, 0::numeric)
                    ELSE COALESCE(sc.carpentry_unit_cost, 0::numeric) + COALESCE(sc.painting_unit_cost, 0::numeric)
                END AS material_cost) mc
;

-- view: public.v_product_assembly_costs
create or replace view public.v_product_assembly_costs as
 SELECT p.id,
    p.code,
    p.name,
    COALESCE(sum(al.qty * COALESCE(pc.unit_cost, 0::numeric)), 0::numeric) AS component_cost,
    COALESCE(sum(al.qty * COALESCE(pc.unit_cost, 0::numeric)), 0::numeric) + p.labor_cost + p.overhead_cost + p.other_cost AS unit_cost
   FROM products p
     JOIN assembly_lines al ON al.product_id = p.id
     LEFT JOIN v_product_costs pc ON pc.id = al.component_id
  GROUP BY p.id, p.code, p.name, p.labor_cost, p.overhead_cost, p.other_cost
;

-- view: public.v_product_stock
create or replace view public.v_product_stock as
 SELECT r.id,
    r.code,
    r.name,
    r.kind,
    r.category_id,
    r.branch_id,
    r.size,
    r.unit,
    r.sale_price::numeric(14,2) AS sale_price,
    r.opening_qty::numeric(14,3) AS opening_qty,
    r.active,
    r.produced_qty,
    r.sold_qty,
    r.returned_qty,
    r.reserved_qty,
    r.stock,
    p.base_product_id,
    p.model,
    p.color
   FROM product_stock_rows() r(id, code, name, kind, category_id, branch_id, size, unit, sale_price, opening_qty, active, produced_qty, sold_qty, returned_qty, reserved_qty, stock)
     LEFT JOIN products p ON p.id = r.id
;

-- view: public.v_production_order_costs
create or replace view public.v_production_order_costs as
 SELECT o.id,
    o.code,
    o.date,
    o.department,
    o.product_id,
    o.output_product_id,
    o.color,
    o.qty,
    o.status,
    o.stage,
    o.branch_id,
    o.completed_at,
    COALESCE(c.cost, 0::numeric) AS material_cost,
        CASE
            WHEN o.qty > 0::numeric THEN COALESCE(c.cost, 0::numeric) / o.qty
            ELSE 0::numeric
        END AS material_unit_cost
   FROM production_orders o
     LEFT JOIN ( SELECT pc.order_id,
            sum(pc.qty / m.conversion_factor * m.unit_cost) AS cost
           FROM production_consumption pc
             JOIN materials m ON m.id = pc.material_id
          GROUP BY pc.order_id) c ON c.order_id = o.id
;

-- view: public.v_production_stage_stock
create or replace view public.v_production_stage_stock as
 SELECT s.product_id,
    p.code,
    p.name,
    p.model,
    p.size,
    p.active,
    s.branch_id,
    b.name AS branch_name,
    s.in_carpentry,
    s.ready_for_paint,
    s.in_painting
   FROM production_stage_rows() s(product_id, branch_id, in_carpentry, ready_for_paint, in_painting)
     JOIN products p ON p.id = s.product_id
     LEFT JOIN branches b ON b.id = s.branch_id
;

-- view: public.v_purchase_invoice_lines
create or replace view public.v_purchase_invoice_lines as
 SELECT l.id,
    l.invoice_id,
    l.material_id,
    l.qty,
    l.price,
    l.line_total,
    l.entered_qty,
    l.entered_price,
    l.unit_label,
    l.unit_factor,
    l.created_at,
    m.name AS material_name,
    m.code AS material_code,
    pi.code AS invoice_code,
    pi.date,
    pi.supplier_id,
    pi.branch_id
   FROM purchase_invoice_lines l
     JOIN materials m ON m.id = l.material_id
     JOIN purchase_invoices pi ON pi.id = l.invoice_id
;

-- view: public.v_purchase_invoices
create or replace view public.v_purchase_invoices as
 SELECT pi.id,
    pi.code,
    pi.date,
    pi.branch_id,
    pi.supplier_id,
    pi.supplier_ref,
    pi.payment_type,
    pi.account_id,
    pi.subtotal,
    pi.discount,
    pi.total,
    pi.paid,
    pi.notes,
    pi.created_by,
    pi.created_at,
    pi.updated_at,
    s.name AS supplier_name,
    b.name AS branch_name,
    a.name AS account_name,
    COALESCE(sp.amount, 0::numeric) AS payments_amount,
    COALESCE(rt.amount, 0::numeric) - COALESCE(rt.refund, 0::numeric) AS returns_amount,
    GREATEST(pi.total - pi.paid - COALESCE(sp.amount, 0::numeric) - (COALESCE(rt.amount, 0::numeric) - COALESCE(rt.refund, 0::numeric)), 0::numeric) AS remaining
   FROM purchase_invoices pi
     JOIN suppliers s ON s.id = pi.supplier_id
     LEFT JOIN branches b ON b.id = pi.branch_id
     LEFT JOIN accounts a ON a.id = pi.account_id
     LEFT JOIN ( SELECT supplier_payments.invoice_id,
            sum(supplier_payments.amount) AS amount
           FROM supplier_payments
          WHERE supplier_payments.invoice_id IS NOT NULL
          GROUP BY supplier_payments.invoice_id) sp ON sp.invoice_id = pi.id
     LEFT JOIN ( SELECT purchase_returns.invoice_id,
            sum(purchase_returns.amount) AS amount,
            sum(purchase_returns.refund_amount) AS refund
           FROM purchase_returns
          GROUP BY purchase_returns.invoice_id) rt ON rt.invoice_id = pi.id
;

-- view: public.v_sales_invoice_lines
create or replace view public.v_sales_invoice_lines as
 SELECT l.id,
    l.invoice_id,
    l.product_id,
    l.description,
    l.qty,
    l.price,
    l.line_total,
    l.created_at,
    p.name AS product_name,
    p.code AS product_code,
    s.code AS invoice_code,
    s.date,
    s.customer_id,
    s.status,
    s.sale_type,
    s.branch_id,
    l.source_branch_id,
    sb.name AS source_branch_name,
    p.model,
    p.color,
    p.base_product_id
   FROM sales_invoice_lines l
     JOIN products p ON p.id = l.product_id
     JOIN sales_invoices s ON s.id = l.invoice_id
     LEFT JOIN branches sb ON sb.id = COALESCE(l.source_branch_id, s.branch_id)
;

-- view: public.v_sales_invoices
create or replace view public.v_sales_invoices as
 SELECT s.id,
    s.code,
    s.date,
    s.branch_id,
    s.customer_id,
    s.sale_type,
    s.delivery_date,
    s.account_id,
    s.subtotal,
    s.discount,
    s.total,
    s.paid,
    s.status,
    s.notes,
    s.created_by,
    s.created_at,
    s.updated_at,
    c.name AS customer_name,
    c.phone AS customer_phone,
    b.name AS branch_name,
    a.name AS account_name,
    COALESCE(rc.amount, 0::numeric) AS receipts_amount,
    COALESCE(rt.amount, 0::numeric) - COALESCE(rt.refund, 0::numeric) AS returns_amount,
        CASE
            WHEN s.status = 'cancelled'::text THEN 0::numeric
            ELSE GREATEST(s.total - s.paid - s.trade_in_amount - COALESCE(rc.amount, 0::numeric) - (COALESCE(rt.amount, 0::numeric) - COALESCE(rt.refund, 0::numeric)), 0::numeric)
        END AS remaining,
    s.trade_in_amount,
    s.trade_in_description
   FROM sales_invoices s
     JOIN customers c ON c.id = s.customer_id
     LEFT JOIN branches b ON b.id = s.branch_id
     LEFT JOIN accounts a ON a.id = s.account_id
     LEFT JOIN ( SELECT customer_receipts.invoice_id,
            sum(customer_receipts.amount) AS amount
           FROM customer_receipts
          WHERE customer_receipts.invoice_id IS NOT NULL
          GROUP BY customer_receipts.invoice_id) rc ON rc.invoice_id = s.id
     LEFT JOIN ( SELECT sales_returns.invoice_id,
            sum(sales_returns.amount) AS amount,
            sum(sales_returns.refund_amount) AS refund
           FROM sales_returns
          GROUP BY sales_returns.invoice_id) rt ON rt.invoice_id = s.id
;

-- view: public.v_sales_material_lines
create or replace view public.v_sales_material_lines as
 SELECT l.id,
    l.invoice_id,
    l.material_id,
    l.qty,
    l.price,
    l.unit_cost,
    l.line_total,
    l.qty * l.unit_cost AS cost,
    l.created_at,
    m.name AS material_name,
    m.code AS material_code,
    s.code AS invoice_code,
    s.date,
    s.customer_id,
    s.status,
    s.branch_id
   FROM sales_material_lines l
     JOIN materials m ON m.id = l.material_id
     JOIN sales_invoices s ON s.id = l.invoice_id
;

-- view: public.v_sales_service_lines
create or replace view public.v_sales_service_lines as
 SELECT l.id,
    l.invoice_id,
    l.description,
    l.amount,
    l.cost,
    l.service_order_id,
    l.created_at,
    s.code AS invoice_code,
    s.date,
    s.customer_id,
    s.status,
    s.branch_id
   FROM sales_service_lines l
     JOIN sales_invoices s ON s.id = l.invoice_id
;

-- view: public.v_service_orders
create or replace view public.v_service_orders as
 SELECT o.id,
    o.code,
    o.customer_id,
    o.branch_id,
    o.date,
    o.delivery_date,
    o.title,
    o.status,
    o.labor_fee,
    o.materials_total,
    o.total,
    o.invoice_id,
    o.notes,
    o.created_by,
    o.created_at,
    o.updated_at,
    o.kind,
    o.item_description,
    o.work_description,
    o.price,
    o.labor_cost,
    c.name AS customer_name,
    c.phone AS customer_phone,
    b.name AS branch_name,
    si.code AS invoice_code,
    COALESCE(mc.cost, 0::numeric) AS materials_cost,
    COALESCE(mc.cost, 0::numeric) + o.labor_cost AS total_cost,
    o.price - COALESCE(mc.cost, 0::numeric) - o.labor_cost AS margin
   FROM service_orders o
     JOIN customers c ON c.id = o.customer_id
     LEFT JOIN branches b ON b.id = o.branch_id
     LEFT JOIN sales_invoices si ON si.id = o.invoice_id
     LEFT JOIN ( SELECT service_order_materials.order_id,
            sum(service_order_materials.qty * service_order_materials.unit_cost) AS cost
           FROM service_order_materials
          GROUP BY service_order_materials.order_id) mc ON mc.order_id = o.id
;

-- view: public.v_supplier_ledger
create or replace view public.v_supplier_ledger as
 SELECT pi.supplier_id,
    pi.date,
    'فاتورة شراء '::text || pi.code AS description,
    pi.total AS charge,
    0::numeric AS payment,
    'purchase_invoice'::text AS source,
    pi.id AS source_id,
    pi.created_at
   FROM purchase_invoices pi
UNION ALL
 SELECT pi.supplier_id,
    pi.date,
    'مدفوع فاتورة '::text || pi.code AS description,
    0 AS charge,
    pi.paid AS payment,
    'purchase_paid'::text AS source,
    pi.id AS source_id,
    pi.created_at
   FROM purchase_invoices pi
  WHERE pi.paid > 0::numeric
UNION ALL
 SELECT p.supplier_id,
    p.date,
    'سند صرف '::text || p.code AS description,
    0 AS charge,
    p.amount AS payment,
    'supplier_payment'::text AS source,
    p.id AS source_id,
    p.created_at
   FROM supplier_payments p
UNION ALL
 SELECT COALESCE(r.supplier_id, pi.supplier_id) AS supplier_id,
    r.date,
    'مرتجع مشتريات '::text || r.code AS description,
    0 AS charge,
    r.amount AS payment,
    'purchase_return'::text AS source,
    r.id AS source_id,
    r.created_at
   FROM purchase_returns r
     JOIN purchase_invoices pi ON pi.id = r.invoice_id
UNION ALL
 SELECT COALESCE(r.supplier_id, pi.supplier_id) AS supplier_id,
    r.date,
    'استرداد نقدي '::text || r.code AS description,
    r.refund_amount AS charge,
    0 AS payment,
    'purchase_refund'::text AS source,
    r.id AS source_id,
    r.created_at
   FROM purchase_returns r
     JOIN purchase_invoices pi ON pi.id = r.invoice_id
  WHERE r.refund_amount > 0::numeric
;

-- view: public.v_supplier_balances
create or replace view public.v_supplier_balances as
 SELECT s.id,
    s.code,
    s.name,
    s.phone,
    s.branch_id,
    s.active,
    s.opening_balance,
    COALESCE(inv.total, 0::numeric) AS total_purchases,
    COALESCE(inv.n, 0::bigint) AS invoices_count,
    COALESCE(l.charge, 0::numeric) AS total_charges,
    COALESCE(l.payment, 0::numeric) AS total_payments,
    s.opening_balance + COALESCE(l.charge, 0::numeric) - COALESCE(l.payment, 0::numeric) AS balance
   FROM suppliers s
     LEFT JOIN ( SELECT v_supplier_ledger.supplier_id,
            sum(v_supplier_ledger.charge) AS charge,
            sum(v_supplier_ledger.payment) AS payment
           FROM v_supplier_ledger
          GROUP BY v_supplier_ledger.supplier_id) l ON l.supplier_id = s.id
     LEFT JOIN ( SELECT purchase_invoices.supplier_id,
            sum(purchase_invoices.total) AS total,
            count(*) AS n
           FROM purchase_invoices
          GROUP BY purchase_invoices.supplier_id) inv ON inv.supplier_id = s.id
;

-- view: public.v_used_items
create or replace view public.v_used_items as
 SELECT u.id,
    u.code,
    u.name,
    u.customer_id,
    u.source_invoice_id,
    u.branch_id,
    u.received_date,
    u.valuation,
    u.sale_price,
    u.status,
    u.sold_invoice_id,
    u.notes,
    u.created_by,
    u.created_at,
    u.updated_at,
    u.date,
    u.description,
    u.agreed_price,
    u.invoice_id,
    c.name AS customer_name,
    s.code AS invoice_code,
    b.name AS branch_name
   FROM used_items u
     LEFT JOIN customers c ON c.id = u.customer_id
     LEFT JOIN sales_invoices s ON s.id = u.invoice_id
     LEFT JOIN branches b ON b.id = u.branch_id
;

-- view: public.v_worker_ledger
create or replace view public.v_worker_ledger as
 SELECT l.worker_id,
    w.week_end AS date,
    'أجر أسبوع '::text || w.code AS description,
    COALESCE(l.wage, 0::numeric) AS charge,
    0::numeric AS payment,
    'worker_week'::text AS source,
    w.id AS source_id,
    w.created_at
   FROM worker_week_lines l
     JOIN worker_weeks w ON w.id = l.week_id
UNION ALL
 SELECT l.worker_id,
    w.week_end AS date,
    'سحبيات أسبوع '::text || w.code AS description,
    0 AS charge,
    l.drawing AS payment,
    'worker_week_drawing'::text AS source,
    w.id AS source_id,
    w.created_at
   FROM worker_week_lines l
     JOIN worker_weeks w ON w.id = l.week_id
  WHERE l.drawing > 0::numeric
UNION ALL
 SELECT j.worker_id,
    j.date,
    (('عمل بالقطعة '::text || j.code) || ' — '::text) || j.description AS description,
    j.amount AS charge,
    0 AS payment,
    'worker_piece_job'::text AS source,
    j.id AS source_id,
    j.created_at
   FROM worker_piece_jobs j
UNION ALL
 SELECT d.worker_id,
    d.date,
    'سحب '::text || d.code AS description,
    0 AS charge,
    d.amount AS payment,
    'worker_drawing'::text AS source,
    d.id AS source_id,
    d.created_at
   FROM worker_drawings d
UNION ALL
 SELECT p.worker_id,
    p.date,
    'سداد أجور '::text || p.code AS description,
    0 AS charge,
    p.amount AS payment,
    'worker_payment'::text AS source,
    p.id AS source_id,
    p.created_at
   FROM worker_payments p
;

-- view: public.v_worker_balances
create or replace view public.v_worker_balances as
 SELECT w.id,
    w.code,
    w.name,
    w.phone,
    w.job,
    w.daily_wage,
    w.branch_id,
    w.active,
    w.opening_balance,
    COALESCE(d.days, 0::numeric) AS total_days,
    COALESCE(l.charge, 0::numeric) AS total_earned,
    COALESCE(l.payment, 0::numeric) AS total_paid,
    w.opening_balance + COALESCE(l.charge, 0::numeric) - COALESCE(l.payment, 0::numeric) AS balance
   FROM workers w
     LEFT JOIN ( SELECT v_worker_ledger.worker_id,
            sum(v_worker_ledger.charge) AS charge,
            sum(v_worker_ledger.payment) AS payment
           FROM v_worker_ledger
          GROUP BY v_worker_ledger.worker_id) l ON l.worker_id = w.id
     LEFT JOIN ( SELECT worker_week_lines.worker_id,
            sum(worker_week_lines.days) AS days
           FROM worker_week_lines
          GROUP BY worker_week_lines.worker_id) d ON d.worker_id = w.id
;
