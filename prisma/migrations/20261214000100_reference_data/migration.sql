-- Reference data shared by all members: country, 50 states + DC, starter county/city, categories.

INSERT INTO "Country" ("id", "name", "code") VALUES (gen_random_uuid()::text, 'United States', 'US') ON CONFLICT DO NOTHING;

INSERT INTO "State" ("id", "countryId", "name", "abbreviation")
SELECT gen_random_uuid()::text, c."id", v.name, v.abbr FROM "Country" c, (VALUES
  ('Alabama', 'AL'),
  ('Alaska', 'AK'),
  ('Arizona', 'AZ'),
  ('Arkansas', 'AR'),
  ('California', 'CA'),
  ('Colorado', 'CO'),
  ('Connecticut', 'CT'),
  ('Delaware', 'DE'),
  ('District of Columbia', 'DC'),
  ('Florida', 'FL'),
  ('Georgia', 'GA'),
  ('Hawaii', 'HI'),
  ('Idaho', 'ID'),
  ('Illinois', 'IL'),
  ('Indiana', 'IN'),
  ('Iowa', 'IA'),
  ('Kansas', 'KS'),
  ('Kentucky', 'KY'),
  ('Louisiana', 'LA'),
  ('Maine', 'ME'),
  ('Maryland', 'MD'),
  ('Massachusetts', 'MA'),
  ('Michigan', 'MI'),
  ('Minnesota', 'MN'),
  ('Mississippi', 'MS'),
  ('Missouri', 'MO'),
  ('Montana', 'MT'),
  ('Nebraska', 'NE'),
  ('Nevada', 'NV'),
  ('New Hampshire', 'NH'),
  ('New Jersey', 'NJ'),
  ('New Mexico', 'NM'),
  ('New York', 'NY'),
  ('North Carolina', 'NC'),
  ('North Dakota', 'ND'),
  ('Ohio', 'OH'),
  ('Oklahoma', 'OK'),
  ('Oregon', 'OR'),
  ('Pennsylvania', 'PA'),
  ('Rhode Island', 'RI'),
  ('South Carolina', 'SC'),
  ('South Dakota', 'SD'),
  ('Tennessee', 'TN'),
  ('Texas', 'TX'),
  ('Utah', 'UT'),
  ('Vermont', 'VT'),
  ('Virginia', 'VA'),
  ('Washington', 'WA'),
  ('West Virginia', 'WV'),
  ('Wisconsin', 'WI'),
  ('Wyoming', 'WY')
) AS v(name, abbr) WHERE c."code" = 'US' ON CONFLICT DO NOTHING;

INSERT INTO "County" ("id", "stateId", "name") SELECT gen_random_uuid()::text, s."id", 'Crawford' FROM "State" s JOIN "Country" c ON c."id" = s."countryId" WHERE c."code" = 'US' AND s."name" = 'Michigan' ON CONFLICT DO NOTHING;

INSERT INTO "City" ("id", "stateId", "countyId", "name") SELECT gen_random_uuid()::text, s."id", k."id", 'Grayling' FROM "State" s JOIN "Country" c ON c."id" = s."countryId" JOIN "County" k ON k."stateId" = s."id" AND k."name" = 'Crawford' WHERE c."code" = 'US' AND s."name" = 'Michigan' ON CONFLICT DO NOTHING;

INSERT INTO "Category" ("id", "name") SELECT gen_random_uuid()::text, v.name FROM (VALUES
  ('Buy and sell'),
  ('Community'),
  ('Local events'),
  ('Business networking'),
  ('Classified advertisements'),
  ('Local services'),
  ('Food and restaurants'),
  ('Pets and animals')
) AS v(name) ON CONFLICT DO NOTHING;
