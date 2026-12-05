#!/usr/bin/env bash
API=http://localhost:5000/api
JSON="Content-Type: application/json"
py() { python3 -c "import sys,json; d=json.load(sys.stdin); $1"; }

TOKEN=$(curl -s -X POST $API/auth/login -H "$JSON" -d '{"email":"admin@example.com","password":"password"}' | py 'print(d["data"]["accessToken"])')
AUTH="Authorization: Bearer $TOKEN"
PHONE=0181$(date +%s | tail -c 8)

SLUG=$(curl -s "$API/products" | py 'print(d["data"][0]["slug"])')
DETAIL=$(curl -s "$API/products/$SLUG")
PID=$(echo "$DETAIL" | py 'print(d["data"]["id"])')
VID=$(echo "$DETAIL" | py 'v=d["data"]["variants"]; print(v[0]["id"] if v else "")')
if [ -n "$VID" ]; then ITEM="{\"productId\":\"$PID\",\"variantId\":\"$VID\",\"quantity\":2}"; else ITEM="{\"productId\":\"$PID\",\"quantity\":2}"; fi

echo "1) Customer starts checkout, then leaves (autosave, no login)"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" -X POST $API/leads/autosave -H "$JSON" \
  -d "{\"phone\":\"$PHONE\",\"name\":\"Lead Test\",\"city\":\"Dhaka\",\"items\":[$ITEM],\"tracking\":{\"landingUrl\":\"https://shop.example.com/p?utm_source=tiktok&ttclid=abc\"}}"

echo "2) Admin sees the lead"
LEAD=$(curl -s "$API/admin/incomplete-orders?search=$PHONE" -H "$AUTH")
LID=$(echo "$LEAD" | py 'print(d["data"][0]["id"])')
echo "$LEAD" | py 'l=d["data"][0]; print("  ", l["name"], l["phone"], "total:", l["total"], "source:", l["trafficSourceLabel"], "attempts:", l["attempts"])'

echo "3) Staff calls: no answer (attempts goes up)"
curl -s -X PATCH $API/admin/incomplete-orders/$LID/call-status -H "$AUTH" -H "$JSON" -d '{"status":"no_answer"}' \
  | py 'l=d["data"]; print("  ", l["callStatus"]["label"], "attempts:", l["attempts"])'

echo "4) Staff confirms it by phone -> real order"
BODY=$(curl -s "$API/admin/incomplete-orders/$LID" -H "$AUTH" | py '
l=d["data"]
print(json.dumps({"name":l["name"],"phone":l["phone"],"address":"House 5, Road 3, Mirpur","city":"Dhaka","paymentMethod":"cod","shippingCost":l["shippingCost"] or 80,"discount":l["discount"],"zoneId":l["zoneId"],"items":l["items"]}))')
curl -s -X POST $API/admin/incomplete-orders/$LID/confirm -H "$AUTH" -H "$JSON" -d "$BODY" \
  | py 'o=d["data"]; print("  ", o["orderNumber"], o["status"], o["total"], "source:", o["attribution"]["trafficSource"], "channel:", o["salesChannel"]); print("  ", d["meta"]["message"])'
echo "   confirming it again must fail (409):"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" -X POST $API/admin/incomplete-orders/$LID/confirm -H "$AUTH" -H "$JSON" -d "$BODY"

echo "5) Manual order (customer phoned in)"
MANUAL=$(curl -s -X POST $API/admin/orders -H "$AUTH" -H "$JSON" -d "{\"name\":\"Manual Customer\",\"phone\":\"01911111111\",\"address\":\"Road 7, Uttara\",\"city\":\"Dhaka\",\"paymentMethod\":\"cod\",\"shippingCost\":80,\"trafficSource\":\"phone\",\"items\":[{\"productId\":\"$PID\",\"price\":450,\"quantity\":1}]}")
echo "$MANUAL" | py 'o=d["data"]; print("  ", o["orderNumber"], o["total"], "source:", o["attribution"]["trafficSource"], "channel:", o["salesChannel"])'
ONO=$(echo "$MANUAL" | py 'print(d["data"]["orderNumber"])')

echo "6) Public tracking"
curl -s "$API/track?query=$ONO" | py 'o=d["data"]["order"]; print("  ", o["orderNumber"], o["statusLabel"], "history:", [h["statusLabel"] for h in o["history"]])'
curl -s "$API/track?query=01911111111" | py 'print("   by phone ->", d["data"]["type"])'

echo "7) Customer account"
EMAIL="customer$(date +%s)@example.com"
CT=$(curl -s -X POST $API/auth/register -H "$JSON" -d "{\"name\":\"Test Customer\",\"email\":\"$EMAIL\",\"password\":\"password123\"}" | py 'print(d["data"]["accessToken"])')
CAUTH="Authorization: Bearer $CT"
curl -s -X POST $API/account/addresses -H "$CAUTH" -H "$JSON" -d '{"label":"Home","recipientName":"Test Customer","phone":"+8801712345678","address":"House 1, Road 2, Dhanmondi","city":"Dhaka"}' | py 'print("   first address is default:", d["data"]["isDefault"], "phone:", d["data"]["phone"])'
curl -s -X POST $API/account/wishlist/$PID -H "$CAUTH" >/dev/null
curl -s $API/account/wishlist -H "$CAUTH" | py 'print("   wishlist:", [p["name"] for p in d["data"]])'
curl -s -X PUT $API/account/password -H "$CAUTH" -H "$JSON" -d '{"currentPassword":"password123","newPassword":"password456","newPasswordConfirmation":"password456"}' | py 'print("  ", d["message"])'
echo "   the OLD token must now be rejected (sessions revoked):"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" $API/account/orders -H "$CAUTH"
echo "   a customer must NOT reach the admin API (403):"
NEW=$(curl -s -X POST $API/auth/login -H "$JSON" -d "{\"email\":\"$EMAIL\",\"password\":\"password456\"}" | py 'print(d["data"]["accessToken"])')
curl -s -o /dev/null -w "   HTTP %{http_code}\n" $API/admin/orders -H "Authorization: Bearer $NEW"
