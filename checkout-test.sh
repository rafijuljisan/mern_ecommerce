#!/usr/bin/env bash
API=http://localhost:5000/api
JSON="Content-Type: application/json"
py() { python3 -c "import sys,json; d=json.load(sys.stdin); $1"; }

TOKEN=$(curl -s -X POST $API/auth/login -H "$JSON" -d '{"email":"admin@example.com","password":"password"}' | py 'print(d["data"]["accessToken"])')
AUTH="Authorization: Bearer $TOKEN"

echo "1) Shipping zone + coupon"
if [ "$(curl -s $API/shipping-zones | py 'print(len(d["data"]))')" = "0" ]; then
  curl -s -X POST $API/admin/shipping-zones -H "$AUTH" -H "$JSON" \
    -d '{"name":"Dhaka City","baseCharge":60,"perKgCharge":20,"freeAbove":2000}' >/dev/null
fi
curl -s -X POST $API/admin/coupons -H "$AUTH" -H "$JSON" -d '{"code":"SAVE50","type":"fixed","value":50}' >/dev/null

echo "2) Pick a product"
SLUG=$(curl -s "$API/products" | py 'print(d["data"][0]["slug"])')
DETAIL=$(curl -s "$API/products/$SLUG")
PID=$(echo "$DETAIL" | py 'print(d["data"]["id"])')
VID=$(echo "$DETAIL" | py 'v=d["data"]["variants"]; print(v[0]["id"] if v else "")')
if [ -n "$VID" ]; then ITEM="{\"productId\":\"$PID\",\"variantId\":\"$VID\",\"quantity\":2}"
else ITEM="{\"productId\":\"$PID\",\"quantity\":2}"; fi

echo "3) Quote (coupon SAVE50)"
QUOTE=$(curl -s -X POST $API/cart/quote -H "$JSON" -d "{\"items\":[$ITEM],\"couponCode\":\"SAVE50\"}")
echo "$QUOTE" | py 'print(json.dumps(d["data"]["summary"], indent=2)); print("canCheckout:", d["data"]["canCheckout"])'
TOTAL=$(echo "$QUOTE" | py 'print(d["data"]["summary"]["total"])')

echo "4) Place order"
ORDER=$(curl -s -X POST $API/checkout/orders -H "$JSON" -d "{
  \"name\":\"Rahim Uddin\",\"email\":\"rahim.test@example.com\",\"phone\":\"+880 1712-345678\",
  \"address\":\"House 12, Road 5, Dhanmondi\",\"city\":\"Dhaka\",\"paymentMethod\":\"cod\",
  \"agreeTerms\":true,\"couponCode\":\"SAVE50\",\"expectedTotal\":$TOTAL,\"items\":[$ITEM],
  \"tracking\":{\"landingUrl\":\"https://shop.example.com/p?utm_source=facebook&utm_medium=cpc\"}
}")
echo "$ORDER" | python3 -m json.tool
OID=$(echo "$ORDER" | py 'print(d["data"]["order"]["id"])')
OTOKEN=$(echo "$ORDER" | py 'print(d["data"]["accessToken"])')

echo "5) Success page (guest, with order token)"
curl -s "$API/checkout/orders/$OID/success" -H "x-order-token: $OTOKEN" | python3 -m json.tool | head -30
echo "   without the token (must be 404):"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" "$API/checkout/orders/$OID/success"

echo "6) Admin sees it"
curl -s "$API/admin/orders?search=Rahim&limit=1" -H "$AUTH" | py 'o=d["data"][0]; print(o["orderNumber"], o["status"], o["total"], "source:", o["trafficSource"], "flagged:", o["isFlagged"])'
