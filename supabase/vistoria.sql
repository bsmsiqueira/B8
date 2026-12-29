-- Vistoria de Obra — fase 1 (foto + texto)
-- Só cria coisas novas; nenhuma tabela existente muda.

-- ── Tabelas ──────────────────────────────────────────────
create table public.site_inspections (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  inspection_date date not null default current_date,
  title text,
  notes text,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.site_inspection_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  inspection_id uuid not null references public.site_inspections(id) on delete cascade,
  room text,
  description text not null,
  resolved boolean not null default false,
  resolved_at timestamptz,
  position integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.site_inspection_photos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  item_id uuid not null references public.site_inspection_items(id) on delete cascade,
  storage_path text not null unique,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index site_inspections_project_idx on public.site_inspections(project_id, inspection_date desc);
create index site_inspection_items_inspection_idx on public.site_inspection_items(inspection_id, position);
create index site_inspection_photos_item_idx on public.site_inspection_photos(item_id, position);

-- ── org_id e project_id sempre herdados do registro pai ──
-- Roda com as permissões de quem insere: se o projeto não for do escritório
-- da pessoa, o RLS esconde o pai, org_id fica nulo e o insert falha.
create or replace function private.vistoria_herdar_org()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'site_inspections' then
    new.org_id := (select p.org_id from public.projects p where p.id = new.project_id);
  elsif tg_table_name = 'site_inspection_items' then
    select i.org_id, i.project_id into new.org_id, new.project_id
      from public.site_inspections i where i.id = new.inspection_id;
  elsif tg_table_name = 'site_inspection_photos' then
    new.org_id := (select it.org_id from public.site_inspection_items it where it.id = new.item_id);
  end if;
  return new;
end $$;

create trigger site_inspections_org before insert or update of project_id on public.site_inspections
  for each row execute function private.vistoria_herdar_org();
create trigger site_inspection_items_org before insert or update of inspection_id on public.site_inspection_items
  for each row execute function private.vistoria_herdar_org();
create trigger site_inspection_photos_org before insert or update of item_id on public.site_inspection_photos
  for each row execute function private.vistoria_herdar_org();

-- ── RLS: só a equipe (owner/member) do escritório ────────
alter table public.site_inspections enable row level security;
alter table public.site_inspection_items enable row level security;
alter table public.site_inspection_photos enable row level security;

create policy site_inspections_staff_all on public.site_inspections for all
  using (org_id = (select private.current_org_id()) and (select private.current_role_is('{owner,member}'::user_role[])))
  with check (org_id = (select private.current_org_id()) and (select private.current_role_is('{owner,member}'::user_role[])));

create policy site_inspection_items_staff_all on public.site_inspection_items for all
  using (org_id = (select private.current_org_id()) and (select private.current_role_is('{owner,member}'::user_role[])))
  with check (org_id = (select private.current_org_id()) and (select private.current_role_is('{owner,member}'::user_role[])));

create policy site_inspection_photos_staff_all on public.site_inspection_photos for all
  using (org_id = (select private.current_org_id()) and (select private.current_role_is('{owner,member}'::user_role[])))
  with check (org_id = (select private.current_org_id()) and (select private.current_role_is('{owner,member}'::user_role[])));

-- ── Pasta privada de fotos ───────────────────────────────
-- Caminho: <org_id>/<project_id>/<inspection_id>/<arquivo>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vistorias', 'vistorias', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy vistorias_staff_select on storage.objects for select to authenticated
  using (bucket_id = 'vistorias'
    and (storage.foldername(name))[1] = (select private.current_org_id())::text
    and (select private.current_role_is('{owner,member}'::user_role[])));

create policy vistorias_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'vistorias'
    and (storage.foldername(name))[1] = (select private.current_org_id())::text
    and (select private.current_role_is('{owner,member}'::user_role[])));

create policy vistorias_staff_delete on storage.objects for delete to authenticated
  using (bucket_id = 'vistorias'
    and (storage.foldername(name))[1] = (select private.current_org_id())::text
    and (select private.current_role_is('{owner,member}'::user_role[])));
