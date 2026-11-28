#!/usr/bin/env bash
# API smoke test. Usage: docs/smoke.sh http://127.0.0.1:5054  (fresh seeded API)
B=${1:-http://127.0.0.1:5054}/api; fail=0
tok(){ curl -s -XPOST $B/auth/login -H 'content-type: application/json' -d "{\"email\":\"$1@cliniccare.demo\",\"password\":\"Demo@12345\"}" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])'; }
A=$(tok admin); R=$(tok reception); D=$(tok doctor)
code(){ exp=$1; shift; got=$(curl -s -o /tmp/cc_out -w "%{http_code}" "$@"); if [ "$got" = "$exp" ]; then echo "PASS $exp $LABEL"; else echo "FAIL want $exp got $got: $LABEL"; cat /tmp/cc_out; echo; fail=1; fi; }
J='content-type: application/json'
# a free weekday slot 20 days ahead (beyond seed data), doctor 1 (works 9-17), not Friday
DAY=$(python3 - <<'P'
import datetime
d=datetime.datetime.utcnow().date()+datetime.timedelta(days=20)
while d.weekday()==4: d+=datetime.timedelta(days=1)
print(d.isoformat())
P
)
LABEL="bad login"; code 401 -XPOST $B/auth/login -H "$J" -d '{"email":"x@y.z","password":"no"}'
LABEL="no token"; code 401 $B/patients
LABEL="reception creates patient"; code 200 -XPOST $B/patients -H "Authorization: Bearer $R" -H "$J" -d '{"name":"Smoke Patient","phone":"+20 999 000 111"}'
PID=$(python3 -c 'import json;print(json.load(open("/tmp/cc_out"))["id"])')
LABEL="duplicate phone"; code 409 -XPOST $B/patients -H "Authorization: Bearer $R" -H "$J" -d '{"name":"Dup","phone":"+20 999 000 111"}'
LABEL="doctor cannot create patient"; code 403 -XPOST $B/patients -H "Authorization: Bearer $D" -H "$J" -d '{"name":"X","phone":"1"}'
LABEL="book in past"; code 400 -XPOST $B/appointments -H "Authorization: Bearer $R" -H "$J" -d "{\"patientId\":$PID,\"doctorId\":1,\"start\":\"2020-01-05T10:00:00\"}"
LABEL="book outside hours"; code 400 -XPOST $B/appointments -H "Authorization: Bearer $R" -H "$J" -d "{\"patientId\":$PID,\"doctorId\":1,\"start\":\"${DAY}T20:00:00\"}"
LABEL="book ok"; code 200 -XPOST $B/appointments -H "Authorization: Bearer $R" -H "$J" -d "{\"patientId\":$PID,\"doctorId\":1,\"start\":\"${DAY}T12:30:00\",\"reason\":\"Cough\"}"
AID=$(python3 -c 'import json;print(json.load(open("/tmp/cc_out"))["id"])')
LABEL="double booking same slot"; code 409 -XPOST $B/appointments -H "Authorization: Bearer $R" -H "$J" -d "{\"patientId\":1,\"doctorId\":1,\"start\":\"${DAY}T12:30:00\"}"
LABEL="complete before check-in"; code 400 -XPOST $B/appointments/$AID/complete -H "Authorization: Bearer $D" -H "$J" -d '{"diagnosis":"Flu"}'
LABEL="check-in"; code 200 -XPOST $B/appointments/$AID/check-in -H "Authorization: Bearer $R"
LABEL="reception cannot complete"; code 403 -XPOST $B/appointments/$AID/complete -H "Authorization: Bearer $R" -H "$J" -d '{"diagnosis":"Flu"}'
LABEL="complete without diagnosis"; code 400 -XPOST $B/appointments/$AID/complete -H "Authorization: Bearer $D" -H "$J" -d '{"diagnosis":""}'
LABEL="complete visit + extras"; code 200 -XPOST $B/appointments/$AID/complete -H "Authorization: Bearer $D" -H "$J" -d '{"diagnosis":"Flu","prescription":"Rest","extras":[{"description":"Blood test","amount":120}]}'
python3 -c 'import json;d=json.load(open("/tmp/cc_out"));assert d["total"]==420,d;print("PASS invoice total = 300 fee + 120 extra = 420")' || fail=1
LABEL="reception cannot see diagnosis"; curl -s $B/patients/$PID -H "Authorization: Bearer $R" | python3 -c 'import sys,json;d=json.load(sys.stdin);assert d["visits"] is None and d["invoices"];print("PASS reception sees invoices, no clinical visits")' || fail=1
LABEL="doctor sees diagnosis"; curl -s $B/patients/$PID -H "Authorization: Bearer $D" | python3 -c 'import sys,json;d=json.load(sys.stdin);assert d["visits"][0]["diagnosis"]=="Flu" and d["invoices"] is None;print("PASS doctor sees visits, no invoices")' || fail=1
LABEL="create patient with no appointments"; code 200 -XPOST $B/patients -H "Authorization: Bearer $R" -H "$J" -d '{"name":"Unseen Patient","phone":"+20 999 000 222"}'
OTHER=$(python3 -c 'import json;print(json.load(open("/tmp/cc_out"))["id"])')
LABEL="doctor blocked from a patient they never saw"; code 403 $B/patients/$OTHER -H "Authorization: Bearer $D"
LABEL="doctor cannot read invoices"; code 403 $B/invoices -H "Authorization: Bearer $D"
INV=$(curl -s $B/invoices -H "Authorization: Bearer $R" | python3 -c 'import sys,json;print([i["id"] for i in json.load(sys.stdin) if i["total"]==420][0])')
LABEL="overpay"; code 400 -XPOST $B/invoices/$INV/pay -H "Authorization: Bearer $R" -H "$J" -d '{"amount":500,"method":"Cash"}'
LABEL="part pay"; code 200 -XPOST $B/invoices/$INV/pay -H "Authorization: Bearer $R" -H "$J" -d '{"amount":200,"method":"Cash"}'
python3 -c 'import json;d=json.load(open("/tmp/cc_out"));assert d["status"]=="Partial" and d["balance"]==220,d;print("PASS partial status, balance 220")' || fail=1
LABEL="pay rest"; code 200 -XPOST $B/invoices/$INV/pay -H "Authorization: Bearer $R" -H "$J" -d '{"amount":220,"method":"Card"}'
python3 -c 'import json;d=json.load(open("/tmp/cc_out"));assert d["status"]=="Paid",d;print("PASS paid")' || fail=1
LABEL="dashboard (staff)"; code 200 $B/dashboard -H "Authorization: Bearer $R"
LABEL="dashboard (doctor)"; code 200 $B/dashboard -H "Authorization: Bearer $D"
LABEL="reminders need staff"; code 403 $B/reminders/due -H "Authorization: Bearer $D"
exit $fail
