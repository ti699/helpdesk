DO $$
DECLARE
  foreign_key RECORD;
  foreign_key_definition TEXT;
  key_column RECORD;
BEGIN
  FOR foreign_key IN
    SELECT
      constraint_row.oid,
      constraint_row.conname,
      constraint_row.conrelid::regclass AS relation_name,
      constraint_row.conkey
    FROM pg_constraint AS constraint_row
    WHERE constraint_row.contype = 'f'
      AND constraint_row.conrelid IN (
        'public.tickets'::regclass,
        'public.interactions'::regclass,
        'public.feedbacks'::regclass
      )
      AND constraint_row.confrelid IN (
        'public.profiles'::regclass,
        'auth.users'::regclass
      )
  LOOP
    SELECT pg_get_constraintdef(foreign_key.oid)
    INTO foreign_key_definition;

    IF foreign_key_definition ~ 'ON DELETE ' THEN
      foreign_key_definition := regexp_replace(
        foreign_key_definition,
        'ON DELETE (NO ACTION|RESTRICT|CASCADE|SET NULL|SET DEFAULT)',
        'ON DELETE SET NULL'
      );
    ELSE
      foreign_key_definition := foreign_key_definition || ' ON DELETE SET NULL';
    END IF;

    FOR key_column IN
      SELECT attribute.attname
      FROM unnest(foreign_key.conkey) WITH ORDINALITY AS key(attnum, ordinality)
      JOIN pg_attribute AS attribute
        ON attribute.attrelid = foreign_key.relation_name
        AND attribute.attnum = key.attnum
      ORDER BY key.ordinality
    LOOP
      EXECUTE format(
        'ALTER TABLE %s ALTER COLUMN %I DROP NOT NULL',
        foreign_key.relation_name,
        key_column.attname
      );
    END LOOP;

    EXECUTE format(
      'ALTER TABLE %s DROP CONSTRAINT %I',
      foreign_key.relation_name,
      foreign_key.conname
    );
    EXECUTE format(
      'ALTER TABLE %s ADD CONSTRAINT %I %s',
      foreign_key.relation_name,
      foreign_key.conname,
      foreign_key_definition
    );
  END LOOP;
END
$$;
