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
$P -d $DB -f 01_data_fiktif.sql >/dev/null
set +e

S=00000000-0000-0000-0000-0000000000a1; A=00000000-0000-0000-0000-0000000000a2
M=00000000-0000-0000-0000-0000000000a3; SELF=00000000-0000-0000-0000-0000000000a4
X=00000000-0000-0000-0000-0000000000a5
MBAH=10000000-0000-0000-0000-000000000001; ANAK1=10000000-0000-0000-0000-000000000003
ANAK2=10000000-0000-0000-0000-000000000004; CUCU1A=10000000-0000-0000-0000-000000000005
CUCU1B=10000000-0000-0000-0000-000000000006; CUCU2A=10000000-0000-0000-0000-000000000007

fail=0
# expect <uid> <label> <sql> <expected>   ("ERROR" = harus gagal)
expect() {
  out=$(printf "begin;\nset local role authenticated;\nselect set_config('request.jwt.claim.sub','%s',true) \\\\gset\n%s\nrollback;\n" "$1" "$3" \
        | $P -d $DB 2>&1 | grep -v -E '^$|^set_config' | head -1)
  if [[ "$4" == "ERROR" ]]; then ok=$([[ "$out" =~ (row-level|Tidak\ diizinkan|permission\ denied) ]] && echo 1 || echo 0)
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

# anon
for sql in "select count(*) from person;" "select add_child('$CUCU1A','X');"; do
  out=$(printf "begin;\nset local role anon;\n%s\nrollback;\n" "$sql" | $P -d $DB 2>&1 | head -1)
  if [[ "$out" =~ permission\ denied ]]; then echo "PASS  anon ditolak: ${sql:0:30}"; else echo "FAIL  anon: $sql -> $out"; fail=1; fi
done

[[ $fail == 0 ]] && echo "SEMUA LULUS" || { echo "ADA YANG GAGAL"; exit 1; }
