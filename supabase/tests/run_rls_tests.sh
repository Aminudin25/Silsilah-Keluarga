#!/usr/bin/env bash
# Menguji migrasi + RLS di Postgres lokal (BUKAN di Supabase).
# Pakai: PGHOST=/tmp/pgtest PGPORT=5499 PGUSER=pgtest ./run_rls_tests.sh
# Butuh server Postgres 15+ yang sudah berjalan dan psql.
set -eu
cd "$(dirname "$0")"
DB=silsilah_test
P="psql -q -t -A -v ON_ERROR_STOP=1"

$P -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null
$P -d $DB -f 00_stub_supabase.sql >/dev/null
$P -d $DB -f ../migrations/0001_schema.sql >/dev/null
$P -d $DB -f ../migrations/0002_security.sql >/dev/null
$P -d $DB -f ../migrations/0003_photos.sql >/dev/null
$P -d $DB -f ../migrations/0004_add_parent.sql >/dev/null
$P -d $DB -f ../migrations/0005_account_delete.sql >/dev/null
$P -d $DB -f ../migrations/0006_birth_order.sql >/dev/null
$P -d $DB -f 01_data_fiktif.sql >/dev/null
set +e

S=00000000-0000-0000-0000-0000000000a1; A=00000000-0000-0000-0000-0000000000a2
M=00000000-0000-0000-0000-0000000000a3; SELF=00000000-0000-0000-0000-0000000000a4
X=00000000-0000-0000-0000-0000000000a5
MBAH=10000000-0000-0000-0000-000000000001; ANAK1=10000000-0000-0000-0000-000000000003
ANAK2=10000000-0000-0000-0000-000000000004; CUCU1A=10000000-0000-0000-0000-000000000005
CUCU1B=10000000-0000-0000-0000-000000000006; CUCU2A=10000000-0000-0000-0000-000000000007
MENANTU1=10000000-0000-0000-0000-000000000008

fail=0
# expect <uid> <label> <sql> <expected>   ("ERROR" = harus gagal)
expect() {
  out=$(printf "begin;\nset local role authenticated;\nselect set_config('request.jwt.claim.sub','%s',true) \\\\gset\n%s\nrollback;\n" "$1" "$3" \
        | $P -d $DB 2>&1 | grep -v -E '^$|^set_config' | head -1)
  if [[ "$4" == "ERROR" ]]; then ok=$([[ "$out" =~ (row-level|Tidak\ diizinkan|permission\ denied|violates\ check\ constraint) ]] && echo 1 || echo 0)
  else ok=$([[ "$out" == "$4" ]] && echo 1 || echo 0); fi
  if [[ $ok == 1 ]]; then echo "PASS  $2"; else echo "FAIL  $2  (dapat: '$out', harap: '$4')"; fail=1; fi
}
names='select string_agg(p.full_name, $$,$$ order by p.full_name) from person_private pp join person p on p.id=pp.person_id;'
cnt() { echo "with r as ($1 returning 1) select count(*) from r;"; }

expect $M    "member melihat 8 orang"                    "select count(*) from person;" 8
expect $X    "akun tanpa profile tidak melihat apa pun"  "select count(*) from person;" 0
expect $M    "member: privat hanya orang wafat"          "$names" "Istri Mbah,Mbah"
expect $SELF "akun terhubung: privat sendiri + wafat"    "$names" "Cucu1A,Istri Mbah,Mbah"
expect $A    "admin cabang: privat cabang + wafat"       "$names" "Anak1,Cucu1A,Cucu1B,Istri Mbah,Mbah,Menantu1"
expect $S    "super admin melihat semua privat"          "select count(*) from person_private;" 8
expect $A    "admin add_child di cabangnya"              "select add_child('$CUCU1A','Cicit') is not null;" t
expect $A    "admin add_child di luar cabang ditolak"    "select add_child('$CUCU2A','X');" ERROR
expect $A    "admin add_spouse di luar cabang ditolak"   "select add_spouse('$ANAK2','X');" ERROR
expect $A    "admin other_parent di luar cabang ditolak" "select add_child('$CUCU1A','X',null,null,null,true,'$CUCU2A');" ERROR
expect $M    "member add_child ditolak"                  "select add_child('$CUCU1A','X');" ERROR
expect $A    "admin insert person langsung ditolak"      "insert into person(full_name) values ('X');" ERROR
expect $A    "admin insert parent_child langsung ditolak" "insert into parent_child values ('$CUCU1A','$CUCU2A');" ERROR
expect $A    "admin update person di cabang (1 baris)"   "$(cnt "update person set bio='t' where id='$CUCU1A'")" 1
expect $A    "admin update person lain cabang (0 baris)" "$(cnt "update person set bio='t' where id='$ANAK2'")" 0
expect $A    "admin tidak bisa hapus person (0 baris)"   "$(cnt "delete from person where id='$CUCU1A'")" 0
expect $M    "member tidak bisa naikkan peran (0 baris)" "$(cnt "update profile set role='super_admin' where user_id='$M'")" 0
expect $A    "admin ubah privat cabang lain (0 baris)"   "$(cnt "update person_private set city='x' where person_id='$ANAK2'")" 0
expect $A    "admin ubah privat cabang sendiri (1 baris)" "$(cnt "update person_private set city='x' where person_id='$CUCU1B'")" 1
expect $A    "admin hapus relasi sendiri (1 baris)"      "$(cnt "delete from parent_child where parent_id='$ANAK1' and child_id='$CUCU1B'")" 1
expect $A    "admin hapus relasi lintas cabang (0 baris)" "$(cnt "delete from parent_child where parent_id='$MBAH' and child_id='$ANAK2'")" 0
expect $S    "super admin add_child di mana saja"        "select add_child('$CUCU2A','Cicit2') is not null;" t

# --- alur persis seperti Server Actions di aplikasi (argumen RPC bernama, null) ---
expect $A "alur tambah anak: RPC + lengkapi detail + data privat" "select add_child(p_parent => '$CUCU1A', p_full_name => 'Cicit Uji', p_nickname => null, p_gender => null, p_birth_year => null, p_is_living => false, p_other_parent => null) as nid \\gset
update person set death_date='1999-01-01', death_precision='year', bio='b', verified=true where id=:'nid';
insert into person_private(person_id, birth_date, birth_precision, city, phone) values (:'nid', null, 'unknown', 'Kota', null) on conflict (person_id) do update set city = excluded.city;
select (select verified from person where id=:'nid')::text || ',' || (select city from person_private where person_id=:'nid');" "true,Kota"
expect $A "alur tambah pasangan: RPC + ubah status pernikahan" "select add_spouse(p_person => '$CUCU1A', p_full_name => 'Pasangan Uji', p_nickname => null, p_gender => 'P', p_birth_year => 1990, p_is_living => true, p_start_year => 2015) as nid \\gset
update marriage set status='divorced' where person_a='$CUCU1A' and person_b=:'nid';
select status::text from marriage where person_b=:'nid';" "divorced"
expect $A "alur tambah anak dengan orang tua kedua dalam cabang" "select add_child(p_parent => '$ANAK1', p_full_name => 'Anak Dua Ortu', p_other_parent => '$CUCU1B') as nid \\gset
select count(*) from parent_child where child_id = :'nid';" 2
expect $SELF "member tidak bisa upsert data privat orang lain" "insert into person_private(person_id, city) values ('$CUCU2A', 'x') on conflict (person_id) do update set city = excluded.city;" ERROR
expect $S "super admin menambah orang pertama + data privat langsung" "$(cnt "insert into person(full_name, created_by) values ('Mbah Baru', '$S')")" 1

# --- add_parent: menjadikan anak salah satu pasangan sebagai anak bersama ---
parents() { echo "select count(*) from parent_child where child_id = '$1';"; }
expect $A "admin sambungkan anak ke pasangan (menantu) di cabang" "select add_parent('$CUCU1A', '$MENANTU1');
$(parents $CUCU1A)" 2
expect $A "anak yang ditambahkan lewat menantu bisa disambungkan ke anak cabang" "select add_child('$MENANTU1','Anak Lewat Menantu') as nid \\gset
select add_parent(:'nid', '$ANAK1');
select count(*) from parent_child where child_id = :'nid';" 2
expect $A "menyambungkan ulang orang tua yang sama tidak menggandakan" "select add_parent('$CUCU1A', '$ANAK1');
$(parents $CUCU1A)" 1
expect $A "admin add_parent anak di luar cabang ditolak" "select add_parent('$CUCU2A', '$ANAK1');" ERROR
expect $A "admin add_parent orang tua di luar cabang ditolak" "select add_parent('$CUCU1A', '$ANAK2');" ERROR
expect $M "member add_parent ditolak" "select add_parent('$CUCU1A', '$MENANTU1');" ERROR
expect $S "orang tua ketiga ditolak" "select add_parent('$CUCU1A', '$MENANTU1');
select add_parent('$CUCU1A', '$ANAK2');" ERROR
expect $S "keturunan tidak boleh jadi orang tua (siklus)" "select add_parent('$MBAH', '$CUCU1A');" ERROR

# --- urutan anak (birth_order) ---
expect $A "admin atur anak ke- di cabangnya (1 baris)" "$(cnt "update person set birth_order=2 where id='$CUCU1B'")" 1
expect $A "admin atur anak ke- di luar cabang (0 baris)" "$(cnt "update person set birth_order=1 where id='$ANAK2'")" 0
expect $S "anak ke- di luar 1..30 ditolak" "update person set birth_order=0 where id='$CUCU1A';" ERROR

# --- foto (storage.objects, bucket photos) ---
$P -d $DB -c "insert into storage.objects(bucket_id, name) values ('photos', '$CUCU1A/contoh.webp');" >/dev/null
put() { echo "insert into storage.objects(bucket_id, name) values ('photos', '$1/foto.webp');"; }
expect $A "admin unggah foto orang di cabangnya"        "$(cnt "insert into storage.objects(bucket_id, name) values ('photos', '$CUCU1A/a.webp')")" 1
expect $A "admin unggah foto orang lain cabang ditolak" "$(put $ANAK2)" ERROR
expect $A "admin unggah ke folder bukan uuid ditolak"   "insert into storage.objects(bucket_id, name) values ('photos', 'lain/a.webp');" ERROR
expect $M "member unggah foto ditolak"                  "$(put $CUCU1A)" ERROR
expect $S "super admin unggah foto siapa saja"          "$(cnt "insert into storage.objects(bucket_id, name) values ('photos', '$ANAK2/a.webp')")" 1
expect $M "member melihat foto"                         "select count(*) from storage.objects;" 1
expect $A "admin hapus foto lain cabang (0 baris)"      "$(cnt "delete from storage.objects where name like '$ANAK2/%'")" 0
expect $X "akun tanpa profile tidak melihat foto"       "select count(*) from storage.objects;" 0

# --- hapus akun (dilakukan service_role/Supabase, di sini sebagai superuser) ---
out=$(printf "begin;\ninsert into person(full_name, created_by) values ('Buatan Admin', '$A');\ndelete from auth.users where id = '$A';\nselect (select count(*) from profile where user_id = '$A')::text || ',' || (select count(*) from person where full_name = 'Buatan Admin' and created_by is null);\nrollback;\n" | $P -d $DB 2>&1 | grep -v '^$' | tail -1)
if [[ "$out" == "0,1" ]]; then echo "PASS  hapus akun: profile ikut terhapus, orang buatannya tetap ada"
else echo "FAIL  hapus akun (dapat: '$out', harap: '0,1')"; fail=1; fi

# anon
for sql in "select count(*) from person;" "select add_child('$CUCU1A','X');"; do
  out=$(printf "begin;\nset local role anon;\n%s\nrollback;\n" "$sql" | $P -d $DB 2>&1 | head -1)
  if [[ "$out" =~ permission\ denied ]]; then echo "PASS  anon ditolak: ${sql:0:30}"; else echo "FAIL  anon: $sql -> $out"; fail=1; fi
done

[[ $fail == 0 ]] && echo "SEMUA LULUS" || { echo "ADA YANG GAGAL"; exit 1; }
